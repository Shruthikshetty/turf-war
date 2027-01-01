import { Pressable, Text, View } from "react-native";
import type { GameSnapshot } from "@/types";
import { styles } from "./HudOverlay.style";

interface HudOverlayProps {
  snapshot: GameSnapshot;
  playerColor: string;
  onBack: () => void;
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function HudOverlay({
  snapshot,
  playerColor,
  onBack,
}: HudOverlayProps) {
  const localEntry = snapshot.leaderboard.find((e) => e.isLocalPlayer);
  const localTeamId = localEntry?.teamId;
  const hasTeams = localTeamId !== undefined;

  const bluePct = hasTeams
    ? snapshot.leaderboard
        .filter((e) => e.teamId === localTeamId)
        .reduce((sum, e) => sum + e.percentage, 0)
    : (localEntry?.percentage ?? snapshot.playerPercentage);
  const enemyEntries = hasTeams
    ? snapshot.leaderboard.filter((e) => e.teamId !== localTeamId)
    : snapshot.leaderboard.filter((e) => !e.isLocalPlayer);
  const redPct = enemyEntries.reduce((sum, e) => sum + e.percentage, 0);
  const redColor = enemyEntries[0]?.color ?? "#F43F5E";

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
          <Text style={styles.percentText}>{bluePct.toFixed(1)}%</Text>
        </View>

        <View style={styles.scorePill}>
          <View style={[styles.colorDot, { backgroundColor: redColor }]} />
          <Text style={styles.percentText}>{redPct.toFixed(1)}%</Text>
        </View>

        <View style={styles.scorePill} accessibilityLabel="Kills">
          <Text style={styles.percentText}>⚔ {snapshot.playerKills}</Text>
        </View>
      </View>

      <View style={styles.scorePill}>
        <Text style={styles.percentText}>
          {formatTime(snapshot.timeRemainingSec)}
        </Text>
      </View>

      {snapshot.status === "playing" && snapshot.respawnInSec > 0 ? (
        <View style={styles.respawnBanner} pointerEvents="none">
          <Text style={styles.respawnText}>
            Respawning in {snapshot.respawnInSec}s…
          </Text>
        </View>
      ) : null}
    </View>
  );
}
