import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

/** Sell a stack at a bag square, so it lands in the buy-back window. */
function sellStack(session: GameSession, square: number, itemId: string, qty: number): void {
  session.save.inventory[square] = { itemId, qty };
  expect(session.sell(square, qty)).toBe(true);
}

describe("buy every sale back", () => {
  it("brings home the whole stack, not one unit at a time", () => {
    const session = new GameSession(createCharacter("Probe", "warrior"));
    sellStack(session, 6, "iron_ore", 20);
    session.save.gold = 5000;

    const bought = session.buyBackAll();

    expect(bought).toBe(20);
    expect(session.countItem("iron_ore")).toBe(20);
    expect(session.buybackList).toHaveLength(0);
  });

  it("takes each sale from its own row, not from a neighbour's", () => {
    const session = new GameSession(createCharacter("Probe", "warrior"));
    // Two sales of different sizes: the small one is newer, the big one older.
    sellStack(session, 6, "iron_ore", 20);
    sellStack(session, 7, "herb", 1);
    const oreSale = session.buybackList.find((row) => row.stack.itemId === "iron_ore");
    expect(oreSale?.stack.qty).toBe(20);
    session.save.gold = 5000;

    const bought = session.buyBackAll();

    expect(bought).toBe(21);
    expect(session.countItem("iron_ore")).toBe(20);
    expect(session.countItem("herb")).toBe(1);
    expect(session.buybackList).toHaveLength(0);
  });

  it("buys the cheap sale home even when the costly one is out of reach", () => {
    const session = new GameSession(createCharacter("Probe", "warrior"));
    sellStack(session, 6, "iron_ore", 20);
    sellStack(session, 7, "herb", 1);
    // Enough for the herb, nowhere near enough for 20 ore.
    session.save.gold = 10;

    const bought = session.buyBackAll();

    expect(bought).toBe(1);
    expect(session.countItem("herb")).toBe(1);
    expect(session.countItem("iron_ore")).toBe(0);
    expect(session.buybackList).toHaveLength(1);
    expect(session.buybackList[0].stack.itemId).toBe("iron_ore");
  });

  it("spends no more gold than the sales were worth", () => {
    const session = new GameSession(createCharacter("Probe", "warrior"));
    sellStack(session, 6, "iron_ore", 20);
    sellStack(session, 7, "herb", 1);
    const paid = session.buybackList.reduce((sum, row) => sum + row.paid, 0);
    const start = session.save.gold;
    session.save.gold = 5000;

    session.buyBackAll();

    expect(session.save.gold).toBe(5000 - paid);
    expect(start).toBeGreaterThanOrEqual(0);
  });

  it("says nothing was bought when the purse cannot cover a single sale", () => {
    const session = new GameSession(createCharacter("Probe", "warrior"));
    sellStack(session, 6, "iron_ore", 20);
    session.save.gold = 0;

    expect(session.buyBackAll()).toBe(0);
    expect(session.countItem("iron_ore")).toBe(0);
    expect(session.buybackList).toHaveLength(1);
  });
});
