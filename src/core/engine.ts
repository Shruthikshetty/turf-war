import type {
  Direction,
  GameConfig,
  GameSnapshot,
  GameStatus,
  LeaderboardEntry,
  OwnerId,
  PlayerState,
  Vec2,
} from "@/types";
import {
  DEFAULT_GAME_CONFIG,
  PLAYER_PALETTES,
  RESPAWN_DELAY_SEC,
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

interface BotBrain {
  phase: "expand" | "curve" | "return";
  timer: number;
  curveDir: 1 | -1;
  homeAnchor: Vec2;
  outAngle: number;
}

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
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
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
  public gridDirty = true;
  public localPlayerId: OwnerId = 1;
  public onCapture?: (playerId: OwnerId, trail: Vec2[]) => void;

  private localCustomization: PlayerCustomization = {};
  private humanRoster: HumanPlayerSpec[] | null = null;
  private lastMaskVersion = 0;
  private lastDisplayedSecond = -1;
  private botBrains = new Map<OwnerId, BotBrain>();
  private wallHugTime = new Map<OwnerId, number>();
  private respawnTimers = new Map<OwnerId, number>();
  private spawnPoints = new Map<OwnerId, Vec2>();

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
    const used = new Set<string>();
    const local = this.players.find((p) => !p.isBot);
    if (local) {
      used.add(local.color.toUpperCase());
    }

    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (!p.isBot) {
        continue;
      }
      if (!used.has(p.color.toUpperCase())) {
        used.add(p.color.toUpperCase());
        continue;
      }
      const fallbackPalette =
        PLAYER_PALETTES.find((pal) => !used.has(pal.color.toUpperCase())) ??
        PLAYER_PALETTES[1];
      p.color = fallbackPalette.color;
      p.trailColor = fallbackPalette.trailColor;
      used.add(p.color.toUpperCase());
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
    this.status = "playing";
    this.timeRemainingSec = this.config.matchDurationSec;
    this.lastDisplayedSecond = Math.ceil(this.timeRemainingSec);

    const spawnPoints: Vec2[] = [
      { x: -6, y: 0 },
      { x: 6, y: 0 },
      { x: 0, y: -6 },
      { x: 0, y: 6 },
    ];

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
          this.botBrains.set(spec.id, {
            phase: "expand",
            timer: 1.4,
            curveDir: 1,
            homeAnchor: { x: spawn.x, y: spawn.y },
            outAngle: normalizeAngle(startAngle + 0.35),
          });
        }
      }

      this.lastMaskVersion = this.mask.version;
      this.gridDirty = true;
      return;
    }

    const totalPlayers = Math.min(1 + botCount, PLAYER_PALETTES.length);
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
      const color =
        isLocal && this.localCustomization.color
          ? this.localCustomization.color
          : palette.color;
      const trailColor =
        isLocal && this.localCustomization.trailColor
          ? this.localCustomization.trailColor
          : isLocal && this.localCustomization.color
            ? this.localCustomization.color
            : palette.trailColor;
      const name =
        isLocal && this.localCustomization.name
          ? this.localCustomization.name
          : palette.name;

      this.players.push({
        id: palette.id,
        name: isLocal ? name : "Chicken",
        color,
        trailColor,
        isBot: !isLocal,
        isAlive: true,
        position: { x: spawn.x, y: spawn.y },
        angle: isLocal ? 0 : Math.PI,
        targetAngle: isLocal ? 0 : Math.PI,
        isOutside: false,
        trail: [],
        ownedCount,
        kills: 0,
        direction: isLocal ? "right" : "left",
        nextDirection: isLocal ? "right" : "left",
      });

      if (!isLocal) {
        this.botBrains.set(palette.id, {
          phase: "expand",
          timer: 1.4,
          curveDir: 1,
          homeAnchor: { x: spawn.x, y: spawn.y },
          outAngle: Math.PI * 0.65,
        });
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

  /**
   * Applies an authoritative capture polygon received from the multiplayer host.
   */
  public applyRemoteCapture(playerId: OwnerId, points: Vec2[]): boolean {
    if (points.length === 0) {
      return false;
    }
    this.mask.captureLoop(playerId, points);
    this.refreshOwnedCounts();
    this.lastMaskVersion = this.mask.version;
    this.gridDirty = true;
    return true;
  }

  /**
   * Applies a compact authoritative state snapshot on multiplayer clients.
   */
  public applyRemoteState(
    timeRemainingSec: number,
    status: GameStatus,
    remotePlayers: RemotePlayerSnapshot[],
  ): boolean {
    const prevSecond = Math.ceil(this.timeRemainingSec);
    const nextSecond = Math.ceil(timeRemainingSec);
    let dirty = prevSecond !== nextSecond || status !== this.status;

    this.timeRemainingSec = timeRemainingSec;
    this.status = status;

    for (let i = 0; i < remotePlayers.length; i += 1) {
      const rp = remotePlayers[i];
      const player = this.players.find((p) => p.id === rp.id);
      if (!player) {
        continue;
      }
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
        player.kills = rp.kills;
      }
      if (rp.isOutside && rp.trail) {
        player.trail = rp.trail;
      } else if (!rp.isOutside) {
        player.trail = [];
      }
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
    const maxRadius = arenaRadius - 0.55;
    let snapshotDirty = false;

    // 3-minute match countdown (relaxed mode: no self-trail death)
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

      // 2. Detect rim hugging & apply 2-stage rim speed boost (5s -> 1.2x, 10s -> 1.5x)
      const prevPos: Vec2 = { x: player.position.x, y: player.position.y };
      const prevDist = Math.hypot(prevPos.x, prevPos.y);
      const nx = prevDist > 0.001 ? prevPos.x / prevDist : 0;
      const ny = prevDist > 0.001 ? prevPos.y / prevDist : 0;
      const targetOutward =
        nx * Math.cos(player.targetAngle) + ny * Math.sin(player.targetAngle);
      const headingOutward =
        nx * Math.cos(player.angle) + ny * Math.sin(player.angle);
      const steeringInward = targetOutward < -0.12 || headingOutward < -0.2;

      const rimThreshold = arenaRadius - 0.95;
      const snapRadius = arenaRadius - 0.22;
      let hugTime = this.wallHugTime.get(player.id) ?? 0;

      if (steeringInward || prevDist < rimThreshold) {
        hugTime = 0;
      } else {
        hugTime += dt;
      }

      const speedMultiplier = hugTime >= 10 ? 1.5 : hugTime >= 5 ? 1.2 : 1.0;

      // Move continuously forward
      let nextX =
        prevPos.x + Math.cos(player.angle) * moveSpeed * speedMultiplier * dt;
      let nextY =
        prevPos.y + Math.sin(player.angle) * moveSpeed * speedMultiplier * dt;

      // 3. Instant rim stick while hugging the edge, instant release when steering inward
      let dist = Math.hypot(nextX, nextY);
      const nearRim = dist >= rimThreshold;
      if (nearRim && !steeringInward) {
        if (hugTime === 0) {
          hugTime = dt;
        }
        const snapScale = snapRadius / Math.max(dist, 0.001);
        nextX *= snapScale;
        nextY *= snapScale;
        dist = snapRadius;
      } else if (steeringInward || !nearRim) {
        hugTime = 0;
      }

      this.wallHugTime.set(player.id, hugTime);

      if (dist > maxRadius && (steeringInward || !nearRim)) {
        const scale = maxRadius / dist;
        nextX *= scale;
        nextY *= scale;
      }

      player.position.x = nextX;
      player.position.y = nextY;

      // 4. Trail-cut check: moving across another player's active trail kills them
      const curPos: Vec2 = { x: nextX, y: nextY };
      for (let v = 0; v < this.players.length; v += 1) {
        const victim = this.players[v];
        if (
          victim.id === player.id ||
          !victim.isAlive ||
          !victim.isOutside ||
          victim.trail.length < 2
        ) {
          continue;
        }
        if (this.doesMoveCutTrail(prevPos, curPos, victim)) {
          player.kills += 1;
          this.eliminatePlayer(victim);
          snapshotDirty = true;
        }
      }

      // 5. Check territory ownership at the player's new position
      const ownerHere = this.mask.getOwnerAt(nextX, nextY);
      const insideOwn = ownerHere === player.id;

      if (insideOwn) {
        if (player.isOutside && player.trail.length > 0) {
          // Close the loop at the exact re-entry point and rasterize canonical geometry
          // so the host and every multiplayer client produce identical masks.
          const closedTrail = canonicalizeTrail(
            [...player.trail, { x: nextX, y: nextY }],
            110,
          );
          this.mask.captureLoop(player.id, closedTrail);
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

      // Second end condition: instant win when any color reaches 100% of the arena
      if (this.mask.totalArenaCells > 0) {
        for (let i = 0; i < this.players.length; i += 1) {
          if (this.players[i].ownedCount >= this.mask.totalArenaCells) {
            this.status = "gameover";
            break;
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

    brain.timer -= dt;
    const distFromCenter = Math.hypot(bot.position.x, bot.position.y);
    const nearWall = distFromCenter > maxRadius - 2.6;

    if (!bot.isOutside) {
      // Save a reliable home anchor inside own red territory while heading out
      brain.homeAnchor.x = bot.position.x;
      brain.homeAnchor.y = bot.position.y;

      if (brain.phase === "return" || brain.timer <= 0) {
        brain.phase = "expand";
        brain.timer = 1.6 + Math.random() * 0.9;
        brain.curveDir = Math.random() < 0.5 ? 1 : -1;
        // Pick an outward direction biased gently back toward the arena center
        const toCenter = Math.atan2(-bot.position.y, -bot.position.x);
        const spread = (Math.random() - 0.5) * 2.2;
        brain.outAngle = normalizeAngle(toCenter + spread);
      }

      bot.targetAngle = brain.outAngle;
    } else if (brain.phase === "expand") {
      bot.targetAngle = brain.outAngle;
      if (brain.timer <= 0 || nearWall) {
        brain.phase = "curve";
        brain.timer = 1.0 + Math.random() * 0.55;
      }
    } else if (brain.phase === "curve") {
      // Gentle smooth arc to form a clean little loop before returning home
      bot.targetAngle = normalizeAngle(bot.angle + brain.curveDir * 1.65 * dt);
      if (brain.timer <= 0 || nearWall) {
        brain.phase = "return";
        brain.timer = 4.0;
      }
    } else {
      // Revalidate return anchor in case the local player captured it
      const anchorOwner = this.mask.getOwnerAt(
        brain.homeAnchor.x,
        brain.homeAnchor.y,
      );
      if (anchorOwner !== bot.id || brain.timer <= 0) {
        const nearest = this.findNearestOwnedPoint(bot.id, bot.position);
        if (nearest) {
          brain.homeAnchor.x = nearest.x;
          brain.homeAnchor.y = nearest.y;
          brain.timer = 4.0;
        } else {
          // Bot has no remaining territory — steer gently toward the center
          bot.targetAngle = Math.atan2(-bot.position.y, -bot.position.x);
          return;
        }
      }

      // Steer smoothly back into the red home territory to close & claim the loop!
      const backAngle = Math.atan2(
        brain.homeAnchor.y - bot.position.y,
        brain.homeAnchor.x - bot.position.x,
      );
      bot.targetAngle = backAngle;
    }
  }

  private findNearestOwnedPoint(ownerId: OwnerId, from: Vec2): Vec2 | null {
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
        if (owners[rowOffset + gx] !== ownerId) {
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
    this.respawnTimers.set(player.id, RESPAWN_DELAY_SEC);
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
    } else if (this.mask.getOwnerAt(baseSpawn.x, baseSpawn.y) !== player.id) {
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

    if (player.isBot) {
      this.botBrains.set(player.id, {
        phase: "expand",
        timer: 1.4,
        curveDir: Math.random() < 0.5 ? 1 : -1,
        homeAnchor: { x: spawn.x, y: spawn.y },
        outAngle: normalizeAngle(startAngle + 0.35),
      });
    }
  }

  public getSnapshot(): GameSnapshot {
    const totalCells = Math.max(1, this.mask.totalArenaCells);
    const sorted = [...this.players].sort((a, b) => b.ownedCount - a.ownedCount);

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
    }));

    const localEntry = leaderboard.find((entry) => entry.isLocalPlayer);
    const localRespawn = this.respawnTimers.get(this.localPlayerId) ?? 0;

    return {
      status: this.status,
      timeRemainingSec: Math.ceil(this.timeRemainingSec),
      playerPercentage: localEntry?.percentage ?? 0,
      playerKills: localEntry?.kills ?? 0,
      playerRank: localEntry?.rank ?? leaderboard.length,
      respawnInSec: Math.max(0, Math.ceil(localRespawn)),
      leaderboard,
    };
  }
}
