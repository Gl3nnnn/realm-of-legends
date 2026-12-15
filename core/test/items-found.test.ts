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

/** Fill every slot with a stack-1 weapon, leaving `free` slots empty. */
function fillBag(session: GameSession, free: number): void {
  session.save.inventory = session.save.inventory.map((_, i) =>
    i >= session.save.inventory.length - free
      ? null
      : { itemId: "starter_stormcaller_rod", qty: 1 },
  );
}

describe("items found counts only what lands in the bag", () => {
  it("does not move when nothing fits, however often it is tried", () => {
    const session = forestSession();
    fillBag(session, 0);
    const before = session.save.stats.itemsFound;
    // Standing on floor loot retries the pickup every frame; none of it may count.
    for (let i = 0; i < 5; i += 1) {
      expect(session.addItem("health_potion", 2)).toBe(2);
    }
    expect(session.save.stats.itemsFound).toBe(before);
  });

  it("counts a partial fit by what actually arrived", () => {
    const session = forestSession();
    fillBag(session, 1);
    const before = session.save.stats.itemsFound;
    const leftover = session.addItem("health_potion", 999);
    const arrived = session.save.inventory
      .filter((stack) => stack?.itemId === "health_potion")
      .reduce((sum, stack) => sum + (stack?.qty ?? 0), 0);
    expect(arrived).toBeGreaterThan(0);
    expect(leftover).toBe(999 - arrived);
    expect(session.save.stats.itemsFound).toBe(before + arrived);
  });

  it("counts a clean fit in full", () => {
    const session = forestSession();
    const before = session.save.stats.itemsFound;
    expect(session.addItem("health_potion", 3)).toBe(0);
    expect(session.save.stats.itemsFound).toBe(before + 3);
  });
});
