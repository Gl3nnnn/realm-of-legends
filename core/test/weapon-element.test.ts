import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type CharacterSave, type DamageType } from "../src/index";

/** The element one basic swing carries with the given weapon worn (or none). */
function swingElement(weaponId: string | null, classId: CharacterSave["classId"] = "berserker"): DamageType {
  const save = createCharacter("Tester", classId);
  // Worn straight from the save, so the test measures the element rule alone and
  // not a weapon's stats or a class's equip restrictions.
  save.equipment.weapon = weaponId ? { itemId: weaponId, qty: 1 } : undefined;
  const session = new GameSession(save);
  const effect = session.basicAttack.effects.find((entry) => entry.kind === "damage");
  return effect?.damageType ?? "physical";
}

describe("weapon elements", () => {
  it("lends a magical weapon's element to the basic attack", () => {
    expect(swingElement("blood_axe")).toBe("poison");
    expect(swingElement("ember_staff")).toBe("fire");
    expect(swingElement("shadow_fangs")).toBe("shadow");
    expect(swingElement("dawnblade")).toBe("holy");
    expect(swingElement("yew_bow")).toBe("nature");
    expect(swingElement("runeblade")).toBe("arcane");
    expect(swingElement("bone_staff")).toBe("ice");
  });

  it("leaves a plain weapon and an empty hand on the class's own element", () => {
    const bareHand = swingElement(null);

    expect(swingElement("steel_sword")).toBe(bareHand);
    expect(swingElement("iron_sword")).toBe(bareHand);
  });
});
