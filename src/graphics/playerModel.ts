import { Image as RNImage, Platform } from "react-native";
import * as THREE from "three";
import { Asset } from "expo-asset";
import type { Direction } from "@/types";
import playerHeroAsset from "../../assets/models/cube-player.glb";
import chickenHeroAsset from "../../assets/models/cube-chicken.glb";
import chickenTextureAsset from "../../assets/textures/cube-chicken.jpg";
import { parseGlbGeometry } from "./glbLoader";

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
  setAura: (hex: string | null) => void;
  setSpeedBoost: (level: 0 | 1 | 2) => void;
  setFrozen: (frozen: boolean) => void;
  triggerPop: (strength?: number) => void;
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

export interface CreatePlayerModelOptions {
  /** Whether to show the procedural fallback cube while the GLB loads (default: true). */
  showFallback?: boolean;
  /** Called once the GLB model has finished loading into the scene (or failed). */
  onLoaded?: () => void;
}

/**
 * Loads a GLB model asynchronously and optionally swaps it in over a lightweight
 * procedural fallback cube so the character renders immediately.
 */
export function createPlayerModel(
  initialColor: string,
  modelAsset: number = playerHeroAsset,
  textureAsset?: number,
  options: CreatePlayerModelOptions = {}
): PlayerModelHandle {
  const { showFallback = true, onLoaded } = options;
  const root = new THREE.Group();
  const fallback = createFallbackAvatar(initialColor);
  if (showFallback) {
    root.add(fallback.group);
  }

  // Ground aura ring for active power-ups / frozen feedback
  const auraGeo = new THREE.RingGeometry(0.66, 0.92, 28);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.position.y = 0.08;
  auraRing.visible = false;
  root.add(auraRing);

  // Subtle ice tint cube when frozen
  const iceGeo = new THREE.BoxGeometry(1.18, 1.18, 1.18);
  const iceMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const iceCube = new THREE.Mesh(iceGeo, iceMat);
  iceCube.position.y = 0.58;
  iceCube.visible = false;
  root.add(iceCube);

  // Subtle glowing speed-boost trail streak behind the player (-Z in local space)
  const streakGeo = new THREE.PlaneGeometry(0.75, 1.5);
  streakGeo.rotateX(-Math.PI / 2);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const speedStreak = new THREE.Mesh(streakGeo, streakMat);
  speedStreak.position.set(0, 0.14, -0.92);
  speedStreak.visible = false;
  root.add(speedStreak);

  let boostLevel: 0 | 1 | 2 = 0;

  let disposed = false;
  let glbScene: THREE.Object3D | null = null;
  let loadedTexture: THREE.Texture | null = null;
  let latestColor = initialColor;
  const tintedBodyMaterials: THREE.MeshStandardMaterial[] = [];
  let currentX = 0;
  let currentZ = 0;
  let currentYaw = DIRECTION_YAW.right;
  let turnLean = 0;
  let popActive = false;
  let popStartTimeSec: number | null = null;
  let popStrength = 0;
  const POP_DURATION = 0.28;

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

  const readUriAsArrayBuffer = async (uri: string): Promise<ArrayBuffer> => {
    try {
      const response = await fetch(uri);
      if (response.ok) {
        return await response.arrayBuffer();
      }
    } catch {
      // Fallback to XMLHttpRequest for file:// URIs on Android Hermes
    }

    return new Promise<ArrayBuffer>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("GET", uri, true);
      xhr.responseType = "arraybuffer";
      xhr.onload = () => {
        if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
          reject(new Error(`HTTP ${xhr.status} reading GLB URI: ${uri}`));
          return;
        }
        if (xhr.response instanceof ArrayBuffer) {
          resolve(xhr.response);
        } else {
          reject(new Error("Empty GLB ArrayBuffer response"));
        }
      };
      xhr.onerror = () => reject(new Error(`Failed to read GLB URI: ${uri}`));
      xhr.send();
    });
  };

  const loadGlb = async () => {
    try {
      const asset = Asset.fromModule(modelAsset);
      if (!asset.downloaded) {
        await asset.downloadAsync();
      }
      if (disposed) {
        return;
      }

      // Prefer asset.uri (HTTP URL in Expo Go dev mode) because Android's
      // fetch/XHR can fail on Expo Go cache file:// URIs containing %2540.
      const candidates = [asset.uri, asset.localUri].filter(
        (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx
      );
      if (candidates.length === 0) {
        return;
      }

      let buffer: ArrayBuffer | null = null;
      let lastError: unknown = null;
      for (let i = 0; i < candidates.length; i += 1) {
        try {
          buffer = await readUriAsArrayBuffer(candidates[i]);
          break;
        } catch (err) {
          lastError = err;
        }
      }

      if (!buffer) {
        throw lastError ?? new Error("Failed to read GLB asset");
      }
      if (disposed) {
        return;
      }

      // Load optional extracted JPEG texture (browser Image on web, expo-gl localUri on native)
      if (textureAsset !== undefined) {
        try {
          const texAsset = Asset.fromModule(textureAsset);
          if (!texAsset.downloaded) {
            await texAsset.downloadAsync();
          }
          if (disposed) {
            return;
          }
          if (Platform.OS === "web") {
            const webUri = texAsset.uri ?? texAsset.localUri;
            if (webUri && typeof Image !== "undefined") {
              const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.crossOrigin = "anonymous";
                el.onload = () => resolve(el);
                el.onerror = () =>
                  reject(new Error(`Failed to decode web character texture: ${webUri}`));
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
              tex.needsUpdate = true;
              loadedTexture = tex;
            }
          } else {
            const localUri = texAsset.localUri;
            if (
              localUri &&
              localUri.startsWith("file://") &&
              !localUri.startsWith("file:///android_res/")
            ) {
              const { width, height } = await new Promise<{
                width: number;
                height: number;
              }>((resolve, reject) => {
                RNImage.getSize(
                  localUri,
                  (w, h) => resolve({ width: w, height: h }),
                  () => {
                    if (texAsset.width && texAsset.height) {
                      resolve({ width: texAsset.width, height: texAsset.height });
                    } else {
                      reject(new Error(`Unable to read texture size: ${localUri}`));
                    }
                  }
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
              tex.needsUpdate = true;
              loadedTexture = tex;
            }
          }
        } catch (texErr) {
          console.warn("[playerModel] Failed to load texture:", texErr);
        }
      }

      if (disposed) {
        loadedTexture?.dispose();
        loadedTexture = null;
        return;
      }

      const model = parseGlbGeometry(buffer, latestColor);
      if (disposed) {
        return;
      }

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
          if (!(mat instanceof THREE.MeshStandardMaterial)) {
            continue;
          }
          if (loadedTexture) {
            // Preserve the exact painted JPEG colors/eyes when textured
            mat.map = loadedTexture;
            mat.color.set(0xffffff);
            mat.roughness = 0.65;
            mat.metalness = 0.04;
            mat.needsUpdate = true;
          } else if (!seenMats.has(mat) && isBodyTintMaterial(mat)) {
            seenMats.add(mat);
            tintedBodyMaterials.push(mat);
            mat.color.set(latestColor);
          }
        }
      });
      if (showFallback) {
        root.remove(fallback.group);
      }
      root.add(model);
      onLoaded?.();
    } catch (error) {
      if (disposed) {
        return;
      }
      console.warn("[playerModel] Failed to load GLB:", error);
      if (!showFallback) {
        root.add(fallback.group);
      }
      onLoaded?.();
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
    let yawDelta = 0;
    if (instant) {
      currentX = worldX;
      currentZ = worldZ;
      currentYaw = targetYaw;
      turnLean = 0;
    } else {
      currentX += (worldX - currentX) * 0.45;
      currentZ += (worldZ - currentZ) * 0.45;
      let diff = targetYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawDelta = diff * 0.3;
      currentYaw += yawDelta;
      const desiredLean = Math.max(-0.28, Math.min(0.28, -yawDelta * 2.2));
      turnLean += (desiredLean - turnLean) * 0.25;
    }

    const bob = Math.abs(Math.sin(timeSec * 10.5)) * 0.11;
    const waddle = Math.sin(timeSec * 10.5) * 0.085;
    root.position.set(currentX, bob, currentZ);
    root.rotation.y = currentYaw;
    root.rotation.z = waddle + turnLean;

    if (boostLevel > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 18);
      speedStreak.visible = true;
      streakMat.color.setHex(boostLevel === 2 ? 0xfacc15 : 0x38bdf8);
      streakMat.opacity = (boostLevel === 2 ? 0.55 : 0.36) * pulse;
      speedStreak.scale.set(
        boostLevel === 2 ? 1.15 : 0.9,
        1,
        boostLevel === 2 ? 1.25 + 0.18 * pulse : 0.95 + 0.12 * pulse,
      );
      auraRing.visible = true;
      auraRing.scale.setScalar(1 + 0.12 * pulse);
    } else if (speedStreak.visible) {
      speedStreak.visible = false;
      auraRing.scale.setScalar(1);
    }

    if (popActive) {
      if (popStartTimeSec === null) {
        popStartTimeSec = timeSec;
      }
      const elapsed = timeSec - popStartTimeSec;
      if (elapsed >= 0 && elapsed < POP_DURATION) {
        const t = elapsed / POP_DURATION;
        const squash = Math.sin(t * Math.PI * 2) * (1 - t) * popStrength;
        root.scale.set(1 + squash * 0.45, Math.max(0.75, 1 - squash * 0.55), 1 + squash * 0.45);
      } else {
        popActive = false;
        popStartTimeSec = null;
        root.scale.set(1, 1, 1);
      }
    } else if (root.scale.x !== 1 || root.scale.y !== 1 || root.scale.z !== 1) {
      root.scale.set(1, 1, 1);
    }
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
    setAura: (hex: string | null) => {
      if (!hex) {
        if (boostLevel === 0) {
          auraRing.visible = false;
        } else {
          auraRing.visible = true;
          auraMat.color.setHex(boostLevel === 2 ? 0xfacc15 : 0x38bdf8);
        }
        return;
      }
      auraRing.visible = true;
      auraMat.color.set(hex);
    },
    setSpeedBoost: (level: 0 | 1 | 2) => {
      boostLevel = level;
    },
    setFrozen: (frozen: boolean) => {
      iceCube.visible = frozen;
    },
    triggerPop: (strength = 0.28) => {
      popStrength = Math.max(0.1, Math.min(0.6, strength));
      popActive = true;
      popStartTimeSec = null;
    },
    dispose: () => {
      disposed = true;
      fallback.dispose();
      auraGeo.dispose();
      auraMat.dispose();
      iceGeo.dispose();
      iceMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      loadedTexture?.dispose();
      loadedTexture = null;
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
  return createPlayerModel(initialColor, chickenHeroAsset, chickenTextureAsset);
}
