import { describe, expect, it } from "vitest";
import { getItem, itemStats } from "../../../core/src/index";
import { itemDetailHtml, statLines } from "./helpers";

/**
 * A stat measured in percent has to be written with a % sign. A gold bonus of 30 shown
 * as a flat "+30" reads as 30 gold, and a crit of 0.03 shown as a flat "+0" reads as no
 * crit at all - the same shape of bug the class codex had.
 */
describe("percent stats are written as shares, not flat numbers", () => {
  it("writes the gold bonus on the real keepsake as a percentage", () => {
    const keepsake = getItem("keepsake_mira");

    expect(keepsake.stats?.sellBonus).toBe(30);
    expect(statLines(keepsake.stats)).toContain("Gold from sales +30%");
  });

  it("still writes crit as a percentage", () => {
    // Gear holds crit as a fraction, so 0.03 is three percent.
    expect(statLines({ crit: 0.03 })).toEqual(["Crit +3%"]);
    expect(statLines({ crit: 0.05 })).toEqual(["Crit +5%"]);
  });

  it("leaves flat stats flat", () => {
    const lines = statLines({ attack: 2, defense: 4, maxHp: 28, maxResource: 24, moveSpeed: 15 });

    expect(lines).toEqual(["Attack +2", "Defense +4", "Health +28", "Resource +24", "Move Speed +15"]);
  });

  it("puts the % on the keepsake card the player actually reads", () => {
    const keepsake = getItem("keepsake_mira");
    const card = itemDetailHtml({ itemId: keepsake.id, qty: 1 });

    expect(card).toContain("Gold from sales +30%");
    // A bare "+30" beside the stat name would be the old bug.
    expect(card).not.toContain("Gold from sales +30<");
    expect(card).not.toContain("Gold from sales +30 ");
  });

  it("puts the % on both shares in the comparison block", () => {
    const keepsake = getItem("keepsake_mira");
    const other = getItem("relic_weapon_deadeye");
    const card = itemDetailHtml(
      { itemId: keepsake.id, qty: 1, instance: { uid: "probe-keepsake", affixes: [], upgrade: 0 } },
      { itemId: other.id, qty: 1 },
    );

    // The keepsake gains 30% gold and loses 5% crit against the Deadeye.
    expect(card).toContain("+30% Gold from sales");
    expect(card).toContain("-5% Crit");
  });

  it("never prints a share without its sign of scale", () => {
    // Every percent stat, at a value that would round to a confusing flat number.
    for (const line of statLines({ crit: 0.01, sellBonus: 1 })) {
      expect(line).toMatch(/[+-]\d+%$/);
    }
  });

  it("keeps the keepsake's written description and stats in agreement", () => {
    const keepsake = getItem("keepsake_mira");
    const described = /\+(\d+)% gold on every sale/.exec(keepsake.description);

    expect(described).not.toBeNull();
    expect(Number(described![1])).toBe(keepsake.stats?.sellBonus);
    expect(Object.keys(itemStats({ itemId: keepsake.id, qty: 1 }))).toContain("sellBonus");
  });
});
