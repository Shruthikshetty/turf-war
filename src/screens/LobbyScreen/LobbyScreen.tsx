import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { CHARACTERS, getCharacterById } from "@/constants";
import { DEFAULT_GAME_CONFIG, PLAYER_PALETTES } from "@/core";
import { useGameStore } from "@/store";
import { styles } from "./LobbyScreen.style";

const NEXT_SKIN_TARGET_PCT = 25;
const GRID_COLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const GRID_ROWS = [0, 1, 2, 3, 4, 5] as const;

export function LobbyScreen() {
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const bestPercentage = useGameStore((s) => s.bestPercentage);
  const coins = useGameStore((s) => s.coins);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const setPlayerColor = useGameStore((s) => s.setPlayerColor);
  const setSelectedCharacterId = useGameStore((s) => s.setSelectedCharacterId);
  const toggleSound = useGameStore((s) => s.toggleSound);

  const [isEditingName, setIsEditingName] = useState(false);
  const [isPlayPressed, setIsPlayPressed] = useState(false);
  const [showSettingsTip, setShowSettingsTip] = useState(false);

  const selectedCharacter = getCharacterById(selectedCharacterId);
  const selectedIndex = useMemo(
    () => CHARACTERS.findIndex((c) => c.id === selectedCharacter.id),
    [selectedCharacter.id],
  );

  const [bobAnim] = useState(() => new Animated.Value(0));
  const [breathAnim] = useState(() => new Animated.Value(1));
  const [logoTiltAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(bobAnim, {
            toValue: -9,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(bobAnim, {
            toValue: 0,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(breathAnim, {
            toValue: 1.04,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(breathAnim, {
            toValue: 0.98,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    const logoLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoTiltAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(logoTiltAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    floatLoop.start();
    logoLoop.start();
    return () => {
      floatLoop.stop();
      logoLoop.stop();
    };
  }, [bobAnim, breathAnim, logoTiltAnim]);

  const logoRotate = logoTiltAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["-3.5deg", "-1.5deg"],
  });
  const logoScale = logoTiltAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.035],
  });

  const handleOpenCharacters = () => {
    router.push("/characters" as Href);
  };

  const handleCycleCharacter = (direction: -1 | 1) => {
    const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIndex =
      (safeIndex + direction + CHARACTERS.length) % CHARACTERS.length;
    setSelectedCharacterId(CHARACTERS[nextIndex].id);
  };

  const handlePlayNow = () => {
    const trimmed = playerName.trim();
    if (!trimmed) {
      setPlayerName("Player 1");
    }
    router.push("/game" as Href);
  };

  const skinProgressRatio = Math.min(
    1,
    Math.max(0, bestPercentage / NEXT_SKIN_TARGET_PCT),
  );
  const botCount = DEFAULT_GAME_CONFIG.botCount;
  const botBadgeLabel = `⚡ vs ${botCount} ${botCount === 1 ? "Bot" : "Bots"}`;
  const matchMins = Math.max(1, Math.round(DEFAULT_GAME_CONFIG.matchDurationSec / 60));

  const shadowScale = bobAnim.interpolate({
    inputRange: [-9, 0],
    outputRange: [0.84, 1],
  });
  const shadowOpacity = bobAnim.interpolate({
    inputRange: [-9, 0],
    outputRange: [0.28, 0.55],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Background depth: radial spotlight + horizon glow + perspective turf grid */}
      <View pointerEvents="none" style={styles.bgLayer}>
        <View style={styles.spotlightPurple} />
        <View style={styles.spotlightCyan} />

        <View style={styles.horizonContainer}>
          <View style={styles.horizonGlow} />
          <View style={styles.perspectiveFloor}>
            {GRID_ROWS.map((row) => (
              <View
                key={`row-${row}`}
                style={[
                  styles.gridRowLine,
                  {
                    top: `${(row / GRID_ROWS.length) * 100}%`,
                    opacity: 0.14 + row * 0.08,
                  },
                ]}
              />
            ))}
            {GRID_COLS.map((col) => {
              const offset = col - 4;
              return (
                <View
                  key={`col-${col}`}
                  style={[
                    styles.gridColLine,
                    {
                      left: `${(col / (GRID_COLS.length - 1)) * 100}%`,
                      transform: [
                        { rotate: `${offset * 11}deg` },
                      ],
                    },
                  ]}
                />
              );
            })}
          </View>
          <View style={styles.floorFadeTop} />
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Utility + Profile Bar */}
          <View style={styles.topSection}>
            <View style={styles.topBar}>
              <View style={styles.topButtonsRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.roundButton,
                    pressed && styles.roundButtonPressed,
                  ]}
                  accessibilityLabel="Sound toggle"
                  onPress={toggleSound}
                >
                  <Text style={styles.roundButtonGlyph}>
                    {soundEnabled ? "🔊" : "🔇"}
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.roundButton,
                    pressed && styles.roundButtonPressed,
                  ]}
                  accessibilityLabel="Settings"
                  onPress={() => setShowSettingsTip((prev) => !prev)}
                >
                  <Text style={styles.roundButtonGlyph}>⚙</Text>
                </Pressable>
              </View>

              <View style={styles.profileBar}>
                <Pressable
                  onPress={() => setIsEditingName((prev) => !prev)}
                  style={styles.profileLevelChip}
                  accessibilityLabel="Edit player name"
                >
                  <View
                    style={[
                      styles.profileMiniAvatar,
                      { backgroundColor: playerColor },
                    ]}
                  >
                    {selectedCharacter.previewImage ? (
                      <Image
                        source={selectedCharacter.previewImage}
                        style={styles.profileMiniImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={styles.profileMiniInitial}>
                        {selectedCharacter.name.charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.profileLevelText}>Lv.1</Text>
                </Pressable>

                <View style={styles.bestRibbon}>
                  <View style={styles.bestRibbonShine} />
                  <Text style={styles.bestRibbonEmoji}>🏆</Text>
                  <Text style={styles.bestRibbonText}>
                    {bestPercentage.toFixed(1)}%
                  </Text>
                </View>

                <View style={styles.coinChip}>
                  <Text style={styles.coinEmoji}>🪙</Text>
                  <Text style={styles.coinText}>{coins}</Text>
                </View>
              </View>
            </View>

            {/* Progression Hook Bar */}
            <View style={styles.progressCard}>
              <View style={styles.progressHeaderRow}>
                <Text style={styles.progressLabel}>
                  {bestPercentage >= NEXT_SKIN_TARGET_PCT
                    ? `Goal Reached: ${NEXT_SKIN_TARGET_PCT}% Turf`
                    : `Goal: ${NEXT_SKIN_TARGET_PCT}% Turf`}
                </Text>
                <Text style={styles.progressValue}>
                  {bestPercentage.toFixed(1)}% / {NEXT_SKIN_TARGET_PCT}%
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(4, Math.round(skinProgressRatio * 100))}%`,
                    },
                  ]}
                >
                  <View style={styles.progressFillHighlight} />
                </View>
              </View>
            </View>

            {showSettingsTip ? (
              <View style={styles.settingsBanner}>
                <Text style={styles.settingsBannerText}>
                  Sound: {soundEnabled ? "ON" : "OFF"} • Name:{" "}
                  {playerName.trim() || "Player 1"}
                </Text>
                <Pressable onPress={() => setIsEditingName(true)}>
                  <Text style={styles.settingsBannerAction}>Edit Name</Text>
                </Pressable>
              </View>
            ) : null}

            {isEditingName ? (
              <View style={styles.nameEditBar}>
                <TextInput
                  style={styles.nameInput}
                  value={playerName}
                  onChangeText={setPlayerName}
                  placeholder="Enter Player Name..."
                  placeholderTextColor="#94A3B8"
                  maxLength={16}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={() => setIsEditingName(false)}
                />
                <Pressable
                  onPress={() => {
                    if (!playerName.trim()) {
                      setPlayerName("Player 1");
                    }
                    setIsEditingName(false);
                  }}
                  style={styles.nameSaveButton}
                >
                  <Text style={styles.nameSaveText}>OK</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Hero Stage: Tilted Logo tucked behind big bobbing mascot */}
          <View style={styles.heroStage}>
            <Animated.View
              style={[
                styles.logoWrapper,
                {
                  transform: [{ rotate: logoRotate }, { scale: logoScale }],
                },
              ]}
            >
              <View style={styles.logoShadowLayer}>
                <Text style={styles.logoShadowText}>TURF.IO</Text>
              </View>
              <View style={styles.logoRow}>
                <Text style={styles.titleCyan}>TURF</Text>
                <Text style={styles.titleYellow}>.IO</Text>
              </View>
            </Animated.View>

            {/* Mascot floating above glowing turf platform */}
            <View style={styles.mascotStage}>
              <Animated.View
                style={[
                  styles.mascotFloat,
                  {
                    transform: [
                      { translateY: bobAnim },
                      { scale: breathAnim },
                    ],
                  },
                ]}
              >
                <Pressable
                  onPress={handleOpenCharacters}
                  accessibilityLabel="Open character select"
                  style={({ pressed }) => [
                    styles.mascotFrame,
                    { borderColor: playerColor },
                    pressed && styles.mascotFramePressed,
                  ]}
                >
                  {selectedCharacter.previewImage ? (
                    <Image
                      source={selectedCharacter.previewImage}
                      style={styles.mascotImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.mascotFallbackText}>
                      {selectedCharacter.name.charAt(0).toUpperCase()}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={handleOpenCharacters}
                  accessibilityLabel="Edit character"
                  style={styles.mascotEditPill}
                >
                  <Text style={styles.mascotEditIcon}>✎</Text>
                </Pressable>
              </Animated.View>

              {/* Glowing Turf Platform & dynamic shadow */}
              <View style={styles.platformContainer}>
                <View
                  style={[
                    styles.platformGlowRing,
                    { borderColor: playerColor, shadowColor: playerColor },
                  ]}
                />
                <View style={styles.platformDisc}>
                  <Animated.View
                    style={[
                      styles.mascotDropShadow,
                      {
                        opacity: shadowOpacity,
                        transform: [{ scaleX: shadowScale }],
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* Quick Character Cycle + 1-Tap Color Swatches */}
            <View style={styles.quickSwitchRow}>
              <Pressable
                onPress={() => handleCycleCharacter(-1)}
                accessibilityLabel="Previous character"
                style={({ pressed }) => [
                  styles.cycleArrowButton,
                  pressed && styles.cycleArrowPressed,
                ]}
              >
                <Text style={styles.cycleArrowText}>‹</Text>
              </Pressable>

              <Pressable
                onPress={handleOpenCharacters}
                style={styles.characterNamePill}
              >
                <Text style={styles.characterNameText}>
                  {selectedCharacter.name}
                </Text>
                <Text style={styles.playerTagText}>
                  {playerName.trim() || "Player 1"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleCycleCharacter(1)}
                accessibilityLabel="Next character"
                style={({ pressed }) => [
                  styles.cycleArrowButton,
                  pressed && styles.cycleArrowPressed,
                ]}
              >
                <Text style={styles.cycleArrowText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.swatchRow}>
              {PLAYER_PALETTES.slice(0, 4).map((palette) => {
                const isSelected = palette.color === playerColor;
                return (
                  <Pressable
                    key={palette.id}
                    accessibilityLabel={`Select ${palette.color}`}
                    onPress={() => setPlayerColor(palette.color)}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: palette.color },
                      isSelected && styles.colorSwatchSelected,
                    ]}
                  >
                    {isSelected ? <View style={styles.swatchInnerRing} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Game Mode Cards (replaces locked lobby rows) */}
          <View style={styles.modesSection}>
            <View style={styles.modeCardActive}>
              <View style={styles.modeArenaPreview}>
                <View style={styles.modeArenaCircle}>
                  <View
                    style={[
                      styles.modeArenaBlue,
                      { backgroundColor: playerColor },
                    ]}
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
              onPress={() => router.push("/multiplayer" as Href)}
              accessibilityLabel="Open local hotspot multiplayer"
              style={({ pressed }) => [
                styles.onlineBanner,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Text style={styles.onlineLockIcon}>📡</Text>
              <Text style={styles.onlineBannerText}>
                Local Hotspot (UDP) — Host or Join ›
              </Text>
            </Pressable>
          </View>

          {/* Clash-Royale Tactile PLAY NOW Button */}
          <View style={styles.footer}>
            <Pressable
              onPress={handlePlayNow}
              onPressIn={() => setIsPlayPressed(true)}
              onPressOut={() => setIsPlayPressed(false)}
              style={[
                styles.playButtonBase,
                isPlayPressed && styles.playButtonBasePressed,
              ]}
            >
              <View
                style={[
                  styles.playButtonTop,
                  isPlayPressed && styles.playButtonTopPressed,
                ]}
              >
                <View style={styles.playButtonHighlight} />
                <View style={styles.playModeBadge}>
                  <Text style={styles.playModeBadgeText}>{botBadgeLabel}</Text>
                </View>
                <Text style={styles.playButtonText}>▶ PLAY NOW</Text>
              </View>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
