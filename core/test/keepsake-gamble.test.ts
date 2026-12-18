import { describe, expect, it } from "vitest";
import { createCharacter, GameSession } from "../src/index.js";
import { ITEM_LIST, KEEPSAKE_ITEM_IDS, isKeepsake } from "../src/data/items.js";
import { FRIEND_KEEPSAKES, KEEPSAKE_HEARTS } from "../src/data/friends.js";
import { CLASS_LIST } from "../src/data/classes.js";
import { GAMBLE_KINDS, GAMBLE_PRICE } from "../src/data/gamble.js";

/**
 * A keepsake is a memory, not stock.
 *
 * Each villager hands one over at three hearts, and the item's own comment says they are
 * "deliberately cheap to sell". They are ordinary trinkets, so every random-gear path saw
 * them as fair game - Gideon's dice could deal out a keepsake a player had not earned from
 * the person who kept it, and could do it for coin instead of friendship.
 *
 * These tests roll the real gamble rather than re-checking a filter, so a new roll path
 * that forgets the rule fails here.
 */
const ROLLS = 300;

/** The item ids sitting in the bag right now, skipping the empty slots. */
function bagIds(session: GameSession): string[] {
  return session.save.inventory.filter((stack) => stack).map((stack) => stack!.itemId);
}

/**
 * Every stack is null, so the bag cannot be emptied by shortening the array, and traits
 * cannot be cleared directly. This drives the real gamble and removes each result through
 * the session's own call, so the next roll always has room.
 */
function rollMany(classId: string, kind: "weapon" | "armor" | "trinket", seen: Set<string>): void {
  const save = createCharacter("Probe", classId as never);
  const session = new GameSession(save);

  for (let i = 0; i < ROLLS; i += 1) {
    session.save.gold = GAMBLE_PRICE;
    if (!session.gamble(kind)) continue;

    for (const itemId of bagIds(session)) {
      seen.add(itemId);
      session.removeItem(itemId, 1);
    }
  }
}

describe("keepsakes are earned, never rolled", () => {
  it("every keepsake id is listed once and is a real item", () => {
    expect(new Set(KEEPSAKE_ITEM_IDS).size).toBe(KEEPSAKE_ITEM_IDS.length);
    const ids = new Set(ITEM_LIST.map((def) => def.id));
    for (const id of KEEPSAKE_ITEM_IDS) expect(ids.has(id)).toBe(true);
    expect(KEEPSAKE_ITEM_IDS.length).toBe(Object.keys(FRIEND_KEEPSAKES).length);
  });

  it("isKeepsake tells keepsakes apart from ordinary trinkets", () => {
    const rowan = ITEM_LIST.find((def) => def.id === "keepsake_rowan");
    if (!rowan) throw new Error("no keepsake_rowan");
    expect(isKeepsake(rowan)).toBe(true);

    const ordinary = ITEM_LIST.find((def) => def.type === "trinket" && !isKeepsake(def));
    if (!ordinary) throw new Error("no ordinary trinket");
    expect(isKeepsake(ordinary)).toBe(false);
  });

  it("Gideon never deals a keepsake, for any class or kind", () => {
    const seen = new Set<string>();
    for (const def of CLASS_LIST) {
      for (const kind of GAMBLE_KINDS) rollMany(def.id, kind.id, seen);
    }

    const leaked = [...seen].filter((id) => KEEPSAKE_ITEM_IDS.includes(id)).sort();
    expect(leaked).toEqual([]);
    // The dice must still work: a guard that empties the pool would pass the line above.
    expect(seen.size).toBeGreaterThan(0);
  });

  it("the keepsake is still the reward for three hearts", () => {
    const save = createCharacter("Probe", "warrior" as never);
    const session = new GameSession(save);
    const npcId = Object.keys(FRIEND_KEEPSAKES)[0]!;
    const keepsakeId = FRIEND_KEEPSAKES[npcId]!;

    session.save.relationships[npcId] = KEEPSAKE_HEARTS * 2;
    expect(session.claimKeepsake(npcId)).toBe(true);
    expect(bagIds(session)).toContain(keepsakeId);
    // It pays exactly once, so the gamble is never needed to complete the set.
    expect(session.claimKeepsake(npcId)).toBe(false);
  });
});
