import { ZONES } from "./generated/world-data";
import { MONSTERS } from "./data/monsters";
import type { PortalDef, ZoneData, ZoneId } from "./types";

/**
 * Answers "which zone is this in?" for the whole world.
 *
 * These tables are built once from the generated world data, which never changes at
 * runtime. Before this, every caller walked all six zones and their contents to answer
 * the same few questions - and the HUD asked on every frame.
 */
const zoneList: ZoneData[] = Object.values(ZONES);

/**
 * The level band of the creatures a zone actually places, and how that band compares
 * with a hero. A door gives no warning of its own, so this is what lets the map say
 * "this ground is above you" before the first blow lands.
 */
export interface ZoneStrength {
  min: number;
  max: number;
  /** How this zone reads for the given hero level. */
  verdict: "safe" | "fair" | "hard" | "deadly";
  /** One plain sentence naming the gap, or null when the zone is fair. */
  note: string | null;
}

const zoneLevelBand = new Map<ZoneId, { min: number; max: number }>();

for (const zone of zoneList) {
  // A safe zone holds a training dummy, not danger, so it has no band at all.
  if (zone.safe) continue;
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  for (const spawn of zone.monsterSpawns) {
    const level = MONSTERS[spawn.id]?.level;
    if (level === undefined) continue;
    if (level < min) min = level;
    if (level > max) max = level;
  }
  if (max > 0) zoneLevelBand.set(zone.id, { min, max });
}

/**
 * How a zone's creatures compare with a hero of this level.
 *
 * The bands are read from the world itself rather than hand-written, so adding a
 * creature to a zone moves its band automatically.
 */
export function zoneStrength(zoneId: ZoneId, heroLevel: number): ZoneStrength | null {
  const band = zoneLevelBand.get(zoneId);
  if (!band) return null;
  const gap = band.min - heroLevel;

  if (gap <= 0) {
    const over = heroLevel - band.max;
    return {
      min: band.min,
      max: band.max,
      verdict: "safe",
      note: over >= 5 ? `Well below you now - these creatures are levels ${band.min} to ${band.max}.` : null,
    };
  }
  if (gap <= 2) {
    return { min: band.min, max: band.max, verdict: "fair", note: null };
  }
  if (gap <= 6) {
    return {
      min: band.min,
      max: band.max,
      verdict: "hard",
      note: `Even the weakest creature here is level ${band.min}, ${gap} above you.`,
    };
  }
  return {
    min: band.min,
    max: band.max,
    verdict: "deadly",
    note: `Levels ${band.min} to ${band.max} - come back when you are stronger.`,
  };
}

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
