import * as THREE from "three";

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  follow: (worldX: number, worldZ: number, instant?: boolean) => void;
  resize: (width: number, height: number) => void;
}

const CAMERA_OFFSET = new THREE.Vector3(0, 23, 14);

/**
 * Angled top-down 3D camera rig that smoothly follows the player
 * while keeping a wide view of the circular arena and active trail.
 */
export function createCameraRig(width: number, height: number): CameraRig {
  const aspect = height > 0 ? width / height : 1;
  const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 140);

  const currentTarget = new THREE.Vector3(0, 0, 0);
  const desiredTarget = new THREE.Vector3(0, 0, 0);

  camera.position.copy(CAMERA_OFFSET);
  camera.lookAt(currentTarget);

  return {
    camera,
    follow: (worldX: number, worldZ: number, instant = false) => {
      desiredTarget.set(worldX, 0, worldZ);
      if (instant) {
        currentTarget.copy(desiredTarget);
      } else {
        currentTarget.lerp(desiredTarget, 0.12);
      }
      camera.position.set(
        currentTarget.x + CAMERA_OFFSET.x,
        CAMERA_OFFSET.y,
        currentTarget.z + CAMERA_OFFSET.z
      );
      camera.lookAt(currentTarget);
    },
    resize: (nextWidth: number, nextHeight: number) => {
      camera.aspect = nextHeight > 0 ? nextWidth / nextHeight : 1;
      camera.updateProjectionMatrix();
    },
  };
}
