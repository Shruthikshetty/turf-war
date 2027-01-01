import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_CHARACTER_ID, type CharacterId } from "@/constants";
import {
  COINS_PER_KILL,
  COINS_PER_WIN,
  PLAYER_PALETTES,
  XP_PARTICIPATION,
  XP_PER_CAPTURE_PCT,
  XP_PER_KILL,
  XP_PER_LEVEL,
  XP_PER_WIN,
} from "@/core";
import type { GameSnapshot } from "@/types";
import { appStorage } from "./storage";

export function getLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
}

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
  xp: number;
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
 * Durable player progress (profile, coins, XP, best %, settings) is persisted locally.
 */
export const useGameStore = create<GameStoreState>()(
  persist(
    (set) => ({
      playerName: "Player 1",
      playerColor: PLAYER_PALETTES[0].color,
      selectedCharacterId: DEFAULT_CHARACTER_ID,
      bestPercentage: 0,
      coins: 0,
      xp: 0,
      lastMatchCoins: 0,
      soundEnabled: true,
      snapshot: INITIAL_SNAPSHOT,
      setPlayerName: (playerName) => set({ playerName }),
      setPlayerColor: (playerColor) => set({ playerColor }),
      setSelectedCharacterId: (selectedCharacterId) =>
        set({ selectedCharacterId }),
      toggleSound: () =>
        set((state) => ({ soundEnabled: !state.soundEnabled })),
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
          const matchXp = transitionedToGameOver
            ? next.playerKills * XP_PER_KILL +
              Math.round(next.playerPercentage * XP_PER_CAPTURE_PCT) +
              (didWin ? XP_PER_WIN : XP_PARTICIPATION)
            : 0;

          return {
            snapshot: next,
            bestPercentage: Math.max(
              state.bestPercentage,
              next.playerPercentage,
            ),
            coins: transitionedToGameOver
              ? state.coins + matchReward
              : state.coins,
            xp: transitionedToGameOver ? state.xp + matchXp : state.xp,
            lastMatchCoins: transitionedToGameOver
              ? matchReward
              : next.status === "playing"
                ? 0
                : state.lastMatchCoins,
          };
        }),
      resetSnapshot: () => set({ snapshot: INITIAL_SNAPSHOT, lastMatchCoins: 0 }),
    }),
    {
      name: "turf-war-player",
      version: 1,
      storage: createJSONStorage(() => appStorage),
      partialize: (state) => ({
        playerName: state.playerName,
        playerColor: state.playerColor,
        selectedCharacterId: state.selectedCharacterId,
        bestPercentage: state.bestPercentage,
        coins: state.coins,
        xp: state.xp,
        soundEnabled: state.soundEnabled,
      }),
    },
  ),
);
