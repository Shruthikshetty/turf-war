import type {
  BotPersonality,
  OwnerId,
  PlayerState,
  Vec2,
} from "@/types";
import { BOT_PERSONALITIES, BOT_PERSONALITY_CONFIGS } from "./config";
import type { TerritoryMask } from "./territory";

export interface BotBrain {
  personality: BotPersonality;
  phase: "expand" | "curve" | "return" | "hunt";
  timer: number;
  reactionTimer: number;
  cachedAngle: number;
  curveDir: 1 | -1;
  homeAnchor: Vec2;
  outAngle: number;
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Randomly assigns a bot personality role for match variety.
 */
export function pickRandomPersonality(): BotPersonality {
  const index = Math.floor(Math.random() * BOT_PERSONALITIES.length);
  return BOT_PERSONALITIES[index];
}

export function createBotBrain(
  spawn: Vec2,
  startAngle: number,
  personality: BotPersonality = pickRandomPersonality(),
): BotBrain {
  const cfg = BOT_PERSONALITY_CONFIGS[personality];
  return {
    personality,
    phase: "expand",
    timer: randRange(cfg.expandMinSec, cfg.expandMaxSec),
    reactionTimer: 0,
    cachedAngle: startAngle,
    curveDir: Math.random() < 0.5 ? 1 : -1,
    homeAnchor: { x: spawn.x, y: spawn.y },
    outAngle: normalizeAngle(startAngle + (Math.random() - 0.5) * 0.9),
  };
}

function isSameTeam(a: PlayerState, b: PlayerState): boolean {
  return a.teamId !== undefined && b.teamId !== undefined && a.teamId === b.teamId;
}

/**
 * Finds the nearest exposed enemy trail point within `huntRadius`.
 * Skips teammates so allies never sabotage each other.
 */
function findNearestEnemyTrailPoint(
  bot: PlayerState,
  players: readonly PlayerState[],
  huntRadius: number,
): Vec2 | null {
  const maxDistSq = huntRadius * huntRadius;
  let bestDistSq = maxDistSq;
  let bestPoint: Vec2 | null = null;

  for (let i = 0; i < players.length; i += 1) {
    const enemy = players[i];
    if (
      enemy.id === bot.id ||
      !enemy.isAlive ||
      !enemy.isOutside ||
      enemy.trail.length < 2 ||
      isSameTeam(bot, enemy)
    ) {
      continue;
    }

    // Sample trail vertices (plus live position) for fast mobile-friendly lookup
    const step = Math.max(1, Math.floor(enemy.trail.length / 18));
    for (let t = 0; t < enemy.trail.length; t += step) {
      const p = enemy.trail[t];
      const dx = p.x - bot.position.x;
      const dy = p.y - bot.position.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPoint = p;
      }
    }

    // Don't target enemy's head directly; aim slightly behind the live head
    const last = enemy.trail[enemy.trail.length - 1];
    const ldx = last.x - bot.position.x;
    const ldy = last.y - bot.position.y;
    const ldSq = ldx * ldx + ldy * ldy;
    if (ldSq < bestDistSq) {
      bestDistSq = ldSq;
      bestPoint = last;
    }
  }

  return bestPoint;
}

/**
 * Returns true if any enemy is threatening the bot's active trail or body.
 */
