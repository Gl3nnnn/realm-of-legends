import type { CharacterSave } from "../types";
import { MONSTER_LIST } from "./monsters";

/**
 * How many species the realm actually holds. Read from the creature table rather than
 * written down, so a goal can never ask for more than a hero is able to meet.
 */
const SPECIES_COUNT = MONSTER_LIST.length;

/**
 * Kept achievements. Each one is a small promise the player can read in the journal,
 * written as a plain goal so it is obvious what still needs doing.
 * `title` is the name plate the hero may wear once the achievement is earned.
 */
export interface AchievementDef {
  id: string;
  name: string;
  hint: string;
  icon: string;
  /** The wearable title this unlocks, shown next to the hero's name. */
  title?: string;
  check: (save: CharacterSave) => boolean;
  /**
   * How far the hero has come, counted the same way `check` decides it, so the
   * journal can show "12 of 25" instead of only earned or not.
   */
  progress: (save: CharacterSave) => { current: number; target: number };
  /**
   * Set when the goal can no longer be reached in this life, so a missed one says
   * so instead of looking like it is still coming.
   */
  stalled?: (save: CharacterSave) => boolean;
}

/** The best mastery rank a hero has, counted in casts, read straight from the save. */
function bestAbilityUses(save: CharacterSave): number {
  let best = 0;
  for (const uses of Object.values(save.abilityUses)) {
    if (uses > best) best = uses;
  }
  return best;
}

const ALL_ZONES = ["village", "forest", "dungeon", "marsh", "frost", "throne"];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_blood",
    name: "First Blood",
    hint: "Defeat your first monster.",
    icon: "🗡",
    check: (save) => save.stats.monstersSlain >= 1,
    progress: (save) => ({ current: save.stats.monstersSlain, target: 1 }),
  },
  {
    id: "hunter_25",
    name: "Village Hunter",
    hint: "Defeat 25 monsters.",
    icon: "🏹",
    title: "the Hunter",
    check: (save) => save.stats.monstersSlain >= 25,
    progress: (save) => ({ current: save.stats.monstersSlain, target: 25 }),
  },
  {
    id: "hunter_150",
    name: "Realm Menace",
    hint: "Defeat 150 monsters.",
    icon: "⚔",
    title: "the Relentless",
    check: (save) => save.stats.monstersSlain >= 150,
    progress: (save) => ({ current: save.stats.monstersSlain, target: 150 }),
  },
  {
    id: "boss_breaker",
    name: "Warden Breaker",
    hint: "Defeat any story boss.",
    icon: "☠",
    title: "Boss Breaker",
    check: (save) => save.stats.bossesSlain >= 1,
    progress: (save) => ({ current: save.stats.bossesSlain, target: 1 }),
  },
  {
    id: "realm_saviour",
    name: "Saviour of Eldoria",
    hint: "Defeat every story boss.",
    icon: "👑",
    title: "Saviour of Eldoria",
    check: (save) => new Set(save.defeatedBosses).size >= 4,
    progress: (save) => ({ current: new Set(save.defeatedBosses).size, target: 4 }),
  },
  {
    id: "helper_10",
    name: "Friend of the Village",
    hint: "Finish 10 quests.",
    icon: "📜",
    title: "the Kind",
    check: (save) => save.stats.questsCompleted >= 10,
    progress: (save) => ({ current: save.stats.questsCompleted, target: 10 }),
  },
  {
    id: "helper_30",
    name: "Eldoria's Errand Runner",
    hint: "Finish 30 quests.",
    icon: "🏅",
    title: "the Trusted",
    check: (save) => save.stats.questsCompleted >= 30,
    progress: (save) => ({ current: save.stats.questsCompleted, target: 30 }),
  },
  {
    id: "coin_purse",
    name: "Deep Pockets",
    hint: "Earn 2,000 gold in total.",
    icon: "💰",
    check: (save) => save.stats.goldEarned >= 2000,
    progress: (save) => ({ current: save.stats.goldEarned, target: 2000 }),
  },
  {
    id: "coin_fortune",
    name: "Fortune Found",
    hint: "Earn 15,000 gold in total.",
    icon: "💎",
    title: "the Wealthy",
    check: (save) => save.stats.goldEarned >= 15000,
    progress: (save) => ({ current: save.stats.goldEarned, target: 15000 }),
  },
  {
    id: "untouched",
    name: "Untouched",
    hint: "Reach level 10 without ever falling.",
    icon: "🛡",
    title: "the Unbroken",
    check: (save) => save.level >= 10 && save.stats.deaths === 0,
    progress: (save) => ({ current: Math.min(save.level, 10), target: 10 }),
    stalled: (save) => save.stats.deaths > 0,
  },
  {
    id: "streak_10",
    name: "Clean Sweep",
    hint: "Defeat 10 monsters in a row without taking a hit.",
    icon: "🔥",
    title: "the Flawless",
    check: (save) => save.stats.bestStreak >= 10,
    progress: (save) => ({ current: save.stats.bestStreak, target: 10 }),
  },
  {
    id: "perfect_5",
    name: "Perfect Timing",
    hint: "Dodge 5 attacks on the very last moment.",
    icon: "💨",
    check: (save) => save.stats.perfectDodges >= 5,
    progress: (save) => ({ current: save.stats.perfectDodges, target: 5 }),
  },
  {
    id: "explorer",
    name: "Far Traveller",
    hint: "Set foot in all six zones.",
    icon: "🧭",
    title: "the Wanderer",
    check: (save) => new Set(save.waypoints).size >= ALL_ZONES.length,
    progress: (save) => ({ current: new Set(save.waypoints).size, target: ALL_ZONES.length }),
  },
  {
    id: "beast_friend",
    name: "Beast Friend",
    hint: "Hatch the egg a monster dropped.",
    icon: "🐣",
    title: "Beast Friend",
    check: (save) => Boolean(save.companion?.hatched),
    progress: (save) => ({ current: save.companion?.hatched ? 1 : 0, target: 1 }),
  },
  {
    id: "elementalist",
    name: "Elementalist",
    hint: "Find five elemental reactions.",
    icon: "✸",
    title: "the Elemental",
    check: (save) => new Set(save.reactionsSeen).size >= 5,
    progress: (save) => ({ current: new Set(save.reactionsSeen).size, target: 5 }),
  },
  {
    id: "diligent",
    name: "Diligent",
    hint: "Take one ability to mastery rank 4.",
    icon: "✦",
    title: "the Diligent",
    check: (save) => Object.values(save.abilityUses).some((uses) => uses >= 90),
    progress: (save) => ({ current: Math.min(bestAbilityUses(save), 90), target: 90 }),
  },
  {
    id: "naturalist",
    name: "Naturalist",
    hint: "Meet every species in the realm.",
    icon: "📖",
    title: "the Naturalist",
    check: (save) => new Set(save.metMonsters).size >= SPECIES_COUNT,
    progress: (save) => ({ current: new Set(save.metMonsters).size, target: SPECIES_COUNT }),
  },
  {
    id: "teller",
    name: "Read The Wind",
    hint: "Step out of 25 wind-up attacks.",
    icon: "🜂",
    title: "the Unharmed",
    check: (save) => save.stats.tellsDodged >= 25,
    progress: (save) => ({ current: save.stats.tellsDodged, target: 25 }),
  },
  {
    id: "bulwark",
    name: "Unbroken",
    hint: "Win 10 fights without taking a scratch.",
    icon: "🛡",
    title: "the Unbroken",
    check: (save) => save.stats.flawlessFights >= 10,
    progress: (save) => ({ current: save.stats.flawlessFights, target: 10 }),
  },
];

