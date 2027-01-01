import { Animated, Pressable, Text, View } from "react-native";
import type { CharacterDefinition } from "@/constants";
import { PLAYER_PALETTES } from "@/core";
import { useLobbyAnimations } from "@/hooks";
import { CharacterAvatar } from "@/components/CharacterAvatar/CharacterAvatar";
import { styles } from "./HeroStage.style";

interface HeroStageProps {
  selectedCharacter: CharacterDefinition;
  playerName: string;
  playerColor: string;
  onSelectColor: (color: string) => void;
  onOpenCharacters: () => void;
  onCycleCharacter: (direction: -1 | 1) => void;
}

/**
 * Lobby hero showcase: tilted animated logo, bobbing mascot on glowing turf
 * platform, quick character cycle controls, and 1-tap color swatches.
 */
export function HeroStage({
  selectedCharacter,
  playerName,
  playerColor,
  onSelectColor,
  onOpenCharacters,
  onCycleCharacter,
}: HeroStageProps) {
  const {
    bobAnim,
    breathAnim,
    logoRotate,
    logoScale,
    shadowScale,
    shadowOpacity,
  } = useLobbyAnimations();

  return (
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
              transform: [{ translateY: bobAnim }, { scale: breathAnim }],
            },
          ]}
        >
          <Pressable
            onPress={onOpenCharacters}
            accessibilityLabel="Open character select"
            style={({ pressed }) => [
              styles.mascotFrame,
              { borderColor: playerColor },
              pressed && styles.mascotFramePressed,
            ]}
          >
            <CharacterAvatar
              name={selectedCharacter.name}
              previewImage={selectedCharacter.previewImage}
              style={styles.mascotAvatarFill}
              fallbackTextStyle={styles.mascotFallbackText}
            />
          </Pressable>
          <Pressable
            onPress={onOpenCharacters}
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
          onPress={() => onCycleCharacter(-1)}
          accessibilityLabel="Previous character"
          style={({ pressed }) => [
            styles.cycleArrowButton,
            pressed && styles.cycleArrowPressed,
          ]}
        >
          <Text style={styles.cycleArrowText}>‹</Text>
        </Pressable>

        <Pressable onPress={onOpenCharacters} style={styles.characterNamePill}>
          <Text style={styles.characterNameText}>{selectedCharacter.name}</Text>
          <Text style={styles.playerTagText}>
            {playerName.trim() || "Player 1"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onCycleCharacter(1)}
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
              onPress={() => onSelectColor(palette.color)}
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
  );
}
