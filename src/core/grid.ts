import type { CellState, GridPosition, OwnerId } from "@/types";

/** Creates a flat 2D grid matrix initialized to neutral owner (0). */
export function createGrid(size: number): CellState[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      ownerId: 0,
      trailOwnerId: null,
    }))
  );
}

/** Checks whether a coordinate is inside the grid boundaries. */
export function isInBounds(position: GridPosition, size: number): boolean {
  return (
    position.x >= 0 &&
    position.x < size &&
    position.y >= 0 &&
    position.y < size
  );
}

/** Claims an initial square spawn cluster around the given center cell. */
export function claimSpawnCluster(
  grid: CellState[][],
  center: GridPosition,
  spawnSize: number,
  ownerId: OwnerId
): number {
  const size = grid.length;
  const half = Math.floor(spawnSize / 2);
  let claimed = 0;

  for (let y = center.y - half; y < center.y - half + spawnSize; y += 1) {
    for (let x = center.x - half; x < center.x - half + spawnSize; x += 1) {
      if (isInBounds({ x, y }, size)) {
        grid[y][x].ownerId = ownerId;
        grid[y][x].trailOwnerId = null;
        claimed += 1;
      }
    }
  }

  return claimed;
}

/** Clears all territory and active trails belonging to a player back to neutral (0). */
export function clearPlayerCells(grid: CellState[][], ownerId: OwnerId): void {
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      if (row[x].ownerId === ownerId) {
        row[x].ownerId = 0;
      }
      if (row[x].trailOwnerId === ownerId) {
        row[x].trailOwnerId = null;
      }
    }
  }
}

/**
 * Counts how many grid cells currently belong to the given ownerId.
 */
export function countOwnedCells(grid: CellState[][], ownerId: OwnerId): number {
  let count = 0;
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      if (row[x].ownerId === ownerId) {
        count += 1;
      }
    }
  }
  return count;
}

/**
 * Converts all trail cells to owned territory and uses a border BFS
 * flood-fill to capture every enclosed cell inside the player's loop.
 * Returns the updated total number of owned cells for that player.
 */
export function captureTerritory(
  grid: CellState[][],
  ownerId: OwnerId,
  trail: GridPosition[]
): number {
  const size = grid.length;

  // 1. Convert trail cells into owned territory.
  for (let i = 0; i < trail.length; i += 1) {
    const cell = trail[i];
    if (isInBounds(cell, size)) {
      grid[cell.y][cell.x].ownerId = ownerId;
      grid[cell.y][cell.x].trailOwnerId = null;
    }
  }

  // 2. Flood-fill from all border cells through non-owned cells to mark "outside".
  const visited = new Uint8Array(size * size);
  const queueX = new Int16Array(size * size);
  const queueY = new Int16Array(size * size);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= size || y < 0 || y >= size) {
      return;
    }
    const idx = y * size + x;
    if (visited[idx] === 1 || grid[y][x].ownerId === ownerId) {
      return;
    }
    visited[idx] = 1;
    queueX[tail] = x;
    queueY[tail] = y;
    tail += 1;
  };

  for (let i = 0; i < size; i += 1) {
    tryEnqueue(i, 0);
    tryEnqueue(i, size - 1);
    tryEnqueue(0, i);
    tryEnqueue(size - 1, i);
  }

  while (head < tail) {
    const x = queueX[head];
    const y = queueY[head];
    head += 1;

    tryEnqueue(x + 1, y);
    tryEnqueue(x - 1, y);
    tryEnqueue(x, y + 1);
    tryEnqueue(x, y - 1);
  }

  // 3. Any cell not reached from the border is enclosed — capture it!
  let ownedCount = 0;
  for (let y = 0; y < size; y += 1) {
    const row = grid[y];
    const rowOffset = y * size;
    for (let x = 0; x < size; x += 1) {
      if (row[x].ownerId === ownerId || visited[rowOffset + x] === 0) {
        row[x].ownerId = ownerId;
        if (row[x].trailOwnerId === ownerId) {
          row[x].trailOwnerId = null;
        }
        ownedCount += 1;
      }
    }
  }

  return ownedCount;
}
