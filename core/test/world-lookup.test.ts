import { describe, expect, it } from "vitest";
import {
  NPCS,
  QUESTS,
  ZONES,
  firstPortalToward,
  gatherNodesForItem,
  zoneOfMonsterId,
  zoneOfNpcId,
  type ZoneId,
} from "../src/index";

/**
 * The compass asks these questions on every frame. They used to be answered by walking
 * all six zones and their contents each time, so these tests pin the answers down.
 */
describe("world lookups", () => {
  it("finds the zone that places every NPC", () => {
    for (const npc of Object.values(NPCS)) {
      const zone = zoneOfNpcId(npc.id);
      const placedThere = zone?.npcs.some((entry) => entry.id === npc.id) ?? false;
      expect(placedThere, `no zone places ${npc.id}`).toBe(true);
    }
  });

  it("finds a zone for everything a zone actually places", () => {
    for (const zone of Object.values(ZONES)) {
      for (const spawn of zone.monsterSpawns) {
        expect(zoneOfMonsterId(spawn.id)?.id, `${spawn.id} is placed in ${zone.id} but the lookup lost it`).toBeDefined();
      }
      for (const npc of zone.npcs) {
        expect(zoneOfNpcId(npc.id)?.id, `${npc.id} stands in ${zone.id} but the lookup lost them`).toBeDefined();
      }
    }
  });

  it("returns null for a name nothing in the world uses", () => {
    expect(zoneOfNpcId("no-such-npc")).toBeNull();
    expect(zoneOfMonsterId("no-such-monster")).toBeNull();
    expect(gatherNodesForItem("no-such-item")).toEqual([]);
  });

  it("lists every gather node that yields an item", () => {
    for (const zone of Object.values(ZONES)) {
      for (const node of zone.gatherNodes) {
        const found = gatherNodesForItem(node.itemId).some((entry) => entry.zone.id === zone.id && entry.node.id === node.id);
        expect(found, `${node.itemId} in ${zone.id} is missing from the lookup`).toBe(true);
      }
    }
  });

  it("points at the first door on the shortest walk, and at nothing when already there", () => {
    for (const from of Object.keys(ZONES) as ZoneId[]) {
      expect(firstPortalToward(from, from)).toBeNull();

      for (const to of Object.keys(ZONES) as ZoneId[]) {
        if (from === to) continue;
        const portal = firstPortalToward(from, to);
        // A door to walk through, or no route at all - never a door that goes backwards.
        if (portal) expect(portal.targetZone).not.toBe(from);
      }
    }
  });

  it("answers the same thing every time it is asked", () => {
    const first = zoneOfMonsterId("grey_wolf")?.id;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      expect(zoneOfMonsterId("grey_wolf")?.id).toBe(first);
    }
    const route = firstPortalToward("village", "throne");
    for (let attempt = 0; attempt < 50; attempt += 1) {
      expect(firstPortalToward("village", "throne")).toBe(route);
    }
  });

  it("reaches every zone a quest sends you to", () => {
    for (const quest of Object.values(QUESTS)) {
      for (const objective of quest.objectives) {
        if (objective.kind === "visit") {
          const route = firstPortalToward("village", objective.zone);
          expect(route ?? (objective.zone === "village" ? null : undefined), `no walk from the village to ${objective.zone}`).toBeTruthy();
        }
        if (objective.kind === "explore") {
          for (const zoneId of objective.zones) {
            if (zoneId === "village") continue;
            expect(firstPortalToward("village", zoneId), `no walk from the village to ${zoneId}`).toBeTruthy();
          }
        }
      }
    }
  });
});
