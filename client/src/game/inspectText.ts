/**
 * The words on the hover card, kept apart from the Phaser drawing so they can be
 * checked without a browser.
 *
 * The card is only rewritten when its key changes, because writing text every frame
 * is waste. That cache is why the key has to hold every number the card prints: the
 * health on the card used to be left out, so a body you had been hitting since the
 * pointer landed still read full.
 */

import { AFFIX_NOTES, type InspectInfo } from "./inspectInfo";

export interface InspectText {
  /** Everything the card prints, in the order it prints it. */
  name: string;
  meta: string;
  weak: string;
  weakColor: string;
  note: string;
  /** Label beside the name, for an elite. */
  affixLabel: string;
  /** Colour for the name, for an elite. */
  affixColor: string;
  /** Rewrite the card only when this changes. Health is in here on purpose. */
  contentKey: string;
  /** Re-measure the card only when this changes: it counts the lines that print. */
  layoutKey: string;
}

/** The element colours, so the weakness line reads like the damage it answers to. */
export const ELEMENT_COLOR: Record<string, string> = {
  fire: "#ff9a5c",
  ice: "#8fd4ff",
  shadow: "#b48cff",
  holy: "#ffe9a8",
  arcane: "#9bb8ff",
  nature: "#9fe8a0",
  poison: "#b9e86a",
  wind: "#a8ecd8",
  physical: "#cfc4a8",
  steel: "#cfd6e0",
  lightning: "#ffe27a",
};

/** The card's text for one creature, and the keys that decide when to redraw it. */
export function inspectText(info: InspectInfo): InspectText {
  const affix = info.elite ? AFFIX_NOTES[info.elite] : undefined;

  const meta = [
    `Level ${info.level}`,
    `${Math.max(0, Math.ceil(info.hp))} / ${Math.ceil(info.maxHp)} HP`,
  ];
  if (info.boss) meta.push("Boss");
  if (info.enraged) meta.push("Enraged");

  const weak = info.weakness && info.weakness.bonus > 0 ? info.weakness : undefined;
  const weakLine = weak
    ? `Weak to ${weak.type} (+${Math.round(weak.bonus * 100)}%): ${weak.note}`
    : "";
  const note = affix ? affix.note : "";

  return {
    name: affix ? `${info.name} \u00b7 ${affix.label}` : info.name,
    meta: meta.join("  \u00b7  "),
    weak: weakLine,
    weakColor: ELEMENT_COLOR[weak?.type ?? ""] ?? "#cfc4a8",
    note,
    affixLabel: affix?.label ?? "",
    affixColor: affix?.color ?? "#fff4d8",
    // Ceil, so a bar that has lost a sliver of its last point still agrees with the card.
    contentKey: [
      info.name,
      info.elite ?? "",
      info.boss ? 1 : 0,
      info.enraged ? 1 : 0,
      info.weakness?.type ?? "",
      Math.max(0, Math.ceil(info.hp)),
      Math.ceil(info.maxHp),
    ].join("|"),
    layoutKey: [affix ? 1 : 0, weak ? 1 : 0, note ? 1 : 0].join("|"),
  };
}
