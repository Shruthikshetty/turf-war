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

/** Placeholder for trail-to-territory conversion and flood-fill enclosure capture. */
export function captureTerritory(
  _grid: CellState[][],
  _ownerId: OwnerId,
  _trail: GridPosition[]
): number {
  // TODO: Implement trail conversion and flood-fill capture algorithm.
  return 0;
}
