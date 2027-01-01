import { useState } from "react";
import {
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
import { getCharacterById } from "@/constants";
import { DEFAULT_GAME_CONFIG, PLAYER_PALETTES } from "@/core";
import { useGameStore } from "@/store";
import { styles } from "./LobbyScreen.style";

const LOCKED_SLOTS = [
  { id: 2, label: "Player 2 (Online - Soon)" },
  { id: 3, label: "Player 3 (Online - Soon)" },
] as const;

export function LobbyScreen() {
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const bestPercentage = useGameStore((s) => s.bestPercentage);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const setPlayerColor = useGameStore((s) => s.setPlayerColor);
  const toggleSound = useGameStore((s) => s.toggleSound);

  const selectedCharacter = getCharacterById(selectedCharacterId);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const handleOpenCharacters = () => {
    router.push("/characters" as Href);
  };

  const handlePlayNow = () => {
    const trimmed = playerName.trim();
    if (!trimmed) {
      setPlayerName("Player 1");
    }
    router.push("/game" as Href);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.bgOrbTop} />
      <View style={styles.bgOrbBottom} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        {/* Top bar + title */}
        <View>
          <View style={styles.topBar}>
            <View style={styles.topActions}>
              <Pressable
                style={styles.iconButton}
                accessibilityLabel="Sound toggle"
                onPress={toggleSound}
              >
                <Text style={styles.iconGlyph}>
                  {soundEnabled ? "🔊" : "🔇"}
                </Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.iconButton}
              accessibilityLabel="Settings"
              onPress={() => setShowColorPicker((prev) => !prev)}
            >
              <Text style={styles.iconGlyph}>⚙️</Text>
            </Pressable>
          </View>

          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Text style={styles.titleCyan}>TURF</Text>
              <Text style={styles.titleYellow}>.IO</Text>
            </View>
          </View>

          {/* Best score + color/skin row */}
          <View style={styles.statsRow}>
            <View style={styles.bestBadge}>
              <Text style={styles.bestEmoji}>🏆</Text>
              <Text style={styles.bestText}>
                Best: {bestPercentage.toFixed(1)}%
              </Text>
            </View>

            <Pressable
              style={styles.skinButton}
              onPress={() => setShowColorPicker((prev) => !prev)}
            >
              <View
                style={[styles.skinDot, { backgroundColor: playerColor }]}
              />
              <Text style={styles.skinText}>Color / Skin</Text>
            </Pressable>
          </View>

          {showColorPicker ? (
            <View style={styles.colorPickerRow}>
              {PLAYER_PALETTES.map((palette) => {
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
                  />
                );
              })}
            </View>
          ) : null}
        </View>

        {/* Lobby / Slots card */}
        <View style={styles.lobbyCard}>
          <Text style={styles.lobbyHeader}>LOBBY / SLOTS</Text>

          {/* Slot 1: Active */}
          <View style={[styles.slotActive, { borderColor: playerColor }]}>
            <Pressable
              onPress={handleOpenCharacters}
              accessibilityLabel="Change character"
              style={({ pressed }) => [
                styles.avatarBox,
                { backgroundColor: playerColor },
                pressed && styles.avatarBoxPressed,
              ]}
            >
              {selectedCharacter.previewImage ? (
                <Image
                  source={selectedCharacter.previewImage}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarInitial}>
                  {selectedCharacter.name.charAt(0).toUpperCase()}
                </Text>
              )}
              <View style={styles.avatarEditBadge}>
                <Text style={styles.avatarEditIcon}>✎</Text>
              </View>
            </Pressable>

            <View style={styles.slotActiveContent}>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.nameInput}
                  value={playerName}
                  onChangeText={setPlayerName}
                  placeholder="Enter Player Name..."
                  placeholderTextColor="#94A3B8"
                  maxLength={16}
                  returnKeyType="done"
                />
                <Text style={styles.pencilIcon}>✎</Text>
              </View>

              <View style={styles.readyBadge}>
                <View style={styles.readyDot} />
                <Text style={styles.readyText}>READY</Text>
              </View>
            </View>
          </View>

          {/* Locked multiplayer slots */}
          {LOCKED_SLOTS.map((slot) => (
            <View key={slot.id} style={styles.slotLocked}>
              <Text style={styles.lockIcon}>🔒</Text>
              <Text style={styles.lockedLabel}>{slot.label}</Text>
            </View>
          ))}
        </View>

        {/* Primary CTA */}
        <View style={styles.footer}>
          <Pressable
            onPress={handlePlayNow}
            style={({ pressed }) => [
              styles.playButtonOuter,
              pressed && styles.playButtonPressed,
            ]}
          >
            <View style={styles.playButtonInner}>
              <Text style={styles.playButtonText}>▶ PLAY NOW</Text>
            </View>
          </Pressable>
          <Text style={styles.modeSubtitle}>
            {`Solo Mode vs ${DEFAULT_GAME_CONFIG.botCount} ${
              DEFAULT_GAME_CONFIG.botCount === 1 ? "Bot" : "Bots"
            }`}
          </Text>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
