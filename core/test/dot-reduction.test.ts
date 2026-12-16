import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, getTalentTree, type InputState } from "../src/index";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function sessionWithTalents(talents: string[]): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  save.talents = talents;
  return new GameSession(save);
}

/** A tick of `raw` after the hero's own armor, the same way a blow is mitigated. */
function ticked(session: GameSession, raw: number): number {
  return raw * (100 / (100 + session.stats.defense * 2));
}

/** The warrior tier that offers "Take N% less damage", found through the real talent table. */
function reductionChoice(): { id: string; value: number } {
  for (const tier of getTalentTree("warrior").tiers) {
    for (const choice of tier.choices) {
      if (choice.special === "damageReduction" && (choice.value ?? 0) > 0) {
        return { id: choice.id, value: choice.value! };
      }
    }
  }
  throw new Error("no warrior talent offers damage reduction");
}

describe("damage reduction against poison and burn", () => {
  it("softens a poison tick by the talent's percentage", () => {
    const plain = sessionWithTalents([]);
    const tough = sessionWithTalents([reductionChoice().id]);
    const { value } = reductionChoice();
    expect(tough.modifiers.damageReduction).toBe(value);

    plain.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    tough.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    plain.step(0.1, { ...IDLE });
    tough.step(0.1, { ...IDLE });

    const plainLost = 100 - plain.save.hp;
    const toughLost = 100 - tough.save.hp;
    // A tick of 100 x 0.1s = 10 raw. Armor takes its cut first and the talent takes
    // its own cut off the top of what is left, exactly as both do against a blow.
    expect(plainLost).toBeCloseTo(ticked(plain, 10), 5);
    expect(toughLost).toBeCloseTo(ticked(tough, 10) * (1 - value / 100), 5);
  });

  it("softens a burn tick the same way", () => {
    const plain = sessionWithTalents([]);
    const tough = sessionWithTalents([reductionChoice().id]);
    const { value } = reductionChoice();

    plain.statuses.push({ kind: "burn", remaining: 5, value: 100, element: "fire" });
    tough.statuses.push({ kind: "burn", remaining: 5, value: 100, element: "fire" });
    plain.step(0.1, { ...IDLE });
    tough.step(0.1, { ...IDLE });

    expect(100 - plain.save.hp).toBeCloseTo(ticked(plain, 10), 5);
    expect(100 - tough.save.hp).toBeCloseTo(ticked(tough, 10) * (1 - value / 100), 5);
  });

  it("puts the reduced tick in front of the shield, not the raw one", () => {
    const tough = sessionWithTalents([reductionChoice().id]);
    const { value } = reductionChoice();
    tough.shield = 50;
    tough.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    tough.step(0.1, { ...IDLE });

    // The shield pays only what the talent and armor left over, so it lasts longer against a tick.
    expect(tough.shield).toBeCloseTo(50 - ticked(tough, 10) * (1 - value / 100), 5);
    expect(tough.save.hp).toBe(100);
  });
});
