import { Platform } from "react-native";
import {
  DEFAULT_UDP_PORT,
  RELIABLE_MESSAGE_TYPES,
  decodeMessage,
  encodeMessage,
  type NetMessage,
} from "./protocol";
import type {
  ClientTransport,
  DiscoveredRoom,
  HostTransport,
  PeerEndpoint,
} from "./transport";

interface UdpSocketLike {
  bind(port: number, callback?: (err?: Error | null) => void): void;
  send(
    buffer: Uint8Array | string,
    offset: number,
    length: number,
    port: number,
    address: string,
    callback?: (err?: Error | null) => void
  ): void;
  close(callback?: () => void): void;
  setBroadcast?(flag: boolean): void;
  on(event: "message", cb: (msg: Uint8Array, rinfo: { address: string; port: number }) => void): void;
  on(event: "error", cb: (err: Error) => void): void;
  on(event: "listening", cb: () => void): void;
  address(): { address: string; port: number };
}

interface UdpModuleLike {
  createSocket(options: { type: "udp4"; reusePort?: boolean } | "udp4"): UdpSocketLike;
}

interface PendingReliable {
  key: string;
  seq: number;
  address: string;
  port: number;
  payload: Uint8Array;
  msg: NetMessage;
  attempts: number;
  timer: ReturnType<typeof setTimeout>;
}

const RELIABLE_RETRY_MS = 140;
const RELIABLE_MAX_ATTEMPTS = 6;
const BROADCAST_ADDRESS = "255.255.255.255";

function loadUdpModule(): UdpModuleLike | null {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    // Lazy require so Expo Go / web won't crash on startup if native UdpSockets is absent.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("react-native-udp") as UdpModuleLike & { default?: UdpModuleLike };
    const candidate = typeof mod?.createSocket === "function" ? mod : mod?.default;
    return candidate && typeof candidate.createSocket === "function" ? candidate : null;
  } catch {
    return null;
  }
}

export function isUdpAvailable(): boolean {
  return loadUdpModule() !== null;
}

