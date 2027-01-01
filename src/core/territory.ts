import type { ArenaShape, OwnerId, Vec2 } from "@/types";
import {
  getArenaBoundaryRadiusAt,
  getArenaMaskExtent,
  isInsideArena,
} from "./arenaShape";

/**
 * High-resolution continuous territory mask for a circular arena.
 * Stores ownerId per mask pixel and supports fast loop-closing capture.
 */
export class TerritoryMask {
  public readonly size: number;
  public readonly arenaRadius: number;
  public readonly maskExtent: number;
  public readonly arenaShape: ArenaShape;
  public readonly arenaSeed: number;
  /** 0 = neutral, 1+ = player ownerId */
  public readonly owners: Uint8Array;
  /** 1 if pixel lies inside the playable circle, 0 if outside */
  public readonly insideArena: Uint8Array;
  /** 1 if pixel is on the outer ring border of the playable circle */
  private readonly isBorderCell: Uint8Array;
  /** Total number of playable pixels inside the circle */
  public readonly totalArenaCells: number;
  /** Incremented whenever owners[] changes so the GPU texture re-uploads */
  public version = 1;

  // Reusable scratch buffers for zero-GC loop capture flood-fills
  private readonly wallMask: Uint8Array;
  private readonly compId: Int32Array;
  private readonly queue: Int32Array;

  constructor(
    size: number,
    arenaRadius: number,
    arenaShape: ArenaShape = "circle",
    arenaSeed = 1,
  ) {
    this.size = size;
    this.arenaRadius = arenaRadius;
    this.arenaShape = arenaShape;
    this.arenaSeed = arenaSeed;
    this.maskExtent = getArenaMaskExtent(arenaRadius, arenaShape, arenaSeed);
    const total = size * size;
    this.owners = new Uint8Array(total);
    this.insideArena = new Uint8Array(total);
    this.isBorderCell = new Uint8Array(total);
    this.wallMask = new Uint8Array(total);
    this.compId = new Int32Array(total);
    this.queue = new Int32Array(total);

    let count = 0;

    for (let gy = 0; gy < size; gy += 1) {
      const wy = this.maskToWorldCoord(gy);
      for (let gx = 0; gx < size; gx += 1) {
        const wx = this.maskToWorldCoord(gx);
        const idx = gy * size + gx;
        if (isInsideArena(wx, wy, arenaRadius, arenaShape, arenaSeed)) {
          this.insideArena[idx] = 1;
          count += 1;
        }
      }
    }

    // Mark playable cells that touch the outside of the circle as border cells
    for (let gy = 0; gy < size; gy += 1) {
      for (let gx = 0; gx < size; gx += 1) {
        const idx = gy * size + gx;
        if (!this.insideArena[idx]) {
          continue;
        }
        if (
          gx === 0 ||
          gy === 0 ||
          gx === size - 1 ||
          gy === size - 1 ||
          !this.insideArena[idx - 1] ||
          !this.insideArena[idx + 1] ||
          !this.insideArena[idx - size] ||
          !this.insideArena[idx + size]
        ) {
          this.isBorderCell[idx] = 1;
        }
      }
    }

    this.totalArenaCells = count;
  }

  public clear(): void {
    this.owners.fill(0);
    this.version += 1;
  }

  public maskToWorldCoord(gridCoord: number): number {
    return ((gridCoord + 0.5) / this.size - 0.5) * 2 * this.maskExtent;
  }

  public worldToMaskX(wx: number): number {
    return Math.max(
      0,
      Math.min(
        this.size - 1,
        Math.floor((wx / (2 * this.maskExtent) + 0.5) * this.size),
      ),
    );
  }

  public worldToMaskY(wy: number): number {
    return Math.max(
      0,
      Math.min(
        this.size - 1,
        Math.floor((wy / (2 * this.maskExtent) + 0.5) * this.size),
      ),
    );
  }

  public getOwnerAt(wx: number, wy: number): OwnerId {
    if (
      !isInsideArena(wx, wy, this.arenaRadius, this.arenaShape, this.arenaSeed)
    ) {
      return 0;
    }
    const gx = this.worldToMaskX(wx);
    const gy = this.worldToMaskY(wy);
    return this.owners[gy * this.size + gx];
  }

