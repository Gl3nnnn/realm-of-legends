import { describe, expect, it } from "vitest";
import type { BuffInstance } from "@realm/core";
import { buffBarModel, buffSecondsLeft } from "./buffBar";

function buff(name: string, over: Partial<BuffInstance> = {}): BuffInstance {
  return { name, stat: "attack", percent: 20, remaining: 8, ...over };
}

/** A bought shrine blessing: ten minutes, and it survives travel. */
function blessing(name: string, over: Partial<BuffInstance> = {}): BuffInstance {
  return buff(name, { stat: "maxHp", percent: 20, remaining: 600, longLasting: true, ...over });
}

describe("the buff bar", () => {
  it("shows a skill buff even when four blessings are already running", () => {
    const buffs = [blessing("Hearth"), blessing("Hunt"), blessing("Wind"), blessing("Bulwark"), buff("Rage")];
    const model = buffBarModel(buffs, 6);

    expect(model.shown.map((b) => b.name)).toContain("Rage");
    expect(model.hidden).toBe(0);
  });

  it("keeps a late skill buff on the bar when seven things are running", () => {
    const buffs = [
      blessing("Hearth"),
      blessing("Hunt"),
      blessing("Wind"),
      blessing("Bulwark"),
      buff("Rage", { remaining: 6 }),
      buff("Frenzy", { remaining: 6 }),
      buff("Overclock", { remaining: 9 }),
    ];
    const model = buffBarModel(buffs, 6);

    expect(model.shown).toHaveLength(6);
    expect(model.hidden).toBe(1);
    // Every short-lived skill buff keeps its chip; the one dropped is a ten-minute blessing.
    expect(model.shown.map((b) => b.name)).toEqual(["Rage", "Frenzy", "Overclock", "Hearth", "Hunt", "Wind"]);
    expect(model.shown.some((b) => b.name === "Bulwark")).toBe(false);
  });

  it("puts the buff that runs out first at the front", () => {
    const model = buffBarModel([buff("Slow", { remaining: 10 }), buff("Quick", { remaining: 2 })], 6);

    expect(model.shown.map((b) => b.name)).toEqual(["Quick", "Slow"]);
  });

  it("reports how many did not fit instead of dropping them silently", () => {
    const buffs = Array.from({ length: 9 }, (_, i) => buff(`Buff ${i}`, { remaining: 5 }));

    expect(buffBarModel(buffs, 6).hidden).toBe(3);
    expect(buffBarModel(buffs, 6).shown).toHaveLength(6);
  });

  it("never invents a chip for an empty list, and never goes negative", () => {
    expect(buffBarModel([], 6)).toEqual({ shown: [], hidden: 0 });
    expect(buffBarModel([buff("Rage")], 0)).toEqual({ shown: [], hidden: 1 });
    expect(buffBarModel([buff("Rage")], -3)).toEqual({ shown: [], hidden: 1 });
  });

  it("keeps the order it was given when two buffs run out together", () => {
    const model = buffBarModel([buff("First", { remaining: 4 }), buff("Second", { remaining: 4 })], 6);

    expect(model.shown.map((b) => b.name)).toEqual(["First", "Second"]);
  });

  it("treats a broken timer as about to expire rather than pushing it to the front forever", () => {
    expect(buffSecondsLeft(buff("Broken", { remaining: Number.NaN }))).toBe(0);
    expect(buffSecondsLeft(buff("Expired", { remaining: -5 }))).toBe(0);
    expect(buffSecondsLeft(buff("Real", { remaining: 7.5 }))).toBe(7.5);
  });
});
