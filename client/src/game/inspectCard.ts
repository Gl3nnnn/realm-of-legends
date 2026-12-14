/**
 * The card you get for resting the pointer on a monster: what it is, how much
 * fight is left in it, and — for an elite — what its affix actually does.
 *
 * The affixes were always real rules in the fight code (a volatile elite bursts
 * when it dies, an armored one shrugs off a third of your damage) but the game
 * never said so anywhere. A player only learned them by dying to them.
 */

import Phaser from "phaser";
import type { EliteAffix } from "@realm/core";

export interface InspectInfo {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  elite?: EliteAffix;
  boss?: boolean;
  enraged?: boolean;
  /** The element this species cannot stand, and why. */
  weakness?: { type: string; bonus: number; note: string };
  /** Where the card should point, in screen pixels. */
  x: number;
  y: number;
}

/** One plain line per affix, saying what the rule does to the player. */
export const AFFIX_NOTES: Record<EliteAffix, { label: string; note: string; color: string }> = {
  swift: {
    label: "Swift",
    note: "Moves 30% faster, so it closes the gap and keeps pace with a runner.",
    color: "#ffe27a",
  },
  armored: {
    label: "Armored",
    note: "Soaks 35% of every hit you land. Heavy blows beat a fast flurry.",
    color: "#9ecbff",
  },
  venomous: {
    label: "Venomous",
    note: "Every swing leaves poison still biting after you back off.",
    color: "#9fe8a0",
  },
  volatile: {
    label: "Volatile",
    note: "Bursts when it dies. Finish it from range, not at arm's length.",
    color: "#ff9a6a",
  },
};

/** The element colours, so the weakness line reads like the damage it answers to. */
const ELEMENT_COLOR: Record<string, string> = {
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

const CARD_W = 226;
const PAD = 9;

export class InspectCard {
  private readonly container: Phaser.GameObjects.Container;
  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly metaText: Phaser.GameObjects.Text;
  private readonly weakText: Phaser.GameObjects.Text;
  private readonly noteText: Phaser.GameObjects.Text;
  private lastKey = "";
  private height = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.plate = scene.add.graphics();
    this.nameText = scene.add.text(0, 0, "", {
      fontSize: "13px",
      color: "#fff4d8",
      fontStyle: "bold",
    });
    this.metaText = scene.add.text(0, 0, "", { fontSize: "11px", color: "#b9ab8a" });
    this.weakText = scene.add.text(0, 0, "", {
      fontSize: "11px",
      color: "#ff9a5c",
      wordWrap: { width: CARD_W - PAD * 2 },
      lineSpacing: 2,
    });
    this.noteText = scene.add.text(0, 0, "", {
      fontSize: "11px",
      color: "#cfc4a8",
      wordWrap: { width: CARD_W - PAD * 2 },
      lineSpacing: 2,
    });
    this.container = scene.add
      .container(0, 0, [this.plate, this.nameText, this.metaText, this.weakText, this.noteText])
      .setScrollFactor(0)
      .setDepth(9700)
      .setVisible(false);
  }

  destroy(): void {
    this.container.destroy(true);
  }

  show(info: InspectInfo): void {
    const affix = info.elite ? AFFIX_NOTES[info.elite] : undefined;
    const key = `${info.name}|${info.elite ?? ""}|${info.boss ? 1 : 0}|${info.enraged ? 1 : 0}|${info.weakness?.type ?? ""}`;

    if (key !== this.lastKey) {
      this.lastKey = key;
      this.write(info, affix ? affix.note : "", affix?.label, affix?.color);
      this.height = this.layout();
    }

    const cam = this.scene.cameras.main;
    const left = Phaser.Math.Clamp(info.x - CARD_W / 2, 6, Math.max(6, cam.width - CARD_W - 6));
    const top = Phaser.Math.Clamp(info.y - this.height - 22, 6, Math.max(6, cam.height - this.height - 6));
    this.container.setPosition(left, top).setVisible(true);
  }

  hide(): void {
    this.container.setVisible(false);
  }

  private write(info: InspectInfo, note: string, label?: string, color?: string): void {
    const meta = [
      `Level ${info.level}`,
      `${Math.max(0, Math.ceil(info.hp))} / ${Math.ceil(info.maxHp)} HP`,
    ];
    if (info.boss) meta.push("Boss");
    if (info.enraged) meta.push("Enraged");

    this.nameText.setText(label ? `${info.name} · ${label}` : info.name);
    this.nameText.setColor(color ?? "#fff4d8");
    this.metaText.setText(meta.join("  ·  "));

    const weak = info.weakness && info.weakness.bonus > 0 ? info.weakness : undefined;
    this.weakText.setText(
      weak
        ? `Weak to ${weak.type} (+${Math.round(weak.bonus * 100)}%): ${weak.note}`
        : "",
    );
    this.weakText.setColor(ELEMENT_COLOR[weak?.type ?? ""] ?? "#cfc4a8");
    this.weakText.setVisible(Boolean(weak));

    this.noteText.setText(note);
    this.noteText.setVisible(note.length > 0);
  }

  private layout(): number {
    this.nameText.setPosition(PAD, PAD);
    const metaY = PAD + this.nameText.height + 2;
    this.metaText.setPosition(PAD, metaY);
    const weakY = metaY + this.metaText.height + (this.weakText.visible ? 5 : 0);
    this.weakText.setPosition(PAD, weakY);
    const noteBase = this.weakText.visible ? weakY + this.weakText.height : metaY + this.metaText.height;
    const noteY = noteBase + (this.noteText.visible ? 5 : 0);
    this.noteText.setPosition(PAD, noteY);

    const bottom = this.noteText.visible ? noteY + this.noteText.height : noteBase;
    const height = bottom + PAD;

    this.plate.clear();
    this.plate.fillStyle(0x120e0a, 0.9);
    this.plate.fillRoundedRect(0, 0, CARD_W, height, 6);
    this.plate.lineStyle(1, 0xb98f3c, 0.75);
    this.plate.strokeRoundedRect(0.5, 0.5, CARD_W - 1, height - 1, 6);
    return height;
  }
}
