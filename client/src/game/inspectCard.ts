/**
 * The card you get for resting the pointer on a monster: what it is, how much
 * fight is left in it, and — for an elite — what its affix actually does.
 *
 * The words live in inspectText.ts and the affix table in inspectInfo.ts, so what
 * the card says can be checked without a browser.
 */

import Phaser from "phaser";
import { AFFIX_NOTES } from "./inspectInfo";
import type { InspectInfo } from "./inspectInfo";
import { inspectText } from "./inspectText";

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
  private lastLayoutKey = "";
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
    const text = inspectText(info);

    // The numbers follow the fight, the box only follows the lines it prints. A body
    // you have been hammering since the pointer landed now counts down on the card.
    if (text.contentKey !== this.lastKey) {
      this.lastKey = text.contentKey;
      this.nameText.setText(text.name);
      this.nameText.setColor(text.affixColor);
      this.metaText.setText(text.meta);
      this.weakText.setText(text.weak);
      this.weakText.setColor(text.weakColor);
      this.weakText.setVisible(text.weak.length > 0);
      this.noteText.setText(text.note);
      this.noteText.setVisible(text.note.length > 0);
    }
    if (text.layoutKey !== this.lastLayoutKey) {
      this.lastLayoutKey = text.layoutKey;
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

/** Re-exported so existing callers keep importing one module. */
export { AFFIX_NOTES };
export type { InspectInfo };
