import { Platform } from "react-native";

type HapticsModule = typeof import("expo-haptics");

const isNative = Platform.OS === "ios" || Platform.OS === "android";
let cachedHaptics: HapticsModule | null | undefined;

function getHaptics(): HapticsModule | null {
  if (!isNative) {
    return null;
  }
  if (cachedHaptics !== undefined) {
    return cachedHaptics;
  }
  try {
    // Lazy-load so older dev builds without the native module don't crash on startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedHaptics = require("expo-haptics") as HapticsModule;
  } catch {
    cachedHaptics = null;
  }
  return cachedHaptics;
}

export function hapticTap(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function hapticCapture(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function hapticKill(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Success
  ).catch(() => {});
}

export function hapticDeath(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Error
  ).catch(() => {});
}

export function hapticVictory(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Success
  ).catch(() => {});
}

export function hapticGameOver(): void {
  const Haptics = getHaptics();
  if (!Haptics) {
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
}
