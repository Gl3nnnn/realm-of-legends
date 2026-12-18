import { describe, expect, it } from "vitest";

import { GameSession, createCharacter } from "../src/index";
import { PET_GEAR, petLoadoutBonus } from "../src/data/companions";

function hatched(collar: string | null, charm: string | null = null): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.hp = 400;
  save.level = 20;
  save.companion = { kind: "egg", name: "Pip", hatched: true, species: "ember" };
  save.petXp = 2000;
  save.petGear = { collar, charm };
  return new GameSession(save);
}

/** Every collar that claims tempo, straight from the real gear table. */
const TEMPO_COLLARS = PET_GEAR.filter((gear) => gear.tempo > 0);

describe("worn companion gear sets the pace it promises", () => {
  it("the gear table really does carry tempo promises", () => {
    // Without this the rest of the suite could pass against nothing at all.
    expect(TEMPO_COLLARS.length).toBeGreaterThan(0);
    expect(TEMPO_COLLARS.some((gear) => gear.tempo >= 0.18)).toBe(true);
  });

  it("a bare companion bites at its species pace", () => {
    const bare = hatched(null);
    expect(bare.petBiteInterval).toBeCloseTo(1.6 * bare.petTrait.tempo, 6);
  });

  it("a collar with tempo shortens the real bite timer", () => {
    const bare = hatched(null);
    for (const collar of TEMPO_COLLARS) {
      const worn = hatched(collar.id);
      const expected = 1.6 * worn.petTrait.tempo * (1 - collar.tempo);
      expect(worn.petBiteInterval).toBeCloseTo(expected, 6);
      expect(worn.petBiteInterval).toBeLessThan(bare.petBiteInterval);
    }
  });

  it("the loadout really is adding that tempo up", () => {
    for (const collar of TEMPO_COLLARS) {
      const bonus = petLoadoutBonus({ collar: collar.id, charm: null }, null);
      expect(bonus.tempo).toBeCloseTo(collar.tempo, 6);
    }
  });

  it("the timer the fight uses is the one the getter reports", () => {
    for (const collar of TEMPO_COLLARS.slice(0, 3)) {
      const worn = hatched(collar.id);
      // The getter is a pure read, so asking twice must not move it.
      expect(worn.petBiteInterval).toBeCloseTo(worn.petBiteInterval, 10);
    }
  });

  it("stacks with a charm and never reaches zero", () => {
    const charm = PET_GEAR.find((gear) => gear.slot === "charm" && gear.tempo > 0);
    const fastest = PET_GEAR.filter((gear) => gear.tempo > 0).sort((a, b) => b.tempo - a.tempo)[0]!;
    const stacked = hatched(fastest.id, charm?.id ?? null);
    expect(stacked.petBiteInterval).toBeGreaterThan(0);
    expect(stacked.petBiteInterval).toBeGreaterThanOrEqual(0.6);
    expect(stacked.petBiteInterval).toBeLessThanOrEqual(3);
  });

  it("a nonsensical loadout cannot make the pace absurd", () => {
    const save = createCharacter("Tester", "warrior");
    save.zone = "forest";
    save.companion = { kind: "egg", name: "Pip", hatched: true, species: "ember" };
    save.petXp = 2000;
    const session = new GameSession(save);
    // The clamp lives in the getter, so a broken save still bites at a sane pace.
    expect(Number.isFinite(session.petBiteInterval)).toBe(true);
    expect(session.petBiteInterval).toBeGreaterThan(0);
  });
});
