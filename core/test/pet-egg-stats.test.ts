import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

function sessionWith(companion: { kind: "egg"; name: string; hatched?: boolean; species?: string } | undefined, petXp: number): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  save.companion = companion;
  save.petXp = petXp;
  return new GameSession(save);
}

describe("an unhatched egg lends nothing", () => {
  it("gives no stats and no level, however much experience an old save gathered", () => {
    const baseline = sessionWith(undefined, 0).stats;
    const egg = sessionWith({ kind: "egg", name: "Pip", hatched: false, species: "ember" }, 2000);
    expect(egg.petLevel).toBe(1);
    expect(egg.petXpToNext).toBe(140);
    expect(egg.stats.attack).toBe(baseline.attack);
    expect(egg.stats.maxHp).toBe(baseline.maxHp);
    expect(egg.stats.defense).toBe(baseline.defense);
    expect(egg.stats.moveSpeed).toBe(baseline.moveSpeed);
    expect(egg.statSources.some((row) => row.label.includes("beside you"))).toBe(false);
  });

  it("a hatched companion of the same experience does lend its strength", () => {
    const baseline = sessionWith(undefined, 0).stats;
    const hatched = sessionWith({ kind: "egg", name: "Pip", hatched: true, species: "ember" }, 2000);
    expect(hatched.petLevel).toBe(15);
    expect(hatched.stats.attack).toBeGreaterThan(baseline.attack);
    expect(hatched.stats.maxHp).toBeGreaterThan(baseline.maxHp);
  });

  it("hatching starts growth from zero and only works once", () => {
    const session = sessionWith({ kind: "egg", name: "Pip", hatched: false, species: "ember" }, 2000);
    expect(session.hatchCompanion()).toBe(true);
    expect(session.save.petXp).toBe(0);
    expect(session.petLevel).toBe(1);
    expect(session.hatchCompanion()).toBe(false);
  });
});
