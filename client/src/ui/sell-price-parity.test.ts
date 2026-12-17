import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index";
import { inventoryPanelHtml } from "./screens";

/** A hero with a real-value gem in the bag, in a village of the given levels. */
function boot(market = 0, workshop = 0): GameSession {
  const save = createCharacter("Seller", "warrior");
  save.gold = 3000;
  save.village = { ...save.village, market, workshop } as typeof save.village;
  const session = new GameSession(save);
  // A relic material is worth real gold and the bulk sale does not skip it, so a percentage
  // bonus cannot round away into nothing and the whole stack really does sell.
  save.inventory[1] = { itemId: "relic_material_wyrmheart", qty: 5 };
  return session;
}

/** The gold the bag panel prints on the sell button, read the way a player reads it. */
function printedSell(session: GameSession): number {
  const html = inventoryPanelHtml(session, 1, null);
  const match = html.match(/Sell for (\d+)g/);
  expect(match, "the bag panel should print a sell price").not.toBeNull();
  return Number(match![1]);
}

describe("the price on the bag card is the price the till pays", () => {
  it("agrees on a plain hero with no village and no keepsake", () => {
    const session = boot();
    expect(printedSell(session)).toBe(session.saleGold(session.save.inventory[1]!));
  });

  it("agrees when the rebuilt Workshop raises every payout", () => {
    const session = boot(0, 5);
    const paid = session.saleGold(session.save.inventory[1]!);
    // The workshop is worth 30% here, so the price really has to move.
    expect(paid).toBeGreaterThan(56);
    expect(printedSell(session)).toBe(paid);
  });

  it("pays exactly what the card promised when the sale goes through", () => {
    const session = boot(0, 5);
    const promised = printedSell(session);
    const before = session.save.gold;
    expect(session.sell(1, 1)).toBe(true);
    expect(session.save.gold - before).toBe(promised);
  });

  it("keeps a stack's total honest, not just one unit", () => {
    const session = boot(0, 5);
    const promised = session.saleGold(session.save.inventory[1]!, 3);
    const before = session.save.gold;
    expect(session.sell(1, 3)).toBe(true);
    expect(session.save.gold - before).toBe(promised);
  });

  it("still pays a bulk sale the whole stack's price", () => {
    const session = boot(0, 5);
    const promised = session.saleGold(session.save.inventory[1]!, 5);
    const before = session.save.gold;
    session.sellAllMaterials();
    expect(session.save.gold - before).toBe(promised);
  });
});
