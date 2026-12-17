import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index.js";

function boot(): GameSession {
  const save = createCharacter("Recap", "warrior");
  return new GameSession(save);
}

/** A hero with an empty bag, so the potion branch of the tip can never win by accident. */
function heroWithNoPotions(): GameSession {
  const session = boot();
  session.save.inventory = session.save.inventory.map(() => null);
  return session;
}

describe("the death card", () => {
  it("says poison finished you, even when the bag is empty too", () => {
    const session = heroWithNoPotions();
    session.statuses.push({ kind: "poison", value: 20, remaining: 30, element: "poison" });

    const recap = session.deathRecap;

    expect(recap.tip).toContain("Poison finished you");
    expect(recap.tip).not.toContain("no potions left");
  });

  it("says you burned down when the fire is what is left", () => {
    const session = heroWithNoPotions();
    session.statuses.push({ kind: "burn", value: 20, remaining: 30, element: "fire" });

    expect(session.deathRecap.tip).toContain("burned down");
  });

  it("prefers poison over burn when both are still on the hero", () => {
    const session = heroWithNoPotions();
    session.statuses.push({ kind: "poison", value: 5, remaining: 30, element: "poison" });
    session.statuses.push({ kind: "burn", value: 5, remaining: 30, element: "fire" });

    expect(session.deathRecap.tip).toContain("Poison finished you");
  });

  it("quotes the biggest blow, not whichever landed last", () => {
    const session = heroWithNoPotions();
    session.rememberHit("Bog Lurker", 44);
    session.rememberHit("Mire Wisp", 9);

    const recap = session.deathRecap;

    // The killing blow was the small one, but the card must report the worst of the life.
    expect(recap.source).toBe("Mire Wisp");
    expect(recap.damage).toBe(9);
    expect(recap.biggestDamage).toBe(44);
    expect(recap.biggestSource).toBe("Bog Lurker");
  });

  it("falls back to the killing blow when there is only one", () => {
    const session = heroWithNoPotions();
    session.rememberHit("Frost Revenant", 61);

    expect(session.deathRecap.biggestDamage).toBe(61);
    expect(session.deathRecap.biggestSource).toBe("Frost Revenant");
  });

  it("still offers the plain dodging advice on a quiet death", () => {
    const session = boot();
    session.rememberHit("Wolf", 12);

    expect(session.deathRecap.tip).toContain("Dodge through the wind-up");
  });
});