function isTrailThreatened(
  bot: PlayerState,
  players: readonly PlayerState[],
  dangerRadius: number,
): boolean {
  const dangerSq = dangerRadius * dangerRadius;

  for (let i = 0; i < players.length; i += 1) {
    const enemy = players[i];
    if (enemy.id === bot.id || !enemy.isAlive || isSameTeam(bot, enemy)) {
      continue;
    }

    const bodyDx = enemy.position.x - bot.position.x;
    const bodyDy = enemy.position.y - bot.position.y;
    if (bodyDx * bodyDx + bodyDy * bodyDy <= dangerSq) {
      return true;
    }

    if (bot.isOutside && bot.trail.length > 2) {
      const step = Math.max(1, Math.floor(bot.trail.length / 10));
      for (let t = 0; t < bot.trail.length; t += step) {
        const tp = bot.trail[t];
        const dx = enemy.position.x - tp.x;
        const dy = enemy.position.y - tp.y;
        if (dx * dx + dy * dy <= dangerSq * 0.75) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Checks if moving slightly ahead would cross the bot's own active trail.
 */
function findSelfTrailAvoidAngle(bot: PlayerState): number | null {
  if (!bot.isOutside || bot.trail.length < 10) {
    return null;
  }

  const probeDist = 1.6;
  const px = bot.position.x + Math.cos(bot.angle) * probeDist;
  const py = bot.position.y + Math.sin(bot.angle) * probeDist;
  const limit = bot.trail.length - 6;

  for (let i = 0; i < limit; i += 2) {
    const tp = bot.trail[i];
    const dx = px - tp.x;
    const dy = py - tp.y;
    if (dx * dx + dy * dy < 1.1) {
      const away = Math.atan2(bot.position.y - tp.y, bot.position.x - tp.x);
      return normalizeAngle(away);
    }
  }

  return null;
}

/**
 * Picks an expansion angle biased away from already-owned turf and toward center.
 */
function pickSmartExpandAngle(
  bot: PlayerState,
  mask: TerritoryMask,
  maxRadius: number,
): number {
  const toCenter = Math.atan2(-bot.position.y, -bot.position.x);
  const distRatio = Math.hypot(bot.position.x, bot.position.y) / maxRadius;
  let bestAngle = normalizeAngle(toCenter + (Math.random() - 0.5) * 1.8);
  let bestScore = -Infinity;

  for (let i = 0; i < 6; i += 1) {
    const candidate = normalizeAngle(toCenter + (Math.random() - 0.5) * 3.6);
    const sampleDist = 4.2;
    const sx = bot.position.x + Math.cos(candidate) * sampleDist;
    const sy = bot.position.y + Math.sin(candidate) * sampleDist;

    let score = Math.random() * 0.6;
    if (Math.hypot(sx, sy) > maxRadius - 1.5) {
      score -= 3.0;
    }
    const owner = mask.getOwnerAt(sx, sy);
    if (owner === 0) {
      score += 1.6; // prefer neutral space
    } else if (owner !== bot.id) {
      score += 1.1; // enemy turf is fair game too
    } else {
      score -= 1.4; // avoid re-tracing own territory
    }

    if (distRatio > 0.72) {
      const centerAlign = Math.cos(normalizeAngle(candidate - toCenter));
      score += centerAlign * 1.4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAngle = candidate;
    }
  }

  return bestAngle;
}

export interface BotAiInput {
  bot: PlayerState;
  brain: BotBrain;
  players: readonly PlayerState[];
  mask: TerritoryMask;
  dt: number;
  maxRadius: number;
  difficultyLevel: number;
  findNearestOwnedPoint: (ownerId: OwnerId, from: Vec2) => Vec2 | null;
}

/**
 * Priority utility state machine for Turf War bots:
 * 1. Wall & self-trail avoidance
 * 2. Self-preservation / return home when threatened or loop gets long
 * 3. Trail-cutting opportunism (never targets teammates)
 * 4. Personality-driven dynamic loop expansion (expand -> curve -> return)
 */
export function computeBotTargetAngle({
  bot,
  brain,
  players,
  mask,
  dt,
  maxRadius,
  difficultyLevel,
  findNearestOwnedPoint,
}: BotAiInput): number {
  const cfg = BOT_PERSONALITY_CONFIGS[brain.personality];

  // Smooth difficulty scaling from player level (caps cleanly so bots stay fun)
  const skillFactor = Math.min(1, Math.max(0, (difficultyLevel - 1) / 14));
  const effectiveHuntRadius = cfg.huntRadius * (0.88 + skillFactor * 0.42);
  const effectiveDangerRadius = cfg.dangerRadius * (0.9 + skillFactor * 0.25);
  const effectiveMistakeChance = cfg.mistakeChance * (1 - skillFactor * 0.55);
  const reactionScale = 1 - skillFactor * 0.35;

  brain.timer -= dt;
  brain.reactionTimer -= dt;

  const distFromCenter = Math.hypot(bot.position.x, bot.position.y);
  const nearWall = distFromCenter > maxRadius - 2.6;

  // Immediate safety override: steer away from self-trail if about to cross
  const selfAvoid = findSelfTrailAvoidAngle(bot);
  if (selfAvoid !== null) {
    brain.cachedAngle = selfAvoid;
    return selfAvoid;
  }

  // Human-like reaction delay between non-emergency steering updates
  if (brain.reactionTimer > 0 && !nearWall) {
    return brain.cachedAngle;
  }
  brain.reactionTimer =
    randRange(cfg.reactionMinSec, cfg.reactionMaxSec) * reactionScale;

  // Occasional small hesitation so bots feel natural instead of robotic
  if (Math.random() < effectiveMistakeChance) {
    return brain.cachedAngle;
  }

  const threatened = isTrailThreatened(bot, players, effectiveDangerRadius);
  const trailTooLong = bot.isOutside && bot.trail.length >= cfg.maxTrailPoints;

  // 1. Inside own territory: plan a smart expansion or quick intercept
  if (!bot.isOutside) {
    brain.homeAnchor.x = bot.position.x;
    brain.homeAnchor.y = bot.position.y;

    const cutTarget = findNearestEnemyTrailPoint(
      bot,
      players,
      effectiveHuntRadius,
    );
    if (cutTarget && !threatened) {
      brain.phase = "hunt";
      brain.timer = 1.4;
      brain.cachedAngle = Math.atan2(
        cutTarget.y - bot.position.y,
        cutTarget.x - bot.position.x,
      );
      return brain.cachedAngle;
    }

    if (brain.phase === "return" || brain.phase === "hunt" || brain.timer <= 0) {
      brain.phase = "expand";
      brain.timer = randRange(cfg.expandMinSec, cfg.expandMaxSec);
      brain.curveDir = Math.random() < 0.5 ? 1 : -1;
      brain.outAngle = pickSmartExpandAngle(bot, mask, maxRadius);
    }

    brain.cachedAngle = brain.outAngle;
    return brain.cachedAngle;
  }

  // 2. Outside territory: prioritize safety if threatened or trail too long
  if (threatened || trailTooLong) {
    brain.phase = "return";
  }

  // 3. Opportunistic trail-cut while roaming (if not currently in danger)
  if (brain.phase !== "return") {
    const cutTarget = findNearestEnemyTrailPoint(
      bot,
      players,
      effectiveHuntRadius * 0.85,
    );
    if (cutTarget) {
      brain.phase = "hunt";
      brain.cachedAngle = Math.atan2(
        cutTarget.y - bot.position.y,
        cutTarget.x - bot.position.x,
      );
      return brain.cachedAngle;
    }
  }

  // 4. Phase machine: expand -> curve -> return
  if (brain.phase === "expand") {
    brain.cachedAngle = brain.outAngle;
    if (brain.timer <= 0 || nearWall) {
      brain.phase = "curve";
      brain.timer = randRange(cfg.curveMinSec, cfg.curveMaxSec);
    }
    return brain.cachedAngle;
  }

  if (brain.phase === "curve") {
    brain.cachedAngle = normalizeAngle(
      bot.angle + brain.curveDir * cfg.curveTurnRate * Math.max(dt, 0.08),
    );
    if (brain.timer <= 0 || nearWall) {
      brain.phase = "return";
      brain.timer = 4.0;
    }
    return brain.cachedAngle;
  }

  // Return home cleanly
  const anchorOwner = mask.getOwnerAt(brain.homeAnchor.x, brain.homeAnchor.y);
  if (anchorOwner !== bot.id || brain.timer <= 0) {
    const nearest = findNearestOwnedPoint(bot.id, bot.position);
    if (nearest) {
      brain.homeAnchor.x = nearest.x;
      brain.homeAnchor.y = nearest.y;
      brain.timer = 4.0;
    } else {
      brain.cachedAngle = Math.atan2(-bot.position.y, -bot.position.x);
      return brain.cachedAngle;
    }
  }

  brain.cachedAngle = Math.atan2(
    brain.homeAnchor.y - bot.position.y,
    brain.homeAnchor.x - bot.position.x,
  );
  return brain.cachedAngle;
}
