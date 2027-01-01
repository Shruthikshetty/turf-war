export {
  BOT_NAMES,
  BOT_PERSONALITIES,
  BOT_PERSONALITY_CONFIGS,
  COINS_PER_KILL,
  COINS_PER_WIN,
  DEFAULT_GAME_CONFIG,
  LEVEL_MILESTONE_COIN_BONUS,
  LEVEL_MILESTONE_INTERVAL,
  PLAYER_PALETTES,
  RESPAWN_DELAY_SEC,
  XP_PARTICIPATION,
  XP_PER_CAPTURE_PCT,
  XP_PER_KILL,
  XP_PER_LEVEL,
  XP_PER_WIN,
} from "./config";
export {
  getArenaBoundaryRadiusAt,
  getArenaMaskExtent,
  getArenaOutlinePoints,
  getArenaRadiusAtAngle,
  isInsideArena,
} from "./arenaShape";
export { TerritoryMask, segmentsIntersect } from "./territory";
export { GameEngine, didLocalPlayerWin } from "./engine";
export type {
  HumanPlayerSpec,
  RemotePickupSnapshot,
  RemotePlayerEffect,
  RemotePlayerSnapshot,
} from "./engine";
