import { describe, expect, it } from "vitest";
import { GameSession, MONSTERS, createCharacter, monsterResistance, type CharacterSave } from "../src/index";

/**
 * A session with one bog lurker standing a step away. The lurker shrugs off poison, so a
 * poison tick on it is cut — and a cut tick must count exactly like a resisted blow.
 */
function faceLurker(): GameSession {
  const save: CharacterSave = createCharacter("Reader", "berserker");
  save.level = 40;
  save.zone = "forest";
  save.x = 400;
  save.y = 400;
  const session = new GameSession(save);
  const def = MONSTERS.bog_lurker;
  session.monsters.length = 0;
  session.monsters.push({
    uid: "probe",
    defId: "bog_lurker",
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

const probe = (session: GameSession) => session.monsters[0];
const poisonTick = { kind: "poison" as const, remaining: 5, value: 10, element: "poison" as const };

describe("resisted damage over time", () => {
  it("counts a poison application the lurker shrugs off, even from a fire blow", () => {
    expect(monsterResistance("bog_lurker").type).toBe("poison");
    const session = faceLurker();
    // A fire blow is not what the lurker shrugs off, so the blow itself counts nothing.
    // The poison it carries is cut to 60% every tick, and that must still be learned.
    session.hitMonster(probe(session), 20, false, "fire", [{ ...poisonTick }]);
    expect(session.save.stats.resistedHits).toBe(1);
    // The status really is on the creature, ticking at the cut rate.
    expect(probe(session).statuses.some((status) => status.kind === "poison")).toBe(true);
  });

  it("never tallies one application twice when the blow itself was shrugged off", () => {
    const session = faceLurker();
    // A poison blow on the lurker is resisted as a blow and as a tick; it is one wasted
    // hit, not two, so the counter moves by one.
    session.hitMonster(probe(session), 20, false, "poison", [{ ...poisonTick }]);
    expect(session.save.stats.resistedHits).toBe(1);
  });

  it("counts each fresh application once, not once per tick frame", () => {
    const session = faceLurker();
    session.hitMonster(probe(session), 20, false, "fire", [{ ...poisonTick }]);
    session.hitMonster(probe(session), 20, false, "fire", [{ ...poisonTick }]);
    expect(session.save.stats.resistedHits).toBe(2);
  });
});
