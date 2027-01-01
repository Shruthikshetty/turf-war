import { Pressable, Text, View } from "react-native";
import type { MatchSize } from "@/types";
import { styles } from "./GameModeSection.style";

interface GameModeSectionProps {
  playerColor: string;
  selectedMapName: string;
  matchSize: MatchSize;
  matchMins: number;
  onOpenPlaySetup: () => void;
  onOpenMultiplayer: () => void;
}

export function GameModeSection({
  playerColor,
  selectedMapName,
  matchSize,
  matchMins,
  onOpenPlaySetup,
  onOpenMultiplayer,
}: GameModeSectionProps) {
  const isTeamMode = matchSize === 4;

  return (
    <View style={styles.modesSection}>
      <Pressable
        onPress={onOpenPlaySetup}
        accessibilityLabel="Choose arena and game mode"
        style={({ pressed }) => [
          styles.modeCardActive,
          pressed && styles.onlineBannerPressed,
        ]}
      >
        <View style={styles.modeArenaPreview}>
          <View style={styles.modeArenaCircle}>
            <View
              style={[styles.modeArenaBlue, { backgroundColor: playerColor }]}
            />
            <View style={styles.modeArenaRed} />
          </View>
        </View>

        <View style={styles.modeCardBody}>
          <View style={styles.modeTitleRow}>
            <Text style={styles.modeCardTitle}>
              {isTeamMode ? "2v2 Team Battle" : "1v1 Solo vs Bot"}
            </Text>
            <View style={styles.sizePill}>
              <Text style={styles.sizePillText}>{selectedMapName} ›</Text>
            </View>
          </View>
          <Text style={styles.modeCardMeta}>
            {isTeamMode
              ? `You + 1 Ally vs 2 Bots • ${matchMins}:00`
              : `1v1 Duel • ${matchMins}:00 • Random AI Role`}
          </Text>
        </View>
      </Pressable>

      <Pressable
        onPress={onOpenMultiplayer}
        accessibilityLabel="Open local hotspot multiplayer"
        style={({ pressed }) => [
          styles.onlineBanner,
          pressed && styles.onlineBannerPressed,
        ]}
      >
        <Text style={styles.onlineLockIcon}>📡</Text>
        <Text style={styles.onlineBannerText}>
          Local Hotspot (UDP) — Host or Join ›
        </Text>
      </Pressable>
    </View>
  );
}