function stringToBytes(str: string): Uint8Array {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    bytes[i] = str.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function bytesToString(bytes: Uint8Array): string {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder().decode(bytes);
  }
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function makeEndpointId(address: string, port: number): string {
  return `${address}:${port}`;
}

export class UdpHostTransport implements HostTransport {
  public readonly kind = "udp" as const;

  private socket: UdpSocketLike | null = null;
  private running = false;
  private port = DEFAULT_UDP_PORT;
  private nextSeq = 1;
  private peers = new Map<string, PeerEndpoint>();
  private handlers = new Set<(peer: PeerEndpoint, msg: NetMessage) => void>();
  private deliveryFailureHandlers = new Set<(endpointId: string, msg: NetMessage) => void>();
  private pendingAcks = new Map<string, PendingReliable>();
  private seenSeqs = new Set<string>();
  private discoveryInfo = {
    roomName: "Turf.io Room",
    hostName: "Player 1",
    playerCount: 1,
    maxPlayers: 4,
  };

  public async start(port = DEFAULT_UDP_PORT): Promise<{ port: number }> {
    if (this.running) {
      return { port: this.port };
    }
    const udp = loadUdpModule();
    if (!udp) {
      throw new Error(
        "UDP sockets require a Development Build (react-native-udp is not available in Expo Go)."
      );
    }

    this.port = port;
    const socket = udp.createSocket({ type: "udp4", reusePort: true });
    this.socket = socket;

    return new Promise((resolve, reject) => {
      let settled = false;

      socket.on("error", (err) => {
        if (!settled) {
          settled = true;
          this.stop();
          reject(err);
        }
      });

      socket.on("message", (raw, rinfo) => {
        const msg = decodeMessage(bytesToString(raw));
        if (!msg) {
          return;
        }
        this.handleIncoming(rinfo.address, rinfo.port, msg);
      });

      socket.bind(port, (err?: Error | null) => {
        if (err) {
          if (!settled) {
            settled = true;
            this.stop();
            reject(err);
          }
          return;
        }
        try {
          socket.setBroadcast?.(true);
        } catch {
          // Some Android devices reject setBroadcast silently; direct IP still works.
        }
        if (!settled) {
          this.running = true;
          settled = true;
          resolve({ port: this.port });
        }
      });
    });
  }

  public stop(): void {
    this.running = false;
    this.pendingAcks.forEach((p) => clearTimeout(p.timer));
    this.pendingAcks.clear();
    this.seenSeqs.clear();
    this.peers.clear();
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // Ignore close errors during teardown.
      }
      this.socket = null;
    }
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setDiscoveryInfo(info: {
    roomName: string;
    hostName: string;
    playerCount: number;
    maxPlayers: number;
  }): void {
    this.discoveryInfo = info;
  }

  public getPeers(): PeerEndpoint[] {
    return Array.from(this.peers.values());
  }

  public onMessage(handler: (peer: PeerEndpoint, msg: NetMessage) => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  public onDeliveryFailed(handler: (endpointId: string, msg: NetMessage) => void): () => void {
    this.deliveryFailureHandlers.add(handler);
    return () => {
      this.deliveryFailureHandlers.delete(handler);
    };
  }

  public sendTo(endpointId: string, msg: NetMessage, reliable?: boolean): void {
    const peer = this.peers.get(endpointId);
    if (!peer) {
      return;
    }
    this.sendRaw(peer.address, peer.port, msg, reliable);
  }

  public broadcast(msg: NetMessage, reliable?: boolean): void {
    this.peers.forEach((peer) => {
      this.sendRaw(peer.address, peer.port, msg, reliable);
    });
  }

  private handleIncoming(address: string, port: number, msg: NetMessage): void {
    if (msg.type === "DISCOVER_PING") {
      this.sendRaw(
        address,
        port,
        {
          type: "DISCOVER_PONG",
          v: 1,
          roomName: this.discoveryInfo.roomName,
          hostName: this.discoveryInfo.hostName,
          playerCount: this.discoveryInfo.playerCount,
          maxPlayers: this.discoveryInfo.maxPlayers,
          port: this.port,
        },
        false
      );
      return;
    }

    if (msg.type === "ACK") {
      const key = `${makeEndpointId(address, port)}#${msg.ackSeq}`;
      const pending = this.pendingAcks.get(key);
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingAcks.delete(key);
      }
      return;
    }

    const endpointId = makeEndpointId(address, port);
    let peer = this.peers.get(endpointId);
    if (!peer) {
      peer = { id: endpointId, address, port };
      this.peers.set(endpointId, peer);
    }

    if ("seq" in msg && typeof msg.seq === "number" && RELIABLE_MESSAGE_TYPES.has(msg.type)) {
      this.sendRaw(address, port, { type: "ACK", v: 1, ackSeq: msg.seq }, false);
      const dedupeKey = `${endpointId}:${msg.type}:${msg.seq}`;
      if (this.seenSeqs.has(dedupeKey)) {
        return;
      }
      this.seenSeqs.add(dedupeKey);
      if (this.seenSeqs.size > 400) {
        const first = this.seenSeqs.values().next().value;
        if (first) this.seenSeqs.delete(first);
      }
    }

    this.handlers.forEach((handler) => handler(peer!, msg));
  }

  private sendRaw(address: string, port: number, msg: NetMessage, reliable?: boolean): void {
    if (!this.socket || !this.running) {
      return;
    }
    const shouldAck = reliable ?? RELIABLE_MESSAGE_TYPES.has(msg.type);
    let outgoing: NetMessage = msg;
    let seq: number | undefined;

    if (shouldAck && msg.type !== "ACK") {
      seq = this.nextSeq;
      this.nextSeq += 1;
      outgoing = { ...msg, seq } as NetMessage;
    }

    const bytes = stringToBytes(encodeMessage(outgoing));
    this.socket.send(bytes, 0, bytes.length, port, address);

    if (shouldAck && seq !== undefined) {
      const key = `${makeEndpointId(address, port)}#${seq}`;
      this.scheduleRetry({
        key,
        seq,
        address,
        port,
        payload: bytes,
        msg: outgoing,
        attempts: 1,
        timer: setTimeout(() => {}, 0),
      });
    }
  }

  private scheduleRetry(entry: PendingReliable): void {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      if (!this.running || !this.socket) {
        this.pendingAcks.delete(entry.key);
        return;
      }
      if (!this.pendingAcks.has(entry.key)) {
        return;
      }
      if (entry.attempts >= RELIABLE_MAX_ATTEMPTS) {
        this.pendingAcks.delete(entry.key);
        const endpointId = makeEndpointId(entry.address, entry.port);
        this.deliveryFailureHandlers.forEach((handler) => handler(endpointId, entry.msg));
        return;
      }
      entry.attempts += 1;
      this.socket.send(entry.payload, 0, entry.payload.length, entry.port, entry.address);
      this.scheduleRetry(entry);
    }, RELIABLE_RETRY_MS);
    this.pendingAcks.set(entry.key, entry);
  }
}

