/**
 * Awakening: what a hero earns after the level cap.
 *
 * The cap is level 50. Before this, the experience bar simply stopped and every
 * kill past the cap was wasted. Now the overflow is kept and slowly fills an
 * Awakening rank, and each rank is a permanent, visible sliver of power. The
 * ranks are deliberately small: they reward a finished hero without making the
 * first fifty levels pointless.
 */

export const AWAKENING_MAX = 10;

/** Experience needed to reach the next rank, indexed by the rank you are on. */
export const AWAKENING_COSTS = [
  20_000, 26_000, 34_000, 44_000, 58_000,
  76_000, 100_000, 130_000, 170_000, 220_000,
] as const;

export interface AwakeningRank {
  rank: number;
  name: string;
  /** Percent added to attack, max health and defense at this rank. */
  powerPct: number;
  /** Percent added to gold and experience earned at this rank. */
  bountyPct: number;
}

export const AWAKENING_RANKS: AwakeningRank[] = [
  { rank: 0, name: "Unawakened", powerPct: 0, bountyPct: 0 },
  { rank: 1, name: "Kindled", powerPct: 4, bountyPct: 3 },
  { rank: 2, name: "Tempered", powerPct: 8, bountyPct: 6 },
  { rank: 3, name: "Whetted", powerPct: 12, bountyPct: 9 },
  { rank: 4, name: "Hardened", powerPct: 17, bountyPct: 12 },
  { rank: 5, name: "Awakened", powerPct: 22, bountyPct: 16 },
  { rank: 6, name: "Ascendant", powerPct: 28, bountyPct: 20 },
  { rank: 7, name: "Radiant", powerPct: 34, bountyPct: 24 },
  { rank: 8, name: "Undying", powerPct: 41, bountyPct: 29 },
  { rank: 9, name: "Eternal", powerPct: 48, bountyPct: 34 },
  { rank: 10, name: "Mythic", powerPct: 56, bountyPct: 40 },
];

/** The rank a stored value points at, clamped to the ladder. */
export function awakeningRank(rank: number): AwakeningRank {
  const index = Math.max(0, Math.min(AWAKENING_MAX, Math.floor(rank)));
  return AWAKENING_RANKS[index]!;
}

/** Experience still needed for the next rank, or 0 once the ladder is finished. */
export function awakeningXpToNext(rank: number, overflowXp: number): number {
  if (rank >= AWAKENING_MAX) return 0;
  const cost = AWAKENING_COSTS[rank] ?? AWAKENING_COSTS[AWAKENING_COSTS.length - 1]!;
  return Math.max(0, cost - Math.max(0, overflowXp));
}

/** How far through the current rank the overflow already reaches, from 0 to 1. */
export function awakeningProgress(rank: number, overflowXp: number): number {
  if (rank >= AWAKENING_MAX) return 1;
  const cost = AWAKENING_COSTS[rank] ?? 1;
  return Math.max(0, Math.min(1, Math.max(0, overflowXp) / cost));
}
