import { useEffect } from "react";
import { AppState } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useGameStore } from "@/store";
import { pauseMusic, preloadSfx, syncMusic } from "@/utils";

/**
 * main layout starting point of the app
 */
export default function RootLayout() {
  const soundEnabled = useGameStore((s) => s.soundEnabled);

  useEffect(() => {
    const timer = setTimeout(() => {
      preloadSfx();
      if (AppState.currentState === "active") {
        syncMusic(soundEnabled);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [soundEnabled]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncMusic(useGameStore.getState().soundEnabled);
      } else {
        pauseMusic();
      }
    });
    return () => {
      sub.remove();
      pauseMusic();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </GestureHandlerRootView>
  );
}
