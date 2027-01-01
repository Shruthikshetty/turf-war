import { Pressable, Text, View } from "react-native";
import type { GameSnapshot } from "@/types";
import { styles } from "./HudOverlay.style";

interface HudOverlayProps {
  snapshot: GameSnapshot;
  playerColor: string;
  onBack: () => void;
}

export function HudOverlay({
  snapshot,
  playerColor,
  onBack,
}: HudOverlayProps) {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.leftGroup}>
        <Pressable
          style={styles.backButton}
          onPress={onBack}
          accessibilityLabel="Back to Lobby"
        >
          <Text style={styles.backIcon}>←</Text>
        </Pressable>

        <View style={styles.scorePill}>
          <View style={[styles.colorDot, { backgroundColor: playerColor }]} />
          <Text style={styles.percentText}>
            {snapshot.playerPercentage.toFixed(1)}%
          </Text>
        </View>
      </View>

      <View style={styles.boardCard}>
        <Text style={styles.boardTitle}>LEADERS</Text>
        {snapshot.leaderboard.map((entry) => (
          <View key={entry.id} style={styles.boardRow}>
            <Text style={styles.boardName} numberOfLines={1}>
              #{entry.rank} {entry.name}
            </Text>
            <Text style={styles.boardPct}>
              {entry.percentage.toFixed(1)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
