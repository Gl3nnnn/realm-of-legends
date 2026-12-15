import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { dayKey, previousDayKey } from "../src/data/season";

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

/** Every slot holds a stack-1 weapon, so nothing can merge and nothing is free. */
function fillBag(session: GameSession): void {
  session.save.inventory = session.save.inventory.map(() => ({
    itemId: "starter_stormcaller_rod",
    qty: 1,
  }));
}

describe("one-time rewards with a full bag", () => {
  it("drops an achievement prize at the hero's feet instead of destroying it", () => {
    const session = forestSession();
    fillBag(session);
    session.save.achievements = ["first_blood"];
    // first_blood is achievement index 0, whose prize is a ruby.
    expect(session.claimAchievement("first_blood")).toBe(true);
    expect(session.save.achievementClaims).toContain("first_blood");
    expect(session.loot.some((drop) => drop.itemId === "gem_ruby")).toBe(true);
  });

  it("puts the achievement prize in the bag when there is room", () => {
    const session = forestSession();
    session.save.achievements = ["first_blood"];
    expect(session.claimAchievement("first_blood")).toBe(true);
    expect(session.countItem("gem_ruby")).toBe(1);
    expect(session.loot.some((drop) => drop.itemId === "gem_ruby")).toBe(false);
  });

  it("drops the daily prize at the hero's feet instead of destroying it", () => {
    const session = forestSession();
    fillBag(session);
    // Claimed yesterday with a 2-day streak, so today pays the day-3 reward: a potion.
    session.save.dailyClaimedOn = previousDayKey(dayKey());
    session.save.dailyStreak = 2;
    expect(session.claimDaily()).toBe(true);
    expect(session.loot.some((drop) => drop.itemId === "health_potion")).toBe(true);
  });

  it("refuses to unsocket into a full bag, leaving the gem in its socket", () => {
    const session = forestSession();
    fillBag(session);
    session.save.equipment.weapon = {
      itemId: "starter_stormcaller_rod",
      qty: 1,
      instance: { uid: "test-rod", affixes: [], upgrade: 0, gems: ["gem_ruby"] },
    };
    expect(session.unsocketGem("weapon", 0)).toBe(false);
    expect(session.save.equipment.weapon?.instance?.gems).toEqual(["gem_ruby"]);
    expect(session.countItem("gem_ruby")).toBe(0);

    // Free one square and the same tap works, gem safely in the bag.
    session.save.inventory[0] = null;
    expect(session.unsocketGem("weapon", 0)).toBe(true);
    expect(session.countItem("gem_ruby")).toBe(1);
    expect(session.save.equipment.weapon?.instance?.gems).toBeUndefined();
  });
});
