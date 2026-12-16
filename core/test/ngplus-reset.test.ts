import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type CharacterSave, type GroundLoot } from "../src/index";
import { migrateSave } from "../src/save/schema";

const LEGENDARY = "relic_armor_warden_plate";

function clearedSave(): CharacterSave {
  const save = createCharacter("Cycler", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  save.gold = 500;
  save.defeatedBosses = ["hollow_king"];
  return save;
}

function legendaryDrop(): GroundLoot {
  return {
    uid: "loot_ng_1",
    itemId: LEGENDARY,
    qty: 1,
    x: 400,
    y: 360,
    ttl: 120,
    instance: { uid: "inst_ng_1", affixes: [], upgrade: 0 },
  };
}

describe("a new cycle starts clean", () => {
  it("does not hand the previous cycle's floor loot to the fresh hero", () => {
    // The drop is left in the forest and the hero saves: the floor is now on disk.
    const first = new GameSession(clearedSave());
    first.pushLoot(legendaryDrop());
    const saved = first.snapshot();
    expect(saved.lootByZone?.forest?.some((drop) => drop.uid === "loot_ng_1")).toBe(true);

    // Reloaded, the forest floor is held in memory, waiting for the hero to walk back in.
    const session = new GameSession(migrateSave(JSON.parse(JSON.stringify(saved))));
    expect(session.loot.some((drop) => drop.uid === "loot_ng_1")).toBe(true);

    expect(session.startNewGamePlus()).toBe(true);
    expect(session.save.ngPlus).toBe(1);
    expect(session.snapshot().lootByZone).toEqual({});

    // Walking back into the forest must not resurrect the previous cycle's gear.
    session.fastTravel("forest");
    expect(session.loot).toEqual([]);
  });

  it("drops the blessings bought in the previous cycle", () => {
    const session = new GameSession(clearedSave());
    expect(session.buyBlessing("hunt")).toBe(true);
    expect(session.buffs.some((buff) => buff.name === "Hunt")).toBe(true);

    expect(session.startNewGamePlus()).toBe(true);

    expect(session.buffs).toEqual([]);
    expect(session.snapshot().activeBuffs).toEqual([]);
  });

  it("survives a reload straight after the reset without the old floor returning", () => {
    const first = new GameSession(clearedSave());
    first.pushLoot(legendaryDrop());
    const saved = first.snapshot();

    const session = new GameSession(migrateSave(JSON.parse(JSON.stringify(saved))));
    expect(session.startNewGamePlus()).toBe(true);

    const restored = migrateSave(JSON.parse(JSON.stringify(session.snapshot())));
    const again = new GameSession(restored);

    expect(again.save.ngPlus).toBe(1);
    expect(again.loot).toEqual([]);
    expect(again.buffs).toEqual([]);
  });
});
