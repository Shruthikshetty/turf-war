import * as THREE from "three";

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  follow: (
    worldX: number,
    worldZ: number,
    instant?: boolean,
    dtSec?: number
  ) => void;
  shake: (intensity: number, durationSec?: number) => void;
  resize: (width: number, height: number) => void;
}

const CAMERA_OFFSET = new THREE.Vector3(0, 32, 18);

/**
 * Angled top-down 3D camera rig that smoothly follows the player
 * while keeping a wide view of the circular arena and active trail.
 */
export function createCameraRig(width: number, height: number): CameraRig {
  const aspect = height > 0 ? width / height : 1;
  const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 180);

  const currentTarget = new THREE.Vector3(0, 0, 0);
  const desiredTarget = new THREE.Vector3(0, 0, 0);
  let shakeIntensity = 0;
  let shakeTimeLeft = 0;
  let shakeDuration = 0.25;

  camera.position.copy(CAMERA_OFFSET);
  camera.lookAt(currentTarget);

  return {
    camera,
    shake: (intensity: number, durationSec = 0.25) => {
      shakeIntensity = Math.max(shakeIntensity, intensity);
      shakeDuration = Math.max(0.05, durationSec);
      shakeTimeLeft = Math.max(shakeTimeLeft, durationSec);
    },
    follow: (worldX: number, worldZ: number, instant = false, dtSec = 1 / 60) => {
      desiredTarget.set(worldX, 0, worldZ);
      if (instant) {
        currentTarget.copy(desiredTarget);
        shakeIntensity = 0;
        shakeTimeLeft = 0;
      } else {
        currentTarget.lerp(desiredTarget, 0.12);
      }

      let offsetX = 0;
      let offsetY = 0;
      let offsetZ = 0;
      if (shakeTimeLeft > 0) {
        const decay = shakeTimeLeft / shakeDuration;
        const amp = shakeIntensity * decay;
        offsetX = (Math.random() - 0.5) * 2 * amp;
        offsetY = (Math.random() - 0.5) * 1.2 * amp;
        offsetZ = (Math.random() - 0.5) * 2 * amp;
        shakeTimeLeft = Math.max(0, shakeTimeLeft - Math.max(0, dtSec));
        if (shakeTimeLeft <= 0) {
          shakeIntensity = 0;
        }
      }

      camera.position.set(
        currentTarget.x + CAMERA_OFFSET.x + offsetX,
        CAMERA_OFFSET.y + offsetY,
        currentTarget.z + CAMERA_OFFSET.z + offsetZ
      );
      camera.lookAt(currentTarget);
    },
    resize: (nextWidth: number, nextHeight: number) => {
      camera.aspect = nextHeight > 0 ? nextWidth / nextHeight : 1;
      camera.updateProjectionMatrix();
    },
  };
}
