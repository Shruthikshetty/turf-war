import type {
  ActivePowerUp,
  ArenaShape,
  Direction,
  GameConfig,
  GameEvent,
  GameSnapshot,
  GameStatus,
  LeaderboardEntry,
  OwnerId,
  PlayerState,
  PowerUpPickup,
  PowerUpType,
  TeamId,
  Vec2,
} from "@/types";
import { getArenaBoundaryRadiusAt, getArenaRadiusAtAngle } from "./arenaShape";
import {
  computeBotTargetAngle,
  createBotBrain,
  pickRandomPersonality,
  type BotBrain,
} from "./botAi";
import {
  BOT_NAMES,
  COINS_PER_KILL,
  DEFAULT_GAME_CONFIG,
  HUGE_CAPTURE_BONUS_COINS,
  HUGE_CAPTURE_PCT,
  MASSIVE_CAPTURE_BONUS_COINS,
  MASSIVE_CAPTURE_PCT,
  PLAYER_PALETTES,
  POWERUP_DURATIONS,
  POWERUP_FIRST_SPAWN_SEC,
  POWERUP_LIFETIME_SEC,
  POWERUP_MAX_ACTIVE,
  POWERUP_PICKUP_RADIUS,
  POWERUP_SPAWN_INTERVAL_SEC,
  POWERUP_SPEED_MULT,
  RESPAWN_DELAY_SEC,
  RIM_BOOST_STAGE1_MULT,
  RIM_BOOST_STAGE1_SEC,
  RIM_BOOST_STAGE2_MULT,
  RIM_BOOST_STAGE2_SEC,
  STREAK_WINDOW_SEC,
} from "./config";
import { segmentsIntersect, TerritoryMask } from "./territory";

const TRAIL_CUT_RADIUS = 0.35;
const TRAIL_CUT_RADIUS_SQ = TRAIL_CUT_RADIUS * TRAIL_CUT_RADIUS;

function pointToSegmentDistSq(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.000001) {
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    return dx * dx + dy * dy;
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq),
  );
  const cx = a.x + t * abx;
  const cy = a.y + t * aby;
  const dx = p.x - cx;
  const dy = p.y - cy;
  return dx * dx + dy * dy;
}

const DIRECTION_ANGLES: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

export interface PlayerCustomization {
  name?: string;
  color?: string;
  trailColor?: string;
}

export interface HumanPlayerSpec {
  id: OwnerId;
  name: string;
  color: string;
  trailColor?: string;
  isBot?: boolean;
}

export interface RemotePlayerEffect {
  type: PowerUpType;
  remainingSec: number;
}

export interface RemotePickupSnapshot {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  ageSec: number;
  lifetimeSec: number;
}

