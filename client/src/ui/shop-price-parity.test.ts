import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, getItem, shopPriceFor } from "../../../core/src/index";
import { shopPanelHtml } from "./screens";

/**
 * The shelf price and the gold actually taken have to be the same number. They
 * were not: the screen discounted ONE unit and then multiplied it, while the
 * till discounted the whole bill. On a stack of five health potions at 20% off
 * the shelf read 100g and the till took 80g.
 */
function sessionWithGold(gold: number, discountPercent: number): GameSession {
  const save = createCharacter("Shelfprice", "warrior");
  const session = new GameSession(save);
  session.save.gold = gold;
  // The discount is the village marketplace and the merchant's trust; the
  // session reads it from both, so driving the getter directly is what the
  // shop panel and the till both see.
  Object.defineProperty(session, "shopDiscountPercent", {
    get: () => discountPercent,
    configurable: true,
  });
  return session;
}

describe("the shelf price is the price", () => {
  it("quotes on the shop row exactly what the till takes", () => {
    // This is the shape of the original bug: the row discounted one unit and
    // multiplied, the till discounted the whole bill. Reading the real panel is
    // the only way to catch a screen that disagrees with the shop.
    for (const discount of [0, 15, 20, 45]) {
      for (const qty of [1, 5, 20]) {
        const session = sessionWithGold(100_000, discount);
        const html = shopPanelHtml(session, "general", qty);
        const row = html
          .split("<article class=\"stock-row")
          .find((part) => part.includes('data-item="health_potion"'));
        expect(row, "the general shop should stock health potions").toBeTruthy();
        const quoted = Number(/class="stock-price[^"]*">([\d,]+)/.exec(row as string)?.[1]?.replace(/,/g, ""));
        expect(Number.isFinite(quoted), `no price on the row at ${discount}% qty ${qty}`).toBe(true);

        const before = session.save.gold;
        expect(session.buy("general", "health_potion", qty)).toBe(true);
        expect(quoted, `shelf ${quoted} vs till ${before - session.save.gold} at ${discount}% qty ${qty}`).toBe(
          before - session.save.gold,
        );
      }
    }
  });
  it("charges what the row quoted at every discount and stack size", () => {
    // Health Potion: buy 25, stacks 20. A stack of five is the case that broke.
    for (const discount of [0, 5, 10, 15, 20, 35, 45, 60]) {
      for (const qty of [1, 2, 3, 5, 10, 20]) {
        const session = sessionWithGold(100_000, discount);
        const before = session.save.gold;
        const quoted = shopPriceFor(getItem("health_potion").buy, qty, discount);
        expect(session.buy("general", "health_potion", qty)).toBe(true);
        expect(before - session.save.gold).toBe(quoted);
      }
    }
  });

  it("does not charge a rounded-up unit five times over", () => {
    // At 15% off, ten potions are 213g as one bill. Ten rounded-up singles of
    // 22g would be 220g, which is the bug this rule exists to stop.
    const session = sessionWithGold(100_000, 15);
    const before = session.save.gold;
    expect(session.buy("general", "health_potion", 10)).toBe(true);
    expect(before - session.save.gold).toBe(213);
    expect(before - session.save.gold).not.toBe(220);
  });

  it("keeps a single item priced exactly as before", () => {
    // Nothing changed for the common case: one potion at 20% off is still 20g.
    expect(shopPriceFor(25, 1, 0)).toBe(25);
    expect(shopPriceFor(25, 1, 20)).toBe(20);
    expect(shopPriceFor(25, 1, 60)).toBe(10);
  });

  it("never charges nothing, and never charges for free stock", () => {
    expect(shopPriceFor(25, 1, 100)).toBe(1);
    expect(shopPriceFor(undefined, 1, 0)).toBe(0);
    expect(shopPriceFor(0, 5, 20)).toBe(0);
  });

  it("treats a broken discount as no discount", () => {
    expect(shopPriceFor(25, 2, Number.NaN)).toBe(50);
    expect(shopPriceFor(25, 2, -50)).toBe(50);
    expect(shopPriceFor(25, 2, 900)).toBe(1);
  });
});
