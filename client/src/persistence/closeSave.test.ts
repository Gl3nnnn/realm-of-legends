import { describe, expect, it } from "vitest";
import { claimWriteRule, newClaim } from "@realm/core";
import { planCloseSave } from "./closeSave";

const SAVE = { updatedAt: "2026-01-01T00:00:00.000Z", name: "Glenn" };

/** A claim another tab minted a moment ago, still being renewed. */
function liveClaimFromOtherTab(now: number) {
  return newClaim("other-tab-token", now);
}

describe("closing the tab", () => {
  it("writes when this tab owns the hero", () => {
    const claim = newClaim("this-tab", 1_000);
    const rule = claimWriteRule(claim, SAVE, 1_100, "this-tab");
    expect(rule).toBe("own");
    expect(planCloseSave(rule)).toEqual({ write: true, notice: null });
  });

  it("writes when nobody holds the hero at all", () => {
    const rule = claimWriteRule(null, SAVE, 1_000, "this-tab");
    expect(planCloseSave(rule)).toEqual({ write: true, notice: null });
  });

  it("stands down when another tab is still renewing the hero", () => {
    // The whole point: a tab told "this hero is open in another tab now" must not write
    // its stale copy over that evening's play during the unload, when nobody can undo it.
    const claim = liveClaimFromOtherTab(1_000);
    const rule = claimWriteRule(claim, { ...SAVE, updatedAt: "2026-01-01T00:00:00.000Z" }, 1_100, "this-tab");
    expect(rule).toBe("yield");
    expect(planCloseSave(rule)).toEqual({
      write: false,
      notice: "Not saved: this hero is open in another tab.",
    });
  });

  it("still writes over a claim that went quiet", () => {
    // A closed browser leaves a claim behind. That is not somebody playing, so the hero
    // must remain writable or an abandoned tab would block the hero forever.
    const claim = newClaim("closed-tab", 1_000);
    const rule = claimWriteRule(claim, SAVE, 1_000 + 30 * 60_000, "this-tab");
    expect(planCloseSave(rule).write).toBe(true);
  });

  it("tells the player why nothing was written", () => {
    // A silent refusal is what made this a bug worth fixing: the player has to know the
    // evening was not recorded, on the one save they never see happen.
    const plan = planCloseSave("yield");
    expect(plan.notice).toBeTruthy();
    expect(plan.notice).toContain("another tab");
  });
});
