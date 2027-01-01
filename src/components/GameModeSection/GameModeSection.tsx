import { Pressable, Text, View } from "react-native";
import type { MatchSize } from "@/types";
import { styles } from "./GameModeSection.style";

interface GameModeSectionProps {
  playerColor: string;
  matchSize: MatchSize;
  onChangeMatchSize: (size: MatchSize) => void;
  matchMins: number;
  onOpenMultiplayer: () => void;
}

export function GameModeSection({
  playerColor,
  matchSize,
  onChangeMatchSize,
  matchMins,
  onOpenMultiplayer,
}: GameModeSectionProps) {
  const isTeamMode = matchSize === 4;

  return (
    <View style={styles.modesSection}>
      <View style={styles.modeCardActive}>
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
            <View style={styles.sizeToggleRow}>
              <Pressable
                onPress={() => onChangeMatchSize(2)}
                accessibilityLabel="Switch to 2 player mode"
                style={[
                  styles.sizePill,
                  !isTeamMode && styles.sizePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.sizePillText,
                    !isTeamMode && styles.sizePillTextActive,
                  ]}
                >
                  2P
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onChangeMatchSize(4)}
                accessibilityLabel="Switch to 4 player mode"
                style={[
                  styles.sizePill,
                  isTeamMode && styles.sizePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.sizePillText,
                    isTeamMode && styles.sizePillTextActive,
                  ]}
                >
                  4P
                </Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.modeCardMeta}>
            {isTeamMode
              ? `You + 1 Ally vs 2 Bots • ${matchMins}:00 • Random AI Roles`
              : `1v1 Duel • ${matchMins}:00 • Random AI Role`}
          </Text>
        </View>
      </View>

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
