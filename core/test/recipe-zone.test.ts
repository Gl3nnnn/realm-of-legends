import { describe, expect, it } from "vitest";
import { RECIPES, ITEMS } from "../src/data/items";
import { SHOPS } from "../src/data/npcs";
import { MONSTER_LIST } from "../src/data/monsters";
import { QUEST_LIST } from "../src/data/quests";
import { SIDE_QUESTS } from "../src/data/side-quests";
import { FRIEND_GIFTS } from "../src/data/friends";
import { ZONE_LIST } from "../src/generated/world-data";

const zoneNames = new Set(ZONE_LIST.map((zone) => zone.name));

/** Every item id the player can actually get hold of, from any real source. */
function obtainableIds(): Set<string> {
  const ids = new Set<string>();

  for (const shop of Object.values(SHOPS)) for (const id of shop.itemIds) ids.add(id);
  for (const monster of MONSTER_LIST) for (const drop of monster.loot ?? []) ids.add(drop.itemId);
  for (const quest of [...QUEST_LIST, ...SIDE_QUESTS]) {
    for (const reward of quest.rewards?.items ?? []) ids.add(reward.itemId);
  }
  for (const gift of Object.values(FRIEND_GIFTS)) ids.add(gift.itemId);
  for (const zone of ZONE_LIST) for (const node of zone.gatherNodes ?? []) ids.add(node.itemId);

  return ids;
}

/**
 * The craft bench prints "Parts sold in <zone>". That line only helps if the
 * zone exists and the parts can really be got, so both are checked against the
 * real tables rather than trusted.
 */
describe("forge recipe hints", () => {
  it("every recipe names a zone that exists", () => {
    const bad = RECIPES.filter((recipe) => !zoneNames.has(recipe.zone)).map(
      (recipe) => `${recipe.id} names "${recipe.zone}"; real zones are ${[...zoneNames].join(", ")}`,
    );

    expect(bad).toEqual([]);
  });

  it("every recipe material is a real item", () => {
    const bad: string[] = [];
    for (const recipe of RECIPES) {
      for (const material of recipe.materials) {
        if (!ITEMS[material.itemId]) bad.push(`${recipe.id} needs missing item ${material.itemId}`);
      }
    }

    expect(bad).toEqual([]);
  });

  it("every recipe material can actually be obtained", () => {
    const obtainable = obtainableIds();
    const bad: string[] = [];
    for (const recipe of RECIPES) {
      for (const material of recipe.materials) {
        if (!obtainable.has(material.itemId)) bad.push(`${recipe.id} needs ${material.itemId}, which no source grants`);
      }
    }

    expect(bad).toEqual([]);
  });

  it("every craftable result is a real item", () => {
    const bad = RECIPES.filter((recipe) => !ITEMS[recipe.resultItemId]).map((recipe) => recipe.id);

    expect(bad).toEqual([]);
  });
});
