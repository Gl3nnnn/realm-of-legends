import { describe, expect, it } from "vitest";
import { MONSTERS } from "../src/data/monsters";
import { monsterTell } from "../src/data/tells";
import { ZONE_LIST } from "../src/generated/world-data";

/**
 * A tell exists so a heavy attack is always announced before it lands. A melee
 * family with no entry in the table simply never winds up, which quietly removes
 * dodging from a whole zone. That is what happened to the marsh and the ruins:
 * their creatures were added after the table was written, so every fight from the
 * marsh onward was a silent swing. This test keeps it from happening again.
 *
 * Roles exempt on purpose: ranged and support creatures never use the melee tell
 * branch, bosses carry their own phase tells, and the dummy and the imp are not
 * meant to be fought.
 */
const RANGED_OR_SUPPORT = new Set(["ranged", "support"]);
const NOT_FOUGHT = new Set(["training_dummy", "loot_imp"]);

describe("every fighting family announces its heavy attack", () => {
  it("gives a tell to every melee creature a zone can spawn", () => {
    const missing: string[] = [];

    for (const zone of ZONE_LIST) {
      for (const spawn of zone.monsterSpawns) {
        const def = MONSTERS[spawn.id];
        if (!def) {
          missing.push(`${spawn.id} (${zone.id}: no such monster)`);
          continue;
        }
        if (def.boss) continue;
        if (NOT_FOUGHT.has(def.id)) continue;
        if (RANGED_OR_SUPPORT.has(def.role ?? "")) continue;
        if (!monsterTell(def.id)) missing.push(`${def.id} (${zone.name})`);
      }
    }

    expect(missing).toEqual([]);
  });

  it("gives a tell to summoned melee allies, which the hero also fights", () => {
    for (const id of ["skeleton_minion", "spirit_wolf", "familiar"]) {
      const def = MONSTERS[id];
      if (RANGED_OR_SUPPORT.has(def.role ?? "")) continue;
      expect(monsterTell(id), `${id} should wind up like its family`).toBeDefined();
    }
  });

  it("keeps every tell readable: a name, a shape and a dodgeable wind-up", () => {
    for (const zone of ZONE_LIST) {
      for (const spawn of zone.monsterSpawns) {
        const tell = monsterTell(spawn.id);
        if (!tell) continue;
        expect(tell.name.length, `${spawn.id} needs a name`).toBeGreaterThan(0);
        expect(["ring", "line", "cone", "spot"]).toContain(tell.shape);
        expect(tell.radius, `${spawn.id} needs reach`).toBeGreaterThan(0);
        // A wind-up shorter than a dodge cannot be answered, so it is not a tell.
        expect(tell.delay, `${spawn.id} must leave time to move`).toBeGreaterThanOrEqual(0.65);
        expect(tell.damageMult, `${spawn.id} should be worth dodging`).toBeGreaterThan(1);
      }
    }
  });

  it("leaves bosses to their own phase tells", () => {
    for (const def of Object.values(MONSTERS)) {
      if (!def.boss) continue;
      expect(monsterTell(def.id), `${def.id} is a boss`).toBeUndefined();
    }
  });
});
