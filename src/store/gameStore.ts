import { create } from "zustand";
import { PLAYER_PALETTES } from "@/core";
import type { GameSnapshot } from "@/types";

const INITIAL_SNAPSHOT: GameSnapshot = {
  status: "idle",
  timeRemainingSec: 180,
  playerPercentage: 0,
  playerRank: 1,
  leaderboard: [],
};

interface GameStoreState {
  playerName: string;
  playerColor: string;
  bestPercentage: number;
  soundEnabled: boolean;
  snapshot: GameSnapshot;
  setPlayerName: (name: string) => void;
  setPlayerColor: (color: string) => void;
  toggleSound: () => void;
  setSnapshot: (next: GameSnapshot) => void;
  resetSnapshot: () => void;
}

/**
 * Global Zustand store for UI/HUD overlay and lobby state only.
 * High-frequency game ticks remain decoupled inside src/core/.
 */
export const useGameStore = create<GameStoreState>((set) => ({
  playerName: "Player 1",
  playerColor: PLAYER_PALETTES[0].color,
  bestPercentage: 42.8,
  soundEnabled: true,
  snapshot: INITIAL_SNAPSHOT,
  setPlayerName: (playerName) => set({ playerName }),
  setPlayerColor: (playerColor) => set({ playerColor }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  setSnapshot: (next) =>
    set((state) => ({
      snapshot: next,
      bestPercentage: Math.max(state.bestPercentage, next.playerPercentage),
    })),
  resetSnapshot: () => set({ snapshot: INITIAL_SNAPSHOT }),
}));
