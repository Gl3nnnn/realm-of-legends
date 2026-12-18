import { RECIPES, getItem, type CraftRecipe } from "./items";
import { MONSTERS } from "./monsters";
import { SHOPS } from "./npcs";
import { ZONE_LIST } from "../generated/world-data";

/**
 * The craft bench used to print "Parts sold in <zone>", where the zone was
 * really just where the key material is *found*. For eleven of the seventeen
 * recipes every part is sold at a village counter and drops nowhere, so the
 * line sent players hunting through Ashen Marsh for goods sitting in Mira's
 * shop. This works out where the parts really come from instead of guessing.
 */
export interface RecipePartSource {
  itemId: string;
  name: string;
  qty: number;
  /** The shop counter that stocks it, when one does. */
  shopName?: string;
  /** Zones where a creature or a node yields it. */
  zones: string[];
}

const zoneIndex = new Map<string, string[]>();

function buildZoneIndex(): void {
  for (const zone of ZONE_LIST) {
    const add = (itemId: string): void => {
      const known = zoneIndex.get(itemId) ?? [];
      if (!known.includes(zone.name)) known.push(zone.name);
      zoneIndex.set(itemId, known);
    };

    for (const spawn of zone.monsterSpawns ?? []) {
      for (const drop of MONSTERS[spawn.id]?.loot ?? []) add(drop.itemId);
    }
    for (const node of zone.gatherNodes ?? []) add(node.itemId);
  }
}

function zonesFor(itemId: string): string[] {
  if (zoneIndex.size === 0) buildZoneIndex();

  return zoneIndex.get(itemId) ?? [];
}

function shopFor(itemId: string): string | undefined {
  for (const shop of Object.values(SHOPS)) {
    if (shop.itemIds.includes(itemId)) return shop.name;
  }

  return undefined;
}

/** Where each part of a recipe really comes from, part by part. */
export function recipePartSources(recipe: CraftRecipe): RecipePartSource[] {
  return recipe.materials.map((material) => ({
    itemId: material.itemId,
    name: getItem(material.itemId)?.name ?? material.itemId,
    qty: material.qty,
    shopName: shopFor(material.itemId),
    zones: zonesFor(material.itemId),
  }));
}

/**
 * One honest line for the craft bench: counters named by their own names and
 * zones named only when something there really drops the part. The recipe's
 * own zone is preferred when it holds up, since that is where the author meant
 * the key material to come from.
 */
export function recipePartsHint(recipe: CraftRecipe): string {
  const parts = recipePartSources(recipe);
  const counters = new Set<string>();
  const zones = new Set<string>();

  for (const part of parts) {
    if (part.shopName) counters.add(part.shopName);
    else for (const zone of part.zones) zones.add(zone);
  }

  // Name the recipe's own zone only when something there really yields a part.
  const preferred = zones.has(recipe.zone) ? recipe.zone : undefined;
  const listedZones = preferred ? [preferred] : [...zones].slice(0, 2);

  const counterText = [...counters].join(" and ");
  const zoneText = listedZones.join(" and ");

  if (counterText && zoneText) return `Parts sold at ${counterText} · drops in ${zoneText}`;
  if (counterText) return `Parts sold at ${counterText}`;
  if (zoneText) return `Parts drop in ${zoneText}`;

  return "No known source for its parts";
}

/** The recipe that produces an item, if a forge makes one. */
export function recipeFor(itemId: string): CraftRecipe | undefined {
  return RECIPES.find((recipe) => recipe.resultItemId === itemId);
}
