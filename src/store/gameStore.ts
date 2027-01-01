import { create } from "zustand";
import type { GameSnapshot } from "@/types";

const INITIAL_SNAPSHOT: GameSnapshot = {
  status: "idle",
  playerPercentage: 0,
  playerRank: 1,
  leaderboard: [],
};

interface GameStoreState {
  snapshot: GameSnapshot;
  setSnapshot: (next: GameSnapshot) => void;
  resetSnapshot: () => void;
}

/**
 * Global Zustand store for UI/HUD overlay state only.
 * High-frequency game ticks remain decoupled inside src/core/.
 */
export const useGameStore = create<GameStoreState>((set) => ({
  snapshot: INITIAL_SNAPSHOT,
  setSnapshot: (next) => set({ snapshot: next }),
  resetSnapshot: () => set({ snapshot: INITIAL_SNAPSHOT }),
}));
