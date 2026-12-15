import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, validateSave } from "../src/index";

function warriorSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

const piece = (uid: string) => ({
  itemId: "iron_sword",
  qty: 1,
  instance: { uid, affixes: [] as never[], upgrade: 0 },
});

describe("wearing a saved loadout", () => {
  it("refuses a different copy of the same piece instead of wearing the wrong one", () => {
    const session = warriorSession();
    session.save.equipment.weapon = piece("worn-1");
    const bagIndex = session.save.inventory.findIndex((stack) => stack === null);
    session.save.inventory[bagIndex] = piece("other-1");
    session.save.quickSlots = [null, null];
    session.save.loadouts = [{
      name: "Dungeon set",
      equipment: { weapon: piece("saved-1") },
      quickSlots: ["health_potion", null],
    }];

    expect(session.wearLoadout(0)).toBe(false);
    expect(session.save.equipment.weapon?.instance?.uid).toBe("worn-1");
    expect(session.save.inventory[bagIndex]?.instance?.uid).toBe("other-1");
    expect(session.save.quickSlots[0]).toBe(null);
  });

  it("refuses a set with a level-gated piece and changes nothing", () => {
    const session = warriorSession();
    session.save.equipment.weapon = piece("worn-1");
    const bagIndex = session.save.inventory.findIndex((stack) => stack === null);
    session.save.inventory[bagIndex] = piece("ready-1");
    const armorIndex = session.save.inventory.findIndex((stack, index) => stack === null && index !== bagIndex);
    // Frostforged Cuirass needs level 15; a level 1 warrior cannot wear it yet.
    session.save.inventory[armorIndex] = { itemId: "relic_armor_frostforged", qty: 1 };
    session.save.loadouts = [{
      name: "Future set",
      equipment: {
        weapon: piece("ready-1"),
        armor: { itemId: "relic_armor_frostforged", qty: 1 },
      },
      quickSlots: [null, null],
    }];

    expect(session.save.level).toBe(1);
    expect(session.wearLoadout(0)).toBe(false);
    expect(session.save.equipment.weapon?.instance?.uid).toBe("worn-1");
    expect(session.save.equipment.armor).toBeUndefined();
  });

  it("wears the exact saved piece when it is in the bag", () => {
    const session = warriorSession();
    session.save.equipment.weapon = piece("worn-1");
    const bagIndex = session.save.inventory.findIndex((stack) => stack === null);
    session.save.inventory[bagIndex] = piece("saved-1");
    session.save.loadouts = [{
      name: "Dungeon set",
      equipment: { weapon: piece("saved-1") },
      quickSlots: ["health_potion", null],
    }];

    expect(session.wearLoadout(0)).toBe(true);
    expect(session.save.equipment.weapon?.instance?.uid).toBe("saved-1");
    expect(session.save.quickSlots[0]).toBe("health_potion");
  });

  it("refuses a piece saved in the wrong slot and changes nothing", () => {
    const session = warriorSession();
    session.save.equipment.weapon = piece("worn-1");
    const bagIndex = session.save.inventory.findIndex((stack) => stack === null);
    session.save.inventory[bagIndex] = {
      itemId: "traveler_boots",
      qty: 1,
      instance: { uid: "boots-1", affixes: [] as never[], upgrade: 0 },
    };
    session.save.quickSlots = [null, null];
    session.save.loadouts = [{
      name: "Wrong slot",
      equipment: { weapon: { itemId: "traveler_boots", qty: 1, instance: { uid: "boots-1", affixes: [], upgrade: 0 } } },
      quickSlots: ["health_potion", null],
    }];

    expect(session.wearLoadout(0)).toBe(false);
    expect(session.save.equipment.weapon?.instance?.uid).toBe("worn-1");
    expect(session.save.equipment.boots).toBeUndefined();
    expect(session.save.inventory[bagIndex]?.instance?.uid).toBe("boots-1");
    expect(session.save.quickSlots[0]).toBe(null);
  });

  it("rejects a save whose saved set puts a piece in the wrong slot", () => {
    const save = createCharacter("Tester", "warrior");
    save.loadouts = [{
      name: "Wrong slot",
      equipment: { weapon: { itemId: "traveler_boots", qty: 1 } },
      quickSlots: [null, null],
    }];

    expect(validateSave(save).ok).toBe(false);
  });
});
