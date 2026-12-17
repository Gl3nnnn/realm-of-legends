import type { StatusInstance } from "../types";

/**
 * Folds a landed status into what a creature is already carrying.
 *
 * A creature keeps one status per kind, so a second poison refreshes the first
 * rather than stacking. Two things had to be decided, and both showed up as bugs:
 *
 * - The longer timer and the stronger tick win, so a weak hit can never shorten
 *   a status a stronger one already set.
 * - The element follows whichever hit is currently doing the damage. A fireburn
 *   and an arcane burn share one kind, so without this the tick kept reading the
 *   first element that touched the creature and a flame that landed afterwards
 *   never melted a frost wraith at all.
 *
 * This lives in one place because it was written three times: combat, abilities
 * and the monster telegraphs. Only one of the three learned the element rule.
 */
/**
 * How much extra damage a marked creature takes, as a percent.
 *
 * A mark stores its own strength - Hunter's Mark paints 25%, a companion's bite 20% -
 * so the reader has to ask the status rather than assume a number. It used to assume:
 * one hard-coded fifth sat in the damage maths while three different marks all wrote
 * their own figure into a field nothing read.
 */
export function markPercent(statuses: StatusInstance[]): number {
  const mark = statuses.find((status) => status.kind === "mark");
  if (!mark) return 0;
  return Math.min(100, Math.max(0, mark.value || 0));
}

/**
 * How much a slowed creature's speed is cut, as a percent.
 *
 * Every value read here is a percent, and the data has to say so: a companion's chill
 * once wrote 0.35 meaning a third, which the reader turned into a 0.35% slowdown, so the
 * skill did nothing at all.
 */
export function slowPercent(statuses: StatusInstance[]): number {
  const slow = statuses.find((status) => status.kind === "slow");
  if (!slow) return 0;
  return Math.min(100, Math.max(0, slow.value || 0));
}

export function mergeStatus(statuses: StatusInstance[], next: StatusInstance): void {
  const existing = statuses.find((status) => status.kind === next.kind);

  if (!existing) {
    statuses.push({ ...next });
    return;
  }

  // Captured before the value moves: a tie must not take the marker, because an ability
  // pushes its dot once with the damage effect and once on its own, and a tie would let
  // the second push wash the real element away.
  const stronger = next.value > existing.value;

  existing.remaining = Math.max(existing.remaining, next.remaining);

  // A stun carries no magnitude, only its timer, so its value must stay zero.
  if (next.kind !== "stun") existing.value = Math.max(existing.value, next.value);

  if (next.element && stronger) existing.element = next.element;
}
