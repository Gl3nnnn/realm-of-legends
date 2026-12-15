import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { killMonster } from "../src/sim/combat";

function sessionWithEgg(hatched: boolean): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  save.companion = { kind: "egg", name: "Pip", hatched, species: "ember" };
  save.petXp = 0;
  return new GameSession(save);
}

describe("companion experience", () => {
  it("earns nothing before the egg hatches", () => {
    const session = sessionWithEgg(false);
    const monster = session.monsters[0];
    expect(monster).toBeTruthy();
    killMonster(session, monster);
    expect(session.save.petXp).toBe(0);
    expect(session.petLevel).toBe(1);
  });

  it("earns experience once hatched", () => {
    const session = sessionWithEgg(true);
    killMonster(session, session.monsters[0]);
    expect(session.save.petXp).toBe(6);
  });

  it("stops at the level-20 cap", () => {
    const session = sessionWithEgg(true);
    session.save.petXp = 19 * 140 - 3;
    killMonster(session, session.monsters[0]);
    expect(session.save.petXp).toBe(19 * 140);
    expect(session.petLevel).toBe(20);
    expect(session.petXpToNext).toBe(0);
  });
});
