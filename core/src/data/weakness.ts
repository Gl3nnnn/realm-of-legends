import type { DamageType } from "../types";

/**
 * Every species is soft against exactly one element. Modern action games make
 * a fight readable by giving each enemy one clear answer, so this table is the
 * "hit it with this" cheat sheet: the bestiary shows it, and the boss card
 * prints it the moment a boss notices the hero.
 *
 * `bonus` is a share of the damage dealt, added on top: 0.2 means +20%.
 * Bosses resist a little more than their minions, which keeps them from
 * melting the moment the hero switches weapons.
 */
export interface WeaknessDef {
  type: DamageType;
  bonus: number;
  /** Why it works, in one plain line, for the bestiary. */
  note: string;
}

export const MONSTER_WEAKNESS: Record<string, WeaknessDef> = {
  slime: { type: "fire", bonus: 0.22, note: "Gel does not hold together when it boils." },
  wolf: { type: "fire", bonus: 0.18, note: "A burning pelt is a panicking wolf." },
  skeleton: { type: "holy", bonus: 0.22, note: "Old bone remembers the light that buried it." },
  bone_warden: { type: "holy", bonus: 0.14, note: "The keeper's oath still answers to holy words." },
  skeleton_minion: { type: "holy", bonus: 0.22, note: "A borrowed body breaks at the first blessing." },
  spirit_wolf: { type: "arcane", bonus: 0.2, note: "A spirit is a shape held together by will, and arcane unmakes shapes." },
  familiar: { type: "arcane", bonus: 0.2, note: "Cut the runes and the little thing has nothing left to hold." },
  bog_lurker: { type: "fire", bonus: 0.18, note: "Wet hide and swamp gas make a poor shield." },
  mire_wisp: { type: "arcane", bonus: 0.2, note: "A wisp is a rumour with a lantern. Arcane argues with it." },
  venom_spider: { type: "fire", bonus: 0.2, note: "The sacs pop before the fangs arrive." },
  miremother: { type: "nature", bonus: 0.13, note: "The marsh grew her, so the marsh can unmake her." },
  frost_wraith: { type: "fire", bonus: 0.2, note: "Ice that thinks it is a person still melts." },
  ice_revenant: { type: "fire", bonus: 0.18, note: "Heat cracks the shell it died in." },
  frost_revenant: { type: "fire", bonus: 0.13, note: "Between the rings, warmth gets through the old armour." },
  hollow_acolyte: { type: "holy", bonus: 0.2, note: "They gave up their names, and holy light remembers them anyway." },
  hollow_king: { type: "holy", bonus: 0.12, note: "The crown was never blessed, and it knows the difference." },
};

/** Fallback for anything added later: no weakness, no penalty, no surprises. */
const NO_WEAKNESS: WeaknessDef = { type: "physical", bonus: 0, note: "Nothing in the records says this one has a soft spot." };

/** The weakness of a species, or a harmless default. */
export function monsterWeakness(monsterId: string): WeaknessDef {
  return MONSTER_WEAKNESS[monsterId] ?? NO_WEAKNESS;
}

/** What a hit is worth: 1 for a plain hit, 1 + bonus when the element matches. */
export function weaknessMultiplier(monsterId: string, damageType: DamageType): number {
  const weak = monsterWeakness(monsterId);
  if (weak.bonus <= 0 || weak.type !== damageType) return 1;
  return 1 + weak.bonus;
}

/** True when this hit is the answer the creature cannot help but lose to. */
export function isWeaknessHit(monsterId: string, damageType: DamageType): boolean {
  const weak = monsterWeakness(monsterId);
  return weak.bonus > 0 && weak.type === damageType;
}

/**
 * Resistance: the other half of the same idea. A weakness alone made eight
 * elements into one right answer and seven identical ones, so a creature made
 * of ice shrugged off a fireball exactly as well as a rock. Each species here
 * now resists what it is made of, which is the reason to carry a second weapon.
 *
 * `factor` is what the damage is multiplied by: 0.65 means the hit lands for
 * 65%, so a 35% cut. A creature never both resists and is weak to one element.
 */
export interface ResistanceDef {
  type: DamageType;
  factor: number;
  /** Why it shrugs the element off, in one plain line, for the bestiary. */
  note: string;
}

export const MONSTER_RESISTANCE: Record<string, ResistanceDef> = {
  slime: { type: "poison", factor: 0.7, note: "It is already poison. What is one more drop?" },
  wolf: { type: "nature", factor: 0.7, note: "A beast of the wood knows every thorn in it." },
  skeleton: { type: "shadow", factor: 0.6, note: "Nothing left to frighten, and nothing left to rot." },
  bone_warden: { type: "physical", factor: 0.6, note: "Plate over old bone turns a plain edge aside." },
  skeleton_minion: { type: "shadow", factor: 0.6, note: "A borrowed body has no fear to exploit." },
  spirit_wolf: { type: "ice", factor: 0.7, note: "A shape of mist does not feel the cold." },
  familiar: { type: "shadow", factor: 0.7, note: "It was summoned out of the dark in the first place." },
  bog_lurker: { type: "poison", factor: 0.6, note: "It has been drinking the mire since it hatched." },
  mire_wisp: { type: "fire", factor: 0.7, note: "A lantern already burning does not fear a spark." },
  venom_spider: { type: "poison", factor: 0.6, note: "The fangs are its own; its blood is the antidote." },
  miremother: { type: "poison", factor: 0.6, note: "Every venom in the marsh came out of her." },
  frost_wraith: { type: "ice", factor: 0.55, note: "You cannot freeze what is already frozen through." },
  ice_revenant: { type: "ice", factor: 0.55, note: "The shell it died in drinks the cold." },
  frost_revenant: { type: "ice", factor: 0.5, note: "Rings of old ice, and no warmth gets between them." },
  hollow_acolyte: { type: "shadow", factor: 0.6, note: "It gave up its name to the dark, and the dark pays it back." },
  hollow_king: { type: "shadow", factor: 0.55, note: "The crown was forged in the dark, and the dark defends it." },
  mimic: { type: "physical", factor: 0.6, note: "Teeth and lid are the same hard shell." },
  loot_imp: { type: "physical", factor: 0.8, note: "Quick little thing. It does not stand still for the swing." }
};

/** Fallback: no resistance, no surprise. */
const NO_RESISTANCE: ResistanceDef = { type: "physical", factor: 1, note: "Nothing in the records says this one shrugs anything off." };

/** The resistance of a species, or a harmless default. */
export function monsterResistance(monsterId: string): ResistanceDef {
  return MONSTER_RESISTANCE[monsterId] ?? NO_RESISTANCE;
}

/**
 * What one element is worth against one species, weaknesses and resistances
 * together. Above 1 is a weakness, below 1 is a resistance, and 1 means the
 * creature has no opinion about that element.
 */
export function elementMultiplier(monsterId: string, damageType: DamageType): number {
  const weak = monsterWeakness(monsterId);
  if (weak.bonus > 0 && weak.type === damageType) return 1 + weak.bonus;
  const resist = monsterResistance(monsterId);
  if (resist.factor < 1 && resist.type === damageType) return resist.factor;
  return 1;
}

/** True when this element is the one the creature wears like a coat. */
export function isResistedHit(monsterId: string, damageType: DamageType): boolean {
  const resist = monsterResistance(monsterId);
  return resist.factor < 1 && resist.type === damageType && !isWeaknessHit(monsterId, damageType);
}
