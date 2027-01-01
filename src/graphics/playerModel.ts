import * as THREE from "three";
import { Asset } from "expo-asset";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Direction } from "@/types";
import playerHeroAsset from "../../assets/models/cube-player.glb";
import chickenHeroAsset from "../../assets/models/cube-chicken.glb";

export interface PlayerModelHandle {
  group: THREE.Group;
  setPoseAngle: (
    worldX: number,
    worldZ: number,
    angleRad: number,
    timeSec: number,
    instant?: boolean
  ) => void;
  setPose: (
    worldX: number,
    worldZ: number,
    direction: Direction,
    timeSec: number,
    instant?: boolean
  ) => void;
  setColor: (hex: string) => void;
  dispose: () => void;
}

const DIRECTION_YAW: Record<Direction, number> = {
  down: 0,
  right: Math.PI / 2,
  up: Math.PI,
  left: -Math.PI / 2,
};

function createFallbackAvatar(hexColor: string): {
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.35,
    metalness: 0.1,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMaterial);
  body.position.y = 0.52;
  group.add(body);

  const eyeGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.2, 0.58, 0.48);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.2, 0.58, 0.48);
  group.add(leftEye, rightEye);

  const crownGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.18, 6);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.4,
  });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = 1.08;
  group.add(crown);

  return {
    group,
    bodyMaterial,
    dispose: () => {
      bodyGeo.dispose();
      bodyMaterial.dispose();
      eyeGeo.dispose();
      eyeMat.dispose();
      crownGeo.dispose();
      crownMat.dispose();
    },
  };
}

/**
 * Loads a GLB model asynchronously and swaps it in over a lightweight
 * procedural fallback cube so the character renders immediately.
 */
export function createPlayerModel(
  initialColor: string,
  modelAsset: number = playerHeroAsset
): PlayerModelHandle {
  const root = new THREE.Group();
  const fallback = createFallbackAvatar(initialColor);
  root.add(fallback.group);

  let disposed = false;
  let glbScene: THREE.Object3D | null = null;
  let latestColor = initialColor;
  const tintedBodyMaterials: THREE.MeshStandardMaterial[] = [];
  let currentX = 0;
  let currentZ = 0;
  let currentYaw = DIRECTION_YAW.right;

  const isBodyTintMaterial = (mat: THREE.Material): mat is THREE.MeshStandardMaterial => {
    if (!(mat instanceof THREE.MeshStandardMaterial)) {
      return false;
    }
    const { r, g, b } = mat.color;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const saturation = maxC > 0 ? (maxC - minC) / maxC : 0;
    // Skip very dark colors (eyes/pupils) and desaturated/white materials
    if (maxC < 0.25 || saturation < 0.2) {
      return false;
    }
    // Preserve warm yellow/gold/orange decorations (crowns/beaks/crests)
    const isWarmAccent = r > 0.7 && g > 0.45 && b < 0.35;
    if (isWarmAccent) {
      return false;
    }
    return true;
  };

  const loadGlb = async () => {
    try {
      const asset = Asset.fromModule(modelAsset);
      if (!asset.downloaded) {
        await asset.downloadAsync();
      }
      const uri = asset.localUri ?? asset.uri;
      if (!uri || disposed) {
        return;
      }

      const response = await fetch(uri);
      const buffer = await response.arrayBuffer();
      if (disposed) {
        return;
      }

      const loader = new GLTFLoader();
      loader.parse(
        buffer,
        "",
        (gltf) => {
          if (disposed) {
            return;
          }
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = 1.15 / maxDim;
          model.scale.setScalar(scale);

          // Recompute bounds after scaling so model rests cleanly on y = 0.05
          const scaledBox = new THREE.Box3().setFromObject(model);
          const center = new THREE.Vector3();
          scaledBox.getCenter(center);
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= scaledBox.min.y - 0.05;

          glbScene = model;
          tintedBodyMaterials.length = 0;
          const seenMats = new Set<THREE.Material>();
          model.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) {
              return;
            }
            const mats = Array.isArray(child.material)
              ? child.material
              : [child.material];
            for (let i = 0; i < mats.length; i += 1) {
              const mat = mats[i];
              if (!seenMats.has(mat) && isBodyTintMaterial(mat)) {
                seenMats.add(mat);
                tintedBodyMaterials.push(mat);
                mat.color.set(latestColor);
              }
            }
          });
          root.remove(fallback.group);
          root.add(model);
        },
        () => {
          // Keep procedural fallback avatar if GLB parsing fails
        }
      );
    } catch {
      // Keep procedural fallback avatar if asset fetch fails
    }
  };

  void loadGlb();

  const applyPose = (
    worldX: number,
    worldZ: number,
    targetYaw: number,
    timeSec: number,
    instant = false
  ) => {
    if (instant) {
      currentX = worldX;
      currentZ = worldZ;
      currentYaw = targetYaw;
    } else {
      currentX += (worldX - currentX) * 0.45;
      currentZ += (worldZ - currentZ) * 0.45;
      let diff = targetYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYaw += diff * 0.3;
    }

    const bob = Math.abs(Math.sin(timeSec * 9)) * 0.08;
    root.position.set(currentX, bob, currentZ);
    root.rotation.y = currentYaw;
  };

  return {
    group: root,
    setPoseAngle: (worldX, worldZ, angleRad, timeSec, instant = false) => {
      // angleRad: 0 = +X, PI/2 = +Z. Model forward is +Z (yaw = 0).
      const targetYaw = Math.PI / 2 - angleRad;
      applyPose(worldX, worldZ, targetYaw, timeSec, instant);
    },
    setPose: (worldX, worldZ, direction, timeSec, instant = false) => {
      applyPose(worldX, worldZ, DIRECTION_YAW[direction], timeSec, instant);
    },
    setColor: (hex: string) => {
      if (latestColor === hex) {
        return;
      }
      latestColor = hex;
      fallback.bodyMaterial.color.set(hex);
      for (let i = 0; i < tintedBodyMaterials.length; i += 1) {
        tintedBodyMaterials[i].color.set(hex);
      }
    },
    dispose: () => {
      disposed = true;
      fallback.dispose();
      if (glbScene) {
        glbScene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            const mat = child.material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose());
            } else {
              mat.dispose();
            }
          }
        });
      }
    },
  };
}

/**
 * Creates the AI bot avatar loaded from `assets/models/cube-chicken.glb`.
 */
export function createBotModel(initialColor: string): PlayerModelHandle {
  return createPlayerModel(initialColor, chickenHeroAsset);
}
