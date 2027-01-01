import { Platform } from "react-native";

/**
 * Best-effort local IP lookup for displaying on the Host screen.
 * On Android/iOS mobile hotspots the host IP is typically 192.168.43.1 (older Android),
 * 192.168.x.1 (newer Android), or 172.20.10.1 (iOS).
 */
export async function getLocalIpAddress(): Promise<string | null> {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    // Optional dependency: if expo-network isn't installed yet, fall back cleanly.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const network = require("expo-network") as {
      getIpAddressAsync?: () => Promise<string>;
    };
    const ip = await network?.getIpAddressAsync?.();
    if (!ip || ip === "0.0.0.0" || ip === "::") {
      return null;
    }
    return ip;
  } catch {
    return null;
  }
}

export function getHotspotIpHint(): string {
  return Platform.OS === "ios" ? "172.20.10.1" : "192.168.43.1";
}
