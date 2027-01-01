import {
  GameCallouts,
  GameCanvas,
  GameOverModal,
  HudOverlay,
  Minimap,
  type CalloutItem,
} from "@/components";
import { getMapById } from "@/constants";
import { COINS_PER_KILL, GameEngine } from "@/core";
import { useSafeBack } from "@/hooks";
import { multiplayerSession, packTrail, unpackTrail } from "@/multiplayer";
import { getLevelFromXp, useGameStore } from "@/store";
import { styles } from "@/styles/game.style";
import type { GameEvent, GameSnapshot } from "@/types";
import {
  hapticCapture,
  hapticDeath,
  hapticGameOver,
  hapticKill,
  hapticVictory,
  playSfx,
  preloadSfx,
  setMusicTrack,
} from "@/utils";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";

export default function GameScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const selectedMapId = useGameStore((s) => s.selectedMapId);
  const matchSize = useGameStore((s) => s.matchSize);
  const xp = useGameStore((s) => s.xp);
  const bestPercentage = useGameStore((s) => s.bestPercentage);
  const lastMatchCoins = useGameStore((s) => s.lastMatchCoins);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const snapshot = useGameStore((s) => s.snapshot);
  const setSnapshot = useGameStore((s) => s.setSnapshot);
  const soundEnabledRef = useRef(soundEnabled);
  const lastTickSecondRef = useRef(-1);
  const prevStatusRef = useRef(snapshot.status);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    preloadSfx();
    setMusicTrack("gameplay", soundEnabledRef.current);
    return () => {
      setMusicTrack("lobby", soundEnabledRef.current);
    };
  }, []);

  const isMultiplayer =
    params.mode === "mp" && multiplayerSession.role !== "none";
  const isHost = isMultiplayer && multiplayerSession.role === "host";
  const isClient = isMultiplayer && multiplayerSession.role === "client";

  const [engine] = useState<GameEngine>(() => {
    if (isMultiplayer && multiplayerSession.players.length > 0) {
      return new GameEngine(
        {
          arenaRadius: multiplayerSession.currentArenaRadius,
          arenaShape: multiplayerSession.currentArenaShape,
          arenaSeed: multiplayerSession.currentArenaSeed,
          botCount: 0,
        },
        { name: playerName, color: playerColor },
        {
          humanPlayers: multiplayerSession.players.map((p) => ({
            id: p.id,
            name: p.name,
            color: p.color,
            isBot: p.isBot,
          })),
          localPlayerId: multiplayerSession.localPlayerId,
        },
      );
    }
    const selectedMap = getMapById(selectedMapId);
    const arenaSeed = Math.floor(Math.random() * 100000) + 1;
    return new GameEngine(
      {
        arenaRadius: selectedMap.arenaRadius,
        arenaShape: selectedMap.shape,
        arenaSeed,
        botCount: matchSize === 4 ? 3 : 1,
        botDifficultyLevel: getLevelFromXp(xp),
      },
      { name: playerName, color: playerColor },
    );
  });
  const engineRef = useRef<GameEngine>(engine);

  const safeBack = useSafeBack();
  const [resetSignal, setResetSignal] = useState(0);
  const [callout, setCallout] = useState<CalloutItem | null>(null);
  const calloutIdRef = useRef(0);

  // Immediately replace any previous match snapshot (e.g. gameover) with the new engine's state
  useEffect(() => {
    const engine = engineRef.current;
    if (engine) {
      setSnapshot(engine.getSnapshot());
    }
  }, [setSnapshot]);

  // Keep player customization synced for solo mode
  useEffect(() => {
    if (isMultiplayer) {
      return;
    }
    engineRef.current?.setLocalCustomization({
      name: playerName,
      color: playerColor,
    });
  }, [isMultiplayer, playerName, playerColor]);

  // Wire authoritative multiplayer events
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !isMultiplayer) {
      return;
    }

    const unsubLeave = multiplayerSession.onPlayerLeave((playerId) => {
      if (isClient && playerId === 1) {
        multiplayerSession.leaveMatch();
        safeBack();
        return;
      }
      engine.removePlayer(playerId);
      setSnapshot(engine.getSnapshot());
    });

    if (isHost) {
      engine.onCapture = (playerId, trail) => {
        multiplayerSession.broadcastCapture(playerId, trail);
      };
      const unsubInput = multiplayerSession.onInput((playerId, angle) => {
        engine.setTargetAngle(playerId, angle);
      });
      return () => {
        engine.onCapture = undefined;
        unsubInput();
        unsubLeave();
        if (multiplayerSession.role === "host") {
          multiplayerSession.leaveMatch();
        }
      };
    }

    const unsubState = multiplayerSession.onState((payload) => {
      const dirty = engine.applyRemoteState(
        payload.timeRemainingSec,
        payload.status,
        payload.players.map((p) => ({
          ...p,
          trail: p.trail ? unpackTrail(p.trail) : undefined,
        })),
      );
      if (dirty) {
        setSnapshot(engine.getSnapshot());
      }
    });

    const unsubCapture = multiplayerSession.onCapture((playerId, points) => {
      engine.applyRemoteCapture(playerId, unpackTrail(points));
      setSnapshot(engine.getSnapshot());
    });

    return () => {
      unsubState();
      unsubCapture();
      unsubLeave();
    };
  }, [isClient, isHost, isMultiplayer, safeBack, setSnapshot]);

  const handleHostTick = useCallback(
    (engine: GameEngine) => {
      if (!isHost) {
        return;
      }
      multiplayerSession.broadcastState(
        engine.timeRemainingSec,
        engine.status,
        engine.players.map((p) => ({
          id: p.id,
          x: Math.round(p.position.x * 100) / 100,
          y: Math.round(p.position.y * 100) / 100,
          angle: Math.round(p.angle * 1000) / 1000,
          isOutside: p.isOutside,
          isAlive: p.isAlive,
          ownedCount: p.ownedCount,
          kills: p.kills,
          trail: p.isOutside ? packTrail(p.trail, 70) : undefined,
        })),
        engine.status === "gameover",
      );
    },
    [isHost],
  );

  const handleAngleChange = useCallback(
    (angleRad: number) => {
      if (isClient) {
        multiplayerSession.sendInput(angleRad);
        return;
      }
      engineRef.current?.setTargetAngle(
        isMultiplayer ? multiplayerSession.localPlayerId : 1,
        angleRad,
      );
    },
    [isClient, isMultiplayer],
  );

  const handleSnapshot = useCallback(
    (next: GameSnapshot) => {
      const soundOn = soundEnabledRef.current;

      if (
        next.status === "playing" &&
        next.timeRemainingSec <= 10 &&
        next.timeRemainingSec > 0 &&
        next.timeRemainingSec !== lastTickSecondRef.current
      ) {
        lastTickSecondRef.current = next.timeRemainingSec;
        playSfx("tick", soundOn);
      }

      if (
        prevStatusRef.current === "playing" &&
        next.status === "gameover"
      ) {
        const localEntry = next.leaderboard.find((e) => e.isLocalPlayer);
        const didWin =
          next.playerRank === 1 && (localEntry?.isAlive ?? false);
        if (didWin) {
          hapticVictory();
          playSfx("victory", soundOn);
        } else {
          hapticGameOver();
          playSfx("defeat", soundOn);
        }
      }

      prevStatusRef.current = next.status;
      setSnapshot(next);
    },
    [setSnapshot],
  );

  const handleGameEvent = useCallback((event: GameEvent) => {
    const soundOn = soundEnabledRef.current;

    if (event.type === "elimination") {
      if (event.killerIsLocal) {
        hapticKill();
        playSfx("kill", soundOn);
        calloutIdRef.current += 1;
        const label =
          event.killStreak >= 4
            ? "RAMPAGE!"
            : event.killStreak === 3
              ? "TRIPLE KILL!"
              : event.killStreak === 2
                ? "DOUBLE KILL!"
                : "ELIMINATED!";
        setCallout({
          id: calloutIdRef.current,
          label,
          sublabel: `+${COINS_PER_KILL} 🪙`,
          tone: "gold",
        });
      } else if (event.victimIsLocal) {
        hapticDeath();
        playSfx("death", soundOn);
        calloutIdRef.current += 1;
        setCallout({
          id: calloutIdRef.current,
          label: "TRAIL CUT!",
          tone: "danger",
        });
      }
      return;
    }

    if (event.type === "capture" && event.isLocal) {
      hapticCapture();
      playSfx("capture", soundOn);
      if (event.percentGained >= 8) {
        calloutIdRef.current += 1;
        setCallout({
          id: calloutIdRef.current,
          label:
            event.percentGained >= 15 ? "MASSIVE CAPTURE!" : "HUGE CAPTURE!",
          sublabel: `+${event.percentGained.toFixed(1)}% TURF`,
          tone: "cyan",
        });
      }
    }
  }, []);

  const handlePlayAgain = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    engine.reset();
    lastTickSecondRef.current = -1;
    setCallout(null);
    setResetSignal((prev) => prev + 1);
    setSnapshot(engine.getSnapshot());
  }, [setSnapshot]);

  const handleBackToLobby = useCallback(() => {
    if (isHost) {
      multiplayerSession.leaveMatch();
    }
    safeBack();
  }, [isHost, safeBack]);

  return (
    <View style={styles.container}>
      <GameCanvas
        engineRef={engineRef as React.MutableRefObject<GameEngine>}
        resetSignal={resetSignal}
        selectedCharacterId={selectedCharacterId}
        selectedMapId={
          isMultiplayer ? multiplayerSession.currentMapId : selectedMapId
        }
        isRemoteClient={isClient}
        onHostTick={isHost ? handleHostTick : undefined}
        onAngleChange={handleAngleChange}
        onSnapshot={handleSnapshot}
        onGameEvent={handleGameEvent}
      />

      <HudOverlay
        snapshot={snapshot}
        playerColor={playerColor}
        onBack={handleBackToLobby}
      />

      <GameCallouts callout={callout} />

      <Minimap
        engineRef={engineRef as React.MutableRefObject<GameEngine>}
        visible={snapshot.status === "playing"}
        floorColor={
          getMapById(
            isMultiplayer ? multiplayerSession.currentMapId : selectedMapId,
          ).floorCenter
        }
        borderColor={
          getMapById(
            isMultiplayer ? multiplayerSession.currentMapId : selectedMapId,
          ).accentColor
        }
      />

      <GameOverModal
        visible={snapshot.status === "gameover"}
        finalPercentage={snapshot.playerPercentage}
        bestPercentage={bestPercentage}
        kills={snapshot.playerKills}
        coinsEarned={lastMatchCoins}
        rank={snapshot.playerRank}
        didWin={
          snapshot.playerRank === 1 &&
          (snapshot.leaderboard.find((e) => e.isLocalPlayer)?.isAlive ?? false)
        }
        onPlayAgain={handlePlayAgain}
        onLobby={handleBackToLobby}
      />
    </View>
  );
}
