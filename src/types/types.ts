import type { EnemyType } from "./characters";

export type MapType =
  | "chapter1"
  | "chapter2"
  | "chapter3"
  | "chapter4"
  | "chapter5"
  | "chapter6";

// Map interface definition
export interface GameMap {
  id: MapType;
  chapter: number;
  unlockCondition: {
    type: "default" | "chapter";
    value: number;
  };
  difficulty: number; // 1-6 corresponding to chapters
  availableEnemies: EnemyType[];
}

export type PermanentUpgradeType =
  | "attack"
  | "health"
  | "armor"
  | "luck"
  | "speed"
  | "expBonus"
  | "critRate"
  | "magnetBonus"
  | "collectRange";

// Permanent upgrade interface
export interface PermanentUpgrade {
  id: PermanentUpgradeType;
  maxLevel: number;
  cost: (level: number) => number;
  effect: (level: number) => number;
  /** Effect is a ratio (0.02) and should be displayed as a percentage (2%) */
  isPercent?: boolean;
}

// Game save interface
export type GameSave = {
  totalGold: number;
  totalKills: number;
  totalPlayTime: number;
  bestSurvivalTime: number;
  completedChapters: MapType[];
  /** Gold ever collected; spending never decreases it (used for unlocks) */
  lifetimeGold: number;
  /** Gold spent on permanent upgrades since the last reset (refundable) */
  spentGold: number;
} & Record<PermanentUpgradeType, number>;

export type Screen =
  | "home"
  | "mapSelect"
  | "shop"
  | "game"
  | "characterSelect"
  | "settings"
  | "stats"
  | "wiki";

export type MessageType = "info" | "warning" | "error" | "success";

export type Language =
  | "en-US"
  | "zh-CN"
  | "ja-JP"
  | "de-DE"
  | "es-ES"
  | "fr-FR"
  | "ko-KR"
  | "pt-BR"
  | "ru-RU"
  | "zh-TW";
