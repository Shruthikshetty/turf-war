import { Pressable, Text, View } from "react-native";
import { styles } from "./GameModeSection.style";

interface GameModeSectionProps {
  playerColor: string;
  botCount: number;
  matchMins: number;
  onOpenMultiplayer: () => void;
}

export function GameModeSection({
  playerColor,
  botCount,
  matchMins,
  onOpenMultiplayer,
}: GameModeSectionProps) {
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
            <Text style={styles.modeCardTitle}>Solo vs Bot</Text>
            <View style={styles.modeSelectedPill}>
              <Text style={styles.modeSelectedText}>ACTIVE</Text>
            </View>
          </View>
          <Text style={styles.modeCardMeta}>
            {`1v${botCount} • ${matchMins}:00 Match • Instant Win at 100%`}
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
