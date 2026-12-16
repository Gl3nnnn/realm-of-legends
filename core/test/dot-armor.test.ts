import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type InputState } from "../src/index";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

/** A forest hero at a fixed spot, wearing whatever armor the test names. */
function sessionWearing(armor?: string): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  if (armor) save.equipment.armor = { itemId: armor, qty: 1 };
  return new GameSession(save);
}

/** The same armor formula a blow goes through, so one Defense means one thing. */
function expectedTick(defense: number, raw: number): number {
  return raw * (100 / (100 + defense * 2));
}

describe("armor against poison and burn ticks", () => {
  it("softens a poison tick by the Defense the hero is wearing", () => {
    const bare = sessionWearing();
    const armored = sessionWearing("relic_armor_warden_plate");
    const defense = armored.stats.defense;
    // The plate has to be worth something, or the test proves nothing.
    expect(defense).toBeGreaterThan(bare.stats.defense);

    bare.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    armored.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    bare.step(0.1, { ...IDLE });
    armored.step(0.1, { ...IDLE });

    // A tick of 100 over 0.1s is 10 raw; armor takes its cut before health sees it.
    expect(100 - bare.save.hp).toBeCloseTo(expectedTick(bare.stats.defense, 10), 5);
    expect(100 - armored.save.hp).toBeCloseTo(expectedTick(defense, 10), 5);
  });

  it("softens a burn tick the same way a poison tick is softened", () => {
    const bare = sessionWearing();
    const armored = sessionWearing("relic_armor_warden_plate");
    const defense = armored.stats.defense;

    bare.statuses.push({ kind: "burn", remaining: 5, value: 100, element: "fire" });
    armored.statuses.push({ kind: "burn", remaining: 5, value: 100, element: "fire" });
    bare.step(0.1, { ...IDLE });
    armored.step(0.1, { ...IDLE });

    expect(100 - bare.save.hp).toBeCloseTo(expectedTick(bare.stats.defense, 10), 5);
    expect(100 - armored.save.hp).toBeCloseTo(expectedTick(defense, 10), 5);
  });

  it("puts the armored tick in front of the shield, not the raw one", () => {
    const armored = sessionWearing("relic_armor_warden_plate");
    armored.shield = 50;
    armored.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    armored.step(0.1, { ...IDLE });

    const tick = expectedTick(armored.stats.defense, 10);
    expect(armored.shield).toBeCloseTo(50 - tick, 5);
    expect(armored.save.hp).toBe(100);
  });

  it("cannot let a tick land harder than the raw damage", () => {
    // Negative Defense would turn the formula into a multiplier above 1, and a heal-by-poison
    // is worse than the bug this fixes. The floor of the formula has to stay at raw damage.
    const bare = sessionWearing();
    bare.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    bare.step(0.1, { ...IDLE });

    expect(100 - bare.save.hp).toBeLessThanOrEqual(10);
    expect(100 - bare.save.hp).toBeCloseTo(expectedTick(bare.stats.defense, 10), 5);
  });
});
