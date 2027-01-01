import type { CellState } from "@/types";

export interface GridRenderer {
  sync: (grid: CellState[][]) => void;
  dispose: () => void;
}

/**
 * Placeholder for the InstancedMesh ground/territory/trail renderer.
 * Designed to keep draw calls under 10 for 60 FPS on mid-range devices.
 */
export function createGridRenderer(_gridSize: number): GridRenderer {
  return {
    sync: (_grid: CellState[][]) => {
      // TODO: Batch-update instance colors and heights for owned cells & trails.
    },
    dispose: () => {
      // TODO: Dispose InstancedMesh geometry and material.
    },
  };
}
