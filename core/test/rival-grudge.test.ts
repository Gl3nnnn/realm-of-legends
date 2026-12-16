import { describe, expect, it } from "vitest";
import {
  createCharacter,
  DUMMY_MONSTER_ID,
  GameSession,
  MONSTERS,
  rivalGrudge,
  RIVAL_GRUDGE_ATTACK_MAX,
  RIVAL_GRUDGE_HP_MAX,
} from "../src/index";
import type { RivalState } from "../src/index";

const GRIST: RivalState = { name: "Grist", species: "wolf", faces: "wolf", wins: 5, losses: 0 };

/** A hero already standing in the forest, so there are wolves to measure. */
function forestSession(rival: RivalState | null = null): GameSession {
  const save = createCharacter("Grudge", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  save.rival = rival;
  return new GameSession(save);
}

function instanceOf(session: GameSession, defId: string) {
  return session.monsters.find((m) => m.defId === defId);
}

/**
 * The health a forest creature should have, worked out from the same numbers the game uses.
 * Elites are rolled at random, so the expectation reads the roll the instance actually got
 * rather than assuming either way.
 */
function expectedMaxHp(session: GameSession, defId: string, grudgeHp: number): number {
  const def = MONSTERS[defId];
  const base = def.maxHp ?? 0;
  const elite = instanceOf(session, defId)?.elite ? 1.6 : 1;
  return Math.max(1, Math.round(base * session.difficultyScale.hp * elite * grudgeHp));
}

describe("a grudge is felt in the fight", () => {
  it("leaves every creature alone when there is no rival", () => {
    expect(rivalGrudge(null, "wolf")).toEqual({ hp: 1, attack: 1 });
  });

  it("only touches the species that holds the grudge", () => {
    expect(rivalGrudge(GRIST, "slime")).toEqual({ hp: 1, attack: 1 });
    expect(rivalGrudge(GRIST, "wolf").hp).toBeGreaterThan(1);
  });

  it("scales with every win and stops at a ceiling", () => {
    const one = rivalGrudge({ ...GRIST, wins: 1 }, "wolf");
    const five = rivalGrudge({ ...GRIST, wins: 5 }, "wolf");
    expect(five.hp).toBeGreaterThan(one.hp);
    expect(five.attack).toBeGreaterThan(one.attack);

    const absurd = rivalGrudge({ ...GRIST, wins: 999 }, "wolf");
    expect(absurd.hp).toBe(RIVAL_GRUDGE_HP_MAX);
    expect(absurd.attack).toBe(RIVAL_GRUDGE_ATTACK_MAX);
  });

  it("spawns the hated species with exactly its ordinary health plus the grudge", () => {
    const session = forestSession(GRIST);
    const grudge = rivalGrudge(GRIST, "wolf").hp;
    expect(instanceOf(session, "wolf")).toBeTruthy();
    expect(instanceOf(session, "wolf")?.maxHp).toBe(expectedMaxHp(session, "wolf", grudge));
  });

  it("gives the hated species more health than the same creature would have without it", () => {
    const session = forestSession(GRIST);
    const grudge = rivalGrudge(GRIST, "wolf").hp;
    expect(expectedMaxHp(session, "wolf", grudge)).toBeGreaterThan(expectedMaxHp(session, "wolf", 1));
  });

  it("leaves the creature that is not the rival at its ordinary health", () => {
    const session = forestSession(GRIST);
    expect(instanceOf(session, "slime")).toBeTruthy();
    expect(instanceOf(session, "slime")?.maxHp).toBe(expectedMaxHp(session, "slime", 1));
  });

  it("fights at ordinary strength again once the grudge is settled", () => {
    const session = forestSession(GRIST);
    expect(instanceOf(session, "wolf")?.maxHp).toBe(expectedMaxHp(session, "wolf", rivalGrudge(GRIST, "wolf").hp));

    session.save.rival = null;
    session.loadZone();
    expect(instanceOf(session, "wolf")?.maxHp).toBe(expectedMaxHp(session, "wolf", 1));
  });

  it("never inflates a creature the game treats as fixed furniture", () => {
    // The dummy is measured, not fought: its health must stay the definition's own number
    // even when a grudge names it, because the spawn and rescale paths skip it entirely.
    const gotoVillage = createCharacter("Grudge", "warrior");
    gotoVillage.rival = { ...GRIST, species: DUMMY_MONSTER_ID, wins: 9 };
    const session = new GameSession(gotoVillage);
    const dummy = session.monsters.find((m) => m.defId === DUMMY_MONSTER_ID);
    expect(dummy).toBeTruthy();
    expect(dummy?.maxHp).toBe(MONSTERS[DUMMY_MONSTER_ID].maxHp);
  });
});
