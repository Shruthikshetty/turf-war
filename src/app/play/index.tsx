import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { TactileButton } from "@/components";
import { ARENA_MAPS, getMapById } from "@/constants";
import { DEFAULT_GAME_CONFIG } from "@/core";
import { useSafeBack } from "@/hooks";
import { getLevelFromXp, useGameStore } from "@/store";
import { styles } from "@/styles/play.style";

export default function PlaySetupScreen() {
  const selectedMapId = useGameStore((s) => s.selectedMapId);
  const matchSize = useGameStore((s) => s.matchSize);
  const xp = useGameStore((s) => s.xp);
  const playerColor = useGameStore((s) => s.playerColor);
  const setSelectedMapId = useGameStore((s) => s.setSelectedMapId);
  const setMatchSize = useGameStore((s) => s.setMatchSize);

  const playerLevel = getLevelFromXp(xp);
  const selectedMap = getMapById(selectedMapId);
  const matchMins = Math.max(
    1,
    Math.round(DEFAULT_GAME_CONFIG.matchDurationSec / 60),
  );

  const handleBack = useSafeBack();

  const handleStartMatch = () => {
    router.push("/game" as Href);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.bgOrb} />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            style={styles.backButton}
            accessibilityLabel="Back to Lobby"
          >
            <Text style={styles.backIcon}>←</Text>
          </Pressable>
          <Text style={styles.headerTitle}>MATCH SETUP</Text>
          <View style={styles.levelPill}>
            <Text style={styles.levelText}>Lv.{playerLevel}</Text>
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Mode Selection: 1v1 vs 2v2 */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>MODE</Text>
            <View style={styles.modeRow}>
              <Pressable
                onPress={() => setMatchSize(2)}
                accessibilityLabel="Select 1v1 Duel"
                style={({ pressed }) => [
                  styles.modeCard,
                  matchSize === 2 && styles.modeCardActive,
                  pressed && styles.cardPressed,
                ]}
              >
                <Text style={styles.modeEmoji}>⚔️</Text>
                <Text style={styles.modeTitle}>1v1 Duel</Text>
                <Text style={styles.modeSub}>2 Players • {matchMins}:00</Text>
              </Pressable>

              <Pressable
                onPress={() => setMatchSize(4)}
                accessibilityLabel="Select 2v2 Team Battle"
                style={({ pressed }) => [
                  styles.modeCard,
                  matchSize === 4 && styles.modeCardActive,
                  pressed && styles.cardPressed,
                ]}
              >
                <Text style={styles.modeEmoji}>🛡️</Text>
                <Text style={styles.modeTitle}>2v2 Teams</Text>
                <Text style={styles.modeSub}>You + Ally vs 2 Bots</Text>
              </Pressable>
            </View>
          </View>

          {/* Arena Selection: 5 maps with distinct sizes & themes */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>ARENA</Text>
              <Text style={styles.sectionHint}>Unlock by Level</Text>
            </View>

            <View style={styles.mapList}>
              {ARENA_MAPS.map((map) => {
                const isUnlocked = playerLevel >= map.unlockLevel;
                const isSelected = isUnlocked && map.id === selectedMapId;
                const isIsland = map.shape === "island";
                const isClover = map.shape === "clover";
                const isPeanut = map.shape === "peanut";
                const isStarfish = map.shape === "starfish";
                const isWaves = map.shape === "waves";
                const previewW = isPeanut ? 48 : 42;
                const previewH = isPeanut ? 30 : 42;
                const baseR = isWaves ? 16 : 21;

                return (
                  <Pressable
                    key={map.id}
                    disabled={!isUnlocked}
                    onPress={() => setSelectedMapId(map.id)}
                    accessibilityLabel={
                      isUnlocked
                        ? `Select ${map.name} arena`
                        : `${map.name} locked until level ${map.unlockLevel}`
                    }
                    style={({ pressed }) => [
                      styles.mapCard,
                      !isUnlocked && styles.mapCardLocked,
                      isSelected && [
                        styles.mapCardSelected,
                        { borderColor: map.accentColor },
                      ],
                      isUnlocked && pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={styles.previewBox}>
                      <View
                        style={[
                          styles.previewDisc,
                          {
                            width: previewW,
                            height: previewH,
                            borderRadius: baseR,
                            borderTopLeftRadius: isIsland
                              ? 26
                              : isClover
                                ? 24
                                : isStarfish
                                  ? 10
                                  : baseR,
                            borderBottomRightRadius: isIsland
                              ? 28
                              : isClover
                                ? 12
                                : isStarfish
                                  ? 24
                                  : baseR,
                            borderTopRightRadius: isIsland
                              ? 12
                              : isClover
                                ? 24
                                : isStarfish
                                  ? 24
                                  : baseR,
                            borderBottomLeftRadius: isIsland
                              ? 16
                              : isClover
                                ? 22
                                : isStarfish
                                  ? 10
                                  : baseR,
                            backgroundColor: map.floorEdge,
                            borderColor: map.accentColor,
                            transform: isWaves
                              ? [{ rotate: "18deg" }]
                              : undefined,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.previewInner,
                            {
                              backgroundColor: map.floorCenter,
                              borderRadius: Math.max(6, baseR - 5),
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.previewRing,
                              {
                                borderColor: map.ringColor,
                                borderRadius: Math.max(4, baseR - 9),
                              },
                            ]}
                          />
                        </View>
                      </View>
                    </View>

                    <View style={styles.mapInfo}>
                      <View style={styles.mapTitleRow}>
                        <Text style={styles.mapName}>{map.name}</Text>
                        <View
                          style={[
                            styles.sizeChip,
                            {
                              borderColor: isSelected
                                ? map.accentColor
                                : undefined,
                            },
                          ]}
                        >
                          <Text style={styles.sizeChipText}>
                            {map.shapeLabel}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.mapMeta}>{map.spaceLabel}</Text>
                    </View>

                    {!isUnlocked ? (
                      <View style={styles.lockPill}>
                        <Text style={styles.lockPillText}>
                          🔒 Lv.{map.unlockLevel}
                        </Text>
                      </View>
                    ) : isSelected ? (
                      <View
                        style={[
                          styles.selectedDot,
                          { backgroundColor: playerColor },
                        ]}
                      >
                        <Text style={styles.checkText}>✓</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Start Match CTA */}
        <View style={styles.footer}>
          <TactileButton
            label="▶ START MATCH"
            badgeLabel={`${selectedMap.name} • ${matchSize === 4 ? "2v2" : "1v1"}`}
            showHighlight
            size="lg"
            onPress={handleStartMatch}
            style={styles.startButton}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
