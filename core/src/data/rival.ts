import type { CharacterSave, RivalState } from "../types";
import {
  RIVAL_GRUDGE_ATTACK_MAX,
  RIVAL_GRUDGE_ATTACK_PER_WIN,
  RIVAL_GRUDGE_HP_MAX,
  RIVAL_GRUDGE_HP_PER_WIN,
} from "../constants";

/**
 * The rival: one monster that grows with the hero and turns up again.
 *
 * Games people keep playing have a foil - something that beat them once and
 * remembers it. The rival is picked the first time the hero dies, wears that
 * monster's face, gains a level every time the hero levels, and gets a little
 * stronger each time it wins. It is not a new monster: it is one of the species
 * already in the zone, wearing a name and a grudge.
 */

const RIVAL_NAMES = [
  "The One That Got Away",
  "Ash-Eye",
  "Nine-Scars",
  "The Leering Thing",
  "Bitter-Hand",
  "The Patient One",
  "Hollow-Tooth",
  "Slow Grin",
];

const RIVAL_LINES = [
  "It did not follow you here. It was already here.",
  "It remembers your face, which is a strange thing for it to do.",
  "Whatever it is, it is stronger than the first time.",
  "The scar you gave it is still open. It seems proud of that.",
  "It stops when you stop. That is not hunting. That is waiting.",
];

export interface RivalDef {
  name: string;
  species: string;
  faces: string;
  level: number;
  /** Wins the rival has over the hero. */
  wins: number;
  /** Times the hero has finally put it down. */
  losses: number;
  line: string;
}

export type { RivalState };

/**
 * What a grudge is actually worth in a fight. The rival is not a separate creature: it is one
 * of the zone's monsters, so the only place its record can be felt is the numbers it fights
 * with. Each win over the hero raises both, and the ceilings keep it a boss-sized fight rather
 * than an impossible one. A species with no grudge scales by nothing at all.
 */
export function rivalGrudge(state: RivalState | null | undefined, species: string): { hp: number; attack: number } {
  if (!state || state.species !== species || state.wins <= 0) return { hp: 1, attack: 1 };
  return {
    hp: Math.min(RIVAL_GRUDGE_HP_MAX, 1 + state.wins * RIVAL_GRUDGE_HP_PER_WIN),
    attack: Math.min(RIVAL_GRUDGE_ATTACK_MAX, 1 + state.wins * RIVAL_GRUDGE_ATTACK_PER_WIN),
  };
}

/** Deterministic flavour so the same rival keeps the same face and lines. */
export function rivalFlavour(state: RivalState, level: number): RivalDef {
  const seed = state.name.length + state.wins * 3 + state.losses * 7 + level;
  return {
    name: state.name,
    species: state.species,
    faces: state.faces,
    level,
    wins: state.wins,
    losses: state.losses,
    line: RIVAL_LINES[seed % RIVAL_LINES.length],
  };
}

/**
 * Pick the face of a new rival. The strongest species the hero has already met
 * is the one that gets the grudge, so the rival is always a monster the player
 * has actually lost to.
 */
export function pickRival(metMonsters: string[], fallback: string): { name: string; species: string; faces: string } {
  const species = metMonsters[metMonsters.length - 1] ?? fallback;
  const name = RIVAL_NAMES[(species.length + metMonsters.length) % RIVAL_NAMES.length];
  return { name, species, faces: species };
}

/** A fresh rival, or null when a save has no rival yet. */
export function rivalOf(save: CharacterSave): RivalDef | null {
  const state = save.rival;
  if (!state) return null;
  return rivalFlavour(state, 1 + Math.floor(state.wins * 1.5));
}
