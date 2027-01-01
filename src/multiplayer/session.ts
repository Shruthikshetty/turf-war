import { DEFAULT_MAP_ID, getMapById, type MapId } from "@/constants";
import { DEFAULT_GAME_CONFIG, PLAYER_PALETTES } from "@/core";
import type { ArenaShape, GameStatus, OwnerId, Vec2 } from "@/types";
import {
  DEFAULT_UDP_PORT,
  MAX_LOCAL_PLAYERS,
  packTrail,
  type NetMessage,
  type NetworkPlayerInfo,
  type NetworkPlayerState,
  type NetworkPowerUpPickup,
} from "./protocol";
import type {
  ClientTransport,
  DiscoveredRoom,
  HostTransport,
  PeerEndpoint,
} from "./transport";
import { UdpClientTransport, UdpHostTransport } from "./udpTransport";

export type MultiplayerRole = "none" | "host" | "client";

export interface MatchStartPayload {
  players: NetworkPlayerInfo[];
  arenaRadius: number;
  arenaShape?: ArenaShape;
  arenaSeed?: number;
  mapId?: MapId;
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
  pickups?: NetworkPowerUpPickup[];
}) => void;
type CaptureListener = (playerId: OwnerId, points: [number, number][]) => void;
type InputListener = (playerId: OwnerId, angle: number) => void;
type PlayerLeaveListener = (playerId: OwnerId) => void;

interface PendingCapture {
  playerId: OwnerId;
  points: [number, number][];
}

