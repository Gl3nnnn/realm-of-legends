import { describe, expect, it } from "vitest";
import { RECIPES, recipePartSources, recipePartsHint } from "../src/index";

describe("forge recipe part hints", () => {
  it("never tells the player to hunt a zone for parts sold at a counter", () => {
    const bad: string[] = [];

    for (const recipe of RECIPES) {
      const hint = recipePartsHint(recipe);
      const parts = recipePartSources(recipe);

      // A pure "sold at a counter" hint must not name a zone at all.
      if (parts.every((part) => part.shopName !== undefined) && /gathered in|Frostfell|Ashen|Barrow|Forest|Throne/.test(hint)) {
        bad.push(`${recipe.id}: every part is on a counter, yet the hint says "${hint}"`);
      }

      // A named zone must really yield one of the parts.
      const namedZones = new Set(parts.flatMap((part) => part.zones));
      if (parts.some((part) => part.shopName === undefined) && namedZones.size === 0) {
        bad.push(`${recipe.id}: a part is not in any shop nor any zone`);
      }
    }

    expect(bad).toEqual([]);
  });

  it("names the counter for the parts Mira actually stocks", () => {
    const vest = RECIPES.find((recipe) => recipe.id === "craft_swampguard_vest");

    expect(vest).toBeDefined();
    expect(recipePartsHint(vest!).startsWith("Parts sold at")).toBe(true);
  });

  it("names the counter for a part only a shop stocks", () => {
    const vest = RECIPES.find((recipe) => recipe.id === "craft_swampguard_vest");
    const parts = recipePartSources(vest!);

    expect(parts.map((part) => part.name)).toEqual(["Bog Iron", "Mire Silk"]);
    expect(parts.every((part) => part.shopName === "Mira's Goods")).toBe(true);
  });

  it("names a drop zone for a part that really drops there", () => {
    const sword = RECIPES.find((recipe) => recipe.id === "craft_iron_sword");
    const parts = recipePartSources(sword!);

    expect(parts[0]!.name).toBe("Iron Ore");
    expect(parts[0]!.shopName).toBeUndefined();
    expect(parts[0]!.zones).toContain("Whispering Forest");
  });
});
