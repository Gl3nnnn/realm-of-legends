/**
 * One hero, one tab.
 *
 * Saves are written whole, so two tabs playing the same hero end with whichever
 * autosaved last: the other tab's evening is silently gone. A claim is a small
 * record saying "this tab is playing this hero", renewed while it is true and
 * released when the tab leaves. A second tab reads it and refuses instead of
 * fighting over the file.
 *
 * The claim carries two clocks on purpose. `at` moves on every heartbeat and
 * catches a live tab. `openedAt` never moves and catches the opposite case — a
 * tab that was claimed long ago and whose heartbeat has gone quiet, which is
 * what a laptop closed mid-fight leaves behind.
 */

export interface HeroClaim {
  /** Claim owner. Two tabs on one device share a token only by accident, so it identifies the writer. */
  token: string;
  /** When this claim was last renewed, ISO-8601. */
  at: string;
  /** When this claim was first taken, ISO-8601. Ignored when the save itself is newer. */
  openedAt?: string;
}

/** A heartbeat this old means the tab is gone, not merely paused in a background tab. */
export const CLAIM_STALE_MS = 70_000;

/** How often a playing tab renews its claim. Comfortably below the stale window. */
export const CLAIM_HEARTBEAT_MS = 20_000;

/** Long enough to clear a browser's throttling of background tabs, short of a night's sleep. */
export const CLAIM_MAX_AGE_MS = 12 * 60 * 60 * 1000;

function readTime(value: string | number | undefined): number {
  if (value === undefined || value === null) return Number.NaN;
  if (typeof value === "number") return Number.isFinite(value) ? value : Number.NaN;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Why a hero could not be opened, or null when it is free.
 *
 * The rules, in order:
 *  - an unreadable claim never blocks anyone; a broken record is not evidence;
 *  - a claim renewing within the stale window is live, and blocks;
 *  - a quiet claim whose save has since been written belongs to a session that
 *    already handed the hero on, and passes;
 *  - a claim abandoned for longer than the maximum age is forgotten, not obeyed.
 */
export function claimBlock(
  claim: HeroClaim | null,
  save: { updatedAt?: string | number; name?: string },
  now: number,
  ownToken: string,
): { kind: "live" | "stale"; heroName: string; since: string } | null {
  if (!claim || claim.token === ownToken) return null;

  const renewed = readTime(claim.at);
  const opened = readTime(claim.openedAt);
  if (!Number.isFinite(renewed) && !Number.isFinite(opened)) return null;

  const newest = Math.max(renewed, opened);
  if (now - newest > CLAIM_MAX_AGE_MS) return null;

  const heroName = save.name ?? "This hero";

  if (now - renewed <= CLAIM_STALE_MS) {
    return { kind: "live", heroName, since: claim.at };
  }

  // A quiet claim can still be checked against the save, but only here. A playing
  // tab autosaves, and that stamps the save newer than the claim it took - so
  // testing the save while the heartbeat is warm would hand a hero that is being
  // played right now to the next tab. Once the heartbeat is quiet, a save written
  // after the claim was opened means that session wrote its work down and left.
  const saved = readTime(save.updatedAt);
  if (Number.isFinite(saved) && Number.isFinite(opened) && opened < saved) return null;

  // Quiet heartbeat and no save since: a tab took the hero and never wrote
  // anything down, which is what a browser closed mid-fight leaves behind.
  return { kind: "stale", heroName, since: claim.at };
}

/** A fresh claim for a newly opened hero. */
export function newClaim(token: string, now: number): HeroClaim {
  const stamp = new Date(now).toISOString();
  return { token, at: stamp, openedAt: stamp };
}

/** A heartbeat keeps the opening time, so the stale check can still see the whole session. */
export function renewClaim(claim: HeroClaim, now: number): HeroClaim {
  return { ...claim, at: new Date(now).toISOString() };
}

/**
 * What a tab is allowed to do with a hero's claim just before it autosaves.
 *
 * A browser throttles a background tab's timers, so a tab left in the background can
 * go quiet long enough to look abandoned. Another tab then legitimately takes the
 * hero. When the first tab is brought back it must not write its stale copy over
 * that evening's work, so every save re-checks the claim it is writing under:
 *
 *  - "own": nobody but us holds the hero. Write, and keep the claim warm.
 *  - "take": the claim is free, forgotten, or faded with no save since. Take it and write.
 *  - "yield": another tab holds it now. Say so, do not write, and stop renewing.
 */
export function claimWriteRule(
  claim: HeroClaim | null,
  save: { updatedAt?: string | number; name?: string },
  now: number,
  ownToken: string,
): "own" | "take" | "yield" {
  if (claim && claim.token === ownToken) return "own";
  const block = claimBlock(claim, save, now, ownToken);
  // The claim is free, forgotten, unreadable, or faded with no save since: the other tab
  // is gone and the hero may be written. A stale claim is exactly that case, so it is
  // taken over here just as opening the hero would take it over.
  if (!block) return "take";
  // Only a live claim - one still being renewed - is worth standing down for.
  if (block.kind === "live") return "yield";
  return "take";
}

/** The token a tab uses to recognise its own claim. */
export function makeClaimToken(random: () => number = Math.random, now: number = Date.now()): string {
  const noise = Math.floor(Math.abs(random()) * 0xffffffff).toString(36);
  return `${now.toString(36)}-${noise}`;
}
