import * as THREE from "three";

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_TYPE_JSON = 0x4e4f534a; // "JSON"
const CHUNK_TYPE_BIN = 0x004e4942; // "BIN\0"

const COMPONENT_BYTE_SIZE: Record<number, number> = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4, // FLOAT
};

const TYPE_COMPONENT_COUNT: Record<string, number> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
}

interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
}

interface GltfMaterial {
  name?: string;
  pbrMetallicRoughness?: {
    baseColorFactor?: [number, number, number, number];
    metallicFactor?: number;
    roughnessFactor?: number;
  };
  doubleSided?: boolean;
}

interface GltfPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
}

interface GltfMesh {
  primitives: GltfPrimitive[];
}

interface GltfNode {
  mesh?: number;
  children?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
  matrix?: number[];
}

interface GltfJson {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: GltfMesh[];
  materials?: GltfMaterial[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8").decode(bytes);
  }
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(out));
}

function readAccessorArray(
  json: GltfJson,
  binStart: number,
  view: DataView,
  buffer: ArrayBuffer,
  accessorIndex: number
): Float32Array | Uint16Array | Uint32Array | null {
  const accessor = json.accessors?.[accessorIndex];
  if (!accessor || accessor.bufferView === undefined) {
    return null;
  }
  const bufferView = json.bufferViews?.[accessor.bufferView];
  if (!bufferView) {
    return null;
  }

  const compSize = COMPONENT_BYTE_SIZE[accessor.componentType];
  const compCount = TYPE_COMPONENT_COUNT[accessor.type];
  if (!compSize || !compCount) {
    return null;
  }

  const totalElements = accessor.count * compCount;
  const startOffset =
    binStart + (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = bufferView.byteStride ?? compSize * compCount;

  // Fast path: tightly packed & aligned
  const packed = stride === compSize * compCount;
  if (packed && startOffset % compSize === 0) {
    if (accessor.componentType === 5126) {
      return new Float32Array(buffer.slice(startOffset, startOffset + totalElements * 4));
    }
    if (accessor.componentType === 5123) {
      return new Uint16Array(buffer.slice(startOffset, startOffset + totalElements * 2));
    }
    if (accessor.componentType === 5125) {
      return new Uint32Array(buffer.slice(startOffset, startOffset + totalElements * 4));
    }
  }

  // General strided/unaligned path via DataView (safe on Hermes/Android)
  if (accessor.componentType === 5126) {
    const out = new Float32Array(totalElements);
    for (let i = 0; i < accessor.count; i += 1) {
      const base = startOffset + i * stride;
      for (let c = 0; c < compCount; c += 1) {
        out[i * compCount + c] = view.getFloat32(base + c * 4, true);
      }
    }
    return out;
  }
  if (accessor.componentType === 5123) {
    const out = new Uint16Array(totalElements);
    for (let i = 0; i < accessor.count; i += 1) {
      const base = startOffset + i * stride;
      for (let c = 0; c < compCount; c += 1) {
        out[i * compCount + c] = view.getUint16(base + c * 2, true);
      }
    }
    return out;
  }
  if (accessor.componentType === 5125) {
    const out = new Uint32Array(totalElements);
    for (let i = 0; i < accessor.count; i += 1) {
      const base = startOffset + i * stride;
      for (let c = 0; c < compCount; c += 1) {
        out[i * compCount + c] = view.getUint32(base + c * 4, true);
      }
    }
    return out;
  }

  return null;
}

/**
 * Pure-JS, zero-DOM GLB geometry loader compatible with React Native / Expo Go / Hermes.
 * Avoids GLTFLoader's browser-only `document.createElement('img')` and `createImageBitmap`
 * calls that cause textured GLB models to silently fail on native.
 */
export function parseGlbGeometry(
  buffer: ArrayBuffer,
  fallbackColorHex: string
): THREE.Group {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12) {
    throw new Error("GLB buffer is too small");
  }

  const magic = view.getUint32(0, true);
  if (magic !== GLB_MAGIC) {
    throw new Error("Invalid GLB magic header");
  }

  let offset = 12;
  let json: GltfJson | null = null;
  let binStart = -1;

  while (offset + 8 <= buffer.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkDataOffset = offset + 8;

    if (chunkType === CHUNK_TYPE_JSON) {
      const jsonBytes = new Uint8Array(buffer, chunkDataOffset, chunkLength);
      json = JSON.parse(decodeUtf8(jsonBytes)) as GltfJson;
    } else if (chunkType === CHUNK_TYPE_BIN) {
      binStart = chunkDataOffset;
    }

    offset = chunkDataOffset + chunkLength;
  }

  if (!json || binStart < 0) {
    throw new Error("GLB missing JSON or BIN chunk");
  }

  const root = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];

  if (json.materials && json.materials.length > 0) {
    for (let i = 0; i < json.materials.length; i += 1) {
      const m = json.materials[i];
      const pbr = m.pbrMetallicRoughness;
      const factor = pbr?.baseColorFactor;
      const color = factor
        ? new THREE.Color(factor[0], factor[1], factor[2])
        : new THREE.Color(fallbackColorHex);
      materials.push(
        new THREE.MeshStandardMaterial({
          color,
          roughness: pbr?.roughnessFactor ?? 0.55,
          metalness: pbr?.metallicFactor ?? 0.08,
          side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        })
      );
    }
  }

  const defaultMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(fallbackColorHex),
    roughness: 0.45,
    metalness: 0.1,
  });

  const buildNode = (nodeIndex: number): THREE.Object3D => {
    const node = json!.nodes?.[nodeIndex];
    const obj = new THREE.Group();
    if (!node) {
      return obj;
    }

    if (node.matrix && node.matrix.length === 16) {
      const mat = new THREE.Matrix4().fromArray(node.matrix);
      obj.applyMatrix4(mat);
    } else {
      if (node.translation) {
        obj.position.set(
          node.translation[0],
          node.translation[1],
          node.translation[2]
        );
      }
      if (node.rotation) {
        obj.quaternion.set(
          node.rotation[0],
          node.rotation[1],
          node.rotation[2],
          node.rotation[3]
        );
      }
      if (node.scale) {
        obj.scale.set(node.scale[0], node.scale[1], node.scale[2]);
      }
    }

    if (node.mesh !== undefined) {
      const meshDef = json!.meshes?.[node.mesh];
      if (meshDef) {
        for (let p = 0; p < meshDef.primitives.length; p += 1) {
          const prim = meshDef.primitives[p];
          const posIdx = prim.attributes.POSITION;
          if (posIdx === undefined) {
            continue;
          }

          const posArr = readAccessorArray(json!, binStart, view, buffer, posIdx);
          if (!(posArr instanceof Float32Array)) {
            continue;
          }

          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));

          const normIdx = prim.attributes.NORMAL;
          if (normIdx !== undefined) {
            const normArr = readAccessorArray(json!, binStart, view, buffer, normIdx);
            if (normArr instanceof Float32Array) {
              geo.setAttribute("normal", new THREE.BufferAttribute(normArr, 3));
            }
          } else {
            geo.computeVertexNormals();
          }

          const uvIdx = prim.attributes.TEXCOORD_0;
          if (uvIdx !== undefined) {
            const uvArr = readAccessorArray(json!, binStart, view, buffer, uvIdx);
            if (uvArr instanceof Float32Array) {
              geo.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
            }
          }

          if (prim.indices !== undefined) {
            const idxArr = readAccessorArray(json!, binStart, view, buffer, prim.indices);
            if (idxArr instanceof Uint16Array || idxArr instanceof Uint32Array) {
              geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
            }
          }

          const mat =
            prim.material !== undefined && materials[prim.material]
              ? materials[prim.material].clone()
              : defaultMaterial.clone();

          obj.add(new THREE.Mesh(geo, mat));
        }
      }
    }

    if (node.children) {
      for (let c = 0; c < node.children.length; c += 1) {
        obj.add(buildNode(node.children[c]));
      }
    }

    return obj;
  };

  const sceneIdx = json.scene ?? 0;
  const sceneNodes = json.scenes?.[sceneIdx]?.nodes;
  if (sceneNodes && sceneNodes.length > 0) {
    for (let i = 0; i < sceneNodes.length; i += 1) {
      root.add(buildNode(sceneNodes[i]));
    }
  } else if (json.nodes && json.nodes.length > 0) {
    root.add(buildNode(0));
  }

  return root;
}
