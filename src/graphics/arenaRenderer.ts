import { getMapById, DEFAULT_MAP_ID, type ArenaMapTheme } from "@/constants";
import {
  getArenaMaskExtent,
  getArenaOutlinePoints,
  TerritoryMask,
} from "@/core";
import type { OwnerId, Vec2 } from "@/types";
import { Asset } from "expo-asset";
import { Platform, Image as RNImage } from "react-native";
import * as THREE from "three";
import territoryBlueAsset from "../../assets/textures/territory-blue.jpg";
import territoryRedAsset from "../../assets/textures/territory-red.jpg";

export interface ArenaRenderer {
  group: THREE.Group;
  syncTexture: (
    mask: TerritoryMask,
    ownerColors: Map<OwnerId, { territory: string; trail: string }>,
  ) => void;
  updateTrail: (
    trailPoints: Vec2[],
    headPos: Vec2 | null,
    hexColor: string,
    visible: boolean,
    ownerId?: OwnerId,
  ) => void;
  dispose: () => void;
}

const MAX_TRAIL_VERTICES = 4096;

const FLOOR_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec2 vWorldXZ;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldXZ = worldPos.xz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FLOOR_FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D uMask;
  uniform sampler2D uTexBlue;
  uniform sampler2D uTexRed;
  uniform sampler2D uFloorTex;
  uniform float uHasTexBlue;
  uniform float uHasTexRed;
  uniform float uHasFloorTex;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  uniform vec3 uColor4;
  uniform vec3 uFloorCenter;
  uniform vec3 uFloorEdge;
  uniform vec3 uRingColor;
  uniform vec3 uRimColor;
  uniform float uArenaRadius;
  varying vec2 vUv;
  varying vec2 vWorldXZ;

  void main() {
    vec4 sampleData = texture2D(uMask, vUv);
    float coverage = sampleData.r + sampleData.g + sampleData.b + sampleData.a;

    float dist = length(vWorldXZ);
    float normDist = clamp(dist / uArenaRadius, 0.0, 1.0);
    vec3 neutralBase = mix(uFloorCenter, uFloorEdge, normDist);

    float ringDist = abs(mod(dist, 7.0) - 3.5);
    float ring = 1.0 - smoothstep(0.03, 0.11, ringDist);
    vec3 floorColor = mix(neutralBase, uRingColor, ring * 0.55);

    if (uHasFloorTex > 0.5) {
      vec2 floorUv = fract(vWorldXZ * 0.085);
      vec3 floorSample = texture2D(uFloorTex, floorUv).rgb;
      floorColor = mix(floorColor, floorSample * 0.92 + uFloorCenter * 0.18, 0.62);
    }

    vec3 finalColor = floorColor;

    // Skip expensive pattern texture lookups on neutral floor pixels
    if (coverage > 0.05) {
      vec2 tileUv = fract(vWorldXZ * 0.12);
      vec3 texA = texture2D(uTexBlue, tileUv).rgb;
      vec3 texB = texture2D(uTexRed, tileUv).rgb;
      float lumA = dot(texA, vec3(0.299, 0.587, 0.114));
      float lumB = dot(texB, vec3(0.299, 0.587, 0.114));
      float shadeA = mix(1.0, clamp(0.72 + lumA * 0.56, 0.65, 1.25), uHasTexBlue);
      float shadeB = mix(1.0, clamp(0.72 + lumB * 0.56, 0.65, 1.25), uHasTexRed);

      // Tint each player's chosen color with pattern luminance so identity colors stay intact
      vec3 fill1 = uColor1 * shadeA;
      vec3 fill2 = uColor2 * shadeB;
      vec3 fill3 = uColor3 * shadeA;
      vec3 fill4 = uColor4 * shadeB;

      vec4 weights = sampleData / max(coverage, 0.001);
      vec3 baseTerritory =
        fill1 * weights.r +
        fill2 * weights.g +
        fill3 * weights.b +
        fill4 * weights.a;

      float fillMask = smoothstep(0.44, 0.56, coverage);
      float innerMask = smoothstep(0.74, 0.88, coverage);

      vec3 edgeColor = baseTerritory * 0.68;
      vec3 territoryColor = mix(edgeColor, baseTerritory, innerMask);

      finalColor = mix(floorColor, territoryColor, fillMask);
    }

    float rimFade = smoothstep(uArenaRadius - 0.8, uArenaRadius, dist);
    finalColor = mix(finalColor, uRimColor, rimFade * 0.55);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

interface TrailRibbon {
  capacity: number;
  positions: Float32Array;
  geo: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
  mat: THREE.MeshBasicMaterial;
  mesh: THREE.Mesh;
  shadowPositions: Float32Array;
  shadowGeo: THREE.BufferGeometry;
  shadowAttr: THREE.BufferAttribute;
  shadowMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
}

function createTrailRibbon(parent: THREE.Group): TrailRibbon {
  const capacity = MAX_TRAIL_VERTICES;
  const positions = new Float32Array(capacity * 3);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", posAttr);
  geo.setDrawRange(0, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  parent.add(mesh);

  const shadowPositions = new Float32Array(capacity * 3);
  const shadowGeo = new THREE.BufferGeometry();
  const shadowAttr = new THREE.BufferAttribute(shadowPositions, 3);
  shadowAttr.setUsage(THREE.DynamicDrawUsage);
  shadowGeo.setAttribute("position", shadowAttr);
  shadowGeo.setDrawRange(0, 0);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.4,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.frustumCulled = false;
  parent.add(shadowMesh);

  return {
    capacity,
    positions,
    geo,
    posAttr,
    mat,
    mesh,
    shadowPositions,
    shadowGeo,
    shadowAttr,
    shadowMat,
    shadowMesh,
  };
}

function ensureRibbonCapacity(
  ribbon: TrailRibbon,
  requiredVerts: number,
): void {
  if (requiredVerts <= ribbon.capacity) {
    return;
  }
  let nextCapacity = ribbon.capacity;
  while (nextCapacity < requiredVerts) {
    nextCapacity *= 2;
  }

  ribbon.capacity = nextCapacity;
  ribbon.positions = new Float32Array(nextCapacity * 3);
  ribbon.posAttr = new THREE.BufferAttribute(ribbon.positions, 3);
  ribbon.posAttr.setUsage(THREE.DynamicDrawUsage);
  ribbon.geo.setAttribute("position", ribbon.posAttr);

  ribbon.shadowPositions = new Float32Array(nextCapacity * 3);
  ribbon.shadowAttr = new THREE.BufferAttribute(ribbon.shadowPositions, 3);
  ribbon.shadowAttr.setUsage(THREE.DynamicDrawUsage);
  ribbon.shadowGeo.setAttribute("position", ribbon.shadowAttr);
}

function disposeTrailRibbon(ribbon: TrailRibbon): void {
  ribbon.geo.dispose();
  ribbon.mat.dispose();
  ribbon.shadowGeo.dispose();
  ribbon.shadowMat.dispose();
}

/**
 * Renders the circular arena using a smoothed coverage DataTexture +
 * GLSL ShaderMaterial with tiling chevron fill textures for Blue & Red teams.
 */
export function createArenaRenderer(
  arenaRadius: number,
  maskSize: number,
  mapTheme: ArenaMapTheme = getMapById(DEFAULT_MAP_ID),
  arenaSeed = 1,
): ArenaRenderer {
  const group = new THREE.Group();
  let disposed = false;

  const pixelData = new Uint8Array(maskSize * maskSize * 4);
  const texture = new THREE.DataTexture(
    pixelData,
    maskSize,
    maskSize,
    THREE.RGBAFormat,
  );
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  // Placeholder 1x1 textures until the JPEG assets finish downloading
  const fallbackTex = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255]),
    1,
    1,
    THREE.RGBAFormat,
  );
  fallbackTex.needsUpdate = true;

  let bluePatternTex: THREE.Texture | null = null;
  let redPatternTex: THREE.Texture | null = null;
  let floorPatternTex: THREE.Texture | null = null;

  // Scratch buffers for fast separable blur of up to 4 mutually-exclusive owners
  // stored in RGBA channels (R=owner 1, G=owner 2, B=owner 3, A=owner 4).
  const total = maskSize * maskSize;
  const h1 = new Float32Array(total);
  const h2 = new Float32Array(total);
  const h3 = new Float32Array(total);
  const h4 = new Float32Array(total);

  const shape = mapTheme.shape;
  let floorGeo: THREE.BufferGeometry;
  if (shape === "circle") {
    floorGeo = new THREE.CircleGeometry(arenaRadius, 128);
  } else {
    const outline = getArenaOutlinePoints(arenaRadius, shape, 160, arenaSeed);
    const floorShape = new THREE.Shape();
    outline.forEach((p, idx) => {
      if (idx === 0) {
        floorShape.moveTo(p.x, -p.y);
      } else {
        floorShape.lineTo(p.x, -p.y);
      }
    });
    floorShape.closePath();
    floorGeo = new THREE.ShapeGeometry(floorShape);
  }
  floorGeo.rotateX(-Math.PI / 2);
  const posAttr = floorGeo.getAttribute("position");
  const uvAttr = floorGeo.getAttribute("uv");
  const maskExtent = getArenaMaskExtent(arenaRadius, shape, arenaSeed);
  const diameter = maskExtent * 2;
  for (let i = 0; i < posAttr.count; i += 1) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    uvAttr.setXY(i, wx / diameter + 0.5, wz / diameter + 0.5);
  }
  uvAttr.needsUpdate = true;

  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERTEX_SHADER,
    fragmentShader: FLOOR_FRAGMENT_SHADER,
    uniforms: {
      uMask: { value: texture },
      uTexBlue: { value: fallbackTex },
      uTexRed: { value: fallbackTex },
      uFloorTex: { value: fallbackTex },
      uHasTexBlue: { value: 0 },
      uHasTexRed: { value: 0 },
      uHasFloorTex: { value: 0 },
      uColor1: { value: new THREE.Color("#38BDF8") },
      uColor2: { value: new THREE.Color("#F43F5E") },
      uColor3: { value: new THREE.Color("#34D399") },
      uColor4: { value: new THREE.Color("#A78BFA") },
      uFloorCenter: { value: new THREE.Color(mapTheme.floorCenter) },
      uFloorEdge: { value: new THREE.Color(mapTheme.floorEdge) },
      uRingColor: { value: new THREE.Color(mapTheme.ringColor) },
      uRimColor: { value: new THREE.Color(mapTheme.rimColor) },
      uArenaRadius: { value: arenaRadius },
    },
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  group.add(floorMesh);

  const loadPatternTexture = async (
    moduleId: number,
    onLoaded: (tex: THREE.Texture) => void,
  ) => {
    try {
      const asset = Asset.fromModule(moduleId);
      if (!asset.downloaded) {
        await asset.downloadAsync();
      }
      if (disposed) {
        return;
      }

      if (Platform.OS === "web") {
        const webUri = asset.uri ?? asset.localUri;
        if (!webUri || typeof Image === "undefined") {
          return;
        }
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = () =>
            reject(new Error(`Failed to decode web texture: ${webUri}`));
          el.src = webUri;
        });
        if (disposed) {
          return;
        }
        const tex = new THREE.Texture(img);
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        onLoaded(tex);
        return;
      }

      const localUri = asset.localUri;
      if (
        !localUri ||
        !localUri.startsWith("file://") ||
        localUri.startsWith("file:///android_res/")
      ) {
        return;
      }
      const { width, height } = await new Promise<{
        width: number;
        height: number;
      }>((resolve, reject) => {
        RNImage.getSize(
          localUri,
          (w, h) => resolve({ width: w, height: h }),
          () => {
            if (asset.width && asset.height) {
              resolve({ width: asset.width, height: asset.height });
            } else {
              reject(new Error(`Unable to read texture size: ${localUri}`));
            }
          },
        );
      });
      if (disposed) {
        return;
      }
      const tex = new THREE.Texture();
      tex.image = {
        localUri,
        width,
        height,
      };
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      onLoaded(tex);
    } catch (err) {
      console.warn("[arenaRenderer] Failed to load territory texture:", err);
    }
  };

  void loadPatternTexture(territoryBlueAsset, (tex) => {
    bluePatternTex = tex;
    floorMat.uniforms.uTexBlue.value = tex;
    floorMat.uniforms.uHasTexBlue.value = 1;
  });

  void loadPatternTexture(territoryRedAsset, (tex) => {
    redPatternTex = tex;
    floorMat.uniforms.uTexRed.value = tex;
    floorMat.uniforms.uHasTexRed.value = 1;
  });

  if (mapTheme.floorTexture !== undefined) {
    void loadPatternTexture(mapTheme.floorTexture, (tex) => {
      floorPatternTex = tex;
      floorMat.uniforms.uFloorTex.value = tex;
      floorMat.uniforms.uHasFloorTex.value = 1;
    });
  }

  let baseGeo: THREE.BufferGeometry;
  let rimGeo: THREE.BufferGeometry;
  if (shape === "circle") {
    baseGeo = new THREE.CylinderGeometry(
      arenaRadius + 0.65,
      arenaRadius + 1.05,
      0.9,
      128,
    );
    rimGeo = new THREE.TorusGeometry(arenaRadius + 0.1, 0.22, 16, 128);
    rimGeo.rotateX(Math.PI / 2);
  } else {
    const baseOutline = getArenaOutlinePoints(
      arenaRadius + 0.75,
      shape,
      160,
      arenaSeed,
    );
    const baseShape = new THREE.Shape();
    baseOutline.forEach((p, idx) => {
      if (idx === 0) {
        baseShape.moveTo(p.x, -p.y);
      } else {
        baseShape.lineTo(p.x, -p.y);
      }
    });
    baseShape.closePath();
    baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.9,
      bevelEnabled: false,
    });
    baseGeo.rotateX(-Math.PI / 2);
    baseGeo.translate(0, -0.45, 0);

    const rimOutline = getArenaOutlinePoints(
      arenaRadius + 0.1,
      shape,
      160,
      arenaSeed,
    );
    const rimPoints = rimOutline.map((p) => new THREE.Vector3(p.x, 0, p.y));
    const rimCurve = new THREE.CatmullRomCurve3(rimPoints, true, "catmullrom", 0.5);
    rimGeo = new THREE.TubeGeometry(rimCurve, 192, 0.22, 10, true);
  }

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x130e27,
    roughness: 0.85,
    metalness: 0.12,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.48;
  group.add(baseMesh);

  const rimColor = new THREE.Color(mapTheme.accentColor);
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    emissive: rimColor,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.25,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.08;
  group.add(rimMesh);

  const ribbons = new Map<OwnerId, TrailRibbon>();
  const getRibbon = (ownerId: OwnerId): TrailRibbon => {
    let ribbon = ribbons.get(ownerId);
    if (!ribbon) {
      ribbon = createTrailRibbon(group);
      ribbons.set(ownerId, ribbon);
    }
    return ribbon;
  };

  const combinedPoints: Vec2[] = [];

  return {
    group,
    syncTexture: (mask, ownerColors) => {
      const c1 = ownerColors.get(1)?.territory;
      const c2 = ownerColors.get(2)?.territory;
      const c3 = ownerColors.get(3)?.territory;
      const c4 = ownerColors.get(4)?.territory;
      if (c1) floorMat.uniforms.uColor1.value.set(c1);
      if (c2) floorMat.uniforms.uColor2.value.set(c2);
      if (c3) floorMat.uniforms.uColor3.value.set(c3);
      if (c4) floorMat.uniforms.uColor4.value.set(c4);

      const size = mask.size;
      const owners = mask.owners;
      const inv3 = 1 / 3;

      // Pass 1: Horizontal 3-tap blur for owners 1–4 simultaneously
      for (let gy = 0; gy < size; gy += 1) {
        const row = gy * size;
        for (let gx = 0; gx < size; gx += 1) {
          const x0 = gx > 0 ? gx - 1 : 0;
          const x1 = gx < size - 1 ? gx + 1 : size - 1;
          const o0 = owners[row + x0];
          const oc = owners[row + gx];
          const o1 = owners[row + x1];

          h1[row + gx] =
            ((o0 === 1 ? 1 : 0) + (oc === 1 ? 1 : 0) + (o1 === 1 ? 1 : 0)) *
            inv3;
          h2[row + gx] =
            ((o0 === 2 ? 1 : 0) + (oc === 2 ? 1 : 0) + (o1 === 2 ? 1 : 0)) *
            inv3;
          h3[row + gx] =
            ((o0 === 3 ? 1 : 0) + (oc === 3 ? 1 : 0) + (o1 === 3 ? 1 : 0)) *
            inv3;
          h4[row + gx] =
            ((o0 === 4 ? 1 : 0) + (oc === 4 ? 1 : 0) + (o1 === 4 ? 1 : 0)) *
            inv3;
        }
      }

      // Pass 2: Vertical 3-tap blur directly into RGBA DataTexture bytes
      for (let gy = 0; gy < size; gy += 1) {
        const r0 = (gy > 0 ? gy - 1 : 0) * size;
        const rc = gy * size;
        const r1 = (gy < size - 1 ? gy + 1 : size - 1) * size;
        for (let gx = 0; gx < size; gx += 1) {
          const v1 = (h1[r0 + gx] + h1[rc + gx] + h1[r1 + gx]) * inv3;
          const v2 = (h2[r0 + gx] + h2[rc + gx] + h2[r1 + gx]) * inv3;
          const v3 = (h3[r0 + gx] + h3[rc + gx] + h3[r1 + gx]) * inv3;
          const v4 = (h4[r0 + gx] + h4[rc + gx] + h4[r1 + gx]) * inv3;

          const p = (rc + gx) * 4;
          pixelData[p] = v1 * 255;
          pixelData[p + 1] = v2 * 255;
          pixelData[p + 2] = v3 * 255;
          pixelData[p + 3] = v4 * 255;
        }
      }

      texture.needsUpdate = true;
    },

    updateTrail: (trailPoints, headPos, hexColor, visible, ownerId = 1) => {
      const ribbon = getRibbon(ownerId);

      if (!visible || trailPoints.length === 0) {
        ribbon.geo.setDrawRange(0, 0);
        ribbon.shadowGeo.setDrawRange(0, 0);
        return;
      }

      combinedPoints.length = 0;
      for (let i = 0; i < trailPoints.length; i += 1) {
        combinedPoints.push(trailPoints[i]);
      }
      if (headPos) {
        const last = combinedPoints[combinedPoints.length - 1];
        if (Math.hypot(headPos.x - last.x, headPos.y - last.y) > 0.02) {
          combinedPoints.push(headPos);
        }
      }

      if (combinedPoints.length < 2) {
        ribbon.geo.setDrawRange(0, 0);
        ribbon.shadowGeo.setDrawRange(0, 0);
        return;
      }

      ribbon.mat.color.set(hexColor);

      const halfWidth = 0.22;
      const shadowHalfWidth = 0.3;
      const yMain = 0.09 + (ownerId - 1) * 0.005;
      const yShadow = 0.05;

      let vIdx = 0;
      const segCount = combinedPoints.length - 1;
      ensureRibbonCapacity(ribbon, segCount * 6);

      for (let i = 0; i < segCount; i += 1) {
        const p0 = combinedPoints[i];
        const p1 = combinedPoints[i + 1];
        const dx = p1.x - p0.x;
        const dz = p1.y - p0.y;
        const len = Math.hypot(dx, dz);
        if (len < 0.0001) {
          continue;
        }

        const nx = -dz / len;
        const nz = dx / len;

        let n0x = nx;
        let n0z = nz;
        if (i > 0) {
          const prev = combinedPoints[i - 1];
          const pdx = p0.x - prev.x;
          const pdz = p0.y - prev.y;
          const plen = Math.hypot(pdx, pdz);
          if (plen > 0.0001) {
            const pnx = -pdz / plen;
            const pnz = pdx / plen;
            const ax = (pnx + nx) * 0.5;
            const az = (pnz + nz) * 0.5;
            const alen = Math.hypot(ax, az);
            if (alen > 0.2) {
              n0x = ax / alen;
              n0z = az / alen;
            }
          }
        }

        let n1x = nx;
        let n1z = nz;
        if (i + 2 < combinedPoints.length) {
          const next = combinedPoints[i + 2];
          const ndx = next.x - p1.x;
          const ndz = next.y - p1.y;
          const nlen = Math.hypot(ndx, ndz);
          if (nlen > 0.0001) {
            const nnx = -ndz / nlen;
            const nnz = ndx / nlen;
            const ax = (nx + nnx) * 0.5;
            const az = (nz + nnz) * 0.5;
            const alen = Math.hypot(ax, az);
            if (alen > 0.2) {
              n1x = ax / alen;
              n1z = az / alen;
            }
          }
        }

        const writeQuad = (
          arr: Float32Array,
          hw: number,
          y: number,
          baseVert: number,
        ) => {
          const l0x = p0.x - n0x * hw;
          const l0z = p0.y - n0z * hw;
          const r0x = p0.x + n0x * hw;
          const r0z = p0.y + n0z * hw;
          const l1x = p1.x - n1x * hw;
          const l1z = p1.y - n1z * hw;
          const r1x = p1.x + n1x * hw;
          const r1z = p1.y + n1z * hw;

          let o = baseVert * 3;
          arr[o++] = l0x;
          arr[o++] = y;
          arr[o++] = l0z;
          arr[o++] = r0x;
          arr[o++] = y;
          arr[o++] = r0z;
          arr[o++] = l1x;
          arr[o++] = y;
          arr[o++] = l1z;
          arr[o++] = r0x;
          arr[o++] = y;
          arr[o++] = r0z;
          arr[o++] = r1x;
          arr[o++] = y;
          arr[o++] = r1z;
          arr[o++] = l1x;
          arr[o++] = y;
          arr[o++] = l1z;
        };

        writeQuad(ribbon.positions, halfWidth, yMain, vIdx);
        writeQuad(ribbon.shadowPositions, shadowHalfWidth, yShadow, vIdx);
        vIdx += 6;
      }

      ribbon.posAttr.needsUpdate = true;
      ribbon.shadowAttr.needsUpdate = true;
      ribbon.geo.setDrawRange(0, vIdx);
      ribbon.shadowGeo.setDrawRange(0, vIdx);
    },

    dispose: () => {
      disposed = true;
      texture.dispose();
      fallbackTex.dispose();
      bluePatternTex?.dispose();
      redPatternTex?.dispose();
      floorPatternTex?.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      baseGeo.dispose();
      baseMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      ribbons.forEach((ribbon) => disposeTrailRibbon(ribbon));
      ribbons.clear();
    },
  };
}
