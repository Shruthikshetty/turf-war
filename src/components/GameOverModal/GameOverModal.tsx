import { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { COINS_PER_KILL, COINS_PER_WIN } from "@/core";
import { TactileButton } from "@/components/TactileButton/TactileButton";
import { styles } from "./GameOverModal.style";

interface GameOverModalProps {
  visible: boolean;
  finalPercentage: number;
  bestPercentage: number;
  kills: number;
  coinsEarned: number;
  rank: number;
  didWin: boolean;
  onPlayAgain: () => void;
  onLobby: () => void;
}

export function GameOverModal({
  visible,
  finalPercentage,
  bestPercentage,
  kills,
  coinsEarned,
  rank,
  didWin,
  onPlayAgain,
  onLobby,
}: GameOverModalProps) {
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [cardScale] = useState(() => new Animated.Value(0.82));
  const [cardTranslateY] = useState(() => new Animated.Value(28));
  const [displayedCoins, setDisplayedCoins] = useState(0);

  useEffect(() => {
    if (!visible) {
      return;
    }

    backdropOpacity.setValue(0);
    cardScale.setValue(0.82);
    cardTranslateY.setValue(28);

    const entrance = Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 6,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]);
    entrance.start();

    const durationMs = 650;
    const startTime = Date.now();
    const intervalId = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedCoins(Math.round(coinsEarned * eased));
      if (progress >= 1) {
        clearInterval(intervalId);
      }
    }, 24);

    return () => {
      entrance.stop();
      clearInterval(intervalId);
    };
  }, [backdropOpacity, cardScale, cardTranslateY, coinsEarned, visible]);

  if (!visible) {
    return null;
  }

  const shownCoins = coinsEarned <= 0 ? 0 : displayedCoins;

  const killCoins = kills * COINS_PER_KILL;
  const winCoins = didWin ? COINS_PER_WIN : 0;

  return (
    <Animated.View style={[styles.overlay, { opacity: backdropOpacity }]}>
      <Animated.View
        style={[
          styles.card,
          {
            transform: [{ translateY: cardTranslateY }, { scale: cardScale }],
          },
        ]}
      >
        <Text style={styles.title}>{didWin ? "VICTORY!" : "GAME OVER"}</Text>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>CAPTURED</Text>
            <Text style={styles.statValue}>{finalPercentage.toFixed(1)}%</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>BEST</Text>
            <Text style={styles.statValue}>{bestPercentage.toFixed(1)}%</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>KILLS</Text>
            <Text style={styles.statValue}>{kills}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>RANK</Text>
            <Text style={styles.statValue}>#{rank}</Text>
          </View>
        </View>

        <View style={styles.rewardCard}>
          <Text style={styles.rewardTotal}>+{shownCoins} 🪙</Text>
          <Text style={styles.rewardBreakdown}>
            Kills: +{killCoins}
            {didWin ? `  •  Win: +${winCoins}` : ""}
          </Text>
        </View>

        <TactileButton
          label="PLAY AGAIN"
          onPress={onPlayAgain}
          style={styles.playAgainButton}
        />

        <Pressable style={styles.lobbyButton} onPress={onLobby}>
          <Text style={styles.lobbyText}>Back to Lobby</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
