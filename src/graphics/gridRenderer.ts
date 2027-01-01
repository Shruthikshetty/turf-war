import * as THREE from "three";
import type { CellState, OwnerId } from "@/types";

export interface GridRenderer {
  group: THREE.Group;
  sync: (
    grid: CellState[][],
    ownerColors: Map<OwnerId, { territory: string; trail: string }>
  ) => void;
  gridToWorld: (gx: number, gy: number) => { x: number; z: number };
  dispose: () => void;
}

const NEUTRAL_DARK = new THREE.Color("#252042");
const NEUTRAL_LIGHT = new THREE.Color("#2E2852");

/**
 * High-performance InstancedMesh renderer for the 2D grid.
 * Uses only 2 draw calls total:
 *  - tileMesh: all neutral + owned territory cells
 *  - trailMesh: elevated glowing trail cells
 */
export function createGridRenderer(gridSize: number): GridRenderer {
  const group = new THREE.Group();
  const totalCells = gridSize * gridSize;
  const half = (gridSize - 1) / 2;

  const tileGeometry = new THREE.BoxGeometry(0.94, 0.2, 0.94);
  const tileMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.08,
  });
  const tileMesh = new THREE.InstancedMesh(
    tileGeometry,
    tileMaterial,
    totalCells
  );
  tileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const trailGeometry = new THREE.BoxGeometry(0.68, 0.32, 0.68);
  const trailMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.12,
  });
  const trailMesh = new THREE.InstancedMesh(
    trailGeometry,
    trailMaterial,
    totalCells
  );
  trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  trailMesh.count = 0;

  // Initialize static positions for every ground cell once
  const dummy = new THREE.Object3D();
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      const idx = y * gridSize + x;
      dummy.position.set(x - half, -0.05, y - half);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tileMesh.setMatrixAt(idx, dummy.matrix);
      tileMesh.setColorAt(idx, (x + y) % 2 === 0 ? NEUTRAL_LIGHT : NEUTRAL_DARK);
    }
  }
  tileMesh.instanceMatrix.needsUpdate = true;
  if (tileMesh.instanceColor) {
    tileMesh.instanceColor.needsUpdate = true;
  }

  group.add(tileMesh);
  group.add(trailMesh);

  const colorCache = new Map<string, THREE.Color>();
  const getColor = (hex: string): THREE.Color => {
    let cached = colorCache.get(hex);
    if (!cached) {
      cached = new THREE.Color(hex);
      colorCache.set(hex, cached);
    }
    return cached;
  };

  return {
    group,
    gridToWorld: (gx: number, gy: number) => ({
      x: gx - half,
      z: gy - half,
    }),
    sync: (
      grid: CellState[][],
      ownerColors: Map<OwnerId, { territory: string; trail: string }>
    ) => {
      let trailCount = 0;

      for (let y = 0; y < gridSize; y += 1) {
        const row = grid[y];
        for (let x = 0; x < gridSize; x += 1) {
          const cell = row[x];
          const idx = y * gridSize + x;

          if (cell.ownerId !== 0) {
            const entry = ownerColors.get(cell.ownerId);
            tileMesh.setColorAt(
              idx,
              entry ? getColor(entry.territory) : NEUTRAL_LIGHT
            );
          } else {
            tileMesh.setColorAt(
              idx,
              (x + y) % 2 === 0 ? NEUTRAL_LIGHT : NEUTRAL_DARK
            );
          }

          if (cell.trailOwnerId !== null) {
            const entry = ownerColors.get(cell.trailOwnerId);
            dummy.position.set(x - half, 0.16, y - half);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            trailMesh.setMatrixAt(trailCount, dummy.matrix);
            trailMesh.setColorAt(
              trailCount,
              entry ? getColor(entry.trail) : NEUTRAL_LIGHT
            );
            trailCount += 1;
          }
        }
      }

      trailMesh.count = trailCount;
      if (tileMesh.instanceColor) {
        tileMesh.instanceColor.needsUpdate = true;
      }
      trailMesh.instanceMatrix.needsUpdate = true;
      if (trailMesh.instanceColor) {
        trailMesh.instanceColor.needsUpdate = true;
      }
    },
    dispose: () => {
      tileGeometry.dispose();
      tileMaterial.dispose();
      trailGeometry.dispose();
      trailMaterial.dispose();
    },
  };
}
