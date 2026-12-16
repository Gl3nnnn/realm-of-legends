import { describe, expect, it } from "vitest";
import { MONSTERS, ZONES } from "@realm/core";
import { itemDetailHtml } from "./helpers";

/**
 * Every "Found from" row on an item card must name a monster that really drops the
 * item, in a place that monster really lives, at a chance that monster really rolls.
 *
 * Two creatures in one zone dropping the same item is where this used to go wrong: the
 * index matched on the place alone, so the first monster kept the name and the second
 * one's chance was written over it.
 */

interface Row {
  monster: string;
  zone: string;
  chance: number;
}

function sourceRows(itemId: string): Row[] {
  const html = itemDetailHtml({ itemId, qty: 1 });
  const rows: Row[] = [];
  for (const match of html.matchAll(/<span class="item-source-row">([^<]+) in ([^<]+) <b>(\d+)%<\/b><\/span>/g)) {
    rows.push({ monster: match[1]!.trim(), zone: match[2]!.trim(), chance: Number(match[3]) });
  }
  return rows;
}

/** What the real tables say a monster drops the item at, or null when it never does. */
function realChance(monsterName: string, itemId: string): number | null {
  const def = Object.values(MONSTERS).find((entry) => entry.name === monsterName);
  if (!def) return null;
  const entry = def.loot.find((drop) => drop.itemId === itemId);
  return entry ? entry.chance : null;
}

/** The places a monster is actually spawned in. */
function placesFor(monsterName: string): string[] {
  const def = Object.values(MONSTERS).find((entry) => entry.name === monsterName);
  if (!def) return [];
  return Object.values(ZONES)
    .filter((zone) => zone.monsterSpawns.some((spawn) => spawn.id === def.id))
    .map((zone) => zone.name);
}

/** Every item any monster drops, so the walk covers the whole table. */
const DROPPED_ITEM_IDS = [...new Set(
  Object.values(MONSTERS).flatMap((def) => def.loot.map((entry) => entry.itemId)),
)].sort();

describe("item cards: where an item comes from", () => {
  it("never names a monster that does not drop the item", () => {
    const wrong: string[] = [];
    for (const itemId of DROPPED_ITEM_IDS) {
      for (const row of sourceRows(itemId)) {
        if (realChance(row.monster, itemId) === null) {
          wrong.push(`${itemId} credits ${row.monster}, which never drops it`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("prints the chance that monster really rolls", () => {
    const wrong: string[] = [];
    for (const itemId of DROPPED_ITEM_IDS) {
      for (const row of sourceRows(itemId)) {
        const real = realChance(row.monster, itemId);
        if (real === null) continue;
        const expected = Math.round(real * 100);
        if (row.chance !== expected) {
          wrong.push(`${itemId} from ${row.monster}: card says ${row.chance}%, table says ${expected}%`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("places the monster where it actually lives", () => {
    const wrong: string[] = [];
    for (const itemId of DROPPED_ITEM_IDS) {
      for (const row of sourceRows(itemId)) {
        if (!placesFor(row.monster).includes(row.zone)) {
          wrong.push(`${itemId}: ${row.monster} does not live in ${row.zone}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("pairs every boss with its own full chance, not another monster's", () => {
    // The marsh holds both a Mire Wisp (8%) and the Miremother (100%). The card caps its
    // rows, so the wisp usually is not shown at all; what matters is that whichever name a
    // row carries is the monster that really rolls that number. Before the fix a row could
    // name one creature and quote another creature's chance.
    const rows = sourceRows("gemstone");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(realChance(row.monster, "gemstone")).toBeCloseTo(row.chance / 100, 5);
    }
  });
});
