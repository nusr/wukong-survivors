import type { GameMap, PermanentUpgrade, GameSave } from "../types";

export const DEFAULT_GAME_TIME = 30 * 60; // 30 minutes in seconds
// Map data - Wukong chapters
export const MAPS: GameMap[] = [
  {
    id: "chapter1",
    chapter: 1,
    unlockCondition: {
      type: "default",
      value: 0,
    },
    difficulty: 1,
    availableEnemies: [
      "wolf_minion",
      "ghost_minion",
      "bear_elite",
      "snake_elite",
    ],
  },
  {
    id: "chapter2",
    chapter: 2,
    unlockCondition: {
      type: "chapter",
      value: 1,
    },
    difficulty: 2,
    availableEnemies: [
      "rat_minion",
      "sand_minion",
      "tiger_elite",
      "wind_elite",
    ],
  },
  {
    id: "chapter3",
    chapter: 3,
    unlockCondition: {
      type: "chapter",
      value: 2,
    },
    difficulty: 3,
    availableEnemies: [
      "monk_minion",
      "spider_minion",
      "centipede_elite",
      "scorpion_elite",
    ],
  },
  {
    id: "chapter4",
    chapter: 4,
    unlockCondition: {
      type: "chapter",
      value: 3,
    },
    difficulty: 4,
    availableEnemies: [
      "spider_woman_minion",
      "centipede_minion",
      "violet_spider_elite",
      "poison_centipede_elite",
    ],
  },
  {
    id: "chapter5",
    chapter: 5,
    unlockCondition: {
      type: "chapter",
      value: 4,
    },
    difficulty: 5,
    availableEnemies: [
      "fire_demon_minion",
      "bull_soldier_minion",
      "fire_general_elite",
      "bull_captain_elite",
    ],
  },
  {
    id: "chapter6",
    chapter: 6,
    unlockCondition: {
      type: "chapter",
      value: 5,
    },
    difficulty: 6,
    availableEnemies: [
      "celestial_guard_minion",
      "thunder_minion",
      "celestial_general_elite",
      "dragon_guardian_elite",
    ],
  },
];
// Permanent upgrade configuration

/** Price formula used before per-upgrade pricing; kept to migrate old saves */
export const legacyUpgradeCost = (level: number) => level * 100 + 100;

export const UPGRADE_COST_GROWTH = 1.35;

/**
 * Exponential upgrade pricing: early levels are cheap, later levels cost
 * progressively more. Rounded to a multiple of 10.
 */
export const createUpgradeCost =
  (baseCost: number, growth = UPGRADE_COST_GROWTH) =>
  (level: number) =>
    Math.round((baseCost * Math.pow(growth, level)) / 10) * 10;


export const BASE_UPGRADE_PERCENTAGE = 0.02;
export const MAX_UPGRADE_LEVEL = 10;

export const PERMANENT_UPGRADES: PermanentUpgrade[] = [
  {
    id: "attack",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(150),
    effect: (level) => level * 3,
  },
  {
    id: "health",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(100),
    effect: (level) => level * 10,
  },
  {
    id: "armor",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(120),
    effect: (level) => level * 2,
  },
  {
    id: "luck",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(120),
    effect: (level) => level * 2,
  },
  {
    id: "speed",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(100),
    effect: (level) => level * 5,
  },
  {
    id: "expBonus",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(150),
    effect: (level) => level * BASE_UPGRADE_PERCENTAGE,
    isPercent: true,
  },
  {
    id: "critRate",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(200),
    effect: (level) => level * BASE_UPGRADE_PERCENTAGE,
    isPercent: true,
  },
  {
    id: "magnetBonus",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(80),
    effect: (level) => level * BASE_UPGRADE_PERCENTAGE,
    isPercent: true,
  },
  {
    id: "collectRange",
    maxLevel: MAX_UPGRADE_LEVEL,
    cost: createUpgradeCost(80),
    effect: (level) => level * BASE_UPGRADE_PERCENTAGE,
    isPercent: true,
  },
];
// Default save data

export const DEFAULT_SAVE: GameSave = {
  totalGold: 0,
  totalKills: 0,
  bestSurvivalTime: 0,
  totalPlayTime: 0,
  completedChapters: [],
  lifetimeGold: 0,
  spentGold: 0,
  attack: 0,
  health: 0,
  armor: 0,
  luck: 0,
  speed: 0,
  expBonus: 0,
  critRate: 0,
  magnetBonus: 0,
  collectRange: 0,
};

export const WORLD_SIZE = 4000;

export interface ChapterScaling {
  /** Enemy health multiplier */
  health: number;
  /** Enemy contact damage multiplier */
  damage: number;
  /** Multiplier applied to the number of enemies per wave */
  waveSize: number;
  /** Chance that a spawned enemy is an elite */
  eliteChance: number;
}

/**
 * How tough a chapter is at a point in the run.
 * `progress` is elapsed / chapter duration (0-1), so shortening the chapter
 * time in settings compresses the curve instead of skipping it.
 */
export const getChapterScaling = (
  difficulty: number,
  progress: number,
): ChapterScaling => {
  const p = Math.min(1, Math.max(0, progress));
  return {
    health: 1 + p * (0.5 + 0.25 * difficulty),
    damage: 1 + p * 0.15 * difficulty,
    waveSize: 1 + Math.floor(p * (1 + 0.25 * difficulty)),
    eliteChance: Math.min(0.3, 0.02 + p * (0.15 + 0.025 * difficulty)),
  };
};

export const FIRST_CLEAR_REWARD_PER_DIFFICULTY = 500;
export const REPEAT_CLEAR_REWARD_PER_DIFFICULTY = 100;

/** Gold awarded for surviving a chapter to the end */
export const getChapterClearReward = (
  difficulty: number,
  firstClear: boolean,
): number =>
  difficulty *
  (firstClear
    ? FIRST_CLEAR_REWARD_PER_DIFFICULTY
    : REPEAT_CLEAR_REWARD_PER_DIFFICULTY);
