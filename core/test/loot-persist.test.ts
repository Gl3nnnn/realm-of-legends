import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type CharacterSave, type GroundLoot, type InputState } from "../src/index";
import { migrateSave } from "../src/save/schema";

const LEGENDARY = "relic_armor_warden_plate";
const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function forestSave(): CharacterSave {
  const save = createCharacter("Looter", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return save;
}

function legendaryDrop(): GroundLoot {
  return {
    uid: "loot_persist_1",
    itemId: LEGENDARY,
    qty: 1,
    x: 400,
    y: 360,
    ttl: 120,
    instance: { uid: "inst_persist_1", affixes: [], upgrade: 0 },
  };
}

describe("ground loot across a reload", () => {
  it("keeps a permanent drop on the floor through save and load, ready to pick up", () => {
    const session = new GameSession(forestSave());
    session.pushLoot(legendaryDrop());

    const saved = session.snapshot();
    expect(saved.lootByZone?.forest?.some((drop) => drop.uid === "loot_persist_1")).toBe(true);

    const restored = migrateSave(JSON.parse(JSON.stringify(saved)));
    const again = new GameSession(restored);
    expect(again.loot.some((drop) => drop.uid === "loot_persist_1")).toBe(true);

    // Standing on it picks it up, rolled identity and all.
    again.save.x = 400;
    again.save.y = 360;
    again.step(0.1, { ...IDLE });
    expect(again.save.inventory.some((stack) => stack?.itemId === LEGENDARY)).toBe(true);
  });

  it("loads an older save with no floor field as an empty floor", () => {
    const raw = JSON.parse(JSON.stringify(forestSave())) as Record<string, unknown>;
    delete raw.lootByZone;

    const restored = migrateSave(raw);
    const again = new GameSession(restored);

    expect(restored.lootByZone).toEqual({});
    expect(again.loot).toEqual([]);
  });

  it("ignores saved drops naming items that do not exist", () => {
    const raw = JSON.parse(JSON.stringify(forestSave())) as Record<string, unknown>;
    raw.lootByZone = {
      forest: [
        { uid: "ghost_1", itemId: "nope_does_not_exist", qty: 1, x: 10, y: 10, ttl: 60 },
        { uid: "real_1", itemId: LEGENDARY, qty: 1, x: 10, y: 10, ttl: 60 },
      ],
    };

    const restored = migrateSave(raw);
    const again = new GameSession(restored);

    expect(again.loot.map((drop) => drop.uid)).toEqual(["real_1"]);
  });
});
