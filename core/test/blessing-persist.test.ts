import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type CharacterSave, type InputState } from "../src/index";
import { migrateSave } from "../src/save/schema";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function villageSave(): CharacterSave {
  const save = createCharacter("Blessed", "warrior");
  save.gold = 500;
  save.hp = 100;
  save.waypoints = ["village", "forest"];
  return save;
}

describe("bought blessings across travel and reload", () => {
  it("keeps a bought blessing when leaving the village, and drops a short skill buff", () => {
    const session = new GameSession(villageSave());
    expect(session.buyBlessing("hunt")).toBe(true);
    expect(session.buffs.some((buff) => buff.name === "Hunt")).toBe(true);

    // A few seconds of skill buff riding alongside it.
    session.buffs.push({ name: "Rage", stat: "attack", percent: 25, remaining: 6 });

    expect(session.fastTravel("forest")).toBe(true);
    expect(session.buffs.some((buff) => buff.name === "Hunt" && buff.percent === 12)).toBe(true);
    expect(session.buffs.some((buff) => buff.name === "Rage")).toBe(false);
  });

  it("keeps the blessing through save and reload, then lets it expire for good", () => {
    const session = new GameSession(villageSave());
    expect(session.buyBlessing("hearth")).toBe(true);

    const saved = session.snapshot();
    expect(saved.activeBuffs?.some((buff) => buff.name === "Hearth" && buff.longLasting === true)).toBe(true);

    const restored = migrateSave(JSON.parse(JSON.stringify(saved)));
    const again = new GameSession(restored);
    const hearth = again.buffs.find((buff) => buff.name === "Hearth");
    expect(hearth?.remaining).toBeGreaterThan(590);
    expect(hearth?.longLasting).toBe(true);

    hearth!.remaining = 0.05;
    again.step(0.1, { ...IDLE });
    expect(again.buffs.some((buff) => buff.name === "Hearth")).toBe(false);
    expect(again.snapshot().activeBuffs).toEqual([]);
  });

  it("loads an older save with no blessing field as no blessings", () => {
    const raw = JSON.parse(JSON.stringify(villageSave())) as Record<string, unknown>;
    delete raw.activeBuffs;

    const restored = migrateSave(raw);
    const again = new GameSession(restored);

    expect(restored.activeBuffs).toEqual([]);
    expect(again.buffs).toEqual([]);
  });

  it("refuses a hand-made save entry that is not a long blessing", () => {
    const save = villageSave();
    save.activeBuffs = [
      { name: "Fake", stat: "attack", percent: 500, remaining: 300 },
      { name: "Hunt", stat: "attack", percent: 12, remaining: -5, longLasting: true },
      { name: "Hunt", stat: "attack", percent: 12, remaining: 300, longLasting: true },
    ];

    const again = new GameSession(save);
    expect(again.buffs.map((buff) => buff.name)).toEqual(["Hunt"]);
  });
});
