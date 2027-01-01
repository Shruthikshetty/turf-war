import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { PanResponder, View } from "react-native";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import {
  DEFAULT_MAP_ID,
  getCharacterById,
  getMapById,
  type CharacterId,
  type MapId,
} from "@/constants";
import type { GameEngine } from "@/core";
import {
  createArenaRenderer,
  createBotModel,
  createCameraRig,
  createFxManager,
  createGameScene,
  createPlayerModel,
  createPowerUpRenderer,
  type PlayerModelHandle,
} from "@/graphics";
import type { GameEvent, GameSnapshot, OwnerId } from "@/types";
import { styles } from "./GameCanvas.style";

interface GameCanvasProps {
  engineRef: MutableRefObject<GameEngine>;
  resetSignal: number;
  selectedCharacterId: CharacterId;
  selectedMapId?: MapId;
  /** When true, positions/states come from the multiplayer host snapshot. */
  isRemoteClient?: boolean;
  /** Optional per-frame hook called right after the host advances simulation. */
  onHostTick?: (engine: GameEngine) => void;
  onAngleChange: (angleRad: number) => void;
  onSnapshot: (snapshot: GameSnapshot) => void;
  onGameEvent?: (event: GameEvent) => void;
}

const DEAD_ZONE_PX = 8;
const MAX_JOYSTICK_RADIUS = 56;

