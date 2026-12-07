import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  DEFAULT_SAVE,
  PERMANENT_UPGRADES,
  legacyUpgradeCost,
} from "../constant";
import type { GameSave, PermanentUpgradeType, MapType } from "../types";
import { useShallow } from "zustand/react/shallow";
import { useAppStore } from "./app";

const SAVE_KEY = "wu_kong_survivors_save";

// Zustand Store interface
interface SaveStore extends GameSave {
  // Actions
  addGold: (amount: number) => void;
  spendGold: (amount: number) => boolean;
  addKills: (amount: number) => void;
  updatePlayTime: (seconds: number) => void;
  upgradePermanent: (upgradeId: PermanentUpgradeType) => boolean;
  /** Reset all upgrades and refund the gold spent; returns the refund */
  resetPermanentUpgrades: () => number;
  resetAll: () => void;
  completeChapter: (map: MapType[]) => void;
}

/**
 * Saves created before `spentGold` / `lifetimeGold` existed: reconstruct the
 * gold spent with the old flat price formula, and treat the current wallet
 * plus that spend as the gold collected so far.
 */
export const migrateSave = <T extends GameSave>(save: T): T => {
  const result = { ...save };
  if (!Number.isFinite(result.spentGold) || result.spentGold < 0) {
    result.spentGold = 0;
  }
  const hasUpgrades = PERMANENT_UPGRADES.some((u) => (result[u.id] || 0) > 0);
  if (result.spentGold === 0 && hasUpgrades) {
    result.spentGold = PERMANENT_UPGRADES.reduce((sum, u) => {
      let spent = 0;
      for (let i = 0; i < (result[u.id] || 0); i++) {
        spent += legacyUpgradeCost(i);
      }
      return sum + spent;
    }, 0);
  }
  const minimumLifetime = result.totalGold + result.spentGold;
  if (!Number.isFinite(result.lifetimeGold)) result.lifetimeGold = 0;
  result.lifetimeGold = Math.max(result.lifetimeGold, minimumLifetime);
  return result;
};

// Create Zustand Store with persist middleware
export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SAVE,

      // Actions
      addGold: (amount: number) => {
        set({
          totalGold: get().totalGold + amount,
          lifetimeGold: get().lifetimeGold + amount,
        });
        useAppStore.getState().checkUnlocks();
      },

      spendGold: (amount: number) => {
        const state = get();
        if (state.totalGold >= amount) {
          set({ totalGold: state.totalGold - amount });
          return true;
        }
        return false;
      },

      addKills: (amount: number) => {
        set({
          totalKills: get().totalKills + amount,
        });
        useAppStore.getState().checkUnlocks();
      },

      updatePlayTime: (seconds: number) => {
        seconds = Math.floor(seconds);

        const state = get();

        const newPlayTime = state.totalPlayTime + seconds;
        const newBestTime =
          seconds > state.bestSurvivalTime ? seconds : state.bestSurvivalTime;
        set({
          totalPlayTime: newPlayTime,
          bestSurvivalTime: newBestTime,
        });
        useAppStore.getState().checkUnlocks();
      },

      upgradePermanent: (upgradeId: PermanentUpgradeType) => {
        const state = get();
        const upgrade = PERMANENT_UPGRADES.find((u) => u.id === upgradeId);
        if (!upgrade) return false;

        const currentLevel = state[upgradeId] || 0;
        if (currentLevel >= upgrade.maxLevel) return false;

        const cost = upgrade.cost(currentLevel);
        if (state.totalGold >= cost) {
          set({
            totalGold: state.totalGold - cost,
            spentGold: state.spentGold + cost,
            [upgradeId]: currentLevel + 1,
          });
          return true;
        }
        return false;
      },

      resetPermanentUpgrades: () => {
        const state = get();
        // Refund exactly what was paid, so price changes can't be exploited
        const refund = Math.floor(state.spentGold);

        // Reset all levels
        const resetUpgrades: Partial<Record<PermanentUpgradeType, number>> = {};
        PERMANENT_UPGRADES.forEach((item) => {
          resetUpgrades[item.id] = 0;
        });

        set({
          ...resetUpgrades,
          totalGold: state.totalGold + refund,
          spentGold: 0,
        });
        return refund;
      },

      resetAll: () => set({ ...DEFAULT_SAVE }),

      // Complete chapter and unlock corresponding characters
      completeChapter: (chapters) => {
        const { completedChapters = [] } = get();

        const list = Array.from(new Set([...completedChapters, ...chapters]));

        set({ completedChapters: list });

        useAppStore.getState().checkUnlocks();
      },
    }),
    {
      name: SAVE_KEY,
      merge: (persistedState, currentState) =>
        migrateSave({
          ...DEFAULT_SAVE,
          ...currentState,
          ...(persistedState as Partial<GameSave>),
        }),
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

const getTotalGold = (state: GameSave) => state.totalGold;
const getSpentGold = (state: GameSave) => state.spentGold;
const getTotalKills = (state: GameSave) => state.totalKills;
const getBestSurvivalTime = (state: GameSave) => state.bestSurvivalTime;
const getTotalPlayTime = (state: GameSave) => state.totalPlayTime;

const getCompletedChapters = (state: GameSave) => state.completedChapters;

const getShopLevel = (
  state: GameSave,
): Record<PermanentUpgradeType, number> => ({
  attack: state.attack,
  health: state.health,
  armor: state.armor,
  speed: state.speed,
  luck: state.luck,
  expBonus: state.expBonus,
  critRate: state.critRate,
  magnetBonus: state.magnetBonus,
  collectRange: state.collectRange,
});

export const useTotalGold = () => useSaveStore(useShallow(getTotalGold));
export const useSpentGold = () => useSaveStore(useShallow(getSpentGold));
export const useTotalKills = () => useSaveStore(useShallow(getTotalKills));
export const useBestSurvivalTime = () =>
  useSaveStore(useShallow(getBestSurvivalTime));
export const useTotalPlayTime = () =>
  useSaveStore(useShallow(getTotalPlayTime));

export const useCompletedChapters = () =>
  useSaveStore(useShallow(getCompletedChapters));

export const useShopLevel = () => useSaveStore(useShallow(getShopLevel));
