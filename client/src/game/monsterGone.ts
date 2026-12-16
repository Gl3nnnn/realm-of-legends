/**
 * When is a monster's picture finished with?
 *
 * The scene draws each body from five maps keyed by its instance id - the sprite, its shadow,
 * its glow, its outline, its status marker - plus a flinch note and a boss-phase note. A body
 * killed for good (no respawn timer) or swept away by the core leaves the simulation but stays
 * in those maps, because nothing ever deleted them: only a scene restart frees them today.
 *
 * Three states have to be told apart, and only the last one may be freed:
 *
 * - Still in the zone: the sim holds it. Keep everything, even with the body dead, because a
 *   creature with a respawn timer comes back to the same id.
 * - Gone, but its fall is still playing: destroying the sprite mid-tween leaves the effect
 *   pointing at nothing, so the fall is allowed to finish.
 * - Gone and no fall left to play: free it.
 */
export interface MonsterGoneState {
  /** The simulation still holds this creature. */
  present: boolean;
  /** The sprite has not been destroyed yet. */
  active: boolean;
  /** Its fall tween is running. */
  falling: boolean;
  /** Current sprite opacity. */
  alpha: number;
}

/** How faint a falling body must get before it is worth destroying. */
export const GONE_ALPHA = 0.02;

export function shouldForgetMonster(state: MonsterGoneState): boolean {
  if (state.present) return false;
  const fallStillPlaying = state.active && state.falling && state.alpha > GONE_ALPHA;

  return !fallStillPlaying;
}
