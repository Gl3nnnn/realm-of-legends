import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

describe("journey rewards with a full bag", () => {
  it("drops the reward at the hero's feet instead of destroying it", () => {
    const session = forestSession();
    // Every slot holds a stack-1 weapon, so nothing can merge and nothing is free.
    session.save.inventory = session.save.inventory.map(() => ({
      itemId: "starter_stormcaller_rod",
      qty: 1,
    }));
    session.save.journeyPoints = 1_000_000;
    const claimed = session.claimJourney();
    expect(claimed).toBeGreaterThan(0);
    // Journey stop 4 pays a health potion; with no room it waits on the floor.
    expect(session.loot.some((drop) => drop.itemId === "health_potion")).toBe(true);
  });

  it("puts the reward in the bag when there is room", () => {
    const session = forestSession();
    session.save.journeyPoints = 1_000_000;
    session.claimJourney();
    const potions = session.save.inventory
      .filter((stack) => stack?.itemId === "health_potion")
      .reduce((sum, stack) => sum + (stack?.qty ?? 0), 0);
    expect(potions).toBeGreaterThan(0);
    expect(session.loot.some((drop) => drop.itemId === "health_potion")).toBe(false);
  });
});
