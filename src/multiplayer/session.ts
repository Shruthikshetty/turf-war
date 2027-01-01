import { DEFAULT_GAME_CONFIG, PLAYER_PALETTES } from "@/core";
import type { GameStatus, OwnerId, Vec2 } from "@/types";
import {
  DEFAULT_UDP_PORT,
  MAX_LOCAL_PLAYERS,
  packTrail,
  type NetMessage,
  type NetworkPlayerInfo,
  type NetworkPlayerState,
} from "./protocol";
import type { ClientTransport, DiscoveredRoom, HostTransport, PeerEndpoint } from "./transport";
import { UdpClientTransport, UdpHostTransport } from "./udpTransport";

export type MultiplayerRole = "none" | "host" | "client";

export interface MatchStartPayload {
  players: NetworkPlayerInfo[];
  arenaRadius: number;
  maskSize: number;
  matchDurationSec: number;
  startedAtMs: number;
}

type VoidListener = () => void;
type MatchStartListener = (payload: MatchStartPayload) => void;
type StateListener = (payload: {
  tick: number;
  timeRemainingSec: number;
  status: GameStatus;
  players: NetworkPlayerState[];
}) => void;
type CaptureListener = (playerId: OwnerId, points: [number, number][]) => void;
type InputListener = (playerId: OwnerId, angle: number) => void;

