import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_CHARACTER_ID,
  DEFAULT_MAP_ID,
  DEFAULT_MODIFIER_ID,
  getCharacterById,
  getMapById,
  getModifierById,
  type CharacterId,
  type MapId,
} from "@/constants";
import {
  COINS_PER_KILL,
  COINS_PER_WIN,
  didLocalPlayerWin,
  LEVEL_MILESTONE_COIN_BONUS,
  LEVEL_MILESTONE_INTERVAL,
  PLAYER_PALETTES,
  XP_PARTICIPATION,
  XP_PER_CAPTURE_PCT,
  XP_PER_KILL,
  XP_PER_LEVEL,
  XP_PER_WIN,
} from "@/core";
import type { GameSnapshot, MatchModifierId, MatchSize } from "@/types";
import { appStorage } from "./storage";

let hasHydrated = false;
const pendingProfileMutations: (() => void)[] = [];

function runOrDeferProfileMutation(mutation: () => void): void {
  if (hasHydrated) {
    mutation();
  } else {
    pendingProfileMutations.push(mutation);
  }
}

const guardedStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      const raw = await appStorage.getItem(name);
      if (raw === null) {
        return null;
      }
      JSON.parse(raw);
      return raw;
    } catch (error) {
      console.warn("[gameStore] Corrupt or unreadable profile; using defaults:", error);
      return null;
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (!hasHydrated) {
      return;
    }
    await appStorage.setItem(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    if (!hasHydrated) {
      return;
    }
    await appStorage.removeItem(name);
  },
};

export function getLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
}

const INITIAL_SNAPSHOT: GameSnapshot = {
  status: "idle",
  countdownSec: 0,
  timeRemainingSec: 180,
  playerPercentage: 0,
  playerKills: 0,
  playerRank: 1,
  respawnInSec: 0,
  bonusCoins: 0,
  activePowerUps: [],
  leaderboard: [],
};

interface GameStoreState {
  playerName: string;
  playerColor: string;
  selectedCharacterId: CharacterId;
  unlockedCharacterIds: CharacterId[];
  selectedMapId: MapId;
  selectedModifierId: MatchModifierId;
  matchSize: MatchSize;
  bestPercentage: number;
  coins: number;
  xp: number;
  lastMatchCoins: number;
  soundEnabled: boolean;
  snapshot: GameSnapshot;
  setPlayerName: (name: string) => void;
  setPlayerColor: (color: string) => void;
  setSelectedCharacterId: (id: CharacterId) => void;
  setSelectedMapId: (id: MapId) => void;
  setSelectedModifierId: (id: MatchModifierId) => void;
  setMatchSize: (size: MatchSize) => void;
  unlockCharacter: (id: CharacterId) => boolean;
  toggleSound: () => void;
  setSnapshot: (next: GameSnapshot) => void;
  resetSnapshot: () => void;
}

/**
 * Global Zustand store for UI/HUD overlay and lobby state only.
 * High-frequency game ticks remain decoupled inside src/core/.
 * Durable player progress (profile, coins, XP, unlocked characters, best %, settings)
 * is persisted locally.
 */
