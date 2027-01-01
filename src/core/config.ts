import type { GameConfig, OwnerId } from "@/types";

export const DEFAULT_GAME_CONFIG: GameConfig = {
  gridSize: 80,
  spawnSize: 4,
  botCount: 3,
  tickRateMs: 120,
  neutralColor: "#E8ECF1",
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
  { id: 1, name: "You", color: "#2563EB", trailColor: "#60A5FA" },
  { id: 2, name: "Bot Alpha", color: "#DC2626", trailColor: "#F87171" },
  { id: 3, name: "Bot Beta", color: "#16A34A", trailColor: "#4ADE80" },
  { id: 4, name: "Bot Gamma", color: "#D97706", trailColor: "#FBBF24" },
];
