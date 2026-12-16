import { describe, expect, it } from "vitest";
import {
  CLAIM_HEARTBEAT_MS,
  CLAIM_MAX_AGE_MS,
  CLAIM_STALE_MS,
  claimBlock,
  makeClaimToken,
  newClaim,
  renewClaim,
} from "../../core/src/sim/heroClaim";

const T0 = Date.parse("2027-01-04T12:00:00.000Z");
const MINE = "tab-a";

function at(ms: number): string {
  return new Date(ms).toISOString();
}

describe("one hero, one tab", () => {
  it("lets a hero nobody claimed open", () => {
    expect(claimBlock(null, { name: "Wren" }, T0, MINE)).toBeNull();
  });

  it("lets a tab back into the hero it is already playing", () => {
    const claim = newClaim("tab-b", T0);
    expect(claimBlock(claim, { name: "Wren" }, T0 + CLAIM_HEARTBEAT_MS, "tab-b")).toBeNull();
  });

  it("turns a second tab away while the first is still renewing", () => {
    const claim = newClaim("tab-b", T0);
    const block = claimBlock(claim, { name: "Wren" }, T0 + CLAIM_STALE_MS - 1, MINE);

    expect(block).not.toBeNull();
    expect(block?.kind).toBe("live");
    expect(block?.heroName).toBe("Wren");
  });

  it("calls the claim stale once the heartbeat has been quiet long enough", () => {
    const claim = newClaim("tab-b", T0);
    const block = claimBlock(claim, { name: "Wren" }, T0 + CLAIM_STALE_MS + 1, MINE);

    expect(block?.kind).toBe("stale");
  });

  it("keeps the opening time across heartbeats, so a long session is still seen", () => {
    const opened = newClaim("tab-b", T0);
    const renewed = renewClaim(opened, T0 + 5 * CLAIM_HEARTBEAT_MS);

    expect(renewed.openedAt).toBe(at(T0));
    expect(renewed.at).toBe(at(T0 + 5 * CLAIM_HEARTBEAT_MS));
    expect(claimBlock(renewed, { name: "Wren" }, T0 + 5 * CLAIM_HEARTBEAT_MS, MINE)?.kind).toBe("live");
  });

  it("never obeys a claim older than the save it guards", () => {
    const claim = newClaim("tab-b", T0);
    const save = { name: "Wren", updatedAt: at(T0 + 60_000) };

    expect(claimBlock(claim, save, T0 + 70_000, MINE)).toBeNull();
  });

  it("treats a non-hero save with no updated time as claimable", () => {
    const claim = newClaim("tab-b", T0);
    expect(claimBlock(claim, { name: "Wren" }, T0 + 1_000, MINE)?.kind).toBe("live");
  });

  it("forgets a claim abandoned for longer than the maximum age", () => {
    const claim = newClaim("tab-b", T0);
    const save = { name: "Wren", updatedAt: at(T0 - 1_000) };

    expect(claimBlock(claim, save, T0 + CLAIM_MAX_AGE_MS + 1, MINE)).toBeNull();
  });

  it("ignores a claim it cannot read, instead of locking a hero out", () => {
    const broken = { token: "tab-b", at: "not a time" };
    expect(claimBlock(broken, { name: "Wren" }, T0, MINE)).toBeNull();
  });

  it("gives each tab its own token", () => {
    const a = makeClaimToken(() => 0.1, T0);
    const b = makeClaimToken(() => 0.9, T0);

    expect(a).not.toBe(b);
    expect(makeClaimToken(() => 0.5, T0)).toBe(makeClaimToken(() => 0.5, T0));
  });
});
