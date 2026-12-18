import type { BuffInstance } from "@realm/core";

/**
 * What the buff bar shows, and what it has to leave out.
 *
 * The bar has room for six chips. It used to take the first six of the list, and
 * shrine blessings last ten minutes while a skill's buff lasts seconds - so a hero
 * carrying four blessings had every later skill buff pushed past the cap and made
 * invisible for the whole fight. Nothing on screen said it was there.
 *
 * The order here is by urgency: the buff that is about to run out is the one worth
 * looking at, and a ten-minute blessing can wait behind it. Whatever still does not
 * fit is reported in `hidden`, so the bar can say "+2 more" instead of lying.
 */
export interface BuffBarModel {
  /** The chips to draw, most urgent first. */
  shown: BuffInstance[];
  /** How many buffs are on the hero but did not fit. */
  hidden: number;
}

/** A usable "seconds left" figure: a broken number is treated as about to expire. */
export function buffSecondsLeft(buff: BuffInstance): number {
  const left = buff.remaining;

  return Number.isFinite(left) && left > 0 ? left : 0;
}

/**
 * Pick the chips that fit.
 *
 * Short-lived skill buffs come before long-lasting blessings, and within each group
 * the one closest to expiring comes first. Equal times keep the order they were
 * applied in, so the bar does not shuffle while two buffs tick down together.
 */
export function buffBarModel(buffs: readonly BuffInstance[], limit = 6): BuffBarModel {
  const room = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 6;

  const ordered = buffs
    .map((buff, index) => ({ buff, index }))
    .sort((a, b) => {
      const lasting = Number(Boolean(a.buff.longLasting)) - Number(Boolean(b.buff.longLasting));

      if (lasting !== 0) return lasting;

      return buffSecondsLeft(a.buff) - buffSecondsLeft(b.buff) || a.index - b.index;
    })
    .map((entry) => entry.buff);

  return { shown: ordered.slice(0, room), hidden: Math.max(0, ordered.length - room) };
}
