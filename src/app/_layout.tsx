import { useEffect, useState } from "react";
import { Animated, AppState, Image, StyleSheet } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useGameStore } from "@/store";
import { pauseMusic, preloadSfx, syncMusic } from "@/utils";
import splashImage from "../../assets/images/splash.png";

/**
 * main layout starting point of the app
 */
export default function RootLayout() {
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const [showSplash, setShowSplash] = useState(true);
  const [splashOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }).start(() => {
        setShowSplash(false);
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [splashOpacity]);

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
      {showSplash ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.splashOverlay,
            { opacity: splashOpacity },
          ]}
        >
          <Image
            source={splashImage}
            style={styles.splashImage}
            resizeMode="cover"
          />
        </Animated.View>
      ) : null}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    backgroundColor: "#0B112B",
    zIndex: 999,
  },
  splashImage: {
    width: "100%",
    height: "100%",
  },
});
