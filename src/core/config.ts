import type { GameConfig, OwnerId } from "@/types";

export const COINS_PER_KILL = 10;
export const COINS_PER_WIN = 50;
export const XP_PER_LEVEL = 200;
export const XP_PER_KILL = 25;
export const XP_PER_WIN = 100;
export const XP_PARTICIPATION = 20;
export const XP_PER_CAPTURE_PCT = 2;
export const LEVEL_MILESTONE_INTERVAL = 5;
export const LEVEL_MILESTONE_COIN_BONUS = 100;
export const RESPAWN_DELAY_SEC = 10;

export const DEFAULT_GAME_CONFIG: GameConfig = {
  arenaRadius: 22,
  spawnRadius: 3.2,
  maskSize: 220,
  moveSpeed: 8.6,
  turnSpeed: 6.2,
  trailStep: 0.28,
  botCount: 1,
  matchDurationSec: 180,
  neutralColor: "#231E3E",
  // Legacy fields
  gridSize: 48,
  spawnSize: 4,
  tickRateMs: 16,
  botTurnBackMinTrail: 10,
  botTurnBackMaxTrail: 15,
};

export interface PlayerPalette {
  id: OwnerId;
  name: string;
  color: string;
  trailColor: string;
}

export const PLAYER_PALETTES: readonly PlayerPalette[] = [
  { id: 1, name: "You", color: "#38BDF8", trailColor: "#7DD3FC" },
  { id: 2, name: "Bot Alpha", color: "#F43F5E", trailColor: "#FDA4AF" },
  { id: 3, name: "Bot Beta", color: "#22C55E", trailColor: "#86EFAC" },
  { id: 4, name: "Bot Gamma", color: "#FACC15", trailColor: "#FEF08A" },
];
