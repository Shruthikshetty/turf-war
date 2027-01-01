import { useCallback, useEffect, useRef } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import * as THREE from "three";
import { router } from "expo-router";
import {
  CHARACTERS,
  getCharacterById,
  type CharacterDefinition,
} from "@/constants";
import { createGameScene, createPlayerModel, type PlayerModelHandle } from "@/graphics";
import { useGameStore } from "@/store";
import { styles } from "./CharacterSelectScreen.style";

export function CharacterSelectScreen() {
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const setSelectedCharacterId = useGameStore((s) => s.setSelectedCharacterId);
  const playerColor = useGameStore((s) => s.playerColor);

  const selectedCharacter = getCharacterById(selectedCharacterId);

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

    const nextModel = createPlayerModel(
      playerColor,
      selectedCharacter.modelAsset,
      selectedCharacter.textureAsset
    );
    nextModel.group.scale.setScalar(1.9);
    scene.add(nextModel.group);
    activeModelRef.current = nextModel;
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
        selectedCharacter.textureAsset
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

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const renderCard = (character: CharacterDefinition) => {
    const isSelected = character.id === selectedCharacterId;
    return (
      <Pressable
        key={character.id}
        onPress={() => setSelectedCharacterId(character.id)}
        accessibilityLabel={`Select ${character.name}`}
        style={({ pressed }) => [
          styles.card,
          isSelected && [
            styles.cardSelected,
            { borderColor: character.accentColor },
          ],
          pressed && styles.cardPressed,
        ]}
      >
        {isSelected ? (
          <View
            style={[
              styles.checkBadge,
              { backgroundColor: character.accentColor },
            ]}
          >
            <Text style={styles.checkText}>✓</Text>
          </View>
        ) : null}

        <View
          style={[
            styles.cardIconWrap,
            { backgroundColor: `${character.accentColor}26` },
          ]}
        >
          {character.previewImage ? (
            <Image
              source={character.previewImage}
              style={styles.cardImage}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.placeholderCube,
                { backgroundColor: character.accentColor },
              ]}
            >
              <Text style={styles.placeholderInitial}>
                {character.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>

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
          <View style={styles.headerSpacer} />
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

        {/* Confirm CTA */}
        <Pressable
          onPress={handleBack}
          style={({ pressed }) => [
            styles.confirmOuter,
            pressed && styles.confirmPressed,
          ]}
        >
          <View style={styles.confirmInner}>
            <Text style={styles.confirmText}>
              USE {selectedCharacter.name.toUpperCase()}
            </Text>
          </View>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