const BY_ID = new Map(ACHIEVEMENTS.map((achievement) => [achievement.id, achievement]));

/**
 * The small purse handed over when an achievement's reward is collected.
 * It is paid once per achievement, and the gold is worth having at any level:
 * a level-50 hero can still use it, and a level-3 hero gets a real head start.
 */
export interface AchievementReward {
  gold: number;
  xp: number;
  /** A gem, so collecting rewards also feeds the sockets. */
  itemId: string;
}

const REWARD_GEMS = ["gem_ruby", "gem_emerald", "gem_topaz", "gem_sapphire", "gem_diamond", "gem_opal", "gem_onyx", "gem_amber"];

/** The reward for one achievement, fixed by its place in the list so it never moves. */
export function achievementReward(id: string): AchievementReward {
  const index = Math.max(0, ACHIEVEMENTS.findIndex((achievement) => achievement.id === id));
  return {
    gold: 120 + index * 40,
    xp: 90 + index * 40,
    itemId: REWARD_GEMS[index % REWARD_GEMS.length]!,
  };
}


export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((achievement) => achievement.id);

export function getAchievement(id: string): AchievementDef | undefined {
  return BY_ID.get(id);
}

/** Every achievement the save has earned but not been told about yet. */
export function pendingAchievements(save: CharacterSave): AchievementDef[] {
  const earned = new Set(save.achievements);
  return ACHIEVEMENTS.filter((achievement) => !earned.has(achievement.id) && achievement.check(save));
}

/** The title a hero starts with, before any achievement is earned. */
export const DEFAULT_TITLE = "the Wanderer";

/** Titles the hero may wear: the default one plus every earned achievement that grants one. */
export function availableTitles(save: CharacterSave): string[] {
  const titles = new Set<string>([DEFAULT_TITLE]);
  for (const id of save.achievements) {
    const achievement = BY_ID.get(id);
    if (achievement?.title) titles.add(achievement.title);
  }
  return [...titles];
}
