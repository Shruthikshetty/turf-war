import { create } from "zustand";
import { DEFAULT_CHARACTER_ID, type CharacterId } from "@/constants";
import { COINS_PER_KILL, COINS_PER_WIN, PLAYER_PALETTES } from "@/core";
import type { GameSnapshot } from "@/types";

const INITIAL_SNAPSHOT: GameSnapshot = {
  status: "idle",
  timeRemainingSec: 180,
  playerPercentage: 0,
  playerKills: 0,
  playerRank: 1,
  respawnInSec: 0,
  leaderboard: [],
};

interface GameStoreState {
  playerName: string;
  playerColor: string;
  selectedCharacterId: CharacterId;
  bestPercentage: number;
  coins: number;
  lastMatchCoins: number;
  soundEnabled: boolean;
  snapshot: GameSnapshot;
  setPlayerName: (name: string) => void;
  setPlayerColor: (color: string) => void;
  setSelectedCharacterId: (id: CharacterId) => void;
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
  selectedCharacterId: DEFAULT_CHARACTER_ID,
  bestPercentage: 0,
  coins: 0,
  lastMatchCoins: 0,
  soundEnabled: true,
  snapshot: INITIAL_SNAPSHOT,
  setPlayerName: (playerName) => set({ playerName }),
  setPlayerColor: (playerColor) => set({ playerColor }),
  setSelectedCharacterId: (selectedCharacterId) => set({ selectedCharacterId }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  setSnapshot: (next) =>
    set((state) => {
      const transitionedToGameOver =
        state.snapshot.status === "playing" && next.status === "gameover";
      const localEntry = next.leaderboard.find((e) => e.isLocalPlayer);
      const didWin =
        next.playerRank === 1 && (localEntry?.isAlive ?? false);
      const matchReward = transitionedToGameOver
        ? next.playerKills * COINS_PER_KILL + (didWin ? COINS_PER_WIN : 0)
        : 0;

      return {
        snapshot: next,
        bestPercentage: Math.max(state.bestPercentage, next.playerPercentage),
        coins: transitionedToGameOver ? state.coins + matchReward : state.coins,
        lastMatchCoins: transitionedToGameOver
          ? matchReward
          : next.status === "playing"
            ? 0
            : state.lastMatchCoins,
      };
    }),
  resetSnapshot: () => set({ snapshot: INITIAL_SNAPSHOT, lastMatchCoins: 0 }),
}));