export function GameCanvas({
  engineRef,
  resetSignal,
  selectedCharacterId,
  selectedMapId = DEFAULT_MAP_ID,
  isRemoteClient = false,
  onHostTick,
  onAngleChange,
  onSnapshot,
  onGameEvent,
}: GameCanvasProps) {
  const frameIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onAngleChangeRef = useRef(onAngleChange);
  const onHostTickRef = useRef(onHostTick);
  const onGameEventRef = useRef(onGameEvent);
  const isRemoteClientRef = useRef(isRemoteClient);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    onAngleChangeRef.current = onAngleChange;
  }, [onAngleChange]);

  useEffect(() => {
    onHostTickRef.current = onHostTick;
  }, [onHostTick]);

  useEffect(() => {
    onGameEventRef.current = onGameEvent;
  }, [onGameEvent]);

  useEffect(() => {
    isRemoteClientRef.current = isRemoteClient;
  }, [isRemoteClient]);

  useEffect(() => {
    lastFrameTimeRef.current = 0;
    engineRef.current.gridDirty = true;
  }, [engineRef, resetSignal]);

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

  // Invisible floating joystick rendered on top of GLView so touches are never
  // swallowed by the native OpenGL surface or stuck in a UI-thread worklet.
  const [panHandlers, setPanHandlers] = useState<
    ReturnType<typeof PanResponder.create>["panHandlers"] | null
  >(null);

  useEffect(() => {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        originRef.current = {
          x: evt.nativeEvent.pageX,
          y: evt.nativeEvent.pageY,
        };
      },
      onPanResponderMove: (evt) => {
        const origin = originRef.current;
        if (!origin) {
          return;
        }
        const px = evt.nativeEvent.pageX;
        const py = evt.nativeEvent.pageY;
        const dx = px - origin.x;
        const dy = py - origin.y;
        const dist = Math.hypot(dx, dy);

        if (dist < DEAD_ZONE_PX) {
          return;
        }

        onAngleChangeRef.current(Math.atan2(dy, dx));

        // Gently pull the invisible anchor along when dragged past MAX_JOYSTICK_RADIUS
        // so changing direction quickly feels crisp and responsive.
        if (dist > MAX_JOYSTICK_RADIUS) {
          const pull = dist - MAX_JOYSTICK_RADIUS;
          origin.x += (dx / dist) * pull;
          origin.y += (dy / dist) * pull;
        }
      },
      onPanResponderRelease: () => {
        originRef.current = null;
      },
      onPanResponderTerminate: () => {
        originRef.current = null;
      },
    });
    setPanHandlers(responder.panHandlers);
  }, []);

  const handleContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      const engine = engineRef.current;
      const sceneCtx = createGameScene(gl, engine.config.arenaRadius);
      const cameraRig = createCameraRig(sceneCtx.width, sceneCtx.height);
      const mapTheme = getMapById(selectedMapId);
      const arenaRenderer = createArenaRenderer(
        engine.config.arenaRadius,
        engine.config.maskSize,
        mapTheme,
        engine.config.arenaSeed ?? 1
      );
      const fxManager = createFxManager();
      const powerUpRenderer = createPowerUpRenderer();
      const localPlayer = engine.getLocalPlayer();
      const playerModels = new Map<OwnerId, PlayerModelHandle>();
      const localChar = getCharacterById(selectedCharacterId);

      for (let i = 0; i < engine.players.length; i += 1) {
        const p = engine.players[i];
        const model = p.isBot
          ? createBotModel(p.color)
          : createPlayerModel(p.color, localChar.modelAsset, localChar.textureAsset);
        playerModels.set(p.id, model);
        sceneCtx.scene.add(model.group);
      }

      sceneCtx.scene.add(arenaRenderer.group);
      sceneCtx.scene.add(powerUpRenderer.group);
      sceneCtx.scene.add(fxManager.group);

      const ownerColors = new Map<
        OwnerId,
        { territory: string; trail: string }
      >();

      const syncColors = () => {
        ownerColors.clear();
        for (let i = 0; i < engine.players.length; i += 1) {
          const p = engine.players[i];
          ownerColors.set(p.id, {
            territory: p.color,
            trail: p.trailColor,
          });
        }
      };

      syncColors();
      arenaRenderer.syncTexture(engine.mask, ownerColors);
      engine.gridDirty = false;

      for (let i = 0; i < engine.players.length; i += 1) {
        const p = engine.players[i];
        const model = playerModels.get(p.id);
        model?.setPoseAngle(p.position.x, p.position.y, p.angle, 0, true);
        model?.triggerPop(0.32);
      }
      if (localPlayer) {
        cameraRig.follow(localPlayer.position.x, localPlayer.position.y, true);
      }

      onSnapshot(engine.getSnapshot());

      cleanupRef.current = () => {
        fxManager.dispose();
        powerUpRenderer.dispose();
        arenaRenderer.dispose();
        playerModels.forEach((m) => m.dispose());
        playerModels.clear();
        sceneCtx.dispose();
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
          cameraRig.resize(nextWidth, nextHeight);
        }

        const now = Date.now();
        const rawDt =
          lastFrameTimeRef.current > 0
            ? (now - lastFrameTimeRef.current) / 1000
            : 1 / 60;
        lastFrameTimeRef.current = now;
        const dtSec = Math.min(Math.max(rawDt, 0.001), 0.05);

        const snapshotDirty = isRemoteClientRef.current
          ? false
          : engine.update(dtSec);

        if (!isRemoteClientRef.current) {
          onHostTickRef.current?.(engine);
        }

        const events = engine.consumeEvents();
        for (let e = 0; e < events.length; e += 1) {
          const ev = events[e];
          if (ev.type === "capture") {
            // Lighter burst for bots so 4-player matches stay silky smooth
            const intensity = ev.isLocal
              ? Math.min(1.6, Math.max(0.7, ev.percentGained / 6))
              : 0.55;
            fxManager.spawnCaptureBurst(
              ev.position.x,
              ev.position.y,
              ev.color,
              intensity
            );
            playerModels.get(ev.playerId)?.triggerPop(
              Math.min(0.45, 0.22 + ev.percentGained * 0.025)
            );
            if (ev.isLocal && ev.percentGained >= 8) {
              cameraRig.shake(0.35, 0.22);
            }
          } else if (ev.type === "elimination") {
            fxManager.spawnEliminationBurst(
              ev.position.x,
              ev.position.y,
              ev.color
            );
            if (ev.killerIsLocal || ev.victimIsLocal) {
              cameraRig.shake(ev.victimIsLocal ? 0.65 : 0.45, 0.28);
            }
          } else if (ev.type === "respawn") {
            fxManager.spawnRespawnPulse(ev.position.x, ev.position.y, ev.color);
            playerModels.get(ev.playerId)?.triggerPop(0.38);
          } else if (ev.type === "powerup_pickup") {
            fxManager.spawnCaptureBurst(
              ev.position.x,
              ev.position.y,
              ev.color,
              1.1
            );
            playerModels.get(ev.playerId)?.triggerPop(0.36);
            if (ev.isLocal) {
              cameraRig.shake(0.24, 0.16);
            }
          } else if (ev.type === "shield_break") {
            fxManager.spawnRespawnPulse(
              ev.position.x,
              ev.position.y,
              "#60A5FA"
            );
            if (ev.isLocal) {
              cameraRig.shake(0.35, 0.2);
            }
          }
          onGameEventRef.current?.(ev);
        }

        const timeSec = now * 0.001;
        powerUpRenderer.sync(engine.pickups, timeSec);
        fxManager.update(dtSec);

        if (engine.gridDirty) {
          syncColors();
          arenaRenderer.syncTexture(engine.mask, ownerColors);
          engine.gridDirty = false;
        }

        if (snapshotDirty) {
          onSnapshot(engine.getSnapshot());
        }

        for (let i = 0; i < engine.players.length; i += 1) {
          const p = engine.players[i];
          const model = playerModels.get(p.id);
          if (model) {
            model.group.visible = p.isAlive;
            model.setColor(p.color);
            const auraHex = engine.hasActiveEffect(p.id, "shield")
              ? "#60A5FA"
              : engine.hasActiveEffect(p.id, "double")
                ? "#FACC15"
                : engine.hasActiveEffect(p.id, "speed")
                  ? "#38BDF8"
                  : null;
            model.setAura(auraHex);
            model.setSpeedBoost(engine.getSpeedBoostLevel(p.id));
            model.setFrozen(engine.isPlayerFrozen(p.id));
            model.setPoseAngle(p.position.x, p.position.y, p.angle, timeSec);
          }

          arenaRenderer.updateTrail(
            p.trail,
            p.isOutside ? p.position : null,
            p.trailColor,
            p.isAlive && p.isOutside,
            p.id
          );
        }

        const activeLocal = engine.getLocalPlayer();
        if (activeLocal) {
          cameraRig.follow(
            activeLocal.position.x,
            activeLocal.position.y,
            false,
            dtSec
          );
        }

        sceneCtx.renderer.render(sceneCtx.scene, cameraRig.camera);
        gl.endFrameEXP();

        frameIdRef.current = requestAnimationFrame(renderLoop);
      };

      frameIdRef.current = requestAnimationFrame(renderLoop);
    },
    [engineRef, onSnapshot, selectedCharacterId, selectedMapId]
  );

  return (
    <View style={styles.container}>
      <GLView
        style={styles.glView}
        onContextCreate={handleContextCreate}
      />
      <View
        style={styles.touchLayer}
        {...(panHandlers ?? {})}
      />
    </View>
  );
}