export interface RemotePlayerSnapshot {
  id: OwnerId;
  x: number;
  y: number;
  angle: number;
  isOutside: boolean;
  isAlive: boolean;
  ownedCount: number;
  kills?: number;
  trail?: Vec2[];
  effects?: RemotePlayerEffect[];
  frozenSec?: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Deterministic Mulberry32 PRNG so all peers with the same arenaSeed generate identical spawns. */
function createSeededRandom(seed: number): () => number {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes whether the local player won the match.
 * Uses combined team territory when teams exist, and individual rank otherwise.
 */
export function didLocalPlayerWin(snapshot: GameSnapshot): boolean {
  const localEntry = snapshot.leaderboard.find((e) => e.isLocalPlayer);
  if (!localEntry) {
    return false;
  }
  if (localEntry.teamId === undefined) {
    return snapshot.playerRank === 1 && localEntry.isAlive;
  }

  const teamTotals = new Map<TeamId, number>();
  let localTeamAlive = false;
  let otherTeamAlive = false;
  for (let i = 0; i < snapshot.leaderboard.length; i += 1) {
    const entry = snapshot.leaderboard[i];
    if (entry.teamId === undefined) {
      continue;
    }
    teamTotals.set(
      entry.teamId,
      (teamTotals.get(entry.teamId) ?? 0) + entry.ownedCount,
    );
    if (entry.isAlive) {
      if (entry.teamId === localEntry.teamId) {
        localTeamAlive = true;
      } else {
        otherTeamAlive = true;
      }
    }
  }

  if (!localTeamAlive && otherTeamAlive) {
    return false;
  }

  const localTotal = teamTotals.get(localEntry.teamId) ?? 0;
  for (const [teamId, total] of teamTotals.entries()) {
    if (teamId !== localEntry.teamId && total >= localTotal) {
      return false;
    }
  }
  return true;
}

function generateSpawnPoints(
  count: number,
  arenaRadius: number,
  spawnRadius: number,
  arenaShape: ArenaShape = "circle",
  arenaSeed = 1,
): Vec2[] {
  const rand = createSeededRandom(arenaSeed);
  const safeCount = Math.max(1, count);
  const baseAngle = rand() * Math.PI * 2;
  const angleStep = (Math.PI * 2) / safeCount;
  const points: Vec2[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const jitterAngle = (rand() - 0.5) * angleStep * 0.24;
    const angle = baseAngle + i * angleStep + jitterAngle;
    const shapeMaxR = getArenaRadiusAtAngle(
      angle,
      arenaRadius,
      arenaShape,
      arenaSeed,
    );
    const targetR = Math.min(
      shapeMaxR - spawnRadius - 2.2,
      Math.max(spawnRadius * 2.8, shapeMaxR * 0.56),
    );
    const jitterRadius = (rand() - 0.5) * 1.8;
    const radius = Math.max(
      spawnRadius + 2.0,
      Math.min(shapeMaxR - spawnRadius - 1.8, targetR + jitterRadius),
    );
    points.push({
      x: round2(Math.cos(angle) * radius),
      y: round2(Math.sin(angle) * radius),
    });
  }

  // Shuffle deterministically so player 1 doesn't always take the same slot
  for (let i = points.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = points[i];
    points[i] = points[j];
    points[j] = tmp;
  }

  return points;
}

/** Canonical rounded/sampled polygon so host and clients rasterize identical geometry. */
function canonicalizeTrail(trail: Vec2[], maxPoints = 110): Vec2[] {
  if (trail.length <= maxPoints) {
    return trail.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  }
  const out: Vec2[] = [];
  const step = (trail.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    const p = trail[Math.round(i * step)];
    out.push({ x: round2(p.x), y: round2(p.y) });
  }
  return out;
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function angleToDirection(angle: number): Direction {
  const a = normalizeAngle(angle);
  if (a >= -Math.PI / 4 && a < Math.PI / 4) return "right";
  if (a >= Math.PI / 4 && a < (3 * Math.PI) / 4) return "down";
  if (a >= (-3 * Math.PI) / 4 && a < -Math.PI / 4) return "up";
  return "left";
}

/**
 * Headless, continuous territory capture game engine on a circular arena.
 * Zero React dependencies — driven directly by requestAnimationFrame delta time.
 */
export class GameEngine {
  public readonly config: GameConfig;
  public readonly mask: TerritoryMask;
  public players: PlayerState[] = [];
  public status: GameStatus = "idle";
  public timeRemainingSec = 180;
  public countdownSec = 0;
  public gridDirty = true;
  public localPlayerId: OwnerId = 1;
  public pickups: PowerUpPickup[] = [];
  public onCapture?: (playerId: OwnerId, trail: Vec2[]) => void;

  private localCustomization: PlayerCustomization = {};
  private humanRoster: HumanPlayerSpec[] | null = null;
  private lastMaskVersion = 0;
  private lastDisplayedSecond = -1;
  private lastDisplayedCountdown = -1;
  private botBrains = new Map<OwnerId, BotBrain>();
  private wallHugTime = new Map<OwnerId, number>();
  private respawnTimers = new Map<OwnerId, number>();
  private spawnPoints = new Map<OwnerId, Vec2>();
  private pendingEvents: GameEvent[] = [];
  private killStreaks = new Map<OwnerId, { count: number; lastTime: number }>();
  private activeEffects = new Map<OwnerId, Map<PowerUpType, number>>();
  private frozenUntil = new Map<OwnerId, number>();
  private nextPickupId = 1;
  private pickupSpawnTimer = POWERUP_FIRST_SPAWN_SEC;
  private bonusCoins = 0;
  private elapsedSec = 0;

  public hasActiveEffect(playerId: OwnerId, type: PowerUpType): boolean {
    return (this.activeEffects.get(playerId)?.get(type) ?? 0) > 0;
  }

  public isPlayerFrozen(playerId: OwnerId): boolean {
    return (this.frozenUntil.get(playerId) ?? 0) > this.elapsedSec;
  }

  public getFrozenRemainingSec(playerId: OwnerId): number {
    const remaining = (this.frozenUntil.get(playerId) ?? 0) - this.elapsedSec;
    return remaining > 0 ? round2(remaining) : 0;
  }

  public getPlayerEffects(playerId: OwnerId): RemotePlayerEffect[] {
    const map = this.activeEffects.get(playerId);
    if (!map || map.size === 0) {
      return [];
    }
    const out: RemotePlayerEffect[] = [];
    map.forEach((remainingSec, type) => {
      if (remainingSec > 0) {
        out.push({ type, remainingSec: round2(remainingSec) });
      }
    });
    return out;
  }

  public getSpeedBoostLevel(playerId: OwnerId): 0 | 1 | 2 {
    if (this.hasActiveEffect(playerId, "speed")) {
      return 2;
    }
    const hug = this.wallHugTime.get(playerId) ?? 0;
    if (hug >= RIM_BOOST_STAGE2_SEC) {
      return 2;
    }
    if (hug >= RIM_BOOST_STAGE1_SEC) {
      return 1;
    }
    return 0;
  }

  public consumeEvents(): GameEvent[] {
    if (this.pendingEvents.length === 0) {
      return [];
    }
    const out = this.pendingEvents;
    this.pendingEvents = [];
    return out;
  }

  constructor(
    config: Partial<GameConfig> = {},
    localCustomization: PlayerCustomization = {},
    options: {
      humanPlayers?: HumanPlayerSpec[];
      localPlayerId?: OwnerId;
    } = {},
  ) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.mask = new TerritoryMask(
      this.config.maskSize,
      this.config.arenaRadius,
      this.config.arenaShape ?? "circle",
      this.config.arenaSeed ?? 1,
    );
    this.localCustomization = localCustomization;
    this.humanRoster = options.humanPlayers ?? null;
    this.localPlayerId = options.localPlayerId ?? 1;
    this.reset();
  }

  public setLocalCustomization(customization: PlayerCustomization): void {
    this.localCustomization = customization;
    const local = this.players.find((p) => !p.isBot);
    if (local) {
      if (customization.name) {
        local.name = customization.name;
      }
      if (customization.color) {
        local.color = customization.color;
        local.trailColor = customization.trailColor ?? customization.color;
      }
    }
    this.ensureDistinctBotColors();
    this.gridDirty = true;
  }

  private ensureDistinctBotColors(): void {
    const local = this.players.find((p) => !p.isBot);
    const team1Color = local?.color ?? PLAYER_PALETTES[0].color;
    const team1TrailColor = local?.trailColor ?? team1Color;

    const enemyPalette =
      PLAYER_PALETTES.find(
        (pal) => pal.color.toUpperCase() !== team1Color.toUpperCase(),
      ) ?? PLAYER_PALETTES[1];

    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (!p.isBot) {
        continue;
      }
      if (p.teamId === 1) {
        p.color = team1Color;
        p.trailColor = team1TrailColor;
      } else {
        p.color = enemyPalette.color;
        p.trailColor = enemyPalette.trailColor;
      }
    }
  }

  public reset(): void {
    const { spawnRadius, botCount } = this.config;
    this.mask.clear();
    this.players = [];
    this.botBrains.clear();
    this.wallHugTime.clear();
    this.respawnTimers.clear();
    this.spawnPoints.clear();
    this.pendingEvents = [];
    this.killStreaks.clear();
    this.activeEffects.clear();
    this.frozenUntil.clear();
    this.pickups = [];
    this.nextPickupId = 1;
    this.pickupSpawnTimer = POWERUP_FIRST_SPAWN_SEC;
    this.bonusCoins = 0;
    this.elapsedSec = 0;
    this.status = "playing";
    this.countdownSec = this.config.countdownSec ?? 0;
    this.lastDisplayedCountdown = Math.ceil(this.countdownSec);
    this.timeRemainingSec = this.config.matchDurationSec;
    this.lastDisplayedSecond = Math.ceil(this.timeRemainingSec);

    const totalSlots = this.humanRoster?.length
      ? this.humanRoster.length
      : Math.min(1 + botCount, PLAYER_PALETTES.length);
    const spawnPoints = generateSpawnPoints(
      totalSlots,
      this.config.arenaRadius,
      spawnRadius,
      this.config.arenaShape ?? "circle",
      this.config.arenaSeed ?? 1,
    );

    if (this.humanRoster && this.humanRoster.length > 0) {
      const usedColors = new Set<string>();
      for (let i = 0; i < this.humanRoster.length; i += 1) {
        const spec = this.humanRoster[i];
        const fallback = PLAYER_PALETTES[i % PLAYER_PALETTES.length];
        const spawn = spawnPoints[i % spawnPoints.length];
        this.spawnPoints.set(spec.id, { x: spawn.x, y: spawn.y });
        const ownedCount = this.mask.claimCircle(
          spawn.x,
          spawn.y,
          spawnRadius,
          spec.id,
        );
        const startAngle = Math.atan2(-spawn.y, -spawn.x);

        let chosenColor = spec.color || fallback.color;
        if (usedColors.has(chosenColor.toUpperCase())) {
          const nextPalette =
            PLAYER_PALETTES.find(
              (pal) => !usedColors.has(pal.color.toUpperCase()),
            ) ?? fallback;
          chosenColor = nextPalette.color;
        }
        usedColors.add(chosenColor.toUpperCase());

        this.players.push({
          id: spec.id,
          name: spec.name || fallback.name,
          color: chosenColor,
          trailColor:
            spec.trailColor &&
            spec.trailColor.toUpperCase() === chosenColor.toUpperCase()
              ? spec.trailColor
              : chosenColor,
          isBot: Boolean(spec.isBot),
          isAlive: true,
          position: { x: spawn.x, y: spawn.y },
          angle: startAngle,
          targetAngle: startAngle,
          isOutside: false,
          trail: [],
          ownedCount,
          kills: 0,
          direction: angleToDirection(startAngle),
          nextDirection: angleToDirection(startAngle),
        });

        if (spec.isBot) {
          this.botBrains.set(
            spec.id,
            createBotBrain(spawn, startAngle, pickRandomPersonality()),
          );
        }
      }

      this.lastMaskVersion = this.mask.version;
      this.gridDirty = true;
      return;
    }

    const totalPlayers = Math.min(1 + botCount, PLAYER_PALETTES.length);
    const isTeamMode = totalPlayers >= 4;
    const enemyNames = BOT_NAMES.slice(1);

    // Always use exactly 2 team colors on the map (You + Ally vs Enemies)
    const team1Color =
      this.localCustomization.color ?? PLAYER_PALETTES[0].color;
    const team1TrailColor =
      this.localCustomization.trailColor ??
      this.localCustomization.color ??
      PLAYER_PALETTES[0].trailColor;
    const enemyPalette =
      PLAYER_PALETTES.find(
        (pal) => pal.color.toUpperCase() !== team1Color.toUpperCase(),
      ) ?? PLAYER_PALETTES[1];

    for (let i = 0; i < totalPlayers; i += 1) {
      const palette = PLAYER_PALETTES[i];
      const spawn = spawnPoints[i];
      this.spawnPoints.set(palette.id, { x: spawn.x, y: spawn.y });
      const ownedCount = this.mask.claimCircle(
        spawn.x,
        spawn.y,
        spawnRadius,
        palette.id,
      );

      const isLocal = i === 0;
      const isAllyBot = isTeamMode && i === 1;
      const teamId: TeamId = isLocal || isAllyBot ? 1 : 2;
      const startAngle = Math.atan2(-spawn.y, -spawn.x);

      const color = teamId === 1 ? team1Color : enemyPalette.color;
      const trailColor =
        teamId === 1 ? team1TrailColor : enemyPalette.trailColor;
      const botName = isAllyBot
        ? BOT_NAMES[0]
        : enemyNames[(i - 1) % enemyNames.length];
      const name =
        isLocal && this.localCustomization.name
          ? this.localCustomization.name
          : isLocal
            ? palette.name
            : botName;
      const botPersonality = isLocal ? undefined : pickRandomPersonality();

      this.players.push({
        id: palette.id,
        name,
        color,
        trailColor,
        isBot: !isLocal,
        isAlive: true,
        teamId,
        botPersonality,
        position: { x: spawn.x, y: spawn.y },
        angle: startAngle,
        targetAngle: startAngle,
        isOutside: false,
        trail: [],
        ownedCount,
        kills: 0,
        direction: angleToDirection(startAngle),
        nextDirection: angleToDirection(startAngle),
      });

      if (!isLocal && botPersonality) {
        this.botBrains.set(
          palette.id,
          createBotBrain(spawn, startAngle, botPersonality),
        );
      }
    }

    this.ensureDistinctBotColors();
    this.lastMaskVersion = this.mask.version;
    this.gridDirty = true;
  }

  public getLocalPlayer(): PlayerState | undefined {
    return (
      this.players.find((p) => p.id === this.localPlayerId) ??
      this.players.find((p) => !p.isBot)
    );
  }

  private getFriendlyIds(player: PlayerState): OwnerId[] {
    if (player.teamId === undefined) {
      return [player.id];
    }
    const ids: OwnerId[] = [];
    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (p.teamId === player.teamId) {
        ids.push(p.id);
      }
    }
    return ids;
  }

