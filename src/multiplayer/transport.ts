import type { NetMessage } from "./protocol";

export interface PeerEndpoint {
  id: string;
  address: string;
  port: number;
}

export interface DiscoveredRoom {
  id: string;
  address: string;
  port: number;
  roomName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  lastSeenMs: number;
}

/**
 * Transport-agnostic Host interface.
 * Implement with UDP for local hotspot now, or WebSocket/WebRTC relay for
 * internet play later without changing lobby or game sync code.
 */
export interface HostTransport {
  readonly kind: "udp" | "websocket";
  start(port?: number): Promise<{ port: number }>;
  stop(): void;
  isRunning(): boolean;
  setDiscoveryInfo(info: {
    roomName: string;
    hostName: string;
    playerCount: number;
    maxPlayers: number;
  }): void;
  sendTo(endpointId: string, msg: NetMessage, reliable?: boolean): void;
  broadcast(msg: NetMessage, reliable?: boolean): void;
  getPeers(): PeerEndpoint[];
  onMessage(handler: (peer: PeerEndpoint, msg: NetMessage) => void): () => void;
}

/**
 * Transport-agnostic Client interface.
 */
export interface ClientTransport {
  readonly kind: "udp" | "websocket";
  discover?(
    onRoom: (room: DiscoveredRoom) => void,
    port?: number,
    timeoutMs?: number
  ): Promise<void>;
  stopDiscovery?(): void;
  connect(address: string, port?: number): Promise<void>;
  disconnect(): void;
  isConnected(): boolean;
  send(msg: NetMessage, reliable?: boolean): void;
  onMessage(handler: (msg: NetMessage) => void): () => void;
}