export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      playerName: "Player 1",
      playerColor: PLAYER_PALETTES[0].color,
      selectedCharacterId: DEFAULT_CHARACTER_ID,
      unlockedCharacterIds: [DEFAULT_CHARACTER_ID],
      selectedMapId: DEFAULT_MAP_ID,
      selectedModifierId: DEFAULT_MODIFIER_ID,
      matchSize: 4,
      bestPercentage: 0,
      coins: 0,
      xp: 0,
      lastMatchCoins: 0,
      soundEnabled: true,
      snapshot: INITIAL_SNAPSHOT,
      setPlayerName: (playerName) =>
        runOrDeferProfileMutation(() => set({ playerName })),
      setPlayerColor: (playerColor) =>
        runOrDeferProfileMutation(() => set({ playerColor })),
      setSelectedCharacterId: (selectedCharacterId) =>
        runOrDeferProfileMutation(() =>
          set((state) => {
            const isUnlocked =
              state.unlockedCharacterIds.includes(selectedCharacterId) ||
              getCharacterById(selectedCharacterId).price === 0;
            return isUnlocked ? { selectedCharacterId } : state;
          }),
        ),
      setSelectedMapId: (selectedMapId) =>
        runOrDeferProfileMutation(() =>
          set((state) => {
            const level = getLevelFromXp(state.xp);
            const map = getMapById(selectedMapId);
            return level >= map.unlockLevel ? { selectedMapId } : state;
          }),
        ),
      setSelectedModifierId: (selectedModifierId) =>
        runOrDeferProfileMutation(() =>
          set({ selectedModifierId: getModifierById(selectedModifierId).id }),
        ),
      setMatchSize: (matchSize) =>
        runOrDeferProfileMutation(() => set({ matchSize })),
      unlockCharacter: (id) => {
        if (!hasHydrated) {
          return false;
        }
        const state = get();
        const character = getCharacterById(id);
        if (
          state.unlockedCharacterIds.includes(id) ||
          character.price === 0
        ) {
          set({ selectedCharacterId: id });
          return true;
        }
        if (state.coins < character.price) {
          return false;
        }
        set({
          coins: state.coins - character.price,
          unlockedCharacterIds: [...state.unlockedCharacterIds, id],
          selectedCharacterId: id,
        });
        return true;
      },
      toggleSound: () =>
        runOrDeferProfileMutation(() =>
          set((state) => ({ soundEnabled: !state.soundEnabled })),
        ),
      setSnapshot: (next) =>
        set((state) => {
          const transitionedToGameOver =
            state.snapshot.status === "playing" && next.status === "gameover";
          const didWin = didLocalPlayerWin(next);

          const matchXp = transitionedToGameOver
            ? next.playerKills * XP_PER_KILL +
              Math.round(next.playerPercentage * XP_PER_CAPTURE_PCT) +
              (didWin ? XP_PER_WIN : XP_PARTICIPATION)
            : 0;

          const prevLevel = getLevelFromXp(state.xp);
          const nextLevel = getLevelFromXp(state.xp + matchXp);
          const milestonesCrossed = transitionedToGameOver
            ? Math.max(
                0,
                Math.floor(nextLevel / LEVEL_MILESTONE_INTERVAL) -
                  Math.floor(prevLevel / LEVEL_MILESTONE_INTERVAL),
              )
            : 0;
          const milestoneCoins =
            milestonesCrossed * LEVEL_MILESTONE_COIN_BONUS;

          const matchReward = transitionedToGameOver
            ? next.playerKills * COINS_PER_KILL +
              next.bonusCoins +
              (didWin ? COINS_PER_WIN : 0) +
              milestoneCoins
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
      version: 4,
      storage: createJSONStorage(() => guardedStorage),
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.warn("[gameStore] Failed to hydrate profile:", error);
        }
        hasHydrated = true;
        const queued = pendingProfileMutations.splice(0);
        for (let i = 0; i < queued.length; i += 1) {
          queued[i]();
        }
      },
      migrate: (persistedState) => {
        const state = (persistedState ?? {}) as Partial<GameStoreState>;
        const unlocked =
          Array.isArray(state.unlockedCharacterIds) &&
          state.unlockedCharacterIds.length > 0
            ? state.unlockedCharacterIds
            : [DEFAULT_CHARACTER_ID];
        const xp = typeof state.xp === "number" ? state.xp : 0;
        const level = getLevelFromXp(xp);
        const requestedMap = state.selectedMapId ?? DEFAULT_MAP_ID;
        const validMapId =
          level >= getMapById(requestedMap).unlockLevel
            ? requestedMap
            : DEFAULT_MAP_ID;
        return {
          ...state,
          unlockedCharacterIds: unlocked,
          selectedMapId: validMapId,
          matchSize:
            state.matchSize === 2 || state.matchSize === 4
              ? state.matchSize
              : 4,
          xp,
        } as GameStoreState;
      },
      partialize: (state) => ({
        playerName: state.playerName,
        playerColor: state.playerColor,
        selectedCharacterId: state.selectedCharacterId,
        unlockedCharacterIds: state.unlockedCharacterIds,
        selectedMapId: state.selectedMapId,
        selectedModifierId: state.selectedModifierId,
        matchSize: state.matchSize,
        bestPercentage: state.bestPercentage,
        coins: state.coins,
        xp: state.xp,
        soundEnabled: state.soundEnabled,
      }),
    },
  ),
);