  private isFriendlyOwner(player: PlayerState, ownerId: OwnerId): boolean {
    if (ownerId === 0) {
      return false;
    }
    if (ownerId === player.id) {
      return true;
    }
    if (player.teamId === undefined) {
      return false;
    }
    const owner = this.players.find((p) => p.id === ownerId);
    return owner !== undefined && owner.teamId === player.teamId;
  }

  /**
   * Applies an authoritative capture polygon received from the multiplayer host.
   */
  public applyRemoteCapture(playerId: OwnerId, points: Vec2[]): boolean {
    if (points.length === 0) {
      return false;
    }
    const player = this.players.find((p) => p.id === playerId);
    const beforeCells = player?.ownedCount ?? 0;
    const friendlyIds = player ? this.getFriendlyIds(player) : [playerId];
    this.mask.captureLoop(playerId, points, friendlyIds);
    this.refreshOwnedCounts();
    this.lastMaskVersion = this.mask.version;
    this.gridDirty = true;

    if (player) {
      const cellsGained = Math.max(0, player.ownedCount - beforeCells);
      const percentGained =
        this.mask.totalArenaCells > 0
          ? (cellsGained / this.mask.totalArenaCells) * 100
          : 0;
      const lastPoint = points[points.length - 1];
      this.pendingEvents.push({
        type: "capture",
        playerId: player.id,
        position: { x: lastPoint.x, y: lastPoint.y },
        color: player.color,
        cellsGained,
        percentGained,
        isLocal: player.id === this.localPlayerId,
        bonusCoins: 0,
        isDouble: false,
      });
    }
    return true;
  }

