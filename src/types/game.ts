export type Direction = "up" | "down" | "left" | "right";

/** 0 = neutral, 1 = local player, 2+ = bots */
export type OwnerId = number;

export type TeamId = 1 | 2;

export type MatchSize = 2 | 4;

export type MatchModifierId = "standard" | "turbo" | "sudden_death" | "giant";

export type PowerUpType = "speed" | "shield" | "freeze" | "double";

export interface PowerUpPickup {
  id: number;
  type: PowerUpType;
  position: Vec2;
  ageSec: number;
  lifetimeSec: number;
}

export interface ActivePowerUp {
  type: PowerUpType;
  remainingSec: number;
  durationSec: number;
}

export type ArenaShape =
  | "circle"
  | "island"
  | "clover"
  | "peanut"
  | "starfish"
  | "waves";

export type BotPersonality =
  | "hunter"
  | "expander"
  | "defender"
  | "opportunist";

export interface BotPersonalityConfig {
  id: BotPersonality;
  expandMinSec: number;
  expandMaxSec: number;
  curveMinSec: number;
  curveMaxSec: number;
  curveTurnRate: number;
  huntRadius: number;
  dangerRadius: number;
  maxTrailPoints: number;
  reactionMinSec: number;
  reactionMaxSec: number;
  mistakeChance: number;
}

export type GameStatus = "idle" | "playing" | "gameover";

export interface Vec2 {
  x: number;
  y: number;
}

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
  teamId?: TeamId;
  botPersonality?: BotPersonality;
  /** World-space position on the circular XZ plane (y maps to Z). */
  position: Vec2;
  /** Current heading angle in radians (0 = +X right, PI/2 = +Z down). */
  angle: number;
  /** Desired heading angle in radians from touch/joystick steering. */
  targetAngle: number;
  /** True while player is outside their own territory drawing a trail. */
  isOutside: boolean;
  /** Continuous polyline trail points in world space (y maps to Z). */
  trail: Vec2[];
  /** Number of territory mask cells owned by this player. */
  ownedCount: number;
  /** Number of opponents eliminated by cutting their trail. */
  kills: number;
  /** Legacy compatibility fields kept for existing exports. */
  direction: Direction;
  nextDirection: Direction;
}

export interface LeaderboardEntry {
  id: OwnerId;
  name: string;
  color: string;
  ownedCount: number;
  percentage: number;
  kills: number;
  rank: number;
  isLocalPlayer: boolean;
  isAlive: boolean;
  teamId?: TeamId;
}

export interface GameConfig {
  /** Radius of the arena in world units. */
  arenaRadius: number;
  /** Playable arena boundary shape (default: "circle"). */
  arenaShape?: ArenaShape;
  /** Optional random seed used for procedural "island" coastline shapes. */
  arenaSeed?: number;
  /** Radius of each player's starting circular base. */
  spawnRadius: number;
  /** Resolution of the continuous territory mask texture (NxN). */
  maskSize: number;
  /** Continuous movement speed in world units per second. */
  moveSpeed: number;
  /** Maximum turning speed in radians per second. */
  turnSpeed: number;
  /** Minimum distance between consecutive trail polyline vertices. */
  trailStep: number;
  /** Number of AI bot opponents (0 = solo sandbox, 1 = 1v1, 3 = 2v2). */
  botCount: number;
  /** Optional player level used to smoothly scale bot reaction speed & aggression. */
  botDifficultyLevel?: number;
  /** Match duration in seconds before round ends (default 180 = 3 min). */
  matchDurationSec: number;
  /** Active match modifier (default "standard"). */
  modifier?: MatchModifierId;
  /** When true, no respawns are allowed during the match. */
  suddenDeath?: boolean;
  /** Enable 3-2-1-GO! pre-match countdown before movement starts. */
  countdownSec?: number;
  neutralColor: string;
  /** Kept for compatibility with existing configs. */
  gridSize: number;
  spawnSize: number;
  tickRateMs: number;
  botTurnBackMinTrail: number;
  botTurnBackMaxTrail: number;
}

export interface GameSnapshot {
  status: GameStatus;
  countdownSec: number;
  timeRemainingSec: number;
  playerPercentage: number;
  playerKills: number;
  playerRank: number;
  respawnInSec: number;
  bonusCoins: number;
  activePowerUps: ActivePowerUp[];
  leaderboard: LeaderboardEntry[];
}

export type GameEvent =
  | {
      type: "capture";
      playerId: OwnerId;
      position: Vec2;
      color: string;
      cellsGained: number;
      percentGained: number;
      isLocal: boolean;
      bonusCoins: number;
      isDouble: boolean;
    }
  | {
      type: "elimination";
      killerId: OwnerId;
      victimId: OwnerId;
      position: Vec2;
      color: string;
      killerIsLocal: boolean;
      victimIsLocal: boolean;
      killStreak: number;
      coinsAwarded: number;
    }
  | {
      type: "respawn";
      playerId: OwnerId;
      position: Vec2;
      color: string;
      isLocal: boolean;
    }
  | {
      type: "powerup_pickup";
      playerId: OwnerId;
      powerUpType: PowerUpType;
      position: Vec2;
      color: string;
      isLocal: boolean;
    }
  | {
      type: "shield_break";
      playerId: OwnerId;
      position: Vec2;
      isLocal: boolean;
    };
