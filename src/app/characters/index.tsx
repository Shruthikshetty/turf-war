import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import * as THREE from "three";
import { CharacterAvatar, TactileButton } from "@/components";
import {
  CHARACTERS,
  getCharacterById,
  type CharacterDefinition,
} from "@/constants";
import { createGameScene, createPlayerModel, type PlayerModelHandle } from "@/graphics";
import { useSafeBack } from "@/hooks";
import { useGameStore } from "@/store";
import { styles } from "@/styles/characters.style";

export default function CharacterSelectScreen() {
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const unlockedCharacterIds = useGameStore((s) => s.unlockedCharacterIds);
  const coins = useGameStore((s) => s.coins);
  const setSelectedCharacterId = useGameStore((s) => s.setSelectedCharacterId);
  const unlockCharacter = useGameStore((s) => s.unlockCharacter);
  const playerColor = useGameStore((s) => s.playerColor);

  const [previewCharacterId, setPreviewCharacterId] = useState(
    selectedCharacterId,
  );
  const [isModelLoading, setIsModelLoading] = useState(true);
  const selectedCharacter = getCharacterById(previewCharacterId);
  const isCharacterUnlocked = (char: CharacterDefinition) =>
    char.price === 0 || unlockedCharacterIds.includes(char.id);
  const isPreviewUnlocked = isCharacterUnlocked(selectedCharacter);
  const canAffordPreview = coins >= selectedCharacter.price;

  const mountedRef = useRef(true);
  const frameIdRef = useRef<number | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const activeModelRef = useRef<PlayerModelHandle | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (frameIdRef.current !== null) {
        cancelAnimationFrame(frameIdRef.current);
        frameIdRef.current = null;
      }
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  // Swap the live 3D preview model whenever the user picks a different character
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) {
      return;
    }

    if (activeModelRef.current) {
      scene.remove(activeModelRef.current.group);
      activeModelRef.current.dispose();
    }

    setIsModelLoading(true);
    let cancelled = false;
    const nextModel = createPlayerModel(
      playerColor,
      selectedCharacter.modelAsset,
      selectedCharacter.textureAsset,
      {
        showFallback: false,
        onLoaded: () => {
          if (!cancelled && mountedRef.current) {
            setIsModelLoading(false);
          }
        },
      },
    );
    nextModel.group.scale.setScalar(1.9);
    scene.add(nextModel.group);
    activeModelRef.current = nextModel;

    return () => {
      cancelled = true;
    };
  }, [selectedCharacter.modelAsset, selectedCharacter.textureAsset, playerColor]);

  const handleContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      const sceneCtx = createGameScene(gl);
      sceneRef.current = sceneCtx.scene;

      const aspect = sceneCtx.height > 0 ? sceneCtx.width / sceneCtx.height : 1;
      const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 40);
      camera.position.set(0, 2.2, 4.4);
      camera.lookAt(0, 1.0, 0);

      // Subtle pedestal disc underneath the preview hero
      const padGeo = new THREE.CylinderGeometry(1.55, 1.75, 0.24, 48);
      const padMat = new THREE.MeshStandardMaterial({
        color: 0x262047,
        roughness: 0.45,
        metalness: 0.2,
      });
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.y = -0.12;
      sceneCtx.scene.add(padMesh);

      const initialModel = createPlayerModel(
        playerColor,
        selectedCharacter.modelAsset,
        selectedCharacter.textureAsset,
        {
          showFallback: false,
          onLoaded: () => {
            if (mountedRef.current) {
              setIsModelLoading(false);
            }
          },
        },
      );
      initialModel.group.scale.setScalar(1.9);
      sceneCtx.scene.add(initialModel.group);
      activeModelRef.current = initialModel;

      cleanupRef.current = () => {
        if (activeModelRef.current) {
          sceneCtx.scene.remove(activeModelRef.current.group);
          activeModelRef.current.dispose();
          activeModelRef.current = null;
        }
        padGeo.dispose();
        padMat.dispose();
        sceneCtx.dispose();
        sceneRef.current = null;
      };

      const renderLoop = () => {
        if (!mountedRef.current) {
          return;
        }

        const nextWidth = gl.drawingBufferWidth;
        const nextHeight = gl.drawingBufferHeight;
        if (
          nextWidth > 0 &&
          nextHeight > 0 &&
          (nextWidth !== sceneCtx.width || nextHeight !== sceneCtx.height)
        ) {
          sceneCtx.width = nextWidth;
          sceneCtx.height = nextHeight;
          sceneCtx.renderer.setSize(nextWidth, nextHeight, false);
          camera.aspect = nextWidth / nextHeight;
          camera.updateProjectionMatrix();
        }

        const t = Date.now() * 0.001;
        if (activeModelRef.current) {
          activeModelRef.current.group.rotation.y = t * 1.15;
          activeModelRef.current.group.position.y = Math.sin(t * 2.8) * 0.08;
        }

        sceneCtx.renderer.render(sceneCtx.scene, camera);
        gl.endFrameEXP();
        frameIdRef.current = requestAnimationFrame(renderLoop);
      };

      frameIdRef.current = requestAnimationFrame(renderLoop);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleBack = useSafeBack();

  const handleConfirmPress = () => {
    if (isPreviewUnlocked) {
      setSelectedCharacterId(selectedCharacter.id);
      handleBack();
      return;
    }
    if (canAffordPreview) {
      unlockCharacter(selectedCharacter.id);
    }
  };

  const renderCard = (character: CharacterDefinition) => {
    const isPreviewing = character.id === previewCharacterId;
    const isEquipped = character.id === selectedCharacterId;
    const unlocked = isCharacterUnlocked(character);
    return (
      <Pressable
        key={character.id}
        onPress={() => setPreviewCharacterId(character.id)}
        accessibilityLabel={`Select ${character.name}`}
        style={({ pressed }) => [
          styles.card,
          !unlocked && styles.cardLocked,
          isPreviewing && [
            styles.cardSelected,
            { borderColor: character.accentColor },
          ],
          pressed && styles.cardPressed,
        ]}
      >
        {isEquipped ? (
          <View
            style={[
              styles.checkBadge,
              { backgroundColor: character.accentColor },
            ]}
          >
            <Text style={styles.checkText}>✓</Text>
          </View>
        ) : !unlocked ? (
          <View style={styles.priceBadge}>
            <Text style={styles.priceText}>🔒 {character.price}</Text>
          </View>
        ) : null}

        <CharacterAvatar
          name={character.name}
          previewImage={character.previewImage}
          backgroundColor={`${character.accentColor}26`}
          style={styles.cardIconWrap}
          fallbackContainerStyle={[
            styles.placeholderCube,
            { backgroundColor: character.accentColor },
          ]}
          fallbackTextStyle={styles.placeholderInitial}
        />

        <Text style={styles.cardName} numberOfLines={1}>
          {character.name}
        </Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.bgOrbTop} />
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
          <Text style={styles.headerTitle}>CHARACTERS</Text>
          <View style={styles.coinPill}>
            <Text style={styles.coinPillText}>🪙 {coins}</Text>
          </View>
        </View>

        {/* Live 3D Preview Card */}
        <View
          style={[
            styles.previewCard,
            { borderColor: selectedCharacter.accentColor },
          ]}
        >
          <GLView
            style={styles.previewCanvas}
            onContextCreate={handleContextCreate}
          />
          {isModelLoading ? (
            <View pointerEvents="none" style={styles.previewLoaderOverlay}>
              <ActivityIndicator
                size="small"
                color={selectedCharacter.accentColor}
              />
            </View>
          ) : null}
          <View style={styles.previewLabelPill}>
            <View
              style={[
                styles.previewDot,
                { backgroundColor: selectedCharacter.accentColor },
              ]}
            />
            <Text style={styles.previewName}>{selectedCharacter.name}</Text>
          </View>
        </View>

        {/* Character Grid */}
        <ScrollView
          style={styles.gridScroll}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        >
          {CHARACTERS.map(renderCard)}
        </ScrollView>

        {/* Confirm / Unlock CTA */}
        <TactileButton
          label={
            isPreviewUnlocked
              ? `USE ${selectedCharacter.name.toUpperCase()}`
              : canAffordPreview
                ? `UNLOCK • 🪙 ${selectedCharacter.price}`
                : `NEED ${selectedCharacter.price} 🪙`
          }
          disabled={!isPreviewUnlocked && !canAffordPreview}
          onPress={handleConfirmPress}
        />
      </View>
    </SafeAreaView>
  );
}
