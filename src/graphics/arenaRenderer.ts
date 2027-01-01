import * as THREE from "three";
import { TerritoryMask } from "@/core";
import type { OwnerId, Vec2 } from "@/types";

export interface ArenaRenderer {
  group: THREE.Group;
  syncTexture: (
    mask: TerritoryMask,
    ownerColors: Map<OwnerId, { territory: string; trail: string }>
  ) => void;
  updateTrail: (
    trailPoints: Vec2[],
    headPos: Vec2 | null,
    hexColor: string,
    visible: boolean,
    ownerId?: OwnerId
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
  precision highp float;
  uniform sampler2D uMask;
  uniform float uArenaRadius;
  varying vec2 vUv;
  varying vec2 vWorldXZ;

  void main() {
    vec4 sampleData = texture2D(uMask, vUv);
    float coverage = sampleData.a;
    vec3 ownerRgb = sampleData.rgb;

    float dist = length(vWorldXZ);
    float normDist = clamp(dist / uArenaRadius, 0.0, 1.0);
    vec3 neutralBase = mix(vec3(0.145, 0.122, 0.255), vec3(0.115, 0.095, 0.215), normDist);

    float ringDist = abs(mod(dist, 7.0) - 3.5);
    float ring = 1.0 - smoothstep(0.03, 0.11, ringDist);
    vec3 floorColor = neutralBase + vec3(0.055, 0.05, 0.085) * ring;

    float fillMask = smoothstep(0.46, 0.54, coverage);
    float innerMask = smoothstep(0.76, 0.88, coverage);
    vec3 edgeColor = ownerRgb * 0.72;
    vec3 territoryColor = mix(edgeColor, ownerRgb, innerMask);

    vec3 finalColor = mix(floorColor, territoryColor, fillMask);

    float rimFade = smoothstep(uArenaRadius - 0.8, uArenaRadius, dist);
    finalColor = mix(finalColor, vec3(0.08, 0.06, 0.16), rimFade * 0.55);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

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

function ensureRibbonCapacity(ribbon: TrailRibbon, requiredVerts: number): void {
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
 * Renders the circular Paper.io arena using a smoothed coverage DataTexture +
 * GLSL ShaderMaterial for razor-sharp curved territory edges and per-player 3D trail ribbons.
 */
export function createArenaRenderer(
  arenaRadius: number,
  maskSize: number
): ArenaRenderer {
  const group = new THREE.Group();

  const pixelData = new Uint8Array(maskSize * maskSize * 4);
  const texture = new THREE.DataTexture(
    pixelData,
    maskSize,
    maskSize,
    THREE.RGBAFormat
  );
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  const tempCov = new Float32Array(maskSize * maskSize);
  const smoothCov = new Float32Array(maskSize * maskSize);

  const floorGeo = new THREE.CircleGeometry(arenaRadius, 128);
  floorGeo.rotateX(-Math.PI / 2);
  const posAttr = floorGeo.getAttribute("position");
  const uvAttr = floorGeo.getAttribute("uv");
  const diameter = arenaRadius * 2;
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
      uArenaRadius: { value: arenaRadius },
    },
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  group.add(floorMesh);

  const baseGeo = new THREE.CylinderGeometry(
    arenaRadius + 0.65,
    arenaRadius + 1.05,
    0.9,
    128
  );
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x130e27,
    roughness: 0.85,
    metalness: 0.12,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.48;
  group.add(baseMesh);

  const rimGeo = new THREE.TorusGeometry(arenaRadius + 0.1, 0.22, 16, 128);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    emissive: 0x4f46e5,
    emissiveIntensity: 0.55,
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

  const colorCache = new Map<OwnerId, [number, number, number]>();
  const combinedPoints: Vec2[] = [];

  return {
    group,
    syncTexture: (mask, ownerColors) => {
      colorCache.clear();
      ownerColors.forEach((val, id) => {
        colorCache.set(id, hexToRgb(val.territory));
      });

      const size = mask.size;
      const owners = mask.owners;
      const total = size * size;

      for (let i = 0; i < total; i += 1) {
        tempCov[i] = owners[i] !== 0 ? 1 : 0;
      }

      for (let pass = 0; pass < 2; pass += 1) {
        const src = pass === 0 ? tempCov : smoothCov;
        const dst = pass === 0 ? smoothCov : tempCov;

        for (let gy = 0; gy < size; gy += 1) {
          const y0 = gy > 0 ? gy - 1 : 0;
          const y1 = gy < size - 1 ? gy + 1 : size - 1;
          for (let gx = 0; gx < size; gx += 1) {
            const x0 = gx > 0 ? gx - 1 : 0;
            const x1 = gx < size - 1 ? gx + 1 : size - 1;

            const sum =
              src[y0 * size + x0] + src[y0 * size + gx] + src[y0 * size + x1] +
              src[gy * size + x0] + src[gy * size + gx] + src[gy * size + x1] +
              src[y1 * size + x0] + src[y1 * size + gx] + src[y1 * size + x1];

            dst[gy * size + gx] = sum * (1 / 9);
          }
        }
      }

      for (let gy = 0; gy < size; gy += 1) {
        for (let gx = 0; gx < size; gx += 1) {
          const idx = gy * size + gx;
          const p = idx * 4;
          let ownerId = owners[idx];

          if (ownerId === 0) {
            if (gx > 0 && owners[idx - 1] !== 0) ownerId = owners[idx - 1];
            else if (gx < size - 1 && owners[idx + 1] !== 0) ownerId = owners[idx + 1];
            else if (gy > 0 && owners[idx - size] !== 0) ownerId = owners[idx - size];
            else if (gy < size - 1 && owners[idx + size] !== 0) ownerId = owners[idx + size];
          }

          const rgb = ownerId !== 0 ? colorCache.get(ownerId) : undefined;
          if (rgb) {
            pixelData[p] = rgb[0];
            pixelData[p + 1] = rgb[1];
            pixelData[p + 2] = rgb[2];
          } else {
            pixelData[p] = 56;
            pixelData[p + 1] = 189;
            pixelData[p + 2] = 248;
          }

          pixelData[p + 3] = Math.round(Math.max(0, Math.min(1, tempCov[idx])) * 255);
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
          baseVert: number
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
          arr[o++] = l0x; arr[o++] = y; arr[o++] = l0z;
          arr[o++] = r0x; arr[o++] = y; arr[o++] = r0z;
          arr[o++] = l1x; arr[o++] = y; arr[o++] = l1z;
          arr[o++] = r0x; arr[o++] = y; arr[o++] = r0z;
          arr[o++] = r1x; arr[o++] = y; arr[o++] = r1z;
          arr[o++] = l1x; arr[o++] = y; arr[o++] = l1z;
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
      texture.dispose();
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