const INPUT_THROTTLE_MS = 38;
const JOIN_TIMEOUT_MS = 8000;
const MAX_PENDING_CAPTURES = 200;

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
  public currentMapId: MapId = DEFAULT_MAP_ID;
  public currentArenaShape: ArenaShape = "circle";
  public currentArenaRadius: number = DEFAULT_GAME_CONFIG.arenaRadius;
  public currentArenaSeed = 1;

  private hostTransport: HostTransport | null = null;
  private clientTransport: ClientTransport | null = null;
  private pendingHostTransport: HostTransport | null = null;
  private pendingClientTransport: ClientTransport | null = null;
  private unsubTransport: (() => void) | null = null;
  private peerToPlayerId = new Map<string, OwnerId>();
  private lastAcceptedInputSeq = new Map<OwnerId, number>();
  private sessionGen = 0;
  private matchActive = false;
  private inputSeq = 0;
  private captureSeq = 0;
  private stateTick = 0;
  private lastAcceptedStateTick = -1;
  private lastInputSentAt = 0;
  private lastStateSentAt = 0;
  private pendingInputAngle: number | null = null;
  private pendingInputTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingCaptures: PendingCapture[] = [];
  private pendingJoin: {
    resolve: () => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  private lobbyListeners = new Set<VoidListener>();
  private matchStartListeners = new Set<MatchStartListener>();
  private stateListeners = new Set<StateListener>();
  private captureListeners = new Set<CaptureListener>();
  private inputListeners = new Set<InputListener>();
  private playerLeaveListeners = new Set<PlayerLeaveListener>();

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
    if (this.pendingCaptures.length > 0) {
      const queued = this.pendingCaptures;
      this.pendingCaptures = [];
      for (let i = 0; i < queued.length; i += 1) {
        const cap = queued[i];
        cb(cap.playerId, cap.points);
      }
    }
    return () => this.captureListeners.delete(cb);
  }

  public onInput(cb: InputListener): () => void {
    this.inputListeners.add(cb);
    return () => this.inputListeners.delete(cb);
  }

  public onPlayerLeave(cb: PlayerLeaveListener): () => void {
    this.playerLeaveListeners.add(cb);
    return () => this.playerLeaveListeners.delete(cb);
  }

  public async startHost(profile: {
    name: string;
    color: string;
    characterId: string;
    port?: number;
    transport?: HostTransport;
  }): Promise<{ port: number }> {
    this.stop();
    const gen = this.sessionGen;
    const transport = profile.transport ?? new UdpHostTransport();
    const port = profile.port ?? DEFAULT_UDP_PORT;
    this.pendingHostTransport = transport;

    let boundPort: number;
    try {
      const started = await transport.start(port);
      boundPort = started.port;
    } catch (err) {
      if (this.pendingHostTransport === transport) {
        this.pendingHostTransport = null;
      }
      transport.stop();
      throw err;
    }

    if (this.pendingHostTransport === transport) {
      this.pendingHostTransport = null;
    }
    if (gen !== this.sessionGen) {
      transport.stop();
      throw new Error("Session start cancelled.");
    }

    this.hostTransport = transport;
    this.role = "host";
    this.localPlayerId = 1;
    this.hostPort = boundPort;
    this.peerToPlayerId.clear();
    this.lastAcceptedInputSeq.clear();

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
    transport?: ClientTransport,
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
    const gen = this.sessionGen;
    const transport = profile.transport ?? existing ?? new UdpClientTransport();
    this.pendingClientTransport = transport;

    try {
      await transport.connect(
        profile.address,
        profile.port ?? DEFAULT_UDP_PORT,
      );
    } catch (err) {
      if (this.pendingClientTransport === transport) {
        this.pendingClientTransport = null;
      }
      transport.disconnect();
      throw err;
    }

    if (this.pendingClientTransport === transport) {
      this.pendingClientTransport = null;
    }
    if (gen !== this.sessionGen) {
      transport.disconnect();
      throw new Error("Join cancelled.");
    }

    this.clientTransport = transport;
    this.role = "client";

    this.unsubTransport = transport.onMessage((msg) => {
      this.handleClientMessage(msg);
    });

    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingJoin?.timer === timer) {
          this.pendingJoin = null;
          this.stop();
          reject(
            new Error(
              "Join request timed out. Check the host IP and hotspot connection.",
            ),
          );
        }
      }, JOIN_TIMEOUT_MS);

      this.pendingJoin = { resolve, reject, timer };

      transport.send(
        {
          type: "JOIN_REQUEST",
          v: 1,
          clientId: this.clientId,
          name: profile.name.trim() || "Player",
          color: profile.color,
          characterId: profile.characterId,
        },
        true,
      );
    });
  }

  public startMatch(options: { mapId?: MapId } = {}): void {
    if (this.role !== "host" || !this.hostTransport) {
      return;
    }

    const matchPlayers: NetworkPlayerInfo[] = [...this.players];
    // Auto-fill odd player counts with 1 bot so every match has an even count (2 or 4).
    if (
      matchPlayers.length % 2 === 1 &&
      matchPlayers.length < MAX_LOCAL_PLAYERS
    ) {
      const usedColors = new Set(
        matchPlayers.map((p) => p.color.toUpperCase()),
      );
      const botPalette =
        PLAYER_PALETTES.find(
          (pal) => !usedColors.has(pal.color.toUpperCase()),
        ) ?? PLAYER_PALETTES[1];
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
    this.matchActive = true;
    this.stateTick = 0;
    this.lastAcceptedInputSeq.clear();
    this.pendingCaptures = [];

    const selectedMap = getMapById(options.mapId ?? DEFAULT_MAP_ID);
    const arenaSeed = Math.floor(Math.random() * 100000) + 1;
    this.currentMapId = selectedMap.id;
    this.currentArenaShape = selectedMap.shape;
    this.currentArenaRadius = selectedMap.arenaRadius;
    this.currentArenaSeed = arenaSeed;

    const payload: MatchStartPayload = {
      players: [...matchPlayers],
      arenaRadius: selectedMap.arenaRadius,
      arenaShape: selectedMap.shape,
      arenaSeed,
      mapId: selectedMap.id,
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
      true,
    );
    this.matchStartListeners.forEach((cb) => cb(payload));
  }

  /** Client → Host steering input (throttled ~25 Hz, always flushes latest angle). */
  public sendInput(angle: number): void {
    if (this.role !== "client" || !this.clientTransport) {
      return;
    }
    const now = Date.now();
    const elapsed = now - this.lastInputSentAt;
    if (elapsed < INPUT_THROTTLE_MS) {
      this.pendingInputAngle = angle;
      if (!this.pendingInputTimer) {
        this.pendingInputTimer = setTimeout(() => {
          this.pendingInputTimer = null;
          if (this.pendingInputAngle === null) {
            return;
          }
          const nextAngle = this.pendingInputAngle;
          this.pendingInputAngle = null;
          this.dispatchInput(nextAngle);
        }, INPUT_THROTTLE_MS - elapsed);
      }
      return;
    }
    this.clearPendingInput();
    this.dispatchInput(angle);
  }

  private dispatchInput(angle: number): void {
    if (this.role !== "client" || !this.clientTransport) {
      return;
    }
    this.lastInputSentAt = Date.now();
    this.inputSeq += 1;
    this.clientTransport.send(
      {
        type: "INPUT",
        v: 1,
        playerId: this.localPlayerId,
        seq: this.inputSeq,
        angle,
      },
      false,
    );
  }

  private clearPendingInput(): void {
    if (this.pendingInputTimer) {
      clearTimeout(this.pendingInputTimer);
      this.pendingInputTimer = null;
    }
    this.pendingInputAngle = null;
  }

  private clearPendingJoin(err?: Error): void {
    if (!this.pendingJoin) {
      return;
    }
    const pending = this.pendingJoin;
    this.pendingJoin = null;
    clearTimeout(pending.timer);
    if (err) {
      pending.reject(err);
    } else {
      pending.resolve();
    }
  }

  /** Host → Clients compact authoritative state snapshot (throttled ~20 Hz). */
  public broadcastState(
    timeRemainingSec: number,
    status: GameStatus,
    players: NetworkPlayerState[],
    force = false,
    pickups?: NetworkPowerUpPickup[],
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
        ...(pickups !== undefined ? { pickups } : {}),
      },
      false,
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
      true,
    );
  }

  /** Notifies peers when the host leaves an active match so clients don't stall. */
  public leaveMatch(): void {
    if (!this.matchActive) {
      return;
    }
    this.matchActive = false;
    this.pendingCaptures = [];
    if (this.role === "host" && this.hostTransport) {
      this.hostTransport.broadcast(
        { type: "LEAVE", v: 1, playerId: this.localPlayerId },
        true,
      );
    }
  }

  public stop(): void {
    this.sessionGen += 1;
    this.clearPendingInput();
    this.clearPendingJoin(new Error("Session stopped."));
    if (this.role === "client" && this.clientTransport?.isConnected()) {
      this.clientTransport.send(
        { type: "LEAVE", v: 1, playerId: this.localPlayerId },
        false,
      );
    }
    this.unsubTransport?.();
    this.unsubTransport = null;
    this.pendingHostTransport?.stop();
    this.pendingHostTransport = null;
    this.pendingClientTransport?.disconnect();
    this.pendingClientTransport = null;
    this.hostTransport?.stop();
    this.hostTransport = null;
    this.clientTransport?.disconnect();
    this.clientTransport = null;
    this.peerToPlayerId.clear();
    this.lastAcceptedInputSeq.clear();
    this.pendingCaptures = [];
    this.lastAcceptedStateTick = -1;
    this.matchActive = false;
    this.role = "none";
    this.players = [];
    this.emitLobby();
  }

  private handleHostMessage(peer: PeerEndpoint, msg: NetMessage): void {
    if (!this.hostTransport) return;

    if (msg.type === "JOIN_REQUEST") {
      const existing = this.players.find((p) => p.clientId === msg.clientId);
      if (existing) {
        if (
          existing.isHost ||
          this.peerToPlayerId.get(peer.id) !== existing.id
        ) {
          this.hostTransport.sendTo(
            peer.id,
            { type: "JOIN_REJECT", v: 1, reason: "Player ID already in use" },
            true,
          );
          return;
        }
        this.hostTransport.sendTo(
          peer.id,
          {
            type: "JOIN_ACCEPT",
            v: 1,
            playerId: existing.id,
            players: this.players,
          },
          true,
        );
        return;
      }

      if (this.players.length >= MAX_LOCAL_PLAYERS) {
        this.hostTransport.sendTo(
          peer.id,
          { type: "JOIN_REJECT", v: 1, reason: "Room is full" },
          true,
        );
        return;
      }

      const nextId = this.allocatePlayerId();
      const usedColors = new Set(
        this.players.map((p) => p.color.toUpperCase()),
      );
      let assignedColor = msg.color;
      if (!assignedColor || usedColors.has(assignedColor.toUpperCase())) {
        const fallback =
          PLAYER_PALETTES.find(
            (pal) => !usedColors.has(pal.color.toUpperCase()),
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
        true,
      );
      this.hostTransport.broadcast(
        { type: "LOBBY_UPDATE", v: 1, players: this.players },
        true,
      );
      this.emitLobby();
      return;
    }

    if (msg.type === "INPUT") {
      const mappedId = this.peerToPlayerId.get(peer.id);
      if (mappedId === undefined) {
        return;
      }
      const lastSeq = this.lastAcceptedInputSeq.get(mappedId) ?? -1;
      if (msg.seq <= lastSeq) {
        return;
      }
      this.lastAcceptedInputSeq.set(mappedId, msg.seq);
      this.inputListeners.forEach((cb) => cb(mappedId, msg.angle));
      return;
    }

    if (msg.type === "LEAVE") {
      const leavingId = this.peerToPlayerId.get(peer.id);
      if (leavingId === undefined) {
        return;
      }
      this.peerToPlayerId.delete(peer.id);
      this.lastAcceptedInputSeq.delete(leavingId);
      this.players = this.players.filter((p) => p.id !== leavingId);
      this.syncDiscoveryInfo();
      this.hostTransport.broadcast(
        { type: "LOBBY_UPDATE", v: 1, players: this.players },
        true,
      );
      if (this.matchActive) {
        this.hostTransport.broadcast(
          { type: "LEAVE", v: 1, playerId: leavingId },
          true,
        );
        this.playerLeaveListeners.forEach((cb) => cb(leavingId));
      }
      this.emitLobby();
    }
  }

  private handleClientMessage(msg: NetMessage): void {
    if (msg.type === "JOIN_ACCEPT") {
      this.localPlayerId = msg.playerId;
      this.players = msg.players;
      this.clearPendingJoin();
      this.emitLobby();
      return;
    }
    if (msg.type === "JOIN_REJECT") {
      const reason = msg.reason || "Host rejected the join request.";
      this.clearPendingJoin(new Error(reason));
      this.stop();
      return;
    }
    if (msg.type === "LOBBY_UPDATE") {
      this.players = msg.players;
      this.emitLobby();
      return;
    }
    if (msg.type === "LEAVE") {
      this.players = this.players.filter((p) => p.id !== msg.playerId);
      if (this.matchActive) {
        this.playerLeaveListeners.forEach((cb) => cb(msg.playerId));
      }
      this.emitLobby();
      return;
    }
    if (msg.type === "START_MATCH") {
      this.players = msg.players;
      const self = msg.players.find((p) => p.clientId === this.clientId);
      if (self) {
        this.localPlayerId = self.id;
      }
      this.matchActive = true;
      const resolvedMap = getMapById(msg.mapId ?? DEFAULT_MAP_ID);
      const canonicalShape =
        msg.mapId !== undefined
          ? resolvedMap.shape
          : (msg.arenaShape ?? resolvedMap.shape);
      this.currentMapId = resolvedMap.id;
      this.currentArenaShape = canonicalShape;
      this.currentArenaRadius = msg.arenaRadius;
      this.currentArenaSeed =
        msg.arenaSeed !== undefined && Number.isFinite(msg.arenaSeed)
          ? msg.arenaSeed
          : 1;
      this.lastAcceptedStateTick = -1;
      this.pendingCaptures = [];
      this.emitLobby();
      this.matchStartListeners.forEach((cb) =>
        cb({
          players: msg.players,
          arenaRadius: msg.arenaRadius,
          arenaShape: msg.arenaShape,
          arenaSeed: msg.arenaSeed,
          mapId: msg.mapId,
          maskSize: msg.maskSize,
          matchDurationSec: msg.matchDurationSec,
          startedAtMs: msg.startedAtMs,
        }),
      );
      return;
    }
    if (msg.type === "STATE") {
      if (msg.tick <= this.lastAcceptedStateTick) {
        return;
      }
      this.lastAcceptedStateTick = msg.tick;
      if (msg.status === "gameover") {
        this.matchActive = false;
        this.pendingCaptures = [];
      }
      this.stateListeners.forEach((cb) =>
        cb({
          tick: msg.tick,
          timeRemainingSec: msg.timeRemainingSec,
          status: msg.status,
          players: msg.players,
          pickups: msg.pickups,
        }),
      );
      return;
    }
    if (msg.type === "CAPTURE") {
      if (this.captureListeners.size === 0) {
        if (this.pendingCaptures.length < MAX_PENDING_CAPTURES) {
          this.pendingCaptures.push({
            playerId: msg.playerId,
            points: msg.points,
          });
        }
        return;
      }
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
