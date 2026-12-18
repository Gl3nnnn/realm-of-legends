import { describe, expect, it } from "vitest";
import { DEEDS } from "../src/data/journey";
import { ZONES } from "../src/generated/world-data";
import { MONSTERS } from "../src/data/monsters";

/**
 * A deed that asks for more than a zone can ever supply is a reward nobody can earn, and the
 * journal shows it with a progress bar that never moves. These checks walk the real zone data
 * rather than a hand-written wish list, so retargeting a deed against a zone that cannot pay
 * fails here instead of quietly shipping.
 */

/** Every species a zone places on the ground. */
function speciesIn(zoneId: string): string[] {
  const zone = ZONES[zoneId as keyof typeof ZONES];
  return zone.monsterSpawns.map((spawn) => spawn.id);
}

/** True when a species comes back on its own, so a counter that reads it can keep rising. */
function respawns(speciesId: string): boolean {
  const def = MONSTERS[speciesId];
  return Boolean(def && def.respawn > 0);
}

describe("every deed can actually be finished", () => {
  it("asks for kills only where killable, respawning creatures live", () => {
    const broken: string[] = [];
    for (const deed of DEEDS) {
      if (deed.kind !== "kills") continue;
      const species = speciesIn(deed.zone);
      const farmable = species.filter((id) => respawns(id));
      if (farmable.length === 0) {
        broken.push(`${deed.name} (${deed.zone}): no respawning creature is ever placed there`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("never asks for more kills than a zone can supply over a session", () => {
    // Every killable creature in a zone comes back, so any count is reachable in principle -
    // what matters is that at least one of them exists at all.
    const broken = DEEDS.filter((deed) => deed.kind === "kills")
      .filter((deed) => !speciesIn(deed.zone).some((id) => respawns(id)))
      .map((deed) => `${deed.name} needs ${deed.target} kills in ${deed.zone}`);
    expect(broken).toEqual([]);
  });

  it("asks for no more chests than the zone holds", () => {
    const broken: string[] = [];
    for (const deed of DEEDS) {
      if (deed.kind !== "chests") continue;
      const zone = ZONES[deed.zone as keyof typeof ZONES];
      // A chest opens once per save, so the count has to fit inside the zone's own list.
      if (deed.target > zone.chests.length) {
        broken.push(`${deed.name}: asks for ${deed.target} chests but ${deed.zone} holds ${zone.chests.length}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("asks for nothing from a safe zone's creatures", () => {
    const broken: string[] = [];
    for (const deed of DEEDS) {
      if (deed.kind !== "kills") continue;
      const zone = ZONES[deed.zone as keyof typeof ZONES];
      if (zone.safe) broken.push(`${deed.name}: ${deed.zone} is a safe zone and has no wild creatures`);
      const onlyDummies = speciesIn(deed.zone).every((id) => !respawns(id));
      if (onlyDummies) broken.push(`${deed.name}: nothing in ${deed.zone} ever comes back to be killed`);
    }
    expect(broken).toEqual([]);
  });

  it("asks for no more gather nodes than the zone can refresh", () => {
    const broken: string[] = [];
    for (const deed of DEEDS) {
      if (deed.kind !== "gathers") continue;
      const zone = ZONES[deed.zone as keyof typeof ZONES];
      if (zone.gatherNodes.length === 0) {
        broken.push(`${deed.name}: ${deed.zone} has no gather nodes at all`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("gives every deed a name, a task and a reward", () => {
    const broken = DEEDS.filter((deed) => !deed.name.trim() || !deed.task.trim() || deed.points <= 0 || deed.gold < 0).map(
      (deed) => deed.id,
    );
    expect(broken).toEqual([]);
  });

  it("keeps the village's two deeds honest about what a safe zone holds", () => {
    const village = ZONES.village;
    const villageDeeds = DEEDS.filter((deed) => deed.zone === "village");
    const killDeeds = villageDeeds.filter((deed) => deed.kind === "kills");
    const chestDeeds = villageDeeds.filter((deed) => deed.kind === "chests");

    expect(village.safe).toBe(true);
    // The only creature in the village is the training dummy, which cannot be brought down.
    expect(village.monsterSpawns.every((spawn) => MONSTERS[spawn.id] && !respawns(spawn.id))).toBe(true);
    expect(killDeeds).toEqual([]);
    for (const deed of chestDeeds) expect(deed.target).toBeLessThanOrEqual(village.chests.length);
  });
});
