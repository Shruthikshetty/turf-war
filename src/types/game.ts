export type Direction = "up" | "down" | "left" | "right";

/** 0 = neutral, 1 = local player, 2+ = bots */
export type OwnerId = number;

export type GameStatus = "idle" | "playing" | "gameover";

export interface GridPosition {
  x: number;
  y: number;
}

export interface CellState {
  ownerId: OwnerId;
  trailOwnerId: OwnerId | null;
}

export interface PlayerState {
  id: OwnerId;
  name: string;
  color: string;
  trailColor: string;
  isBot: boolean;
  isAlive: boolean;
  position: GridPosition;
  direction: Direction;
  nextDirection: Direction;
  trail: GridPosition[];
  ownedCount: number;
}

export interface LeaderboardEntry {
  id: OwnerId;
  name: string;
  color: string;
  ownedCount: number;
  percentage: number;
  rank: number;
  isLocalPlayer: boolean;
  isAlive: boolean;
}

export interface GameConfig {
  gridSize: number;
  spawnSize: number;
  botCount: number;
  tickRateMs: number;
  neutralColor: string;
  botTurnBackMinTrail: number;
  botTurnBackMaxTrail: number;
}

export interface GameSnapshot {
  status: GameStatus;
  playerPercentage: number;
  playerRank: number;
  leaderboard: LeaderboardEntry[];
}
