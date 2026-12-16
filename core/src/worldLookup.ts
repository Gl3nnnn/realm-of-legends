import { ZONES } from "./generated/world-data";
import type { PortalDef, ZoneData, ZoneId } from "./types";

/**
 * Answers "which zone is this in?" for the whole world.
 *
 * These tables are built once from the generated world data, which never changes at
 * runtime. Before this, every caller walked all six zones and their contents to answer
 * the same few questions - and the HUD asked on every frame.
 */
const zoneList: ZoneData[] = Object.values(ZONES);

const zoneOfNpc = new Map<string, ZoneData>();
const zoneOfMonster = new Map<string, ZoneData>();
const nodesByItem = new Map<string, { zone: ZoneData; node: ZoneData["gatherNodes"][number] }[]>();
const portalTowardCache = new Map<string, PortalDef | null>();

for (const zone of zoneList) {
  for (const npc of zone.npcs) {
    // The first zone that places an NPC owns them; a second placement is scenery.
    if (!zoneOfNpc.has(npc.id)) zoneOfNpc.set(npc.id, zone);
  }

  for (const spawn of zone.monsterSpawns) {
    // A creature that lives in several zones answers with the first, in zone order,
    // so the same seed always produces the same compass line.
    if (!zoneOfMonster.has(spawn.id)) zoneOfMonster.set(spawn.id, zone);
  }

  for (const node of zone.gatherNodes) {
    const list = nodesByItem.get(node.itemId) ?? [];
    list.push({ zone, node });
    nodesByItem.set(node.itemId, list);
  }
}

/** The zone that places this NPC, or null when nobody does. */
export function zoneOfNpcId(npcId: string): ZoneData | null {
  return zoneOfNpc.get(npcId) ?? null;
}

/** The zone a creature spawns in, or null when it spawns nowhere. */
export function zoneOfMonsterId(monsterId: string): ZoneData | null {
  return zoneOfMonster.get(monsterId) ?? null;
}

/** Every gather node in the world that yields this item, in a stable zone order. */
export function gatherNodesForItem(itemId: string): { zone: ZoneData; node: ZoneData["gatherNodes"][number] }[] {
  return nodesByItem.get(itemId) ?? [];
}

/**
 * The first portal on the shortest walk from one zone to another, so a compass can
 * point at the door to take rather than at a place on the far side of the world.
 * Returns null when no route exists, or when the target is already the current zone.
 */
export function firstPortalToward(from: ZoneId, to: ZoneId): PortalDef | null {
  if (from === to) return null;
  const key = `${from}>${to}`;
  const cached = portalTowardCache.get(key);
  if (cached !== undefined) return cached;

  const queue: { zoneId: ZoneId; firstPortal: PortalDef | null }[] = [{ zoneId: from, firstPortal: null }];
  const visited = new Set<ZoneId>([from]);
  let found: PortalDef | null = null;

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    const zone = ZONES[current.zoneId];
    if (!zone) continue;

    for (const portal of zone.portals) {
      if (visited.has(portal.targetZone)) continue;
      const routePortal = current.firstPortal ?? portal;

      if (portal.targetZone === to) {
        found = routePortal;
        queue.length = 0;
        break;
      }

      visited.add(portal.targetZone);
      queue.push({ zoneId: portal.targetZone, firstPortal: routePortal });
    }
  }

  portalTowardCache.set(key, found);
  return found;
}
