import { Pressable, ScrollView, Text, View } from "react-native";
import { ARENA_MAPS, type MapId } from "@/constants";
import { styles } from "./MapSelector.style";

interface MapSelectorProps {
  selectedMapId: MapId;
  playerLevel: number;
  onSelectMap: (id: MapId) => void;
}

/**
 * Horizontal selector showing 5 themed arenas unlocked by player level.
 */
export function MapSelector({
  selectedMapId,
  playerLevel,
  onSelectMap,
}: MapSelectorProps) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>ARENA</Text>
        <Text style={styles.sectionHint}>Unlock by Level</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {ARENA_MAPS.map((map) => {
          const isUnlocked = playerLevel >= map.unlockLevel;
          const isSelected = isUnlocked && map.id === selectedMapId;

          return (
            <Pressable
              key={map.id}
              disabled={!isUnlocked}
              onPress={() => onSelectMap(map.id)}
              accessibilityLabel={
                isUnlocked
                  ? `Select ${map.name} arena`
                  : `${map.name} locked until level ${map.unlockLevel}`
              }
              style={({ pressed }) => [
                styles.card,
                !isUnlocked && styles.cardLocked,
                isSelected && [
                  styles.cardSelected,
                  { borderColor: map.accentColor },
                ],
                isUnlocked && pressed && styles.cardPressed,
              ]}
            >
              <View
                style={[
                  styles.previewDisc,
                  {
                    backgroundColor: map.floorEdge,
                    borderColor: map.accentColor,
                  },
                ]}
              >
                <View
                  style={[
                    styles.previewInner,
                    { backgroundColor: map.floorCenter },
                  ]}
                >
                  <View
                    style={[
                      styles.previewRing,
                      { borderColor: map.ringColor },
                    ]}
                  />
                </View>
                {!isUnlocked ? (
                  <View style={styles.lockOverlay}>
                    <Text style={styles.lockIcon}>🔒</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.mapName} numberOfLines={1}>
                {map.name}
              </Text>

              {isSelected ? (
                <Text style={[styles.badgeText, { color: map.accentColor }]}>
                  ACTIVE
                </Text>
              ) : !isUnlocked ? (
                <Text style={styles.lockLevelText}>Lv.{map.unlockLevel}</Text>
              ) : (
                <Text style={styles.unlockedText}>READY</Text>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