export class UdpClientTransport implements ClientTransport {
  public readonly kind = "udp" as const;

  private socket: UdpSocketLike | null = null;
  private discoveryTimer: ReturnType<typeof setInterval> | null = null;
  private discoveryTimeout: ReturnType<typeof setTimeout> | null = null;
  private hostAddress: string | null = null;
  private hostPort = DEFAULT_UDP_PORT;
  private connected = false;
  private nextSeq = 1;
  private handlers = new Set<(msg: NetMessage) => void>();
  private deliveryFailureHandlers = new Set<(endpointId: string, msg: NetMessage) => void>();
  private pendingAcks = new Map<string, PendingReliable>();
  private seenSeqs = new Set<string>();
  private onRoomCallback: ((room: DiscoveredRoom) => void) | null = null;

  public async discover(
    onRoom: (room: DiscoveredRoom) => void,
    port = DEFAULT_UDP_PORT,
    timeoutMs = 6000
  ): Promise<void> {
    const udp = loadUdpModule();
    if (!udp) {
      throw new Error(
        "UDP sockets require a Development Build (react-native-udp is not available in Expo Go)."
      );
    }

    this.stopDiscovery();
    this.onRoomCallback = onRoom;

    if (!this.socket) {
      await this.ensureSocket(udp);
    }

    const sendPing = () => {
      if (!this.socket) return;
      const payload = stringToBytes(
        encodeMessage({
          type: "DISCOVER_PING",
          v: 1,
          clientId: `scan-${Date.now()}`,
        })
      );
      this.socket.send(payload, 0, payload.length, port, BROADCAST_ADDRESS);
    };

    sendPing();
    this.discoveryTimer = setInterval(sendPing, 1200);
    this.discoveryTimeout = setTimeout(() => {
      this.discoveryTimeout = null;
      if (this.discoveryTimer) {
        clearInterval(this.discoveryTimer);
        this.discoveryTimer = null;
      }
    }, timeoutMs);
  }

  public stopDiscovery(): void {
    if (this.discoveryTimeout) {
      clearTimeout(this.discoveryTimeout);
      this.discoveryTimeout = null;
    }
    if (this.discoveryTimer) {
      clearInterval(this.discoveryTimer);
      this.discoveryTimer = null;
    }
    this.onRoomCallback = null;
  }

  public async connect(address: string, port = DEFAULT_UDP_PORT): Promise<void> {
    const udp = loadUdpModule();
    if (!udp) {
      throw new Error(
        "UDP sockets require a Development Build (react-native-udp is not available in Expo Go)."
      );
    }
    this.stopDiscovery();
    if (!this.socket) {
      await this.ensureSocket(udp);
    }
    this.hostAddress = address.trim();
    this.hostPort = port;
    this.connected = true;
  }