  public claimCircle(
    cx: number,
    cy: number,
    radius: number,
    ownerId: OwnerId,
  ): number {
    const rSq = radius * radius;
    const minX = this.worldToMaskX(cx - radius);
    const maxX = this.worldToMaskX(cx + radius);
    const minY = this.worldToMaskY(cy - radius);
    const maxY = this.worldToMaskY(cy + radius);

    for (let gy = minY; gy <= maxY; gy += 1) {
      const wy = this.maskToWorldCoord(gy);
      const dy = wy - cy;
      for (let gx = minX; gx <= maxX; gx += 1) {
        const idx = gy * this.size + gx;
        if (!this.insideArena[idx]) {
          continue;
        }
        const wx = this.maskToWorldCoord(gx);
        const dx = wx - cx;
        if (dx * dx + dy * dy <= rSq) {
          this.owners[idx] = ownerId;
        }
      }
    }

    this.version += 1;
    return this.countOwned(ownerId);
  }

  public clearOwner(ownerId: OwnerId): void {
    const len = this.owners.length;
    for (let i = 0; i < len; i += 1) {
      if (this.owners[i] === ownerId) {
        this.owners[i] = 0;
      }
    }
    this.version += 1;
  }

  public countOwned(ownerId: OwnerId): number {
    let count = 0;
    const len = this.owners.length;
    for (let i = 0; i < len; i += 1) {
      if (this.owners[i] === ownerId) {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Draws a thick Bresenham/stamp segment onto a target Uint8Array mask.
   */
  private rasterizeSegment(
    target: Uint8Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
  ): void {
    const size = this.size;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));

    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const cx = Math.round(x0 + dx * t);
      const cy = Math.round(y0 + dy * t);

      for (let oy = -thickness; oy <= thickness; oy += 1) {
        const py = cy + oy;
        if (py < 0 || py >= size) {
          continue;
        }
        for (let ox = -thickness; ox <= thickness; ox += 1) {
          if (ox * ox + oy * oy > thickness * thickness + 0.5) {
            continue;
          }
          const px = cx + ox;
          if (px < 0 || px >= size) {
            continue;
          }
          const idx = py * size + px;
          if (this.insideArena[idx]) {
            target[idx] = 1;
          }
        }
      }
    }
  }

