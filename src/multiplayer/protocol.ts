import type {
  ArenaShape,
  GameStatus,
  OwnerId,
  PowerUpType,
  Vec2,
} from "@/types";
import { ARENA_MAPS, getMapById, type MapId } from "@/constants";

export const DEFAULT_UDP_PORT = 41234;
export const MAX_LOCAL_PLAYERS = 4;

/**
 * Shared protocol used by UDP hotspot multiplayer today and designed to run
 * unchanged over WebSocket / WebRTC relay transports for internet play later.
 */
export interface NetworkPlayerInfo {
  id: OwnerId;
  clientId: string;
  name: string;
  color: string;
  characterId: string;
  isHost: boolean;
  /** True for auto-added bots that keep multiplayer player counts even. */
  isBot?: boolean;
}

export interface NetworkPowerUpEffect {
  type: PowerUpType;
  remainingSec: number;
}

export interface NetworkPowerUpPickup {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  ageSec: number;
  lifetimeSec: number;
}

export interface NetworkPlayerState {
  id: OwnerId;
  x: number;
  y: number;
  angle: number;
  isOutside: boolean;
  isAlive: boolean;
  ownedCount: number;
  kills?: number;
  /** Compact trail tail sent while outside owned territory. */
  trail?: [number, number][];
  /** Active power-up effects on this player with remaining seconds. */
  effects?: NetworkPowerUpEffect[];
  /** Remaining freeze duration in seconds (> 0 when frozen). */
  frozenSec?: number;
}

export type NetMessage =
  | {
      type: "DISCOVER_PING";
      v: 1;
      clientId: string;
    }
  | {
      type: "DISCOVER_PONG";
      v: 1;
      roomName: string;
      hostName: string;
      playerCount: number;
      maxPlayers: number;
      port: number;
    }
  | {
      type: "JOIN_REQUEST";
      v: 1;
      seq?: number;
      clientId: string;
      name: string;
      color: string;
      characterId: string;
    }
  | {
      type: "JOIN_ACCEPT";
      v: 1;
      seq?: number;
      playerId: OwnerId;
      players: NetworkPlayerInfo[];
    }
  | {
      type: "JOIN_REJECT";
      v: 1;
      seq?: number;
      reason: string;
    }
  | {
      type: "LOBBY_UPDATE";
      v: 1;
      seq?: number;
      players: NetworkPlayerInfo[];
    }
  | {
      type: "START_MATCH";
      v: 1;
      seq?: number;
      players: NetworkPlayerInfo[];
      arenaRadius: number;
      arenaShape?: ArenaShape;
      arenaSeed?: number;
      mapId?: MapId;
      maskSize: number;
      matchDurationSec: number;
      startedAtMs: number;
    }
  | {
      type: "INPUT";
      v: 1;
      playerId: OwnerId;
      seq: number;
      angle: number;
    }
  | {
      type: "STATE";
      v: 1;
      tick: number;
      timeRemainingSec: number;
      status: GameStatus;
      players: NetworkPlayerState[];
      pickups?: NetworkPowerUpPickup[];
    }
  | {
      type: "CAPTURE";
      v: 1;
      seq: number;
      playerId: OwnerId;
      points: [number, number][];
    }
  | {
      type: "LEAVE";
      v: 1;
      seq?: number;
      playerId: OwnerId;
    }
  | {
      type: "ACK";
      v: 1;
      ackSeq: number;
    };

export const RELIABLE_MESSAGE_TYPES = new Set<NetMessage["type"]>([
  "JOIN_REQUEST",
  "JOIN_ACCEPT",
  "JOIN_REJECT",
  "LOBBY_UPDATE",
  "START_MATCH",
  "CAPTURE",
  "LEAVE",
]);