  /**
   * Applies a compact authoritative state snapshot on multiplayer clients.
   */
  public applyRemoteState(
    timeRemainingSec: number,
    status: GameStatus,
    remotePlayers: RemotePlayerSnapshot[],
    remotePickups?: RemotePickupSnapshot[],
  ): boolean {
    const prevSecond = Math.ceil(this.timeRemainingSec);
    const nextSecond = Math.ceil(timeRemainingSec);
    let dirty = prevSecond !== nextSecond || status !== this.status;

    this.timeRemainingSec = timeRemainingSec;
    this.status = status;

    if (remotePickups !== undefined) {
      this.pickups = remotePickups.map((pk) => ({
        id: pk.id,
        type: pk.type,
        position: { x: pk.x, y: pk.y },
        ageSec: pk.ageSec,
        lifetimeSec: pk.lifetimeSec,
      }));
    }

    const killGainers: PlayerState[] = [];
    const eliminated: { player: PlayerState; position: Vec2 }[] = [];
    const respawned: PlayerState[] = [];

    for (let i = 0; i < remotePlayers.length; i += 1) {
      const rp = remotePlayers[i];
      const player = this.players.find((p) => p.id === rp.id);
      if (!player) {
        continue;
      }
      const wasAlive = player.isAlive;
      const prevKills = player.kills;
      const prevPos: Vec2 = { x: player.position.x, y: player.position.y };

      if (
        player.ownedCount !== rp.ownedCount ||
        player.isAlive !== rp.isAlive ||
        (rp.kills !== undefined && player.kills !== rp.kills)
      ) {
        dirty = true;
      }
      player.position.x = rp.x;
      player.position.y = rp.y;
      player.angle = rp.angle;
      player.targetAngle = rp.angle;
      player.direction = angleToDirection(rp.angle);
      player.isOutside = rp.isOutside;
      player.isAlive = rp.isAlive;
      player.ownedCount = rp.ownedCount;
      if (rp.kills !== undefined) {
        if (rp.kills > prevKills) {
          killGainers.push(player);
        }
        player.kills = rp.kills;
      }
      if (rp.isOutside && rp.trail) {
        player.trail = rp.trail;
      } else if (!rp.isOutside) {
        player.trail = [];
      }

      if (rp.effects !== undefined) {
        const prevMap = this.activeEffects.get(player.id);
        const prevShieldRemaining = prevMap?.get("shield") ?? 0;
        const nextMap = new Map<PowerUpType, number>();

        for (let e = 0; e < rp.effects.length; e += 1) {
          const eff = rp.effects[e];
          if (eff.remainingSec <= 0) {
            continue;
          }
          nextMap.set(eff.type, eff.remainingSec);
          const prevRem = prevMap?.get(eff.type) ?? 0;
          if (prevRem <= 0) {
            this.pendingEvents.push({
              type: "powerup_pickup",
              playerId: player.id,
              powerUpType: eff.type,
              position: { x: rp.x, y: rp.y },
              color: player.color,
              isLocal: player.id === this.localPlayerId,
            });
            if (player.id === this.localPlayerId) {
              dirty = true;
            }
          } else if (
            player.id === this.localPlayerId &&
            Math.ceil(prevRem) !== Math.ceil(eff.remainingSec)
          ) {
            dirty = true;
          }
        }

        // Distinguish a shield shattering (lost early while alive) from natural expiry
        if (
          wasAlive &&
          rp.isAlive &&
          prevShieldRemaining > 1.2 &&
          !nextMap.has("shield")
        ) {
          this.pendingEvents.push({
            type: "shield_break",
            playerId: player.id,
            position: { x: rp.x, y: rp.y },
            isLocal: player.id === this.localPlayerId,
          });
          if (player.id === this.localPlayerId) {
            dirty = true;
          }
        }

        if (nextMap.size > 0) {
          this.activeEffects.set(player.id, nextMap);
        } else if (prevMap && prevMap.size > 0) {
          this.activeEffects.delete(player.id);
          if (player.id === this.localPlayerId) {
            dirty = true;
          }
        }
      }

      if (rp.frozenSec !== undefined) {
        if (rp.frozenSec > 0) {
          this.frozenUntil.set(player.id, this.elapsedSec + rp.frozenSec);
        } else {
          this.frozenUntil.delete(player.id);
        }
      }

      if (wasAlive && !rp.isAlive) {
        eliminated.push({ player, position: prevPos });
      } else if (!wasAlive && rp.isAlive) {
        respawned.push(player);
      }
    }

    for (let i = 0; i < eliminated.length; i += 1) {
      const { player: victim, position } = eliminated[i];
      const killer =
        killGainers.find((k) => k.id !== victim.id) ?? killGainers[0] ?? null;
      this.pendingEvents.push({
        type: "elimination",
        killerId: killer?.id ?? 0,
        victimId: victim.id,
        position,
        color: victim.color,
        killerIsLocal: killer?.id === this.localPlayerId,
        victimIsLocal: victim.id === this.localPlayerId,
        killStreak: 1,
        coinsAwarded: COINS_PER_KILL,
      });
    }

    for (let i = 0; i < respawned.length; i += 1) {
      const player = respawned[i];
      this.pendingEvents.push({
        type: "respawn",
        playerId: player.id,
        position: { x: player.position.x, y: player.position.y },
        color: player.color,
        isLocal: player.id === this.localPlayerId,
      });
    }

    return dirty;
  }

