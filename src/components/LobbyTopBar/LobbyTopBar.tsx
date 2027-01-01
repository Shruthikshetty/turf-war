import { Pressable, Text, TextInput, View } from "react-native";
import type { CharacterDefinition } from "@/constants";
import { CharacterAvatar } from "@/components/CharacterAvatar/CharacterAvatar";
import { styles } from "./LobbyTopBar.style";

const NEXT_SKIN_TARGET_PCT = 25;

interface LobbyTopBarProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  showSettingsTip: boolean;
  onToggleSettingsTip: () => void;
  isEditingName: boolean;
  onToggleEditName: () => void;
  onOpenEditName: () => void;
  onSaveName: () => void;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  playerColor: string;
  selectedCharacter: CharacterDefinition;
  level?: number;
  bestPercentage: number;
  coins: number;
}

export function LobbyTopBar({
  soundEnabled,
  onToggleSound,
  showSettingsTip,
  onToggleSettingsTip,
  isEditingName,
  onToggleEditName,
  onOpenEditName,
  onSaveName,
  playerName,
  onChangePlayerName,
  playerColor,
  selectedCharacter,
  level = 1,
  bestPercentage,
  coins,
}: LobbyTopBarProps) {
  const skinProgressRatio = Math.min(
    1,
    Math.max(0, bestPercentage / NEXT_SKIN_TARGET_PCT),
  );

  return (
    <View style={styles.topSection}>
      <View style={styles.topBar}>
        <View style={styles.topButtonsRow}>
          <Pressable
            style={({ pressed }) => [
              styles.roundButton,
              pressed && styles.roundButtonPressed,
            ]}
            accessibilityLabel="Sound toggle"
            onPress={onToggleSound}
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
            onPress={onToggleSettingsTip}
          >
            <Text style={styles.roundButtonGlyph}>⚙</Text>
          </Pressable>
        </View>

        <View style={styles.profileBar}>
          <Pressable
            onPress={onToggleEditName}
            style={styles.profileLevelChip}
            accessibilityLabel="Edit player name"
          >
            <CharacterAvatar
              name={selectedCharacter.name}
              previewImage={selectedCharacter.previewImage}
              backgroundColor={playerColor}
              style={styles.profileMiniAvatar}
              fallbackTextStyle={styles.profileMiniInitial}
            />
            <Text style={styles.profileLevelText}>Lv.{level}</Text>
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
          <Pressable onPress={onOpenEditName}>
            <Text style={styles.settingsBannerAction}>Edit Name</Text>
          </Pressable>
        </View>
      ) : null}

      {isEditingName ? (
        <View style={styles.nameEditBar}>
          <TextInput
            style={styles.nameInput}
            value={playerName}
            onChangeText={onChangePlayerName}
            placeholder="Enter Player Name..."
            placeholderTextColor="#94A3B8"
            maxLength={16}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={onSaveName}
          />
          <Pressable onPress={onSaveName} style={styles.nameSaveButton}>
            <Text style={styles.nameSaveText}>OK</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
