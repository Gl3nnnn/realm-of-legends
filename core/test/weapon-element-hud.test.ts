import { describe, expect, it } from "vitest";
import { GameSession, WEAPON_ELEMENTS, createCharacter, weaponElementOf } from "../src/index";

/**
 * The HUD chip reads `session.weaponElement` and `session.basicAttack`, so those two
 * must always agree: a plain weapon leaves the class's element alone, a magical one
 * changes both, and no weapon may make the chip disagree with what actually lands.
 */
function boot(classId: Parameters<typeof createCharacter>[1]) {
  const save = createCharacter("Hud", classId);
  return new GameSession(save);
}

function hold(session: GameSession, itemId: string) {
  session.save.equipment.weapon = { itemId, qty: 1, instance: { id: "test", upgrade: 0, gems: [], affixes: [] } } as never;
}

const magical = Object.keys(WEAPON_ELEMENTS);

describe("the swing element the HUD shows", () => {
  it("has no weapon element while the hero holds a plain blade", () => {
    const session = boot("warrior");
    session.save.equipment.weapon = undefined;
    expect(session.weaponElement).toBeNull();
    expect(weaponElementOf(undefined)).toBeUndefined();
  });

  it("reports the weapon's element and puts it on the basic attack", () => {
    const session = boot("berserker");
    const weapon = "ember_staff";
    hold(session, weapon);
    const expected = WEAPON_ELEMENTS[weapon];
    expect(expected).toBeDefined();
    expect(session.weaponElement).toBe(expected);
    const damage = session.basicAttack.effects.find((effect) => effect.kind === "damage");
    expect(damage?.damageType).toBe(expected);
  });

  it("keeps every magical weapon's chip and swing in agreement", () => {
    for (const weapon of magical) {
      const session = boot("berserker");
      hold(session, weapon);
      const chip = session.weaponElement;
      const swing = session.basicAttack.effects.find((effect) => effect.kind === "damage")?.damageType;
      expect(chip, `${weapon} chip`).toBe(WEAPON_ELEMENTS[weapon]);
      expect(swing, `${weapon} swing`).toBe(chip);
    }
  });

  it("leaves the class element alone on a plain weapon", () => {
    const withPlain = boot("elementalist");
    hold(withPlain, "iron_sword");
    expect(withPlain.weaponElement).toBeNull();
    const swing = withPlain.basicAttack.effects.find((effect) => effect.kind === "damage")?.damageType;
    const classOwn = withPlain.classDef.basic.effects.find((effect) => effect.kind === "damage")?.damageType;
    expect(swing).toBe(classOwn);
  });
});