  /**
   * Smooth 360-degree steering in radians (0 = +X right, PI/2 = +Z down).
   */
  public setTargetAngle(playerId: OwnerId, angleRad: number): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive) {
      return;
    }
    player.targetAngle = normalizeAngle(angleRad);
    player.nextDirection = angleToDirection(player.targetAngle);
  }

  /**
   * Optional 4-way helper mapped onto targetAngle.
   */
  public setDirection(playerId: OwnerId, direction: Direction): void {
    this.setTargetAngle(playerId, DIRECTION_ANGLES[direction]);
  }

  /**
   * Advances continuous simulation by `dtSec` seconds.
   * Returns true if territory ownership or alive status changed (HUD should refresh).
   */
  public update(dtSec: number): boolean {
    if (this.status !== "playing") {
      return false;
    }

    const dt = Math.min(Math.max(dtSec, 0), 0.05);
    const { arenaRadius, moveSpeed, turnSpeed, trailStep } = this.config;
    const arenaShape = this.config.arenaShape ?? "circle";
    let snapshotDirty = false;

    // Pre-match 3-2-1-GO! countdown before players begin moving
    if (this.countdownSec > 0) {
      this.countdownSec = Math.max(0, this.countdownSec - dt);
      const nextCountdown = Math.ceil(this.countdownSec);
      if (nextCountdown !== this.lastDisplayedCountdown) {
        this.lastDisplayedCountdown = nextCountdown;
        snapshotDirty = true;
      }
      return snapshotDirty;
    }

    // Match countdown
    this.elapsedSec += dt;
    this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
    const wholeSecond = Math.ceil(this.timeRemainingSec);
    if (wholeSecond !== this.lastDisplayedSecond) {
      this.lastDisplayedSecond = wholeSecond;
      snapshotDirty = true;
    }

    if (this.timeRemainingSec <= 0) {
      this.status = "gameover";
      return true;
    }

    // Tick active power-up durations
    if (this.activeEffects.size > 0) {
      for (const [playerId, map] of Array.from(this.activeEffects.entries())) {
        for (const [type, remaining] of Array.from(map.entries())) {
          const nextRem = remaining - dt;
          if (nextRem <= 0) {
            map.delete(type);
            if (playerId === this.localPlayerId) {
              snapshotDirty = true;
            }
          } else {
            map.set(type, nextRem);
            if (
              playerId === this.localPlayerId &&
              Math.ceil(nextRem) !== Math.ceil(remaining)
            ) {
              snapshotDirty = true;
            }
          }
        }
        if (map.size === 0) {
          this.activeEffects.delete(playerId);
        }
      }
    }

    // Spawn & age power-up pickups on the arena floor
    this.updatePickups(dt, arenaRadius, arenaShape);

    // Tick respawn timers for eliminated players
    if (this.respawnTimers.size > 0) {
      for (const [playerId, remaining] of Array.from(
        this.respawnTimers.entries(),
      )) {
        const nextRemaining = remaining - dt;
        if (nextRemaining <= 0) {
          this.respawnTimers.delete(playerId);
          const deadPlayer = this.players.find((p) => p.id === playerId);
          if (deadPlayer && !deadPlayer.isAlive) {
            this.respawnPlayer(deadPlayer);
            snapshotDirty = true;
          }
        } else {
          if (Math.ceil(nextRemaining) !== Math.ceil(remaining)) {
            snapshotDirty = true;
          }
          this.respawnTimers.set(playerId, nextRemaining);
        }
      }
    }

    for (let i = 0; i < this.players.length; i += 1) {
      const player = this.players[i];
      if (!player.isAlive) {
        continue;
      }

      if (this.isPlayerFrozen(player.id)) {
        continue;
      }

      const localBoundaryR = getArenaBoundaryRadiusAt(
        player.position.x,
        player.position.y,
        arenaRadius,
        arenaShape,
        this.config.arenaSeed ?? 1,
      );
      const maxRadius = localBoundaryR - 0.55;

      if (player.isBot) {
        this.updateBotSteering(player, dt, maxRadius);
      }

      // 1. Smoothly steer current heading toward targetAngle
      const angleDiff = normalizeAngle(player.targetAngle - player.angle);
      const maxTurn = turnSpeed * dt;
      if (Math.abs(angleDiff) <= maxTurn) {
        player.angle = player.targetAngle;
      } else {
        player.angle = normalizeAngle(
          player.angle + Math.sign(angleDiff) * maxTurn,
        );
      }
      player.direction = angleToDirection(player.angle);

      // 2. Compute smooth outward boundary normal & detect rim hugging
      const prevPos: Vec2 = { x: player.position.x, y: player.position.y };
      const prevDist = Math.hypot(prevPos.x, prevPos.y);
      const posAngle = prevDist > 0.001 ? Math.atan2(prevPos.y, prevPos.x) : 0;
      const eps = 0.06;
      const rMinus = getArenaRadiusAtAngle(
        posAngle - eps,
        arenaRadius,
        arenaShape,
        this.config.arenaSeed ?? 1,
      );
      const rPlus = getArenaRadiusAtAngle(
        posAngle + eps,
        arenaRadius,
        arenaShape,
        this.config.arenaSeed ?? 1,
      );
      const dr = (rPlus - rMinus) / (2 * eps);
      const tRawX =
        dr * Math.cos(posAngle) - localBoundaryR * Math.sin(posAngle);
      const tRawY =
        dr * Math.sin(posAngle) + localBoundaryR * Math.cos(posAngle);
      const tLen = Math.hypot(tRawX, tRawY) || 1;
      const tx = tRawX / tLen;
      const ty = tRawY / tLen;
      // Outward unit normal perpendicular to the tangent
      let nx = ty;
      let ny = -tx;
      if (nx * Math.cos(posAngle) + ny * Math.sin(posAngle) < 0) {
        nx = -nx;
        ny = -ny;
      }

      const targetOutward =
        nx * Math.cos(player.targetAngle) + ny * Math.sin(player.targetAngle);
      const headingOutward =
        nx * Math.cos(player.angle) + ny * Math.sin(player.angle);
      const steeringInward = targetOutward < -0.18;

      const rimThreshold = localBoundaryR - 1.05;
      let hugTime = this.wallHugTime.get(player.id) ?? 0;

      if (steeringInward || prevDist < rimThreshold) {
        hugTime = 0;
      } else {
        hugTime += dt;
      }

      // Smoothly glide heading along the wall tangent when hugging corners
      if (
        !steeringInward &&
        prevDist >= rimThreshold &&
        headingOutward > 0.02
      ) {
        const targetDotT =
          tx * Math.cos(player.targetAngle) + ty * Math.sin(player.targetAngle);
        const headingDotT =
          tx * Math.cos(player.angle) + ty * Math.sin(player.angle);
        const sign =
          Math.abs(targetDotT) > 0.08
            ? Math.sign(targetDotT)
            : headingDotT >= 0
              ? 1
              : -1;
        const tangentAngle = Math.atan2(ty * sign, tx * sign);
        const glideDiff = normalizeAngle(tangentAngle - player.angle);
        player.angle = normalizeAngle(
          player.angle + glideDiff * Math.min(1, dt * 11),
        );
        player.direction = angleToDirection(player.angle);
      }

      const rimSpeedMult =
        hugTime >= RIM_BOOST_STAGE2_SEC
          ? RIM_BOOST_STAGE2_MULT
          : hugTime >= RIM_BOOST_STAGE1_SEC
            ? RIM_BOOST_STAGE1_MULT
            : 1.0;
      const speedPowerMult = this.hasActiveEffect(player.id, "speed")
        ? POWERUP_SPEED_MULT
        : 1.0;
      const speedMultiplier = rimSpeedMult * speedPowerMult;

      // Move continuously forward
      let nextX =
        prevPos.x + Math.cos(player.angle) * moveSpeed * speedMultiplier * dt;
      let nextY =
        prevPos.y + Math.sin(player.angle) * moveSpeed * speedMultiplier * dt;

      // 3. Smooth rim clamping along the local boundary radius (no corner snagging)
      let dist = Math.hypot(nextX, nextY);
      const nextLocalBoundaryR = getArenaBoundaryRadiusAt(
        nextX,
        nextY,
        arenaRadius,
        arenaShape,
        this.config.arenaSeed ?? 1,
      );
      const nextRimSnap = nextLocalBoundaryR - 0.34;
      const nearRim = dist >= nextLocalBoundaryR - 1.05;
      if (nearRim && !steeringInward && dist > nextRimSnap) {
        if (hugTime === 0) {
          hugTime = dt;
        }
        const snapScale = nextRimSnap / Math.max(dist, 0.001);
        nextX *= snapScale;
        nextY *= snapScale;
        dist = nextRimSnap;
      } else if (steeringInward || !nearRim) {
        hugTime = 0;
      }

      this.wallHugTime.set(player.id, hugTime);

      const nextMaxRadius = nextLocalBoundaryR - 0.55;
      if (dist > nextMaxRadius && (steeringInward || !nearRim)) {
        const scale = nextMaxRadius / dist;
        nextX *= scale;
        nextY *= scale;
      }

      player.position.x = nextX;
      player.position.y = nextY;

      // 3b. Power-up pickup collection
      for (let k = this.pickups.length - 1; k >= 0; k -= 1) {
        const pickup = this.pickups[k];
        if (
          Math.hypot(nextX - pickup.position.x, nextY - pickup.position.y) <=
          POWERUP_PICKUP_RADIUS
        ) {
          this.pickups.splice(k, 1);
          this.applyPowerUp(player, pickup.type);
          snapshotDirty = true;
        }
      }

      // 4. Trail-cut check: moving across another player's active trail kills them
      const curPos: Vec2 = { x: nextX, y: nextY };
      for (let v = 0; v < this.players.length; v += 1) {
        const victim = this.players[v];
        if (
          victim.id === player.id ||
          !victim.isAlive ||
          !victim.isOutside ||
          victim.trail.length < 2 ||
          (victim.teamId !== undefined &&
            player.teamId !== undefined &&
            victim.teamId === player.teamId)
        ) {
          continue;
        }
        if (this.doesMoveCutTrail(prevPos, curPos, victim)) {
          // Shield absorbs a trail cut safely and shatters
          if (this.hasActiveEffect(victim.id, "shield")) {
            this.activeEffects.get(victim.id)?.delete("shield");
            this.pendingEvents.push({
              type: "shield_break",
              playerId: victim.id,
              position: { x: victim.position.x, y: victim.position.y },
              isLocal: victim.id === this.localPlayerId,
            });
            snapshotDirty = true;
            continue;
          }

          player.kills += 1;
          const prevStreak = this.killStreaks.get(player.id);
          const nextStreak =
            prevStreak &&
            this.elapsedSec - prevStreak.lastTime <= STREAK_WINDOW_SEC
              ? prevStreak.count + 1
              : 1;
          this.killStreaks.set(player.id, {
            count: nextStreak,
            lastTime: this.elapsedSec,
          });
          const streakMult =
            nextStreak >= 4
              ? 3
              : nextStreak === 3
                ? 2
                : nextStreak === 2
                  ? 1.5
                  : 1;
          const coinsAwarded = Math.round(COINS_PER_KILL * streakMult);
          if (
            player.id === this.localPlayerId &&
            coinsAwarded > COINS_PER_KILL
          ) {
            this.bonusCoins += coinsAwarded - COINS_PER_KILL;
          }

          this.pendingEvents.push({
            type: "elimination",
            killerId: player.id,
            victimId: victim.id,
            position: { x: victim.position.x, y: victim.position.y },
            color: victim.color,
            killerIsLocal: player.id === this.localPlayerId,
            victimIsLocal: victim.id === this.localPlayerId,
            killStreak: nextStreak,
            coinsAwarded,
          });
          this.eliminatePlayer(victim);
          snapshotDirty = true;
        }
      }

      // 5. Check territory ownership at the player's new position
      // In 2v2 team mode, teammate territory shares the same color and counts as home turf.
      const ownerHere = this.mask.getOwnerAt(nextX, nextY);
      const insideOwn = this.isFriendlyOwner(player, ownerHere);

      if (insideOwn) {
        if (player.isOutside && player.trail.length > 0) {
          // Close the loop at the exact re-entry point and rasterize canonical geometry
          // so the host and every multiplayer client produce identical masks.
          const closedTrail = canonicalizeTrail(
            [...player.trail, { x: nextX, y: nextY }],
            110,
          );
          const beforeCells = player.ownedCount;
          const isDouble = this.hasActiveEffect(player.id, "double");
          const friendlyIds = this.getFriendlyIds(player);
          this.mask.captureLoop(player.id, closedTrail, friendlyIds);
          if (isDouble) {
            // Double Capture expands captured border outward along the loop
            for (let t = 0; t < closedTrail.length; t += 2) {
              const pt = closedTrail[t];
              this.mask.claimCircle(pt.x, pt.y, 1.35, player.id);
            }
          }
          this.refreshOwnedCounts();
          const cellsGained = Math.max(0, player.ownedCount - beforeCells);
          const percentGained =
            this.mask.totalArenaCells > 0
              ? (cellsGained / this.mask.totalArenaCells) * 100
              : 0;
          let captureBonus = 0;
          if (percentGained >= MASSIVE_CAPTURE_PCT) {
            captureBonus = MASSIVE_CAPTURE_BONUS_COINS;
          } else if (percentGained >= HUGE_CAPTURE_PCT) {
            captureBonus = HUGE_CAPTURE_BONUS_COINS;
          }
          if (isDouble && captureBonus > 0) {
            captureBonus *= 2;
          }
          if (player.id === this.localPlayerId && captureBonus > 0) {
            this.bonusCoins += captureBonus;
          }
          this.pendingEvents.push({
            type: "capture",
            playerId: player.id,
            position: { x: nextX, y: nextY },
            color: player.color,
            cellsGained,
            percentGained,
            isLocal: player.id === this.localPlayerId,
            bonusCoins: captureBonus,
            isDouble,
          });
          this.onCapture?.(player.id, closedTrail);
          player.trail = [];
          player.isOutside = false;
          this.gridDirty = true;
          snapshotDirty = true;
        }
      } else {
        if (!player.isOutside) {
          // Just exited territory: anchor the trail right at the exit point
          player.isOutside = true;
          player.trail = [
            { x: prevPos.x, y: prevPos.y },
            { x: nextX, y: nextY },
          ];
        } else {
          const last = player.trail[player.trail.length - 1];
          const segDist = Math.hypot(nextX - last.x, nextY - last.y);
          if (segDist >= trailStep) {
            player.trail.push({ x: nextX, y: nextY });
          }
        }
      }
    }

    if (this.mask.version !== this.lastMaskVersion) {
      this.refreshOwnedCounts();
      this.lastMaskVersion = this.mask.version;
      this.gridDirty = true;
      snapshotDirty = true;

      // Second end condition: instant win when any team (or player in FFA) reaches 100% of the arena
      if (this.mask.totalArenaCells > 0) {
        const teamOwned = new Map<TeamId, number>();
        let hasTeams = false;
        for (let i = 0; i < this.players.length; i += 1) {
          const player = this.players[i];
          if (player.teamId !== undefined) {
            hasTeams = true;
            teamOwned.set(
              player.teamId,
              (teamOwned.get(player.teamId) ?? 0) + player.ownedCount
            );
          } else if (player.ownedCount >= this.mask.totalArenaCells) {
            this.status = "gameover";
            break;
          }
        }
        if (this.status !== "gameover" && hasTeams) {
          for (const total of teamOwned.values()) {
            if (total >= this.mask.totalArenaCells) {
              this.status = "gameover";
              break;
            }
          }
        }
      }
    }

    return snapshotDirty;
  }

  private refreshOwnedCounts(): void {
    const counts = new Map<OwnerId, number>();
    for (let i = 0; i < this.players.length; i += 1) {
      counts.set(this.players[i].id, 0);
    }

    const owners = this.mask.owners;
    for (let i = 0; i < owners.length; i += 1) {
      const id = owners[i];
      if (id !== 0 && counts.has(id)) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }

    for (let i = 0; i < this.players.length; i += 1) {
      const player = this.players[i];
      player.ownedCount = counts.get(player.id) ?? 0;
    }
  }

  /**
   * Kept for compatibility; delegates to `update`.
   */
  public tick(): boolean {
    return this.update(0.016);
  }

  private updateBotSteering(
    bot: PlayerState,
    dt: number,
    maxRadius: number,
  ): void {
    const brain = this.botBrains.get(bot.id);
    if (!brain) {
      return;
    }

    bot.targetAngle = computeBotTargetAngle({
      bot,
      brain,
      players: this.players,
      mask: this.mask,
      dt,
      maxRadius,
      difficultyLevel: this.config.botDifficultyLevel ?? 1,
      findNearestOwnedPoint: (ownerId, from) =>
        this.findNearestOwnedPoint(ownerId, from),
    });
  }

  private findNearestOwnedPoint(ownerId: OwnerId, from: Vec2): Vec2 | null {
    const ownerPlayer = this.players.find((p) => p.id === ownerId);
    const { size, owners } = this.mask;
    let bestDistSq = Infinity;
    let bestX = 0;
    let bestY = 0;
    let found = false;

    for (let gy = 0; gy < size; gy += 1) {
      const wy = this.mask.maskToWorldCoord(gy);
      const dy = wy - from.y;
      const rowOffset = gy * size;
      for (let gx = 0; gx < size; gx += 1) {
        const cellOwner = owners[rowOffset + gx];
        if (
          ownerPlayer
            ? !this.isFriendlyOwner(ownerPlayer, cellOwner)
            : cellOwner !== ownerId
        ) {
          continue;
        }
        const wx = this.mask.maskToWorldCoord(gx);
        const dx = wx - from.x;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestX = wx;
          bestY = wy;
          found = true;
        }
      }
    }

    return found ? { x: bestX, y: bestY } : null;
  }

  /**
   * Removes a departed multiplayer participant from the active match by
   * clearing their trail and territory without ending the match for others.
   */
  public removePlayer(playerId: OwnerId): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive) {
      return;
    }
    player.isAlive = false;
    player.isOutside = false;
    player.trail = [];
    player.ownedCount = 0;
    this.botBrains.delete(player.id);
    this.wallHugTime.delete(player.id);
    this.respawnTimers.delete(player.id);
    this.mask.clearOwner(player.id);
    this.lastMaskVersion = this.mask.version;
    this.gridDirty = true;
  }

  private doesMoveCutTrail(
    prevPos: Vec2,
    nextPos: Vec2,
    victim: PlayerState,
  ): boolean {
    const trail = victim.trail;
    for (let i = 0; i < trail.length - 1; i += 1) {
      const a = trail[i];
      const b = trail[i + 1];
      if (
        segmentsIntersect(prevPos, nextPos, a, b) ||
        pointToSegmentDistSq(nextPos, a, b) <= TRAIL_CUT_RADIUS_SQ
      ) {
        return true;
      }
    }

    // Also check the live segment from the last recorded vertex to the victim's position
    const last = trail[trail.length - 1];
    if (
      segmentsIntersect(prevPos, nextPos, last, victim.position) ||
      pointToSegmentDistSq(nextPos, last, victim.position) <=
        TRAIL_CUT_RADIUS_SQ
    ) {
      return true;
    }

    return false;
  }

  private eliminatePlayer(player: PlayerState): void {
    player.isAlive = false;
    player.isOutside = false;
    player.trail = [];
    this.botBrains.delete(player.id);
    this.wallHugTime.delete(player.id);
    this.activeEffects.delete(player.id);
    this.frozenUntil.delete(player.id);

    if (this.config.suddenDeath) {
      const local = this.getLocalPlayer();
      const enemiesAlive = this.players.some(
        (p) =>
          p.isAlive &&
          p.id !== this.localPlayerId &&
          (local?.teamId === undefined || p.teamId !== local.teamId),
      );
      if (!local?.isAlive || !enemiesAlive) {
        this.status = "gameover";
      }
      return;
    }

    this.respawnTimers.set(player.id, RESPAWN_DELAY_SEC);
  }

  private updatePickups(
    dt: number,
    arenaRadius: number,
    arenaShape: ArenaShape,
  ): void {
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      this.pickups[i].ageSec += dt;
      if (this.pickups[i].ageSec >= this.pickups[i].lifetimeSec) {
        this.pickups.splice(i, 1);
      }
    }

    if (this.pickups.length >= POWERUP_MAX_ACTIVE) {
      return;
    }

    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer > 0) {
      return;
    }

    this.pickupSpawnTimer = POWERUP_SPAWN_INTERVAL_SEC;
    const types: PowerUpType[] = ["speed", "shield", "freeze", "double"];
    const type = types[Math.floor(Math.random() * types.length)];
    const angle = Math.random() * Math.PI * 2;
    const maxR =
      getArenaRadiusAtAngle(
        angle,
        arenaRadius,
        arenaShape,
        this.config.arenaSeed ?? 1,
      ) - 3.2;
    const radius = Math.max(
      2.0,
      Math.sqrt(Math.random()) * Math.max(2.0, maxR),
    );
    this.pickups.push({
      id: this.nextPickupId++,
      type,
      position: {
        x: round2(Math.cos(angle) * radius),
        y: round2(Math.sin(angle) * radius),
      },
      ageSec: 0,
      lifetimeSec: POWERUP_LIFETIME_SEC,
    });
  }

  private applyPowerUp(player: PlayerState, type: PowerUpType): void {
    const duration = POWERUP_DURATIONS[type];
    let map = this.activeEffects.get(player.id);
    if (!map) {
      map = new Map<PowerUpType, number>();
      this.activeEffects.set(player.id, map);
    }
    map.set(type, duration);

    if (type === "freeze") {
      const freezeEnd = this.elapsedSec + duration;
      for (let i = 0; i < this.players.length; i += 1) {
        const rival = this.players[i];
        if (
          rival.id === player.id ||
          !rival.isAlive ||
          (player.teamId !== undefined &&
            rival.teamId !== undefined &&
            rival.teamId === player.teamId)
        ) {
          continue;
        }
        this.frozenUntil.set(rival.id, freezeEnd);
      }
    }

    this.pendingEvents.push({
      type: "powerup_pickup",
      playerId: player.id,
      powerUpType: type,
      position: { x: player.position.x, y: player.position.y },
      color: player.color,
      isLocal: player.id === this.localPlayerId,
    });
  }

  private respawnPlayer(player: PlayerState): void {
    const baseSpawn = this.spawnPoints.get(player.id) ?? { x: 0, y: 0 };
    let spawn = baseSpawn;

    if (player.ownedCount <= 0) {
      player.ownedCount = this.mask.claimCircle(
        baseSpawn.x,
        baseSpawn.y,
        this.config.spawnRadius,
        player.id,
      );
      this.gridDirty = true;
    } else if (
      !this.isFriendlyOwner(
        player,
        this.mask.getOwnerAt(baseSpawn.x, baseSpawn.y),
      )
    ) {
      spawn = this.findNearestOwnedPoint(player.id, baseSpawn) ?? baseSpawn;
    }

    const startAngle = Math.atan2(-spawn.y, -spawn.x);

    player.isAlive = true;
    player.isOutside = false;
    player.trail = [];
    player.position.x = spawn.x;
    player.position.y = spawn.y;
    player.angle = startAngle;
    player.targetAngle = startAngle;
    player.direction = angleToDirection(startAngle);
    player.nextDirection = angleToDirection(startAngle);

    this.pendingEvents.push({
      type: "respawn",
      playerId: player.id,
      position: { x: spawn.x, y: spawn.y },
      color: player.color,
      isLocal: player.id === this.localPlayerId,
    });

    if (player.isBot) {
      const nextPersonality = pickRandomPersonality();
      player.botPersonality = nextPersonality;
      this.botBrains.set(
        player.id,
        createBotBrain(spawn, startAngle, nextPersonality),
      );
    }
  }

  public getSnapshot(): GameSnapshot {
    const totalCells = Math.max(1, this.mask.totalArenaCells);
    const sorted = [...this.players].sort(
      (a, b) => b.ownedCount - a.ownedCount,
    );

    const leaderboard: LeaderboardEntry[] = sorted.map((player, index) => ({
      id: player.id,
      name: player.name,
      color: player.color,
      ownedCount: player.ownedCount,
      percentage: Number(((player.ownedCount / totalCells) * 100).toFixed(1)),
      kills: player.kills,
      rank: index + 1,
      isLocalPlayer: player.id === this.localPlayerId,
      isAlive: player.isAlive,
      teamId: player.teamId,
    }));

    const localEntry = leaderboard.find((entry) => entry.isLocalPlayer);
    const localRespawn = this.respawnTimers.get(this.localPlayerId) ?? 0;
    const localEffects = this.activeEffects.get(this.localPlayerId);
    const activePowerUps: ActivePowerUp[] = [];
    if (localEffects) {
      localEffects.forEach((remainingSec, type) => {
        if (remainingSec > 0) {
          activePowerUps.push({
            type,
            remainingSec: Math.ceil(remainingSec),
            durationSec: POWERUP_DURATIONS[type],
          });
        }
      });
    }

    return {
      status: this.status,
      countdownSec: Math.ceil(this.countdownSec),
      timeRemainingSec: Math.ceil(this.timeRemainingSec),
      playerPercentage: localEntry?.percentage ?? 0,
      playerKills: localEntry?.kills ?? 0,
      playerRank: localEntry?.rank ?? leaderboard.length,
      respawnInSec: Math.max(0, Math.ceil(localRespawn)),
      bonusCoins: this.bonusCoins,
      activePowerUps,
      leaderboard,
    };
  }
}
