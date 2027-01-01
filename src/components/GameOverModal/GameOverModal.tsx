import { Pressable, Text, View } from "react-native";
import { COINS_PER_KILL, COINS_PER_WIN } from "@/core";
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
  if (!visible) {
    return null;
  }

  const killCoins = kills * COINS_PER_KILL;
  const winCoins = didWin ? COINS_PER_WIN : 0;

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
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
          <Text style={styles.rewardTotal}>+{coinsEarned} 🪙</Text>
          <Text style={styles.rewardBreakdown}>
            Kills: +{killCoins}
            {didWin ? `  •  Win: +${winCoins}` : ""}
          </Text>
        </View>

        <Pressable style={styles.playAgainOuter} onPress={onPlayAgain}>
          <View style={styles.playAgainInner}>
            <Text style={styles.playAgainText}>PLAY AGAIN</Text>
          </View>
        </Pressable>

        <Pressable style={styles.lobbyButton} onPress={onLobby}>
          <Text style={styles.lobbyText}>Back to Lobby</Text>
        </Pressable>
      </View>
    </View>
  );
}
