import type {
  BotPersonality,
  BotPersonalityConfig,
  GameConfig,
  OwnerId,
} from "@/types";

export const COINS_PER_KILL = 10;
export const COINS_PER_WIN = 50;
export const HUGE_CAPTURE_PCT = 8;
export const MASSIVE_CAPTURE_PCT = 15;
export const HUGE_CAPTURE_BONUS_COINS = 15;
export const MASSIVE_CAPTURE_BONUS_COINS = 30;
export const STREAK_WINDOW_SEC = 10;
export const XP_PER_LEVEL = 200;
export const XP_PER_KILL = 25;
export const XP_PER_WIN = 100;
export const XP_PARTICIPATION = 20;
export const XP_PER_CAPTURE_PCT = 2;
export const LEVEL_MILESTONE_INTERVAL = 5;
export const LEVEL_MILESTONE_COIN_BONUS = 100;
export const RESPAWN_DELAY_SEC = 10;

// In-match power-up tuning
export const POWERUP_MAX_ACTIVE = 2;
export const POWERUP_FIRST_SPAWN_SEC = 4;
export const POWERUP_SPAWN_INTERVAL_SEC = 8.5;
export const POWERUP_LIFETIME_SEC = 18;
export const POWERUP_PICKUP_RADIUS = 1.45;
export const POWERUP_SPEED_MULT = 1.5;
export const POWERUP_DURATIONS = {
  speed: 6.0,
  shield: 6.5,
  freeze: 4.5,
  double: 7.0,
} as const;

// Movement & rim-boost tuning
export const PLAYER_MOVE_SPEED = 7.0; // Base player/bot movement speed
export const PLAYER_TURN_SPEED = 6.2; // Turning responsiveness (rad/sec)
export const RIM_BOOST_STAGE1_SEC = 5; // Wall-hug seconds for stage 1 boost
export const RIM_BOOST_STAGE1_MULT = 1.2; // Stage 1 wall-hug speed multiplier
export const RIM_BOOST_STAGE2_SEC = 10; // Wall-hug seconds for stage 2 boost
export const RIM_BOOST_STAGE2_MULT = 1.5; // Stage 2 wall-hug speed multiplier

// Audio volume tuning (0.0 = mute, 1.0 = full volume)
export const LOBBY_MUSIC_VOLUME = 0.28; // Background music volume in lobby/menus
export const GAMEPLAY_MUSIC_VOLUME = 0.15; // Background music volume during match
export const SFX_VOLUME = 1.0; // In-match sound effects volume

export const DEFAULT_GAME_CONFIG: GameConfig = {
  arenaRadius: 22,
  spawnRadius: 3.2,
  maskSize: 220,
  moveSpeed: PLAYER_MOVE_SPEED,
  turnSpeed: PLAYER_TURN_SPEED,
  trailStep: 0.28,
  botCount: 3,
  botDifficultyLevel: 1,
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

export const BOT_PERSONALITIES: readonly BotPersonality[] = [
  "hunter",
  "expander",
  "defender",
  "opportunist",
];

export const BOT_PERSONALITY_CONFIGS: Record<
  BotPersonality,
  BotPersonalityConfig
> = {
  hunter: {
    id: "hunter",
    expandMinSec: 1.2,
    expandMaxSec: 1.9,
    curveMinSec: 0.7,
    curveMaxSec: 1.2,
    curveTurnRate: 1.9,
    huntRadius: 11.5,
    dangerRadius: 3.4,
    maxTrailPoints: 58,
    reactionMinSec: 0.08,
    reactionMaxSec: 0.16,
    mistakeChance: 0.06,
  },
  expander: {
    id: "expander",
    expandMinSec: 1.9,
    expandMaxSec: 3.1,
    curveMinSec: 1.1,
    curveMaxSec: 1.9,
    curveTurnRate: 1.45,
    huntRadius: 4.5,
    dangerRadius: 5.2,
    maxTrailPoints: 72,
    reactionMinSec: 0.11,
    reactionMaxSec: 0.21,
    mistakeChance: 0.08,
  },
  defender: {
    id: "defender",
    expandMinSec: 0.9,
    expandMaxSec: 1.5,
    curveMinSec: 0.85,
    curveMaxSec: 1.35,
    curveTurnRate: 2.0,
    huntRadius: 7.0,
    dangerRadius: 6.4,
    maxTrailPoints: 36,
    reactionMinSec: 0.09,
    reactionMaxSec: 0.18,
    mistakeChance: 0.05,
  },
  opportunist: {
    id: "opportunist",
    expandMinSec: 1.4,
    expandMaxSec: 2.3,
    curveMinSec: 0.85,
    curveMaxSec: 1.45,
    curveTurnRate: 1.75,
    huntRadius: 9.0,
    dangerRadius: 4.8,
    maxTrailPoints: 50,
    reactionMinSec: 0.1,
    reactionMaxSec: 0.2,
    mistakeChance: 0.1,
  },
};

export const BOT_NAMES = [
  "Ally",
  "Blaze",
  "Viper",
  "Dash",
  "Echo",
  "Nova",
] as const;

export const PLAYER_PALETTES: readonly PlayerPalette[] = [
  { id: 1, name: "You", color: "#38BDF8", trailColor: "#7DD3FC" },
  { id: 2, name: "Bot Alpha", color: "#F43F5E", trailColor: "#FDA4AF" },
  { id: 3, name: "Bot Beta", color: "#22C55E", trailColor: "#86EFAC" },
  { id: 4, name: "Bot Gamma", color: "#FACC15", trailColor: "#FEF08A" },
];
