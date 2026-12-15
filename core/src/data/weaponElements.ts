import type { DamageType } from "../types";

/**
 * The element a weapon lends to a basic attack.
 *
 * Only weapons that are genuinely made of something appear here. A plain blade of
 * iron or steel is deliberately missing: a weapon with no opinion leaves the
 * class's own element alone, so equipping a better physical weapon never quietly
 * strips an elemental hero of their damage type.
 */
export const WEAPON_ELEMENTS: Partial<Record<string, DamageType>> = {
  // Holy: blades and focuses blessed for the light.
  starter_oracle_focus: "holy",
  oathblade: "holy",
  dawnblade: "holy",
  seraph_staff: "holy",

  // Arcane: rune-work, starlight and storm.
  starter_battlemage_blade: "arcane",
  starter_stormcaller_rod: "arcane",
  novice_staff: "arcane",
  apprentice_tome: "arcane",
  runeblade: "arcane",
  spellblade: "arcane",
  stormlock: "arcane",

  // Fire: embers, dragons and heat that outlasts the forge.
  starter_elementalist_focus: "fire",
  ember_staff: "fire",
  dragon_knuckles: "fire",
  dragon_lance: "fire",
  wyrmblade: "fire",

  // Shadow: night-work, bone and things that should have stayed buried.
  starter_shadowdancer_blades: "shadow",
  shadow_fangs: "shadow",
  soul_staff: "shadow",
  grimoire: "shadow",

  // Ice: cold kept in the hand long after the marsh thaws.
  bone_staff: "ice",

  // Nature: living wood, gut string and the green world.
  starter_beastmaster_bow: "nature",
  oak_staff: "nature",
  yew_bow: "nature",

  // Poison: what a blade leaves behind after the cut.
  blood_axe: "poison",
};

/** The element this weapon lends, or undefined when it swings plain. */
export function weaponElementOf(itemId: string | undefined | null): DamageType | undefined {
  if (!itemId) return undefined;
  return WEAPON_ELEMENTS[itemId];
}

/** Plain-English name for an element, for cards and logs. */
export const ELEMENT_NAMES: Record<DamageType, string> = {
  physical: "Physical",
  fire: "Fire",
  ice: "Ice",
  arcane: "Arcane",
  holy: "Holy",
  shadow: "Shadow",
  nature: "Nature",
  poison: "Poison",
};
