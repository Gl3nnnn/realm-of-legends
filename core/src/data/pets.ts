import type { DamageType, StatusInstance } from "../types";

/** The 20 pet species a hatched egg can become. */
export interface PetSpecies {
  id: string;
  name: string;
  /** Colour used for the hatchling sprite and its hit burst. */
  color: number;
}

/**
 * What makes each companion species different in a fight.
 *
 * A species used to be a name and a colour: every hatchling bit for the same
 * damage with the same element. A trait now says what it bites with, how hard,
 * how fast, and what small thing it does to whatever it lands on.
 */
export interface PetTrait {
  /** The damage type every bite carries. */
  element: DamageType;
  /** Damage multiplier on top of the level and stage growth. */
  bite: number;
  /** Cooldown multiplier: below 1 bites more often. */
  tempo: number;
  /** The status its bite leaves, if any. */
  status?: { kind: StatusInstance["kind"]; seconds: number; value: number };
  /** What the hero gets while it lives: percent bonus, so it scales as the realm gets harder. */
  hero: { attack?: number; defense?: number; maxHp?: number; moveSpeed?: number };
  /** One plain sentence on the companion card. */
  text: string;
}

export const PET_TRAITS: Record<string, PetTrait> = {
  sprout: {
    element: "poison",
    bite: 0.85,
    tempo: 1,
    status: { kind: "poison", seconds: 3, value: 2 },
    hero: { maxHp: 2 },
    text: "Bites with poison, and its hero is a little hardier.",
  },
  ember: { element: "fire", bite: 1.25, tempo: 1.1, hero: {}, text: "Bites with fire, harder than most, a little slower." },
  tide: { element: "ice", bite: 0.9, tempo: 0.95, status: { kind: "slow", seconds: 2, value: 20 }, hero: {}, text: "Bites with ice and chills what it lands on, slowing it." },
  pebble: { element: "physical", bite: 1.05, tempo: 1.15, hero: { defense: 1 }, text: "A plain heavy bite, and its hero is a little better armoured." },
  gust: { element: "arcane", bite: 0.95, tempo: 0.78, hero: { moveSpeed: 1 }, text: "The fastest of them all, and its hero moves a touch quicker." },
  glow: { element: "holy", bite: 0.8, tempo: 1, hero: { maxHp: 3 }, text: "A gentle bite, and its hero is harder to kill." },
  shade: { element: "shadow", bite: 1.15, tempo: 1, hero: {}, text: "Bites out of the dark with shadow." },
  frost: { element: "ice", bite: 1.1, tempo: 1.05, status: { kind: "slow", seconds: 2.5, value: 30 }, hero: {}, text: "Bites with ice and leaves a deep chill, slowing hard." },
  blossom: { element: "poison", bite: 0.8, tempo: 0.95, hero: { maxHp: 2 }, text: "A quick nip its hero draws strength from." },
  spark: { element: "arcane", bite: 1.05, tempo: 0.9, hero: {}, text: "Bites with arcane light, quick and bright." },
  moss: { element: "poison", bite: 0.9, tempo: 1.1, status: { kind: "poison", seconds: 4, value: 2 }, hero: { defense: 1 }, text: "A lingering poison bite, and its hero is a little better armoured." },
  bolt: { element: "nature", bite: 1.2, tempo: 0.92, hero: {}, text: "Bites with wild nature magic and hits harder than most." },
  dusk: { element: "shadow", bite: 1, tempo: 1, status: { kind: "mark", seconds: 4, value: 20 }, hero: {}, text: "Marks what it bites, so its hero's next blow lands heavier." },
  coral: { element: "physical", bite: 0.95, tempo: 0.9, hero: { maxHp: 2 }, text: "Steady, relentless bites." },
  sand: { element: "physical", bite: 1.1, tempo: 1.2, hero: { defense: 1 }, text: "A slow, heavy bite that walks a small wall at its hero's side." },
  ash: { element: "fire", bite: 1.1, tempo: 1.05, status: { kind: "burn", seconds: 3, value: 2 }, hero: {}, text: "Bites with fire and leaves a small burn behind." },
  mist: { element: "ice", bite: 0.85, tempo: 0.85, hero: { moveSpeed: 1 }, text: "Light and quick, its hero walks a little faster." },
  ruby: { element: "fire", bite: 1.35, tempo: 1.15, hero: {}, text: "The fiercest bite of all twenty, and the slowest." },
  sapphire: { element: "ice", bite: 1.25, tempo: 1, status: { kind: "slow", seconds: 2, value: 25 }, hero: {}, text: "Hard ice, hard bites, and a chill that holds." },
  amber: { element: "holy", bite: 1, tempo: 0.9, hero: { maxHp: 3 }, text: "A warm bite, and its hero stands a little taller." },
};

