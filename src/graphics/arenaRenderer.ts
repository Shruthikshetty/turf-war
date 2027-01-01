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
    visible: boolean
  ) => void;
  dispose: () => void;
}

const NEUTRAL_A = [35, 30, 62] as const; // #231E3E
const OUTSIDE_RGB = [17, 13, 33] as const;
const MAX_TRAIL_VERTICES = 4096;

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

/**
 * Renders the circular Paper.io arena using a smooth LinearFilter DataTexture
 * for continuous curved territories plus a dynamic 3D ribbon mesh for the active trail.
 */
export function createArenaRenderer(
  arenaRadius: number,
  maskSize: number
): ArenaRenderer {
  const group = new THREE.Group();

  // 1. Live RGBA DataTexture covering [-arenaRadius, +arenaRadius]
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

  // 2. Smooth circular playable floor plane mapped to the DataTexture
  const floorGeo = new THREE.CircleGeometry(arenaRadius, 96);
  // Rotate from XY to XZ so world +Z matches +Y in the mask
  floorGeo.rotateX(-Math.PI / 2);
  // Recompute UVs so texture coordinates match mask world mapping 1:1
  const posAttr = floorGeo.getAttribute("position");
  const uvAttr = floorGeo.getAttribute("uv");
  const diameter = arenaRadius * 2;
  for (let i = 0; i < posAttr.count; i += 1) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    uvAttr.setXY(i, wx / diameter + 0.5, wz / diameter + 0.5);
  }
  uvAttr.needsUpdate = true;

  const floorMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.72,
    metalness: 0.05,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  group.add(floorMesh);

  // 3. Elevated dark base disc underneath the circular arena
  const baseGeo = new THREE.CylinderGeometry(
    arenaRadius + 0.7,
    arenaRadius + 1.1,
    0.9,
    96
  );
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x16112b,
    roughness: 0.85,
    metalness: 0.12,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.48;
  group.add(baseMesh);

  // 4. Crisp glowing circular rim border
  const rimGeo = new THREE.TorusGeometry(arenaRadius + 0.12, 0.22, 12, 96);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    emissive: 0x4f46e5,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.25,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.08;
  group.add(rimMesh);

  // 5. Dynamic smooth 3D ribbon mesh for the player's active drawn trail
  const trailPositions = new Float32Array(MAX_TRAIL_VERTICES * 3);
  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute("position", trailPosAttr);
  trailGeo.setDrawRange(0, 0);

  const trailMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  group.add(trailMesh);

  // Soft darker outline strip underneath the trail for crisp contrast
  const trailShadowPositions = new Float32Array(MAX_TRAIL_VERTICES * 3);
  const trailShadowGeo = new THREE.BufferGeometry();
  const trailShadowAttr = new THREE.BufferAttribute(trailShadowPositions, 3);
  trailShadowAttr.setUsage(THREE.DynamicDrawUsage);
  trailShadowGeo.setAttribute("position", trailShadowAttr);
  trailShadowGeo.setDrawRange(0, 0);

  const trailShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35,
  });
  const trailShadowMesh = new THREE.Mesh(trailShadowGeo, trailShadowMat);
  trailShadowMesh.frustumCulled = false;
  group.add(trailShadowMesh);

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
      const inside = mask.insideArena;

      for (let gy = 0; gy < size; gy += 1) {
        const wy = mask.maskToWorldCoord(gy);
        for (let gx = 0; gx < size; gx += 1) {
          const idx = gy * size + gx;
          const p = idx * 4;

          if (!inside[idx]) {
            pixelData[p] = OUTSIDE_RGB[0];
            pixelData[p + 1] = OUTSIDE_RGB[1];
            pixelData[p + 2] = OUTSIDE_RGB[2];
            pixelData[p + 3] = 255;
            continue;
          }

          const ownerId = owners[idx];
          if (ownerId !== 0) {
            const rgb = colorCache.get(ownerId);
            if (rgb) {
              // Subtle border darken along territory edges so shapes read crisply
              const isEdge =
                (gx > 0 && owners[idx - 1] !== ownerId) ||
                (gx < size - 1 && owners[idx + 1] !== ownerId) ||
                (gy > 0 && owners[idx - size] !== ownerId) ||
                (gy < size - 1 && owners[idx + size] !== ownerId);

              const shade = isEdge ? 0.78 : 1.0;
              pixelData[p] = Math.round(rgb[0] * shade);
              pixelData[p + 1] = Math.round(rgb[1] * shade);
              pixelData[p + 2] = Math.round(rgb[2] * shade);
              pixelData[p + 3] = 255;
              continue;
            }
          }

          // Clean smooth circular arena surface with subtle concentric rings
          const wx = mask.maskToWorldCoord(gx);
          const dist = Math.hypot(wx, wy);
          const isRing = Math.abs((dist % 7) - 3.5) < 0.08;
          const radialFade = Math.min(1, dist / arenaRadius) * 6;

          const base = NEUTRAL_A;
          const boost = isRing ? 10 : 0;
          pixelData[p] = Math.min(255, Math.round(base[0] + radialFade + boost));
          pixelData[p + 1] = Math.min(255, Math.round(base[1] + radialFade + boost));
          pixelData[p + 2] = Math.min(255, Math.round(base[2] + radialFade + boost));
          pixelData[p + 3] = 255;
        }
      }

      texture.needsUpdate = true;
    },

    updateTrail: (trailPoints, headPos, hexColor, visible) => {
      if (!visible || trailPoints.length === 0) {
        trailGeo.setDrawRange(0, 0);
        trailShadowGeo.setDrawRange(0, 0);
        return;
      }

      combinedPoints.length = 0;
      for (let i = 0; i < trailPoints.length; i += 1) {
        combinedPoints.push(trailPoints[i]);
      }
      if (headPos) {
        const last = combinedPoints[combinedPoints.length - 1];
        if (
          Math.hypot(headPos.x - last.x, headPos.y - last.y) > 0.02
        ) {
          combinedPoints.push(headPos);
        }
      }

      if (combinedPoints.length < 2) {
        trailGeo.setDrawRange(0, 0);
        trailShadowGeo.setDrawRange(0, 0);
        return;
      }

      trailMat.color.set(hexColor);

      const halfWidth = 0.24;
      const shadowHalfWidth = 0.31;
      const yMain = 0.09;
      const yShadow = 0.05;

      let vIdx = 0;
      const segCount = combinedPoints.length - 1;

      for (let i = 0; i < segCount; i += 1) {
        if (vIdx + 6 > MAX_TRAIL_VERTICES) {
          break;
        }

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

        // Smooth join widths using segment normals at start and end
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
          // Tri 1
          arr[o++] = l0x; arr[o++] = y; arr[o++] = l0z;
          arr[o++] = r0x; arr[o++] = y; arr[o++] = r0z;
          arr[o++] = l1x; arr[o++] = y; arr[o++] = l1z;
          // Tri 2
          arr[o++] = r0x; arr[o++] = y; arr[o++] = r0z;
          arr[o++] = r1x; arr[o++] = y; arr[o++] = r1z;
          arr[o++] = l1x; arr[o++] = y; arr[o++] = l1z;
        };

        writeQuad(trailPositions, halfWidth, yMain, vIdx);
        writeQuad(trailShadowPositions, shadowHalfWidth, yShadow, vIdx);
        vIdx += 6;
      }

      trailPosAttr.needsUpdate = true;
      trailShadowAttr.needsUpdate = true;
      trailGeo.setDrawRange(0, vIdx);
      trailShadowGeo.setDrawRange(0, vIdx);
    },

    dispose: () => {
      texture.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      baseGeo.dispose();
      baseMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      trailShadowGeo.dispose();
      trailShadowMat.dispose();
    },
  };
}
