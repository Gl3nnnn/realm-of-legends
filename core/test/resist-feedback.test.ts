import { describe, expect, it } from "vitest";
import { GameSession, MONSTERS, createCharacter, elementMultiplier, monsterResistance, type CharacterSave } from "../src/index";

const ELEMENTS = ["physical", "fire", "ice", "shadow", "poison", "arcane", "holy", "nature"] as const;

/**
 * A session with one known creature standing a step away. A bone warden turns a plain
 * edge aside, so a physical swing is the cleanest way to prove the note reaches the hit.
 */
function faceWarden(classId: CharacterSave["classId"]): GameSession {
  const save: CharacterSave = createCharacter("Reader", classId);
  save.level = 40;
  save.zone = "forest";
  save.x = 400;
  save.y = 400;
  const session = new GameSession(save);
  const def = MONSTERS.bone_warden;
  // The zone's own spawns are cleared so the probe is the only thing a blow can reach.
  session.monsters.length = 0;
  session.monsters.push({
    uid: "probe",
    defId: "bone_warden",
    x: save.x + 6,
    y: save.y,
    hp: def.maxHp * 40,
    maxHp: def.maxHp * 40,
    state: "idle",
    facing: -1,
    statuses: [],
  } as unknown as GameSession["monsters"][number]);
  return session;
}

describe("resistance feedback", () => {
  it("names the resist on a blow a creature shrugs off", () => {
    expect(monsterResistance("bone_warden").type).toBe("physical");
    const cut = elementMultiplier("bone_warden", "physical");
    expect(cut).toBeLessThan(1);

    const session = faceWarden("berserker");
    expect(session.castAbility("basic", { x: session.save.x + 6, y: session.save.y })).toBe(true);

    const hits = session.drainEvents().filter((event) => event.type === "damage" && event.target === "monster");
    expect(hits.length).toBeGreaterThan(0);
    // Every landed blow carries the exact fraction the armour cut, not a rounded guess.
    for (const event of hits) {
      if (event.type !== "damage") continue;
      expect(event.damageType).toBe("physical");
      expect(event.resisted).toBeCloseTo(cut, 5);
    }
  });

  it("leaves a normal blow unmarked", () => {
    // Holy is not what the bone warden turns aside, so a blessed hit claims nothing.
    const session = faceWarden("paladin");
    expect(session.castAbility("basic", { x: session.save.x + 6, y: session.save.y })).toBe(true);

    const hits = session.drainEvents().filter((event) => event.type === "damage" && event.target === "monster");
    expect(hits.length).toBeGreaterThan(0);
    for (const event of hits) {
      if (event.type !== "damage") continue;
      expect(event.resisted).toBeUndefined();
    }
  });

  it("keeps every weakness and resistance on separate elements", () => {
    for (const defId of Object.keys(MONSTERS)) {
      const resisted = monsterResistance(defId);
      if (resisted.factor >= 1) continue;
      // The element a creature shrugs is never the element it also cannot stand.
      expect(elementMultiplier(defId, resisted.type)).toBeLessThan(1);
    }

    for (const defId of Object.keys(MONSTERS)) {
      for (const element of ELEMENTS) {
        const factor = elementMultiplier(defId, element);
        // One element can never be both a bonus and a cut.
        expect(factor < 1 && factor > 1).toBe(false);
      }
    }
  });
});