export function encodeMessage(msg: NetMessage): string {
  return JSON.stringify(msg);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function isNonNegativeInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

function isPort(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 65535;
}

function isOwnerId(v: unknown): v is OwnerId {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 16;
}

function isString(v: unknown, maxLen = 128): v is string {
  return typeof v === "string" && v.length <= maxLen;
}

function isOptionalSeq(v: unknown): boolean {
  return v === undefined || isNonNegativeInt(v);
}

const VALID_ARENA_SHAPES = new Set<ArenaShape>([
  "circle",
  "island",
  "clover",
  "peanut",
  "starfish",
  "waves",
]);

const VALID_MAP_IDS = new Set<string>(ARENA_MAPS.map((m) => m.id));

function isOptionalArenaShape(v: unknown): boolean {
  return (
    v === undefined ||
    (typeof v === "string" && VALID_ARENA_SHAPES.has(v as ArenaShape))
  );
}

function isOptionalMapId(v: unknown): boolean {
  return v === undefined || (typeof v === "string" && VALID_MAP_IDS.has(v));
}

function isOptionalFiniteNumber(v: unknown): boolean {
  return v === undefined || isFiniteNumber(v);
}

function isGameStatus(v: unknown): v is GameStatus {
  return v === "idle" || v === "playing" || v === "gameover";
}

function isPointPair(v: unknown): v is [number, number] {
  return Array.isArray(v) && v.length === 2 && isFiniteNumber(v[0]) && isFiniteNumber(v[1]);
}

function isTrailPoints(v: unknown, maxLen = 512): v is [number, number][] {
  return Array.isArray(v) && v.length <= maxLen && v.every(isPointPair);
}

function isNetworkPlayerInfo(v: unknown): v is NetworkPlayerInfo {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    isOwnerId(p.id) &&
    isString(p.clientId, 128) &&
    p.clientId.length > 0 &&
    isString(p.name, 64) &&
    isString(p.color, 32) &&
    isString(p.characterId, 64) &&
    typeof p.isHost === "boolean" &&
    (p.isBot === undefined || typeof p.isBot === "boolean")
  );
}

const VALID_POWERUP_TYPES = new Set<PowerUpType>([
  "speed",
  "shield",
  "freeze",
  "double",
]);

function isPowerUpType(v: unknown): v is PowerUpType {
  return typeof v === "string" && VALID_POWERUP_TYPES.has(v as PowerUpType);
}

function isNetworkPowerUpEffect(v: unknown): v is NetworkPowerUpEffect {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return isPowerUpType(e.type) && isFiniteNumber(e.remainingSec) && e.remainingSec >= 0;
}

function isNetworkPowerUpPickup(v: unknown): v is NetworkPowerUpPickup {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    isNonNegativeInt(p.id) &&
    isPowerUpType(p.type) &&
    isFiniteNumber(p.x) &&
    isFiniteNumber(p.y) &&
    isFiniteNumber(p.ageSec) &&
    p.ageSec >= 0 &&
    isFiniteNumber(p.lifetimeSec) &&
    p.lifetimeSec > 0
  );
}

function isNetworkPlayerState(v: unknown): v is NetworkPlayerState {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    isOwnerId(p.id) &&
    isFiniteNumber(p.x) &&
    isFiniteNumber(p.y) &&
    isFiniteNumber(p.angle) &&
    typeof p.isOutside === "boolean" &&
    typeof p.isAlive === "boolean" &&
    isNonNegativeInt(p.ownedCount) &&
    (p.kills === undefined || isNonNegativeInt(p.kills)) &&
    (p.trail === undefined || isTrailPoints(p.trail, 256)) &&
    (p.effects === undefined ||
      (Array.isArray(p.effects) &&
        p.effects.length <= 8 &&
        p.effects.every(isNetworkPowerUpEffect))) &&
    (p.frozenSec === undefined ||
      (isFiniteNumber(p.frozenSec) && p.frozenSec >= 0))
  );
}

function isPlayersArray<T>(v: unknown, guard: (item: unknown) => item is T): v is T[] {
  return Array.isArray(v) && v.length <= 16 && v.every(guard);
}

