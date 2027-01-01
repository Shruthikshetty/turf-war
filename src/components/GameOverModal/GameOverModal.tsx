import { Pressable, Text, View } from "react-native";
import { styles } from "./GameOverModal.style";

interface GameOverModalProps {
  visible: boolean;
  finalPercentage: number;
  bestPercentage: number;
  rank: number;
  onPlayAgain: () => void;
  onLobby: () => void;
}

export function GameOverModal({
  visible,
  finalPercentage,
  bestPercentage,
  rank,
  onPlayAgain,
  onLobby,
}: GameOverModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={styles.title}>GAME OVER</Text>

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
            <Text style={styles.statLabel}>RANK</Text>
            <Text style={styles.statValue}>#{rank}</Text>
          </View>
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
