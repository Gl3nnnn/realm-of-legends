import { describe, expect, it } from "vitest";
import { GameSession, MAX_LOOT_DROPS, createCharacter, type CharacterSave, type GroundLoot } from "../src/index";

const LEGENDARY = "relic_armor_warden_plate";
const COMMON = "relic_material_briar_fiber";

function forestSession(): GameSession {
  const save: CharacterSave = createCharacter("Looter", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  return new GameSession(save);
}

let uid = 0;

function drop(itemId: string, x = 400, y = 400): GroundLoot {
  uid += 1;
  return { uid: `loot_test_${uid}`, itemId, qty: 1, x, y, ttl: 120 };
}

describe("ground loot ceiling", () => {
  it("holds the floor at its limit and keeps the newest drops", () => {
    const session = forestSession();

    for (let i = 0; i < MAX_LOOT_DROPS + 25; i += 1) session.pushLoot(drop(COMMON));

    expect(session.loot.length).toBe(MAX_LOOT_DROPS);
    // The most recent push is always on the floor; the oldest ones are gone.
    expect(session.loot[session.loot.length - 1].uid).toBe(`loot_test_${uid}`);
    expect(session.loot[0].uid).not.toBe("loot_test_1");
  });

  it("never retires a legendary to make room for a common drop", () => {
    const session = forestSession();

    // A legendary lands first, then the floor fills up with junk around it.
    session.pushLoot(drop(LEGENDARY));
    const legendaryUid = session.loot[0].uid;
    for (let i = 0; i < MAX_LOOT_DROPS - 1; i += 1) session.pushLoot(drop(COMMON));
    expect(session.loot.length).toBe(MAX_LOOT_DROPS);

    // One more drop over the limit still has to make room, and the legendary must survive it.
    session.pushLoot(drop(COMMON));

    expect(session.loot.length).toBe(MAX_LOOT_DROPS);
    expect(session.loot.some((entry) => entry.uid === legendaryUid)).toBe(true);
  });
});
