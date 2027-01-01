import type { GameStatus, OwnerId, Vec2 } from "@/types";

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

export interface NetworkPlayerState {
  id: OwnerId;
  x: number;
  y: number;
  angle: number;
  isOutside: boolean;
  isAlive: boolean;
  ownedCount: number;
  /** Compact trail tail sent while outside owned territory. */
  trail?: [number, number][];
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

export function decodeMessage(raw: string): NetMessage | null {
  try {
    const parsed = JSON.parse(raw) as NetMessage;
    if (!parsed || typeof parsed !== "object" || parsed.v !== 1 || !parsed.type) {
      return null;
    }
    return parsed;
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
