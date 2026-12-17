import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, getItem, itemSellValue, itemStats } from "../../../core/src/index";
import { itemDetailHtml } from "./helpers";

/**
 * Mira's Copper Scale promised "+30 gold on every sale" and then handed out
 * +2 move speed instead — there was no sell bonus anywhere in the game. The
 * promise is real now, and the card, the bulk sell and the till all read it.
 */
function heroWithScale(): GameSession {
  const save = createCharacter("Sellbonus", "warrior");
  const session = new GameSession(save);
  session.addItem("keepsake_mira", 1);
  const slot = session.save.inventory.findIndex((s) => s?.itemId === "keepsake_mira");
  expect(session.equip(slot)).toBe(true);
  return session;
}

/** The first bag slot holding this item, or -1. */
function slotOf(session: GameSession, itemId: string): number {
  return session.save.inventory.findIndex((s) => s?.itemId === itemId);
}

describe("the copper scale makes sales worth more", () => {
  it("grants a sell bonus and no longer slips in move speed", () => {
    const def = getItem("keepsake_mira");
    expect(def.stats?.sellBonus).toBe(30);
    expect(def.stats?.moveSpeed ?? 0).toBe(0);
    // The written description has to name the bonus it actually gives.
    expect(def.description).toContain("+30% gold on every sale");
    expect(def.description).not.toMatch(/\+30 gold on every sale/);
  });

  it("adds the bonus to the hero's own stats when worn", () => {
    const session = heroWithScale();
    expect(session.stats.sellBonus).toBe(30);
  });

  it("pays 30% more gold at the till than the plain price", () => {
    const session = heroWithScale();
    session.addItem("relic_material_wyrmheart", 1);
    const slot = slotOf(session, "relic_material_wyrmheart");
    const plain = itemSellValue(session.save.inventory[slot]!);
    expect(plain).toBeGreaterThan(10);
    const before = session.save.gold;

    expect(session.sell(slot, 1)).toBe(true);

    const paid = session.save.gold - before;
    expect(paid).toBe(Math.round(plain * 1.3));
    expect(paid).toBeGreaterThan(plain);
  });

  it("quotes on the item card exactly the gold a sale pays", () => {
    const session = heroWithScale();
    session.addItem("relic_material_wyrmheart", 1);
    const stack = session.save.inventory[slotOf(session, "relic_material_wyrmheart")] ?? null;
    const card = itemDetailHtml(stack, null, 0, session.stats.sellBonus);
    const shown = Number(card.match(/Sells for (\d+)/)?.[1]);

    const before = session.save.gold;
    expect(session.sell(slotOf(session, "relic_material_wyrmheart"), 1)).toBe(true);

    expect(shown).toBe(session.save.gold - before);
  });

  it("pays the bonus when every spare material is sold at once", () => {
    const plainSession = new GameSession(createCharacter("Plainbag", "warrior"));
    plainSession.addItem("relic_material_wyrmheart", 3);
    const plainUnit = itemSellValue(plainSession.save.inventory[slotOf(plainSession, "relic_material_wyrmheart")]!);
    const plainStart = plainSession.save.gold;
    const plainPaid = plainSession.sellAllMaterials();
    expect(plainSession.save.gold - plainStart).toBe(plainUnit * 3);

    const scaled = heroWithScale();
    const before = scaled.save.gold;
    scaled.addItem("relic_material_wyrmheart", 3);
    const scaledPaid = scaled.sellAllMaterials();

    expect(plainPaid).toBe(plainUnit * 3);
    expect(scaledPaid).toBe(Math.round(plainUnit * 1.3) * 3);
    expect(scaled.save.gold - before).toBe(scaledPaid);
    expect(scaledPaid).toBeGreaterThan(plainPaid);
  });

  it("gives a hero without the scale exactly the plain price", () => {
    const stack = { itemId: "relic_material_wyrmheart", qty: 1 } as never;
    expect(new GameSession(createCharacter("Plainpurse", "warrior")).stats.sellBonus).toBe(0);
    expect(itemSellValue(stack)).toBe(itemSellValue(stack, 0));
    // A nonsense bonus must never inflate a price.
    expect(itemSellValue(stack, -50)).toBe(itemSellValue(stack, 0));
    expect(itemSellValue(stack, NaN)).toBe(itemSellValue(stack, 0));
    expect(itemStats({ itemId: "relic_material_wyrmheart", qty: 1 }).sellBonus ?? 0).toBe(0);
  });
});
