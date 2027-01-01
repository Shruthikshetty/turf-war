export {
  DEFAULT_UDP_PORT,
  MAX_LOCAL_PLAYERS,
  decodeMessage,
  encodeMessage,
  packTrail,
  unpackTrail,
} from "./protocol";
export type {
  NetMessage,
  NetworkPlayerInfo,
  NetworkPlayerState,
} from "./protocol";
export type {
  ClientTransport,
  DiscoveredRoom,
  HostTransport,
  PeerEndpoint,
} from "./transport";
export {
  UdpClientTransport,
  UdpHostTransport,
  isUdpAvailable,
} from "./udpTransport";
export { getHotspotIpHint, getLocalIpAddress } from "./network";
export {
  MultiplayerSession,
  multiplayerSession,
  type MatchStartPayload,
  type MultiplayerRole,
} from "./session";
