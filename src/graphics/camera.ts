import type { GridPosition } from "@/types";

export interface CameraRig {
  follow: (target: GridPosition) => void;
  resize: (width: number, height: number) => void;
}

/**
 * Placeholder for the isometric / top-down 3D camera rig.
 */
export function createCameraRig(): CameraRig {
  return {
    follow: (_target: GridPosition) => {
      // TODO: Smoothly lerp camera position toward the local player.
    },
    resize: (_width: number, _height: number) => {
      // TODO: Update camera aspect ratio and projection matrix.
    },
  };
}
