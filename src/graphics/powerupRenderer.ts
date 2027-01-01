import { Asset } from "expo-asset";
import * as THREE from "three";
import { getPowerUpDef, POWERUP_TYPES } from "@/constants";
import type { PowerUpPickup, PowerUpType } from "@/types";
import { parseGlbGeometry } from "./glbLoader";

export interface PowerUpRenderer {
  group: THREE.Group;
  sync: (pickups: readonly PowerUpPickup[], timeSec: number) => void;
  dispose: () => void;
}

interface PickupVisual {
  root: THREE.Group;
  spinner: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  type: PowerUpType;
}

async function readUriAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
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
        reject(new Error(`HTTP ${xhr.status} reading pickup GLB: ${uri}`));
        return;
      }
      if (xhr.response instanceof ArrayBuffer) {
        resolve(xhr.response);
      } else {
        reject(new Error("Empty pickup GLB ArrayBuffer"));
      }
    };
    xhr.onerror = () => reject(new Error(`Failed to read pickup GLB: ${uri}`));
    xhr.send();
  });
}

function createFallbackMesh(type: PowerUpType, colorHex: string): THREE.Mesh {
  const geo =
    type === "speed"
      ? new THREE.OctahedronGeometry(0.55, 0)
      : type === "shield"
        ? new THREE.CylinderGeometry(0.48, 0.42, 0.25, 6)
        : type === "freeze"
          ? new THREE.IcosahedronGeometry(0.52, 0)
          : new THREE.TorusKnotGeometry(0.32, 0.11, 32, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.45,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Renders floating, rotating 3D power-up pickups on the arena floor.
 * Loads the custom GLB pickup models asynchronously over lightweight
 * procedural fallback meshes so pickups appear immediately at 60 FPS.
 */
export function createPowerUpRenderer(): PowerUpRenderer {
  const group = new THREE.Group();
  const ringGeo = new THREE.RingGeometry(0.72, 0.96, 28);
  ringGeo.rotateX(-Math.PI / 2);

  const templates = new Map<PowerUpType, THREE.Group>();
  const visuals = new Map<number, PickupVisual>();
  let disposed = false;

  const loadTemplate = async (type: PowerUpType) => {
    const def = getPowerUpDef(type);
    try {
      const asset = Asset.fromModule(def.modelAsset);
      if (!asset.downloaded) {
        await asset.downloadAsync();
      }
      if (disposed) {
        return;
      }
      const candidates = [asset.uri, asset.localUri].filter(
        (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx,
      );
      let buffer: ArrayBuffer | null = null;
      for (let i = 0; i < candidates.length; i += 1) {
        try {
          buffer = await readUriAsArrayBuffer(candidates[i]);
          break;
        } catch {
          // try next candidate
        }
      }
      if (!buffer || disposed) {
        return;
      }

      const model = parseGlbGeometry(buffer, def.color);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      model.scale.setScalar(1.25 / maxDim);

      const scaledBox = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      model.position.sub(center);

      // Give subtle emissive pop so pickups read clearly against dark floors
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.emissive = new THREE.Color(def.color);
              m.emissiveIntensity = 0.22;
            }
          });
        }
      });

      templates.set(type, model);

      // Hot-swap any active pickup already showing the fallback mesh
      visuals.forEach((vis) => {
        if (vis.type !== type) {
          return;
        }
        while (vis.spinner.children.length > 0) {
          vis.spinner.remove(vis.spinner.children[0]);
        }
        vis.spinner.add(model.clone());
      });
    } catch {
      // Keep procedural fallback mesh cleanly if GLB fails to load
    }
  };

  POWERUP_TYPES.forEach((type) => {
    void loadTemplate(type);
  });

  const createVisual = (pickup: PowerUpPickup): PickupVisual => {
    const def = getPowerUpDef(pickup.type);
    const root = new THREE.Group();
    const spinner = new THREE.Group();
    const template = templates.get(pickup.type);
    if (template) {
      spinner.add(template.clone());
    } else {
      spinner.add(createFallbackMesh(pickup.type, def.color));
    }
    spinner.position.y = 0.9;
    root.add(spinner);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(def.color),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.08;
    root.add(ring);

    root.position.set(pickup.position.x, 0, pickup.position.y);
    group.add(root);

    return { root, spinner, ring, ringMat, type: pickup.type };
  };

  return {
    group,
    sync: (pickups, timeSec) => {
      const aliveIds = new Set<number>();
      for (let i = 0; i < pickups.length; i += 1) {
        const p = pickups[i];
        aliveIds.add(p.id);
        let vis = visuals.get(p.id);
        if (!vis) {
          vis = createVisual(p);
          visuals.set(p.id, vis);
        }

        const bob = Math.sin(timeSec * 3.4 + p.id) * 0.16;
        vis.spinner.position.y = 0.95 + bob;
        vis.spinner.rotation.y = timeSec * 1.8 + p.id;

        const pulse = 1 + Math.sin(timeSec * 5.0 + p.id) * 0.12;
        vis.ring.scale.setScalar(pulse);

        // Blink gently during the last 3 seconds before despawning
        const remaining = p.lifetimeSec - p.ageSec;
        const blink =
          remaining < 3 ? 0.35 + 0.45 * Math.abs(Math.sin(timeSec * 10)) : 0.72;
        vis.ringMat.opacity = blink;
        vis.spinner.visible = remaining >= 3 || Math.sin(timeSec * 16) > -0.35;
      }

      visuals.forEach((vis, id) => {
        if (!aliveIds.has(id)) {
          group.remove(vis.root);
          vis.ringMat.dispose();
          visuals.delete(id);
        }
      });
    },
    dispose: () => {
      disposed = true;
      visuals.forEach((vis) => {
        group.remove(vis.root);
        vis.ringMat.dispose();
      });
      visuals.clear();
      templates.forEach((tpl) => {
        tpl.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            const mats = Array.isArray(child.material)
              ? child.material
              : [child.material];
            mats.forEach((m) => m.dispose());
          }
        });
      });
      templates.clear();
      ringGeo.dispose();
    },
  };
}
