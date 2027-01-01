import { GameModeSection } from "@/components/GameModeSection/GameModeSection";
import { HeroStage } from "@/components/HeroStage/HeroStage";
import { LobbyBackground } from "@/components/LobbyBackground/LobbyBackground";
import { LobbyTopBar } from "@/components/LobbyTopBar/LobbyTopBar";
import { TactileButton } from "@/components/TactileButton/TactileButton";
import { CHARACTERS, getCharacterById, getMapById } from "@/constants";
import { DEFAULT_GAME_CONFIG } from "@/core";
import { getLevelFromXp, useGameStore } from "@/store";
import { styles } from "@/styles/lobby.style";
import { router, type Href } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LobbyScreen() {
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const unlockedCharacterIds = useGameStore((s) => s.unlockedCharacterIds);
  const selectedMapId = useGameStore((s) => s.selectedMapId);
  const matchSize = useGameStore((s) => s.matchSize);
  const bestPercentage = useGameStore((s) => s.bestPercentage);
  const coins = useGameStore((s) => s.coins);
  const xp = useGameStore((s) => s.xp);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const setPlayerColor = useGameStore((s) => s.setPlayerColor);
  const setSelectedCharacterId = useGameStore((s) => s.setSelectedCharacterId);
  const toggleSound = useGameStore((s) => s.toggleSound);

  const [isEditingName, setIsEditingName] = useState(false);
  const [showSettingsTip, setShowSettingsTip] = useState(false);

  const unlockedCharacters = useMemo(
    () =>
      CHARACTERS.filter(
        (c) => c.price === 0 || unlockedCharacterIds.includes(c.id),
      ),
    [unlockedCharacterIds],
  );
  const selectedCharacter = getCharacterById(selectedCharacterId);
  const selectedIndex = useMemo(
    () => unlockedCharacters.findIndex((c) => c.id === selectedCharacter.id),
    [selectedCharacter.id, unlockedCharacters],
  );

  const handleOpenCharacters = () => {
    router.push("/characters" as Href);
  };

  const handleOpenMultiplayer = () => {
    router.push("/multiplayer" as Href);
  };

  const handleCycleCharacter = (direction: -1 | 1) => {
    if (unlockedCharacters.length <= 1) {
      handleOpenCharacters();
      return;
    }
    const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIndex =
      (safeIndex + direction + unlockedCharacters.length) %
      unlockedCharacters.length;
    setSelectedCharacterId(unlockedCharacters[nextIndex].id);
  };

  const handleSaveName = () => {
    if (!playerName.trim()) {
      setPlayerName("Player 1");
    }
    setIsEditingName(false);
  };

  const selectedMap = getMapById(selectedMapId);

  const handleOpenPlaySetup = () => {
    router.push("/play" as Href);
  };

  const handlePlayNow = () => {
    if (!playerName.trim()) {
      setPlayerName("Player 1");
    }
    router.push("/play" as Href);
  };

  const botBadgeLabel = matchSize === 4 ? "⚡ 2v2 Teams" : "⚡ 1v1 vs Bot";
  const matchMins = Math.max(
    1,
    Math.round(DEFAULT_GAME_CONFIG.matchDurationSec / 60),
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <LobbyBackground />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <LobbyTopBar
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            showSettingsTip={showSettingsTip}
            onToggleSettingsTip={() => setShowSettingsTip((prev) => !prev)}
            isEditingName={isEditingName}
            onToggleEditName={() => setIsEditingName((prev) => !prev)}
            onOpenEditName={() => setIsEditingName(true)}
            onSaveName={handleSaveName}
            playerName={playerName}
            onChangePlayerName={setPlayerName}
            playerColor={playerColor}
            selectedCharacter={selectedCharacter}
            level={getLevelFromXp(xp)}
            bestPercentage={bestPercentage}
            coins={coins}
          />

          <HeroStage
            selectedCharacter={selectedCharacter}
            playerName={playerName}
            playerColor={playerColor}
            onSelectColor={setPlayerColor}
            onOpenCharacters={handleOpenCharacters}
            onCycleCharacter={handleCycleCharacter}
          />

          <GameModeSection
            playerColor={playerColor}
            selectedMapName={selectedMap.name}
            matchSize={matchSize}
            matchMins={matchMins}
            onOpenPlaySetup={handleOpenPlaySetup}
            onOpenMultiplayer={handleOpenMultiplayer}
          />

          <View style={styles.footer}>
            <TactileButton
              label="▶ PLAY NOW"
              badgeLabel={botBadgeLabel}
              showHighlight
              size="lg"
              onPress={handlePlayNow}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
