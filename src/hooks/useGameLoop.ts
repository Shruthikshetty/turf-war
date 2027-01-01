import { useCallback, useEffect, useRef } from "react";
import { GameEngine } from "@/core";
import type { Direction, GameSnapshot } from "@/types";

interface UseGameLoopOptions {
  onSnapshot: (snapshot: GameSnapshot) => void;
}

/**
 * Bridges the headless GameEngine requestAnimationFrame loop
 * with the React lifecycle while keeping ticks decoupled from renders.
 */
export function useGameLoop({ onSnapshot }: UseGameLoopOptions) {
  const engineRef = useRef<GameEngine | null>(null);
  const frameIdRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);

  if (engineRef.current === null) {
    engineRef.current = new GameEngine();
  }

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }

    onSnapshot(engine.getSnapshot());

    const loop = (timestamp: number) => {
      if (timestamp - lastTickRef.current >= engine.config.tickRateMs) {
        lastTickRef.current = timestamp;
        engine.tick();
        onSnapshot(engine.getSnapshot());
      }
      frameIdRef.current = requestAnimationFrame(loop);
    };

    frameIdRef.current = requestAnimationFrame(loop);

    return () => {
      if (frameIdRef.current !== null) {
        cancelAnimationFrame(frameIdRef.current);
        frameIdRef.current = null;
      }
    };
  }, [onSnapshot]);

  const setPlayerDirection = useCallback((direction: Direction) => {
    engineRef.current?.setDirection(1, direction);
  }, []);

  const restartGame = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    engine.reset();
    lastTickRef.current = 0;
    onSnapshot(engine.getSnapshot());
  }, [onSnapshot]);

  return {
    engineRef,
    setPlayerDirection,
    restartGame,
  };
}