  /**
   * Territory capture when a player's trail reconnects to their (or a teammate's) territory.
   * Marks existing friendly territory + trail as walls, finds all connected regions inside
   * the circular arena, keeps the largest exterior region open, and fills the trail
   * plus every enclosed region with `ownerId`.
   */
  public captureLoop(
    ownerId: OwnerId,
    trail: Vec2[],
    friendlyIds?: readonly OwnerId[],
  ): number {
    if (trail.length === 0) {
      return this.countOwned(ownerId);
    }

    const size = this.size;
    const total = size * size;
    const wall = this.wallMask;
    const comp = this.compId;
    const queue = this.queue;
    const isFriendly = (id: OwnerId): boolean => {
      if (id === ownerId) {
        return true;
      }
      if (!friendlyIds) {
        return false;
      }
      for (let f = 0; f < friendlyIds.length; f += 1) {
        if (friendlyIds[f] === id) {
          return true;
        }
      }
      return false;
    };

    wall.fill(0);
    comp.fill(-1);

    // 1. Existing friendly team territory acts as a barrier
    for (let i = 0; i < total; i += 1) {
      const o = this.owners[i];
      if (o !== 0 && isFriendly(o)) {
        wall[i] = 1;
      }
    }

    // 2. Rasterize the continuous trail with thickness 2 so curves and wall-hugs never leak
    const trailThickness = 2;
    let prevX = this.worldToMaskX(trail[0].x);
    let prevY = this.worldToMaskY(trail[0].y);
    for (let i = 1; i < trail.length; i += 1) {
      const nextX = this.worldToMaskX(trail[i].x);
      const nextY = this.worldToMaskY(trail[i].y);
      this.rasterizeSegment(wall, prevX, prevY, nextX, nextY, trailThickness);
      prevX = nextX;
      prevY = nextY;

      // If this trail vertex hugs the outer wall, seal the tiny gap to the arena rim
      const pt = trail[i];
      const dist = Math.hypot(pt.x, pt.y);
      const localR = getArenaBoundaryRadiusAt(
        pt.x,
        pt.y,
        this.arenaRadius,
        this.arenaShape,
        this.arenaSeed,
      );
      if (dist >= localR - 1.35 && dist > 0.001) {
        const edgeX = this.worldToMaskX((pt.x / dist) * (localR - 0.05));
        const edgeY = this.worldToMaskY((pt.y / dist) * (localR - 0.05));
        this.rasterizeSegment(wall, nextX, nextY, edgeX, edgeY, 2);
      }
    }

    // 3. Connected-component flood fill of all non-wall arena pixels
    const compSizes: number[] = [];
    const compTouchesBorder: boolean[] = [];

    for (let i = 0; i < total; i += 1) {
      if (!this.insideArena[i] || wall[i] === 1 || comp[i] !== -1) {
        continue;
      }

      const id = compSizes.length;
      let head = 0;
      let tail = 0;
      let touchesBorder = false;

      queue[tail] = i;
      tail += 1;
      comp[i] = id;

      while (head < tail) {
        const curr = queue[head];
        head += 1;

        if (this.isBorderCell[curr]) {
          touchesBorder = true;
        }

        const gx = curr % size;
        const gy = (curr - gx) / size;

        if (gx > 0) {
          const n = curr - 1;
          if (this.insideArena[n] && wall[n] === 0 && comp[n] === -1) {
            comp[n] = id;
            queue[tail] = n;
            tail += 1;
          }
        }
        if (gx < size - 1) {
          const n = curr + 1;
          if (this.insideArena[n] && wall[n] === 0 && comp[n] === -1) {
            comp[n] = id;
            queue[tail] = n;
            tail += 1;
          }
        }
        if (gy > 0) {
          const n = curr - size;
          if (this.insideArena[n] && wall[n] === 0 && comp[n] === -1) {
            comp[n] = id;
            queue[tail] = n;
            tail += 1;
          }
        }
        if (gy < size - 1) {
          const n = curr + size;
          if (this.insideArena[n] && wall[n] === 0 && comp[n] === -1) {
            comp[n] = id;
            queue[tail] = n;
            tail += 1;
          }
        }
      }

      compSizes.push(tail);
      compTouchesBorder.push(touchesBorder);
    }

    // 4. Determine the exterior component:
    // Prefer the largest region touching the arena border; if none touch the border,
    // pick the single largest remaining region (inside-out capture).
    let exteriorCompId = -1;
    let maxBorderSize = -1;
    let maxAnySize = -1;
    let maxAnyId = -1;

    for (let id = 0; id < compSizes.length; id += 1) {
      if (compSizes[id] > maxAnySize) {
        maxAnySize = compSizes[id];
        maxAnyId = id;
      }
      if (compTouchesBorder[id] && compSizes[id] > maxBorderSize) {
        maxBorderSize = compSizes[id];
        exteriorCompId = id;
      }
    }

    if (exteriorCompId === -1) {
      exteriorCompId = maxAnyId;
    }

    // 5. Claim trail pixels and every enclosed component (keeping teammate cells attributed to them)
    let ownedCount = 0;
    let teamOwnedCount = 0;
    for (let i = 0; i < total; i += 1) {
      if (!this.insideArena[i]) {
        continue;
      }
      const existing = this.owners[i];
      if (wall[i] === 1 || (comp[i] !== -1 && comp[i] !== exteriorCompId)) {
        if (existing === 0 || !isFriendly(existing)) {
          this.owners[i] = ownerId;
        }
      }
      const updated = this.owners[i];
      if (updated === ownerId) {
        ownedCount += 1;
        teamOwnedCount += 1;
      } else if (updated !== 0 && isFriendly(updated)) {
        teamOwnedCount += 1;
      }
    }

    // 6. Auto-fill tiny leftover slivers when team reaches nearly 100% captured for a clean instant win
    if (
      this.totalArenaCells > 0 &&
      teamOwnedCount / this.totalArenaCells >= 0.99
    ) {
      ownedCount = 0;
      for (let i = 0; i < total; i += 1) {
        if (!this.insideArena[i]) {
          continue;
        }
        const existing = this.owners[i];
        if (existing === 0 || !isFriendly(existing)) {
          this.owners[i] = ownerId;
        }
        if (this.owners[i] === ownerId) {
          ownedCount += 1;
        }
      }
    }

    this.version += 1;
    return ownedCount;
  }
}

/**
 * Checks whether line segment AB properly intersects line segment CD.
 */
export function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const ccw = (p1: Vec2, p2: Vec2, p3: Vec2) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);

  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}
