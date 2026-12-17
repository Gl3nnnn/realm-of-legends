import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// The Descent's risk dial pays double or triple shards and, in exchange,
// forbids potions for the whole run. The quick-drink and the automatic sip both
// honoured that. Clicking a potion in the bag did not, so the handicap that
// pays the most was free - a hero under Blood Vow healed from the bag exactly
// like one on an open run.

function potionSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  const session = new GameSession(save);
  // A real potion in a real slot, so the bag path is the one being measured.
  session.addItem("health_potion", 3);
  return session;
}

function potionSlot(session: GameSession): number {
  return session.save.inventory.findIndex((stack) => stack?.itemId === "health_potion");
}

/** Entering a run fills the hero up, so the wound has to come after it. */
function wounded(session: GameSession): void {
  session.save.hp = Math.floor(session.stats.maxHp / 2);
}

describe("the risk dial and potions", () => {
  it("refuses a potion drunk from the bag when the pact forbids them", () => {
    const session = potionSession();
    expect(session.setDescentPact(2)).toBe(true);
    expect(session.enterDescent()).toBe(true);

    const slot = potionSlot(session);
    expect(slot).toBeGreaterThanOrEqual(0);
    wounded(session);
    const before = session.save.hp;
    const beforeQty = session.save.inventory[slot]?.qty ?? 0;

    expect(session.useItem(slot)).toBe(false);
    expect(session.save.hp).toBe(before);
    expect(session.save.inventory[slot]?.qty).toBe(beforeQty);
  });

  it("says why the sip was refused, instead of failing silently", () => {
    const session = potionSession();
    session.setDescentPact(2);
    session.enterDescent();
    wounded(session);
    session.drainEvents();

    session.useItem(potionSlot(session));

    const said = session.drainEvents().filter((event) => event.type === "log").map((event) => event.text);
    expect(said.some((text) => text.includes("forbids potions"))).toBe(true);
  });

  it("still drinks on an open run, so the rule only bites when the risk was taken", () => {
    const session = potionSession();
    // An open run is the default; the pact may already read 0, so nothing is asserted about the return.
    session.setDescentPact(0);
    expect(session.save.descentPact).toBe(0);
    expect(session.enterDescent()).toBe(true);

    const slot = potionSlot(session);
    wounded(session);
    const before = session.save.hp;

    expect(session.useItem(slot)).toBe(true);
    expect(session.save.hp).toBeGreaterThan(before);
  });

  it("still drinks outside the Descent, even with a harsh pact saved", () => {
    const session = potionSession();
    // The pact is remembered between runs, so a saved tier must not lock the bag.
    session.save.descentPact = 3;

    const slot = potionSlot(session);
    wounded(session);
    const before = session.save.hp;

    expect(session.useItem(slot)).toBe(true);
    expect(session.save.hp).toBeGreaterThan(before);
  });
});
