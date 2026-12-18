import { describe, expect, it } from "vitest";

import { GameSession, createCharacter } from "../src/index";
import { PET_SKILLS, getPetSkill, petLoadoutBonus } from "../src/data/companions";

function taught(skillId: string | null): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.hp = 400;
  save.level = 25;
  save.companion = { kind: "egg", name: "Pip", hatched: true, species: "ember" };
  save.petXp = 20000;
  save.petGear = { collar: null, charm: null };
  save.petSkill = skillId;
  return new GameSession(save);
}

/** Every skill whose card promises a faster bite, taken from the real table. */
const PACE_SKILLS = PET_SKILLS.filter((skill) => /bites? .*as often|twice as often/i.test(skill.description));

describe("a companion skill that promises pace really bites faster", () => {
  it("the skill table really carries a pace promise", () => {
    // Without this the suite could pass against an empty list.
    expect(PACE_SKILLS.length).toBeGreaterThan(0);
    expect(PACE_SKILLS.map((skill) => skill.id)).toContain("frenzy");
  });

  it("Frenzy shortens the real bite timer", () => {
    const plain = taught("bite");
    const frenzied = taught("frenzy");
    expect(frenzied.petBiteInterval).toBeLessThan(plain.petBiteInterval);
  });

  it("a promise of 'almost twice as often' really lands near twice", () => {
    const plain = taught(null);
    for (const skill of PACE_SKILLS) {
      const boosted = taught(skill.id);
      const bitesPer = plain.petBiteInterval / boosted.petBiteInterval;
      // "Almost twice as often" must mean close to it, not 10% and not tenfold.
      expect(bitesPer).toBeGreaterThan(1.6);
      expect(bitesPer).toBeLessThan(2.4);
    }
  });

  it("the pace promise carries no hidden damage instead of speed", () => {
    const gearless = { collar: null, charm: null };
    const plain = petLoadoutBonus(gearless, "bite");
    const frenzied = petLoadoutBonus(gearless, "frenzy");
    // The card only promises cadence, so the damage term must not be what changed.
    expect(frenzied.power).toBeCloseTo(plain.power + (getPetSkill("frenzy")?.power ?? 0), 6);
    expect(frenzied.tempo).toBeGreaterThan(plain.tempo);
  });

  it("a skill with no tempo promise leaves the pace untouched", () => {
    const plain = taught(null);
    for (const skill of PET_SKILLS) {
      if (PACE_SKILLS.some((paceSkill) => paceSkill.id === skill.id)) continue;
      expect(taught(skill.id).petBiteInterval).toBeCloseTo(plain.petBiteInterval, 6);
    }
  });

  it("the floor and ceiling still hold with a skill on top", () => {
    for (const skill of PET_SKILLS) {
      const session = taught(skill.id);
      expect(session.petBiteInterval).toBeGreaterThanOrEqual(0.6);
      expect(session.petBiteInterval).toBeLessThanOrEqual(3);
    }
  });
});
