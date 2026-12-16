import { describe, expect, it } from "vitest";
import { GONE_ALPHA, shouldForgetMonster } from "./monsterGone";

const base = { present: false, active: true, falling: false, alpha: 1 };

describe("forgetting a monster's picture", () => {
  it("keeps a body the simulation still holds, dead or not", () => {
    expect(shouldForgetMonster({ ...base, present: true })).toBe(false);
    expect(shouldForgetMonster({ ...base, present: true, falling: true, alpha: 0.4 })).toBe(false);
  });

  it("keeps a gone body while its fall is still playing", () => {
    expect(shouldForgetMonster({ ...base, falling: true, alpha: 0.7 })).toBe(false);
    expect(shouldForgetMonster({ ...base, falling: true, alpha: GONE_ALPHA + 0.001 })).toBe(false);
  });

  it("frees a gone body once the fall has faded out", () => {
    expect(shouldForgetMonster({ ...base, falling: true, alpha: GONE_ALPHA })).toBe(true);
    expect(shouldForgetMonster({ ...base, falling: true, alpha: 0 })).toBe(true);
  });

  it("frees a gone body that never fell, the moment it leaves", () => {
    expect(shouldForgetMonster(base)).toBe(true);
  });

  it("only ever frees what the simulation has let go of", () => {
    const stillHeld = [
      { present: true, active: true, falling: true, alpha: 0 },
      { present: true, active: false, falling: false, alpha: 0 },
    ];

    for (const state of stillHeld) expect(shouldForgetMonster(state)).toBe(false);
  });
});
