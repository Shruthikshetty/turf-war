import type { CellState, Direction, GridPosition, PlayerState } from "@/types";
import { isInBounds } from "./grid";

const OPPOSITE_DIRECTIONS: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/** Prevents instant 180-degree reversal into oneself. */
export function isValidTurn(current: Direction, next: Direction): boolean {
  return OPPOSITE_DIRECTIONS[current] !== next;
}

/** Returns true if the player has stepped outside map boundaries. */
export function isWallCollision(
  position: GridPosition,
  gridSize: number
): boolean {
  return !isInBounds(position, gridSize);
}

/** Checks for trail cuts, self-collision, and head-to-head collisions. */
export function resolveCollisions(
  _grid: CellState[][],
  _players: PlayerState[]
): void {
  // TODO: Implement trail cut, self-collision, and head-to-head rules.
}
