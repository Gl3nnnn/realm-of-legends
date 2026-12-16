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
