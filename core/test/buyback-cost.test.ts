import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index.js";

/**
 * Buying a sale back must cost exactly what the sale paid. Selling a stack used to store a
 * rounded per-unit average, so a compare-then-revert cycle could lose gold or, with a stack
 * whose total was not divisible by its size, quietly mint it.
 */
function boot(): { session: GameSession; save: ReturnType<typeof createCharacter> } {
  const save = createCharacter("Back Buyer", "warrior");
  // A rebuilt Workshop raises what the world pays for a sale, which is what makes a stack's
  // total stop dividing evenly by its size: the shape that let a round trip mint gold.
  (save.village as unknown as Record<string, number>).workshop = 7;
  const session = new GameSession(save);
  return { session, save };
}

/** A material with no rolled instance, so the stack path is the one under test. */
function give(session: GameSession, itemId: string, qty: number): void {
  session.addItem(itemId, qty);
}

describe("buy-back costs what the sale paid", () => {
  it("leaves the purse exactly where it started after a sale and its undo", () => {
    const { session, save } = boot();
    give(session, "bone_shard", 7);
    const slot = save.inventory.findIndex((s) => s?.itemId === "bone_shard");
    expect(slot).toBeGreaterThan(-1);

    const before = save.gold;
    expect(session.sell(slot, 7)).toBe(true);
    expect(save.gold).toBeGreaterThan(before);
    expect(session.buybackList).toHaveLength(1);

    const paid = save.gold - before;
    expect(session.buybackList[0].paid).toBe(paid);

    expect(session.buyBack(0)).toBe(true);
    // The whole stack came back, so the purse has to be back to the coin.
    expect(save.gold).toBe(before);
    expect(session.buybackList).toHaveLength(0);
    const back = save.inventory.find((s) => s?.itemId === "bone_shard");
    expect(back?.qty).toBe(7);
  });

  it("does not mint gold on a stack whose total does not divide evenly", () => {
    const { session, save } = boot();
    give(session, "bone_shard", 3);
    const slot = save.inventory.findIndex((s) => s?.itemId === "bone_shard");

    const before = save.gold;
    session.sell(slot, 3);
    const paid = save.gold - before;
    expect(paid).toBeGreaterThan(0);
    session.buyBack(0);
    expect(save.gold).toBe(before);
  });

  it("prices a part of a stack from the same total, so parts add up to the whole", () => {
    const { session } = boot();
    // The rule itself, worked directly: any split must sum back to what was paid.
    const paid = 100;
    const total = 3;
    const whole = session.buybackCost(paid, total, total);
    expect(whole).toBe(paid);
    const parts = session.buybackCost(paid, total, 1) * 3;
    expect(Math.abs(parts - paid)).toBeLessThanOrEqual(1);
  });

  it("buy-back all empties the list and costs the sum of the sales", () => {
    const { session, save } = boot();
    give(session, "bone_shard", 2);
    give(session, "iron_ore", 4);
    const before = save.gold;
    for (const id of ["bone_shard", "iron_ore"]) {
      const slot = save.inventory.findIndex((s) => s?.itemId === id);
      session.sell(slot, save.inventory[slot]!.qty);
    }
    const paid = save.gold - before;
    expect(paid).toBeGreaterThan(0);

    // The return value counts the items that came home, not the sales undone: 2 shards
    // and 4 ore is six pieces back in the bag.
    expect(session.buyBackAll()).toBe(6);
    expect(session.countItem("bone_shard")).toBeGreaterThanOrEqual(2);
    expect(session.countItem("iron_ore")).toBeGreaterThanOrEqual(4);
    expect(save.gold).toBe(before);
    expect(session.buybackList).toHaveLength(0);
  });
});
