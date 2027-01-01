import type { ArenaShape, Vec2 } from "@/types";

/**
 * Deterministic pseudo-random phase offset from a numeric seed.
 */
function seededPhase(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * Math.PI * 2;
}

/**
 * Returns the distance from (0, 0) to the arena boundary along `angle` (radians).
 * Every non-circle shape uses smooth organic harmonic curves (no straight edges).
 */
export function getArenaRadiusAtAngle(
  angle: number,
  baseRadius: number,
  shape: ArenaShape = "circle",
  seed = 1,
): number {
  switch (shape) {
    case "island": {
      // Dramatic freeform organic coastline — unique every match
      const p1 = seededPhase(seed, 1);
      const p2 = seededPhase(seed, 2);
      const p3 = seededPhase(seed, 3);
      const p4 = seededPhase(seed, 4);
      const wave =
        0.92 +
        0.15 * Math.sin(3 * angle + p1) +
        0.1 * Math.cos(5 * angle + p2) +
        0.07 * Math.sin(2 * angle + p3) +
        0.045 * Math.cos(7 * angle + p4);
      return baseRadius * Math.max(0.62, Math.min(1.16, wave));
    }
    case "clover": {
      // Smooth 3-lobe organic clover island with rounded bays
      const wave = 0.88 + 0.18 * Math.cos(3 * angle) + 0.04 * Math.sin(6 * angle);
      return baseRadius * wave;
    }
    case "peanut": {
      // Curved figure-8 / twin-cove island with a fun center chokepoint
      const wave = 0.86 + 0.24 * Math.cos(2 * angle) + 0.03 * Math.cos(4 * angle);
      return baseRadius * wave;
    }
    case "starfish": {
      // Flowing 5-arm coral reef / starfish island (curved peninsulas)
      const wave = 0.86 + 0.19 * Math.cos(5 * angle) + 0.03 * Math.cos(10 * angle);
      return baseRadius * wave;
    }
    case "waves": {
      // Dramatic 4-bay sweeping crown coastline
      const wave =
        0.9 +
        0.15 * Math.cos(4 * angle) +
        0.07 * Math.sin(2 * angle) +
        0.035 * Math.cos(8 * angle);
      return baseRadius * wave;
    }
    case "circle":
    default:
      return baseRadius;
  }
}

export function getArenaBoundaryRadiusAt(
  x: number,
  y: number,
  baseRadius: number,
  shape: ArenaShape = "circle",
  seed = 1,
): number {
  if (shape === "circle") {
    return baseRadius;
  }
  return getArenaRadiusAtAngle(Math.atan2(y, x), baseRadius, shape, seed);
}

export function isInsideArena(
  x: number,
  y: number,
  baseRadius: number,
  shape: ArenaShape = "circle",
  seed = 1,
): boolean {
  const maxR = getArenaBoundaryRadiusAt(x, y, baseRadius, shape, seed);
  return x * x + y * y <= maxR * maxR;
}

/**
 * Returns a half-extent (world units) guaranteed to contain the entire arena shape.
 * Matches `baseRadius` for circular arenas and tightly bounds protruding lobes otherwise.
 */
export function getArenaMaskExtent(
  baseRadius: number,
  shape: ArenaShape = "circle",
  seed = 1,
): number {
  if (shape === "circle") {
    return baseRadius;
  }
  const samples = 180;
  let maxR = baseRadius;
  for (let i = 0; i < samples; i += 1) {
    const angle = (i / samples) * Math.PI * 2;
    const r = getArenaRadiusAtAngle(angle, baseRadius, shape, seed);
    if (r > maxR) {
      maxR = r;
    }
  }
  return maxR * 1.02;
}

export function getArenaOutlinePoints(
  baseRadius: number,
  shape: ArenaShape = "circle",
  segments = 160,
  seed = 1,
): Vec2[] {
  const count = Math.max(128, segments);
  const pts: Vec2[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const r = getArenaRadiusAtAngle(angle, baseRadius, shape, seed);
    pts.push({
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
    });
  }
  return pts;
}
