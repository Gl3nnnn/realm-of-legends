import type { claimWriteRule } from "@realm/core";

/**
 * What to do with the hero when the tab is being closed.
 *
 * Closing the window is the one save a player cannot see happening, so it is also the
 * one that must not be careless. The autosave path already asks `claimWriteRule` before
 * every write, but the close handler used to write straight to storage - which meant a
 * tab that had been told "another tab holds this hero now, stop saving" would still
 * write its stale copy over that evening's play on the way out. The player was told
 * their play here was not being written down, and then it was.
 *
 * The rule is the same rule, asked in the same place: only write when this tab may.
 */
export type ClaimRule = ReturnType<typeof claimWriteRule>;

export interface CloseSavePlan {
  /** Whether the hero may be written on the way out. */
  write: boolean;
  /** What to leave on the save line, or null to leave it alone. */
  notice: string | null;
}

export function planCloseSave(rule: ClaimRule): CloseSavePlan {
  if (rule === "yield") {
    return { write: false, notice: "Not saved: this hero is open in another tab." };
  }
  return { write: true, notice: null };
}
