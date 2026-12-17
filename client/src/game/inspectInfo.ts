/**
 * The shape of the hover card and the words for each elite affix, kept free of any
 * drawing so both the card and its tests read the same table.
 *
 * The affixes were always real rules in the fight code (a volatile elite bursts when
 * it dies, an armored one shrugs off a third of your damage) but the game never said
 * so anywhere. A player only learned them by dying to them.
 */

import type { EliteAffix } from "@realm/core";

export interface InspectInfo {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  elite?: EliteAffix;
  boss?: boolean;
  enraged?: boolean;
  /** The element this species cannot stand, and why. */
  weakness?: { type: string; bonus: number; note: string };
  /** Where the card should point, in screen pixels. */
  x: number;
  y: number;
}

/** One plain line per affix, saying what the rule does to the player. */
export const AFFIX_NOTES: Record<EliteAffix, { label: string; note: string; color: string }> = {
  swift: {
    label: "Swift",
    note: "Moves 30% faster, so it closes the gap and keeps pace with a runner.",
    color: "#ffe27a",
  },
  armored: {
    label: "Armored",
    note: "Soaks 35% of every hit you land. Heavy blows beat a fast flurry.",
    color: "#9ecbff",
  },
  venomous: {
    label: "Venomous",
    note: "Every swing leaves poison still biting after you back off.",
    color: "#9fe8a0",
  },
  volatile: {
    label: "Volatile",
    note: "Bursts when it dies. Finish it from range, not at arm's length.",
    color: "#ff9a6a",
  },
};