  public disconnect(): void {
    this.stopDiscovery();
    this.connected = false;
    this.hostAddress = null;
    this.pendingAcks.forEach((p) => clearTimeout(p.timer));
    this.pendingAcks.clear();
    this.seenSeqs.clear();
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // Ignore close errors.
      }
      this.socket = null;
    }
  }

  public isConnected(): boolean {
    return this.connected && this.hostAddress !== null;
  }

  public onMessage(handler: (msg: NetMessage) => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  public onDeliveryFailed(handler: (endpointId: string, msg: NetMessage) => void): () => void {
    this.deliveryFailureHandlers.add(handler);
    return () => {
      this.deliveryFailureHandlers.delete(handler);
    };
  }

  public send(msg: NetMessage, reliable?: boolean): void {
    if (!this.socket || !this.hostAddress || !this.connected) {
      return;
    }
    this.sendRaw(this.hostAddress, this.hostPort, msg, reliable);
  }

  private async ensureSocket(udp: UdpModuleLike): Promise<void> {
    const socket = udp.createSocket("udp4");
    this.socket = socket;

    return new Promise((resolve, reject) => {
      let settled = false;

      socket.on("error", (err) => {
        if (!settled) {
          settled = true;
          try {
            socket.close();
          } catch {
            // Ignore close errors.
          }
          if (this.socket === socket) {
            this.socket = null;
          }
          reject(err);
        }
      });

      socket.on("message", (raw, rinfo) => {
        const msg = decodeMessage(bytesToString(raw));
        if (!msg) return;

        if (msg.type === "DISCOVER_PONG") {
          this.onRoomCallback?.({
            id: makeEndpointId(rinfo.address, msg.port),
            address: rinfo.address,
            port: msg.port,
            roomName: msg.roomName,
            hostName: msg.hostName,
            playerCount: msg.playerCount,
            maxPlayers: msg.maxPlayers,
            lastSeenMs: Date.now(),
          });
          return;
        }

        // Ignore non-discovery packets from endpoints other than the selected host.
        if (
          !this.connected ||
          this.hostAddress === null ||
          rinfo.address !== this.hostAddress ||
          rinfo.port !== this.hostPort
        ) {
          return;
        }

        if (msg.type === "ACK") {
          const pending = this.pendingAcks.get(String(msg.ackSeq));
          if (pending) {
            clearTimeout(pending.timer);
            this.pendingAcks.delete(String(msg.ackSeq));
          }
          return;
        }

        if ("seq" in msg && typeof msg.seq === "number" && RELIABLE_MESSAGE_TYPES.has(msg.type)) {
          this.sendRaw(rinfo.address, rinfo.port, { type: "ACK", v: 1, ackSeq: msg.seq }, false);
          const dedupeKey = `${msg.type}:${msg.seq}`;
          if (this.seenSeqs.has(dedupeKey)) {
            return;
          }
          this.seenSeqs.add(dedupeKey);
          if (this.seenSeqs.size > 400) {
            const first = this.seenSeqs.values().next().value;
            if (first) this.seenSeqs.delete(first);
          }
        }

        this.handlers.forEach((handler) => handler(msg));
      });

      socket.bind(0, (err?: Error | null) => {
        if (err) {
          if (!settled) {
            settled = true;
            try {
              socket.close();
            } catch {
              // Ignore close errors.
            }
            if (this.socket === socket) {
              this.socket = null;
            }
            reject(err);
          }
          return;
        }
        try {
          socket.setBroadcast?.(true);
        } catch {
          // Ignore broadcast flag errors.
        }
        if (!settled) {
          settled = true;
          resolve();
        }
      });
    });
  }

  private sendRaw(address: string, port: number, msg: NetMessage, reliable?: boolean): void {
    if (!this.socket) return;

    const shouldAck = reliable ?? RELIABLE_MESSAGE_TYPES.has(msg.type);
    let outgoing: NetMessage = msg;
    let seq: number | undefined;

    if (shouldAck && msg.type !== "ACK") {
      seq = this.nextSeq;
      this.nextSeq += 1;
      outgoing = { ...msg, seq } as NetMessage;
    }

    const bytes = stringToBytes(encodeMessage(outgoing));
    this.socket.send(bytes, 0, bytes.length, port, address);

    if (shouldAck && seq !== undefined) {
      const key = String(seq);
      const entry: PendingReliable = {
        key,
        seq,
        address,
        port,
        payload: bytes,
        msg: outgoing,
        attempts: 1,
        timer: setTimeout(() => {}, 0),
      };
      this.scheduleRetry(entry);
    }
  }

  private scheduleRetry(entry: PendingReliable): void {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      if (!this.socket || !this.connected || !this.pendingAcks.has(entry.key)) {
        this.pendingAcks.delete(entry.key);
        return;
      }
      if (entry.attempts >= RELIABLE_MAX_ATTEMPTS) {
        this.pendingAcks.delete(entry.key);
        const endpointId = makeEndpointId(entry.address, entry.port);
        this.deliveryFailureHandlers.forEach((handler) => handler(endpointId, entry.msg));
        return;
      }
      entry.attempts += 1;
      this.socket.send(entry.payload, 0, entry.payload.length, entry.port, entry.address);
      this.scheduleRetry(entry);
    }, RELIABLE_RETRY_MS);
    this.pendingAcks.set(entry.key, entry);
  }
}
