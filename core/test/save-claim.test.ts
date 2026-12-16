import { describe, expect, it } from "vitest";
import {
  CLAIM_MAX_AGE_MS,
  CLAIM_STALE_MS,
  claimWriteRule,
  newClaim,
  renewClaim,
  type HeroClaim,
} from "../src/index";

/**
 * One hero, one tab - the saving half.
 *
 * The claim already decides who may open a hero. These cover the other half: what a tab
 * does just before it writes a save. A background tab has its timers throttled, so it can
 * miss enough heartbeats to look abandoned; another tab then rightly takes the hero. The
 * first tab must not put its stale copy over that evening when it comes back.
 */

const MINE = "tab-mine";
const THEIRS = "tab-theirs";
const T0 = Date.parse("2025-12-01T12:00:00.000Z");

function saveAt(ms: number, name = "Wren") {
  return { updatedAt: new Date(ms).toISOString(), name };
}

describe("a tab deciding whether it may write its save", () => {
  it("writes freely when nobody else holds the hero", () => {
    expect(claimWriteRule(null, saveAt(T0), T0, MINE)).toBe("take");
  });

  it("keeps writing while the claim it holds is its own, however old", () => {
    // Half an hour of play on a warm heartbeat: still ours, still writable.
    const mine = renewClaim(newClaim(MINE, T0), T0 + 30 * 60_000);
    expect(claimWriteRule(mine, saveAt(T0), T0 + 30 * 60_000, MINE)).toBe("own");
  });

  it("yields to a tab that took the hero while this one was in the background", () => {
    // This tab's evening had written a save; a second tab then genuinely claimed the hero
    // and has been renewing it. Writing now would erase the second tab's play.
    const theirs = renewClaim(newClaim(THEIRS, T0 + 20 * 60_000), T0 + 21 * 60_000);
    expect(claimWriteRule(theirs, saveAt(T0 + 10 * 60_000), T0 + 21 * 60_000, MINE)).toBe("yield");
  });

  it("takes the hero back when the other claim has gone quiet and nothing was saved since", () => {
    // The other tab closed mid-fight: no heartbeat beyond the stale window and no save.
    const theirs = newClaim(THEIRS, T0);
    const now = T0 + CLAIM_STALE_MS + 5_000;
    expect(claimWriteRule(theirs, saveAt(T0 - 60_000), now, MINE)).toBe("take");
  });

  it("takes the hero back once the other session handed it on by saving", () => {
    // A quiet claim whose hero has been saved since belongs to a tab that left cleanly.
    const theirs = newClaim(THEIRS, T0);
    const now = T0 + CLAIM_STALE_MS + 5_000;
    expect(claimWriteRule(theirs, saveAt(now - 1_000), now, MINE)).toBe("take");
  });

  it("ignores a claim forgotten for longer than the maximum age", () => {
    const theirs = newClaim(THEIRS, T0);
    expect(claimWriteRule(theirs, saveAt(T0), T0 + CLAIM_MAX_AGE_MS + 1_000, MINE)).toBe("take");
  });

  it("treats an unreadable claim as nobody holding the hero", () => {
    const broken = { token: "", at: "not a date" } as HeroClaim;
    expect(claimWriteRule(broken, saveAt(T0), T0, MINE)).toBe("take");
  });

  it("never yields to itself", () => {
    const mine = newClaim(MINE, T0);
    // Even past the max age, a tab recognises its own claim rather than abandoning it.
    expect(claimWriteRule(mine, saveAt(T0), T0 + CLAIM_MAX_AGE_MS + 1_000, MINE)).toBe("own");
  });
});
