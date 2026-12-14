/**
 * Cosmetics: looks bought with gold, so a late-game purse has somewhere to go.
 *
 * These never change a stat. They change the colour of the light that pools
 * under the hero's feet, which is the one cosmetic a player sees on every
 * frame of every fight. Each one is bought once and kept on the hero forever.
 */

export interface CosmeticAura {
  id: string;
  name: string;
  /** The colour the glow under the hero is tinted with. */
  color: number;
  /** Gold price. The ladder is deliberately a long-term sink. */
  cost: number;
  /** The level a hero needs before the aura can be bought. */
  requiresLevel: number;
  /** One line of flavour for the shop row. */
  blurb: string;
}

export const COSMETIC_AURAS: CosmeticAura[] = [
  { id: "aura_none", name: "No Aura", color: 0xffe9a0, cost: 0, requiresLevel: 1, blurb: "The plain floor under every hero's feet." },
  { id: "aura_ember", name: "Ember", color: 0xff8a3d, cost: 4_000, requiresLevel: 10, blurb: "A low coal glow, warm as a forge door." },
  { id: "aura_frost", name: "Frost", color: 0x8fd8ff, cost: 8_000, requiresLevel: 20, blurb: "Cold light, the colour of a lake at dawn." },
  { id: "aura_venom", name: "Venom", color: 0x9be04a, cost: 14_000, requiresLevel: 28, blurb: "A sickly green that pools rather than shines." },
  { id: "aura_void", name: "Void", color: 0xa06bff, cost: 24_000, requiresLevel: 36, blurb: "Light that looks like it is being swallowed." },
  { id: "aura_gilded", name: "Gilded", color: 0xffd257, cost: 40_000, requiresLevel: 45, blurb: "For a hero who has run out of things to prove." },
];

export function getAura(id: string | null | undefined): CosmeticAura | null {
  if (!id) return null;
  return COSMETIC_AURAS.find((aura) => aura.id === id) ?? null;
}

/** The colour the hero's floor glow should be, given what they wear. */
export function auraColor(id: string | null | undefined): number {
  return getAura(id)?.color ?? COSMETIC_AURAS[0]!.color;
}