export function decodeMessage(raw: string): NetMessage | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const msg = parsed as Record<string, unknown>;
    if (msg.v !== 1 || typeof msg.type !== "string") {
      return null;
    }

    switch (msg.type) {
      case "DISCOVER_PING":
        return isString(msg.clientId, 128) && msg.clientId.length > 0
          ? (msg as unknown as NetMessage)
          : null;

      case "DISCOVER_PONG":
        return isString(msg.roomName, 64) &&
          isString(msg.hostName, 64) &&
          isNonNegativeInt(msg.playerCount) &&
          isNonNegativeInt(msg.maxPlayers) &&
          isPort(msg.port)
          ? (msg as unknown as NetMessage)
          : null;

      case "JOIN_REQUEST":
        return isOptionalSeq(msg.seq) &&
          isString(msg.clientId, 128) &&
          msg.clientId.length > 0 &&
          isString(msg.name, 64) &&
          isString(msg.color, 32) &&
          isString(msg.characterId, 64)
          ? (msg as unknown as NetMessage)
          : null;

      case "JOIN_ACCEPT":
        return isOptionalSeq(msg.seq) &&
          isOwnerId(msg.playerId) &&
          isPlayersArray(msg.players, isNetworkPlayerInfo)
          ? (msg as unknown as NetMessage)
          : null;

      case "JOIN_REJECT":
        return isOptionalSeq(msg.seq) && isString(msg.reason, 200)
          ? (msg as unknown as NetMessage)
          : null;

      case "LOBBY_UPDATE":
        return isOptionalSeq(msg.seq) && isPlayersArray(msg.players, isNetworkPlayerInfo)
          ? (msg as unknown as NetMessage)
          : null;

      case "START_MATCH": {
        if (
          !isOptionalSeq(msg.seq) ||
          !isPlayersArray(msg.players, isNetworkPlayerInfo) ||
          !isFiniteNumber(msg.arenaRadius) ||
          msg.arenaRadius <= 0 ||
          !isOptionalArenaShape(msg.arenaShape) ||
          !isOptionalMapId(msg.mapId) ||
          !isOptionalFiniteNumber(msg.arenaSeed) ||
          !isNonNegativeInt(msg.maskSize) ||
          msg.maskSize <= 0 ||
          !isFiniteNumber(msg.matchDurationSec) ||
          msg.matchDurationSec <= 0 ||
          !isFiniteNumber(msg.startedAtMs)
        ) {
          return null;
        }
        // Reject conflicting mapId and arenaShape so engine and renderer agree
        if (msg.mapId !== undefined && msg.arenaShape !== undefined) {
          const mapShape = getMapById(msg.mapId as MapId).shape;
          if (msg.arenaShape !== mapShape) {
            return null;
          }
        }
        return msg as unknown as NetMessage;
      }

      case "INPUT":
        return isOwnerId(msg.playerId) &&
          isNonNegativeInt(msg.seq) &&
          isFiniteNumber(msg.angle)
          ? (msg as unknown as NetMessage)
          : null;

      case "STATE":
        return isNonNegativeInt(msg.tick) &&
          isFiniteNumber(msg.timeRemainingSec) &&
          msg.timeRemainingSec >= 0 &&
          isGameStatus(msg.status) &&
          isPlayersArray(msg.players, isNetworkPlayerState) &&
          (msg.pickups === undefined ||
            (Array.isArray(msg.pickups) &&
              msg.pickups.length <= 16 &&
              msg.pickups.every(isNetworkPowerUpPickup)))
          ? (msg as unknown as NetMessage)
          : null;

      case "CAPTURE":
        return isNonNegativeInt(msg.seq) &&
          isOwnerId(msg.playerId) &&
          isTrailPoints(msg.points, 512)
          ? (msg as unknown as NetMessage)
          : null;

      case "LEAVE":
        return isOptionalSeq(msg.seq) && isOwnerId(msg.playerId)
          ? (msg as unknown as NetMessage)
          : null;

      case "ACK":
        return isNonNegativeInt(msg.ackSeq) ? (msg as unknown as NetMessage) : null;

      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function packTrail(trail: Vec2[], maxPoints = 90): [number, number][] {
  if (trail.length <= maxPoints) {
    return trail.map((p) => [round2(p.x), round2(p.y)]);
  }
  // Keep start, evenly sampled middle, and end so the whole loop stays accurate
  const out: [number, number][] = [];
  const step = (trail.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    const idx = Math.round(i * step);
    const p = trail[idx];
    out.push([round2(p.x), round2(p.y)]);
  }
  return out;
}

export function unpackTrail(points: [number, number][]): Vec2[] {
  return points.map(([x, y]) => ({ x, y }));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