/** The trait for a species, with a plain middle-of-the-road one when it is unknown. */
export function petTrait(speciesId: string | undefined): PetTrait {
  return (
    PET_TRAITS[speciesId ?? ""] ?? {
      element: "physical",
      bite: 1,
      tempo: 1,
      hero: {},
      text: "A companion with no tricks, just teeth.",
    }
  );
}

export function petSpecies(id: string | undefined): PetSpecies | undefined {
  return PET_SPECIES.find((species) => species.id === id);
}

/**
 * A companion grows through four stages as its level climbs. Each stage raises
 * its damage and, from the second one up, adds a small bonus to the hero as well,
 * so keeping an egg and raising it is worth the bag space.
 */
export interface PetStage {
  /** The stage number, starting at 1. */
  stage: number;
  /** The companion level this stage begins at. */
  fromLevel: number;
  name: string;
  /** Colour the sprite shifts to as it grows. */
  tint: number;
  /** Extra damage multiplier on top of the level bonus. */
  power: number;
  /** What the grown companion gives its hero, in plain words. */
  gift: string;
  /** The same gift as numbers, folded into the hero's stats. */
  bonus: { attack: number; maxHp: number; moveSpeed: number };
}

export const PET_STAGES: PetStage[] = [
  { stage: 1, fromLevel: 1, name: "Hatchling", tint: 0xffffff, power: 1, gift: "A small friend that bites what bites you.", bonus: { attack: 0, maxHp: 0, moveSpeed: 0 } },
  { stage: 2, fromLevel: 6, name: "Youngling", tint: 0xdaffda, power: 1.15, gift: "+2 attack to its hero.", bonus: { attack: 2, maxHp: 0, moveSpeed: 0 } },
  { stage: 3, fromLevel: 12, name: "Companion", tint: 0xfff4c4, power: 1.35, gift: "+4 attack and +10 health to its hero.", bonus: { attack: 4, maxHp: 10, moveSpeed: 0 } },
  { stage: 4, fromLevel: 20, name: "Elder", tint: 0xffe1a8, power: 1.6, gift: "+6 attack, +20 health and +3 movement speed to its hero.", bonus: { attack: 6, maxHp: 20, moveSpeed: 3 } },
];

/** The stage a companion of this level has reached. */
export function petStageFor(level: number): PetStage {
  let stage = PET_STAGES[0]!;
  for (const entry of PET_STAGES) {
    if (level >= entry.fromLevel) stage = entry;
  }
  return stage;
}

/** The stage after this one, or undefined when the companion is already an Elder. */
export function nextPetStage(level: number): PetStage | undefined {
  return PET_STAGES.find((entry) => entry.fromLevel > level);
}

export const PET_SPECIES: PetSpecies[] = [
  { id: "sprout", name: "Sprout", color: 0x8ff58f },
  { id: "ember", name: "Ember", color: 0xff9a55 },
  { id: "tide", name: "Tide", color: 0x6ccaff },
  { id: "pebble", name: "Pebble", color: 0xc4a582 },
  { id: "gust", name: "Gust", color: 0xe2f8ff },
  { id: "glow", name: "Glow", color: 0xfff9a8 },
  { id: "shade", name: "Shade", color: 0x7d6aa6 },
  { id: "frost", name: "Frost", color: 0xc2f4ff },
  { id: "blossom", name: "Blossom", color: 0xffb8dc },
  { id: "spark", name: "Spark", color: 0xfff06a },
  { id: "moss", name: "Moss", color: 0x6fa650 },
  { id: "bolt", name: "Bolt", color: 0xfcfca8 },
  { id: "dusk", name: "Dusk", color: 0xa57aff },
  { id: "coral", name: "Coral", color: 0xff8f8f },
  { id: "sand", name: "Sand", color: 0xffdc96 },
  { id: "ash", name: "Ash", color: 0xb0b0b0 },
  { id: "mist", name: "Mist", color: 0xf0f8fc },
  { id: "ruby", name: "Ruby", color: 0xff5f5f },
  { id: "sapphire", name: "Sapphire", color: 0x5f8fff },
  { id: "amber", name: "Amber", color: 0xffc977 },
];
