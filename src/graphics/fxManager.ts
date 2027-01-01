import * as THREE from "three";

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  age: number;
  life: number;
  gravity: number;
  baseScale: number;
}

interface PulseRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
}

export interface FxManager {
  group: THREE.Group;
  spawnCaptureBurst: (
    worldX: number,
    worldZ: number,
    hexColor: string,
    intensity?: number
  ) => void;
  spawnEliminationBurst: (
    worldX: number,
    worldZ: number,
    hexColor: string
  ) => void;
  spawnRespawnPulse: (
    worldX: number,
    worldZ: number,
    hexColor: string
  ) => void;
  update: (dtSec: number) => void;
  clear: () => void;
  dispose: () => void;
}

const CONFETTI_ACCENTS = [0xfacc15, 0xffffff, 0x38bdf8, 0xf43f5e, 0x22c55e];
const MAX_ACTIVE_PARTICLES = 36;
const MAX_ACTIVE_RINGS = 8;

/**
 * Lightweight zero-asset 3D FX manager for capture bursts, elimination
 * confetti, and respawn pulse rings. Shares geometries to stay smooth at 60 FPS.
 */
export function createFxManager(): FxManager {
  const group = new THREE.Group();
  const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);

  const particles: BurstParticle[] = [];
  const rings: PulseRing[] = [];
  const materials = new Map<string, THREE.MeshBasicMaterial>();

  const getParticleMaterial = (colorKey: string, colorHex: string | number) => {
    let mat = materials.get(colorKey);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 1,
      });
      materials.set(colorKey, mat);
    }
    return mat;
  };

  const addRing = (
    worldX: number,
    worldZ: number,
    hexColor: string,
    startScale: number,
    endScale: number,
    life: number,
    startOpacity: number
  ) => {
    if (rings.length >= MAX_ACTIVE_RINGS) {
      const oldest = rings.shift();
      if (oldest) {
        group.remove(oldest.mesh);
        oldest.material.dispose();
      }
    }
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: startOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, material);
    mesh.position.set(worldX, 0.14, worldZ);
    mesh.scale.setScalar(startScale);
    group.add(mesh);
    rings.push({
      mesh,
      material,
      age: 0,
      life,
      startScale,
      endScale,
      startOpacity,
    });
  };

  const spawnCaptureBurst = (
    worldX: number,
    worldZ: number,
    hexColor: string,
    intensity = 1
  ) => {
    const clamped = Math.max(0.5, Math.min(1.6, intensity));
    addRing(
      worldX,
      worldZ,
      hexColor,
      0.5,
      2.2 + clamped * 1.9,
      0.4 + clamped * 0.1,
      0.66
    );

    const desiredCount = Math.round(3 + clamped * 3.5);
    const available = Math.max(0, MAX_ACTIVE_PARTICLES - particles.length);
    const count = Math.min(desiredCount, available);
    const baseMat = getParticleMaterial(`cap:${hexColor}`, hexColor);
    const accentMat = getParticleMaterial("accent:#FFFFFF", 0xffffff);

    for (let i = 0; i < count; i += 1) {
      const mat = i % 3 === 0 ? accentMat : baseMat;
      const mesh = new THREE.Mesh(particleGeo, mat);
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = (2.0 + Math.random() * 3.0) * (0.8 + clamped * 0.25);
      const baseScale = 0.6 + Math.random() * 0.4;
      mesh.position.set(worldX, 0.32, worldZ);
      mesh.scale.setScalar(baseScale);
      group.add(mesh);

      particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 2.9 + Math.random() * 2.8,
        vz: Math.sin(angle) * speed,
        rotX: (Math.random() - 0.5) * 9,
        rotY: (Math.random() - 0.5) * 9,
        age: 0,
        life: 0.36 + Math.random() * 0.18,
        gravity: 11.5,
        baseScale,
      });
    }
  };

  const spawnEliminationBurst = (
    worldX: number,
    worldZ: number,
    hexColor: string
  ) => {
    addRing(worldX, worldZ, hexColor, 0.45, 4.8, 0.48, 0.85);
    addRing(worldX, worldZ, "#FFFFFF", 0.3, 3.2, 0.34, 0.7);

    const available = Math.max(0, MAX_ACTIVE_PARTICLES - particles.length);
    const count = Math.min(12, available);
    for (let i = 0; i < count; i += 1) {
      const useAccent = i % 2 === 0;
      const colorVal = useAccent
        ? CONFETTI_ACCENTS[i % CONFETTI_ACCENTS.length]
        : hexColor;
      const key = `elim:${String(colorVal)}`;
      const mat = getParticleMaterial(key, colorVal);
      const mesh = new THREE.Mesh(particleGeo, mat);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 6.4;
      const baseScale = 0.75 + Math.random() * 0.85;
      mesh.position.set(worldX, 0.48, worldZ);
      mesh.scale.setScalar(baseScale);
      group.add(mesh);

      particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 4.5 + Math.random() * 5.2,
        vz: Math.sin(angle) * speed,
        rotX: (Math.random() - 0.5) * 16,
        rotY: (Math.random() - 0.5) * 16,
        age: 0,
        life: 0.55 + Math.random() * 0.35,
        gravity: 12.8,
        baseScale,
      });
    }
  };

  const spawnRespawnPulse = (
    worldX: number,
    worldZ: number,
    hexColor: string
  ) => {
    addRing(worldX, worldZ, hexColor, 2.8, 0.55, 0.42, 0.65);
    addRing(worldX, worldZ, "#FFFFFF", 0.4, 2.4, 0.4, 0.55);
  };

  const update = (dtSec: number) => {
    const dt = Math.min(Math.max(dtSec, 0), 0.05);

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        group.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotX * dt;
      p.mesh.rotation.y += p.rotY * dt;
      const scale = p.baseScale * (1 - t * t);
      p.mesh.scale.setScalar(Math.max(0.01, scale));
    }

    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        group.remove(r.mesh);
        r.material.dispose();
        rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const scale = r.startScale + (r.endScale - r.startScale) * easeOut;
      r.mesh.scale.setScalar(scale);
      r.material.opacity = r.startOpacity * (1 - t);
    }
  };

  const clear = () => {
    for (let i = 0; i < particles.length; i += 1) {
      group.remove(particles[i].mesh);
    }
    particles.length = 0;
    for (let i = 0; i < rings.length; i += 1) {
      group.remove(rings[i].mesh);
      rings[i].material.dispose();
    }
    rings.length = 0;
  };

  const dispose = () => {
    clear();
    particleGeo.dispose();
    ringGeo.dispose();
    materials.forEach((mat) => mat.dispose());
    materials.clear();
  };

  return {
    group,
    spawnCaptureBurst,
    spawnEliminationBurst,
    spawnRespawnPulse,
    update,
    clear,
    dispose,
  };
}
