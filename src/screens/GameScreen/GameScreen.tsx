import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { GameCanvas, GameOverModal, HudOverlay } from "@/components";
import { DEFAULT_GAME_CONFIG, GameEngine } from "@/core";
import { useGameStore } from "@/store";
import type { GameSnapshot } from "@/types";
import { styles } from "./GameScreen.style";

export function GameScreen() {
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const bestPercentage = useGameStore((s) => s.bestPercentage);
  const snapshot = useGameStore((s) => s.snapshot);
  const setSnapshot = useGameStore((s) => s.setSnapshot);

  const engineRef = useRef<GameEngine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = new GameEngine(
      { botCount: DEFAULT_GAME_CONFIG.botCount },
      { name: playerName, color: playerColor }
    );
  }

  const [resetSignal, setResetSignal] = useState(0);

  // Immediately replace any previous match snapshot (e.g. gameover) with the new engine's state
  useEffect(() => {
    const engine = engineRef.current;
    if (engine) {
      setSnapshot(engine.getSnapshot());
    }
  }, [setSnapshot]);

  // Keep player customization synced if user returns from lobby with new color/name
  useEffect(() => {
    engineRef.current?.setLocalCustomization({
      name: playerName,
      color: playerColor,
    });
  }, [playerName, playerColor]);

  const handleAngleChange = useCallback((angleRad: number) => {
    engineRef.current?.setTargetAngle(1, angleRad);
  }, []);

  const handleSnapshot = useCallback(
    (next: GameSnapshot) => {
      setSnapshot(next);
    },
    [setSnapshot]
  );

  const handlePlayAgain = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    engine.reset();
    setResetSignal((prev) => prev + 1);
    setSnapshot(engine.getSnapshot());
  }, [setSnapshot]);

  const handleBackToLobby = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }, []);

  return (
    <View style={styles.container}>
      <GameCanvas
        engineRef={engineRef as React.MutableRefObject<GameEngine>}
        resetSignal={resetSignal}
        selectedCharacterId={selectedCharacterId}
        onAngleChange={handleAngleChange}
        onSnapshot={handleSnapshot}
      />

      <HudOverlay
        snapshot={snapshot}
        playerColor={playerColor}
        onBack={handleBackToLobby}
      />

      <GameOverModal
        visible={snapshot.status === "gameover"}
        finalPercentage={snapshot.playerPercentage}
        bestPercentage={bestPercentage}
        rank={snapshot.playerRank}
        onPlayAgain={handlePlayAgain}
        onLobby={handleBackToLobby}
      />
    </View>
  );
}
