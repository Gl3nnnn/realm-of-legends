import { describe, expect, it } from "vitest";
import { createItemInstance, AFFIX_IDS, ITEMS } from "../src/data/items";
import { Rng } from "../src/rng";

/** A rare item rolls two affixes; a legendary rolls four. */
const RARE = "relic_boots_frostbound";
const LEGENDARY = "relic_weapon_moonwood_longbow";

describe("the wish list reaches the loot roll", () => {
  it("puts the wished affix on every piece rolled", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const instance = createItemInstance(RARE, new Rng(seed), 0, ["keen"]);
      expect(instance?.affixes).toContain("keen");
    }
  });

  it("never repeats the wished affix, and still fills every slot", () => {
    expect(ITEMS[LEGENDARY]!.rarity).toBe("legendary");
    const instance = createItemInstance(LEGENDARY, new Rng(7), 0, ["vital"]);
    const affixes = instance!.affixes;
    expect(affixes).toContain("vital");
    expect(new Set(affixes).size).toBe(affixes.length);
    expect(affixes.length).toBe(4);
  });

  it("ignores a wish for an affix that does not exist", () => {
    const instance = createItemInstance(RARE, new Rng(3), 0, ["not-a-real-affix"]);
    expect(instance!.affixes.length).toBe(2);
    expect(instance!.affixes.every((id) => (AFFIX_IDS as string[]).includes(id))).toBe(true);
  });

  it("does not add an affix to an item that rolls none", () => {
    const common = "iron_sword";
    expect(ITEMS[common]!.rarity).toBe("common");
    const instance = createItemInstance(common, new Rng(5), 0, ["fierce"]);
    expect(instance?.affixes ?? []).toEqual([]);
  });

  it("leaves an unwished roll exactly as it was", () => {
    const withWish = createItemInstance(RARE, new Rng(11), 0, undefined);
    const plain = createItemInstance(RARE, new Rng(11), 0);
    expect(withWish?.affixes).toEqual(plain?.affixes);
  });
});