function createClientId(): string {
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Coordinates a Host or Client session over any transport (UDP on local
 * hotspot today, WebSocket/WebRTC relay for internet play later).
 */
export class MultiplayerSession {
  public readonly clientId = createClientId();
  public role: MultiplayerRole = "none";
  public localPlayerId: OwnerId = 1;
  public players: NetworkPlayerInfo[] = [];
  public hostPort = DEFAULT_UDP_PORT;

  private hostTransport: HostTransport | null = null;
  private clientTransport: ClientTransport | null = null;
  private unsubTransport: (() => void) | null = null;
  private peerToPlayerId = new Map<string, OwnerId>();
  private inputSeq = 0;
  private captureSeq = 0;
  private stateTick = 0;
  private lastInputSentAt = 0;
  private lastStateSentAt = 0;

  private lobbyListeners = new Set<VoidListener>();
  private matchStartListeners = new Set<MatchStartListener>();
  private stateListeners = new Set<StateListener>();
  private captureListeners = new Set<CaptureListener>();
  private inputListeners = new Set<InputListener>();

  public onLobbyChange(cb: VoidListener): () => void {
    this.lobbyListeners.add(cb);
    return () => this.lobbyListeners.delete(cb);
  }

  public onMatchStart(cb: MatchStartListener): () => void {
    this.matchStartListeners.add(cb);
    return () => this.matchStartListeners.delete(cb);
  }

  public onState(cb: StateListener): () => void {
    this.stateListeners.add(cb);
    return () => this.stateListeners.delete(cb);
  }

  public onCapture(cb: CaptureListener): () => void {
    this.captureListeners.add(cb);
    return () => this.captureListeners.delete(cb);
  }

  public onInput(cb: InputListener): () => void {
    this.inputListeners.add(cb);
    return () => this.inputListeners.delete(cb);
  }

  public async startHost(profile: {
    name: string;
    color: string;
    characterId: string;
    port?: number;
    transport?: HostTransport;
  }): Promise<{ port: number }> {
    this.stop();
    const transport = profile.transport ?? new UdpHostTransport();
    const port = profile.port ?? DEFAULT_UDP_PORT;
    const { port: boundPort } = await transport.start(port);

    this.hostTransport = transport;
    this.role = "host";
    this.localPlayerId = 1;
    this.hostPort = boundPort;
    this.peerToPlayerId.clear();

    const hostPlayer: NetworkPlayerInfo = {
      id: 1,
      clientId: this.clientId,
      name: profile.name.trim() || "Host",
      color: profile.color,
      characterId: profile.characterId,
      isHost: true,
    };
    this.players = [hostPlayer];
    this.syncDiscoveryInfo();

    this.unsubTransport = transport.onMessage((peer, msg) => {
      this.handleHostMessage(peer, msg);
    });

    this.emitLobby();
    return { port: boundPort };
  }

  public async discoverRooms(
    onRoom: (room: DiscoveredRoom) => void,
    transport?: ClientTransport
  ): Promise<void> {
    if (!this.clientTransport) {
      this.clientTransport = transport ?? new UdpClientTransport();
    }
    await this.clientTransport.discover?.(onRoom, DEFAULT_UDP_PORT, 7000);
  }

  public stopDiscovery(): void {
    this.clientTransport?.stopDiscovery?.();
  }

  public async joinHost(profile: {
    address: string;
    port?: number;
    name: string;
    color: string;
    characterId: string;
    transport?: ClientTransport;
  }): Promise<void> {
    const existing = this.clientTransport;
    this.stop();
    const transport = profile.transport ?? existing ?? new UdpClientTransport();
    this.clientTransport = transport;
    this.role = "client";

    await transport.connect(profile.address, profile.port ?? DEFAULT_UDP_PORT);

    this.unsubTransport = transport.onMessage((msg) => {
      this.handleClientMessage(msg);
    });

    transport.send(
      {
        type: "JOIN_REQUEST",
        v: 1,
        clientId: this.clientId,
        name: profile.name.trim() || "Player",
        color: profile.color,
        characterId: profile.characterId,
      },
      true
    );
  }

  public startMatch(): void {
    if (this.role !== "host" || !this.hostTransport) {
      return;
    }

    const matchPlayers: NetworkPlayerInfo[] = [...this.players];
    // Auto-fill odd player counts with 1 bot so every match has an even count (2 or 4).
    if (matchPlayers.length % 2 === 1 && matchPlayers.length < MAX_LOCAL_PLAYERS) {
      const usedColors = new Set(matchPlayers.map((p) => p.color.toUpperCase()));
      const botPalette =
        PLAYER_PALETTES.find((pal) => !usedColors.has(pal.color.toUpperCase())) ??
        PLAYER_PALETTES[1];
      matchPlayers.push({
        id: this.allocatePlayerIdFrom(matchPlayers),
        clientId: `bot-${Date.now()}`,
        name: "Chicken Bot",
        color: botPalette.color,
        characterId: "cube-chicken",
        isHost: false,
        isBot: true,
      });
    }

    this.players = matchPlayers;

    const payload: MatchStartPayload = {
      players: [...matchPlayers],
      arenaRadius: DEFAULT_GAME_CONFIG.arenaRadius,
      maskSize: DEFAULT_GAME_CONFIG.maskSize,
      matchDurationSec: DEFAULT_GAME_CONFIG.matchDurationSec,
      startedAtMs: Date.now(),
    };

    this.hostTransport.broadcast(
      {
        type: "START_MATCH",
        v: 1,
        ...payload,
      },
      true
    );
    this.matchStartListeners.forEach((cb) => cb(payload));
  }

  /** Client → Host steering input (throttled ~25 Hz). */
  public sendInput(angle: number): void {
    if (this.role !== "client" || !this.clientTransport) {
      return;
    }
    const now = Date.now();
    if (now - this.lastInputSentAt < 38) {
      return;
    }
    this.lastInputSentAt = now;
    this.inputSeq += 1;
    this.clientTransport.send(
      {
        type: "INPUT",
        v: 1,
        playerId: this.localPlayerId,
        seq: this.inputSeq,
        angle,
      },
      false
    );
  }

  /** Host → Clients compact authoritative state snapshot (throttled ~20 Hz). */
  public broadcastState(
    timeRemainingSec: number,
    status: GameStatus,
    players: NetworkPlayerState[],
    force = false
  ): void {
    if (this.role !== "host" || !this.hostTransport) {
      return;
    }
    const now = Date.now();
    if (!force && now - this.lastStateSentAt < 50) {
      return;
    }
    this.lastStateSentAt = now;
    this.stateTick += 1;
    this.hostTransport.broadcast(
      {
        type: "STATE",
        v: 1,
        tick: this.stateTick,
        timeRemainingSec,
        status,
        players,
      },
      false
    );
  }

  /** Host → Clients reliable capture event so clients update their own mask. */
  public broadcastCapture(playerId: OwnerId, trail: Vec2[]): void {
    if (this.role !== "host" || !this.hostTransport) {
      return;
    }
    this.captureSeq += 1;
    this.hostTransport.broadcast(
      {
        type: "CAPTURE",
        v: 1,
        seq: this.captureSeq,
        playerId,
        points: packTrail(trail, 110),
      },
      true
    );
  }

  public stop(): void {
    if (this.role === "client" && this.clientTransport?.isConnected()) {
      this.clientTransport.send(
        { type: "LEAVE", v: 1, playerId: this.localPlayerId },
        false
      );
    }
    this.unsubTransport?.();
    this.unsubTransport = null;
    this.hostTransport?.stop();
    this.hostTransport = null;
    this.clientTransport?.disconnect();
    this.clientTransport = null;
    this.peerToPlayerId.clear();
    this.role = "none";
    this.players = [];
    this.emitLobby();
  }

  private handleHostMessage(peer: PeerEndpoint, msg: NetMessage): void {
    if (!this.hostTransport) return;

    if (msg.type === "JOIN_REQUEST") {
      const existing = this.players.find((p) => p.clientId === msg.clientId);
      if (existing) {
        this.peerToPlayerId.set(peer.id, existing.id);
        this.hostTransport.sendTo(
          peer.id,
          { type: "JOIN_ACCEPT", v: 1, playerId: existing.id, players: this.players },
          true
        );
        return;
      }

      if (this.players.length >= MAX_LOCAL_PLAYERS) {
        this.hostTransport.sendTo(
          peer.id,
          { type: "JOIN_REJECT", v: 1, reason: "Room is full" },
          true
        );
        return;
      }

      const nextId = this.allocatePlayerId();
      const usedColors = new Set(
        this.players.map((p) => p.color.toUpperCase())
      );
      let assignedColor = msg.color;
      if (!assignedColor || usedColors.has(assignedColor.toUpperCase())) {
        const fallback =
          PLAYER_PALETTES.find(
            (pal) => !usedColors.has(pal.color.toUpperCase())
          ) ?? PLAYER_PALETTES[(nextId - 1) % PLAYER_PALETTES.length];
        assignedColor = fallback.color;
      }

      const player: NetworkPlayerInfo = {
        id: nextId,
        clientId: msg.clientId,
        name: msg.name.trim() || `Player ${nextId}`,
        color: assignedColor,
        characterId: msg.characterId,
        isHost: false,
      };
      this.players = [...this.players, player];
      this.peerToPlayerId.set(peer.id, nextId);
      this.syncDiscoveryInfo();

      this.hostTransport.sendTo(
        peer.id,
        { type: "JOIN_ACCEPT", v: 1, playerId: nextId, players: this.players },
        true
      );
      this.hostTransport.broadcast(
        { type: "LOBBY_UPDATE", v: 1, players: this.players },
        true
      );
      this.emitLobby();
      return;
    }

    if (msg.type === "INPUT") {
      const mappedId = this.peerToPlayerId.get(peer.id) ?? msg.playerId;
      this.inputListeners.forEach((cb) => cb(mappedId, msg.angle));
      return;
    }

    if (msg.type === "LEAVE") {
      const leavingId = this.peerToPlayerId.get(peer.id) ?? msg.playerId;
      this.peerToPlayerId.delete(peer.id);
      this.players = this.players.filter((p) => p.id !== leavingId);
      this.syncDiscoveryInfo();
      this.hostTransport.broadcast(
        { type: "LOBBY_UPDATE", v: 1, players: this.players },
        true
      );
      this.emitLobby();
    }
  }

  private handleClientMessage(msg: NetMessage): void {
    if (msg.type === "JOIN_ACCEPT") {
      this.localPlayerId = msg.playerId;
      this.players = msg.players;
      this.emitLobby();
      return;
    }
    if (msg.type === "LOBBY_UPDATE") {
      this.players = msg.players;
      this.emitLobby();
      return;
    }
    if (msg.type === "START_MATCH") {
      this.players = msg.players;
      this.emitLobby();
      this.matchStartListeners.forEach((cb) =>
        cb({
          players: msg.players,
          arenaRadius: msg.arenaRadius,
          maskSize: msg.maskSize,
          matchDurationSec: msg.matchDurationSec,
          startedAtMs: msg.startedAtMs,
        })
      );
      return;
    }
    if (msg.type === "STATE") {
      this.stateListeners.forEach((cb) =>
        cb({
          tick: msg.tick,
          timeRemainingSec: msg.timeRemainingSec,
          status: msg.status,
          players: msg.players,
        })
      );
      return;
    }
    if (msg.type === "CAPTURE") {
      this.captureListeners.forEach((cb) => cb(msg.playerId, msg.points));
    }
  }

  private allocatePlayerId(): OwnerId {
    return this.allocatePlayerIdFrom(this.players);
  }

  private allocatePlayerIdFrom(list: NetworkPlayerInfo[]): OwnerId {
    const used = new Set(list.map((p) => p.id));
    for (let id = 2; id <= MAX_LOCAL_PLAYERS + 2; id += 1) {
      if (!used.has(id)) return id;
    }
    return list.length + 1;
  }

  private syncDiscoveryInfo(): void {
    if (!this.hostTransport) return;
    const host = this.players.find((p) => p.isHost);
    this.hostTransport.setDiscoveryInfo({
      roomName: `${host?.name ?? "Turf.io"}'s Room`,
      hostName: host?.name ?? "Host",
      playerCount: this.players.length,
      maxPlayers: MAX_LOCAL_PLAYERS,
    });
  }

  private emitLobby(): void {
    this.lobbyListeners.forEach((cb) => cb());
  }
}

/** Singleton active session shared between MultiplayerScreen and GameScreen. */
export const multiplayerSession = new MultiplayerSession();
