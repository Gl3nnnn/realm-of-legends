import Phaser from "phaser";
import type { DamageType } from "@realm/core";
import { loadPreferences } from "../ui/preferences";
import { bloomFx, debrisFx, groundWaveFx } from "./skillVisuals";

const ADD = Phaser.BlendModes.ADD;

/** How much decoration the current settings allow. */
function limits(): { motion: boolean; count: number } {
  const preferences = loadPreferences();
  if (preferences.reducedMotion) return { motion: false, count: 0 };
  return { motion: true, count: preferences.performanceMode ? 4 : 9 };
}

/** A fan of thin bright lines leaving the caster, aimed down the cast line. */
function shardFan(
  scene: Phaser.Scene,
  x: number,
  y: number,
  angle: number,
  spread: number,
  length: number,
  color: number,
  accent: number,
  duration: number,
  depth: number,
): void {
  const g = scene.add.graphics().setPosition(x, y).setDepth(depth).setBlendMode(ADD);
  for (let i = 0; i < 7; i += 1) {
    const at = angle + (i / 6 - 0.5) * spread;
    const reach = length * (0.65 + (i % 3) * 0.16);
    g.lineStyle(i === 3 ? 3 : 1.5, i % 2 === 0 ? accent : color, 0.85);
    g.lineBetween(Math.cos(at) * 8, Math.sin(at) * 8, Math.cos(at) * reach, Math.sin(at) * reach);
  }
  scene.tweens.add({
    targets: g,
    scaleX: 1.25,
    scaleY: 1.25,
    alpha: 0,
    duration: Math.max(200, duration * 0.8),
    ease: "Cubic.easeOut",
    onComplete: () => g.destroy(),
  });
}

/** Embers lifted off the floor and drifting up, the signature of anything burning. */
function embers(scene: Phaser.Scene, x: number, y: number, count: number, color: number, duration: number): void {
  for (let i = 0; i < count; i += 1) {
    const ox = (Math.random() * 2 - 1) * 22;
    const oy = (Math.random() * 2 - 1) * 9;
    const dot = scene.add.circle(x + ox, y + oy, 1.6 + Math.random() * 1.8, i % 3 === 0 ? 0xfff0d0 : color, 0.9).setDepth(y + 5).setBlendMode(ADD);
    scene.tweens.add({
      targets: dot,
      y: dot.y - 18 - Math.random() * 26,
      x: dot.x + ox * 0.5,
      alpha: 0,
      delay: i * 24,
      duration: Math.max(280, duration * 1.1),
      ease: "Sine.easeOut",
      onComplete: () => dot.destroy(),
    });
  }
}

/**
 * The element a skill is made of, drawn on top of whatever shape the skill already has.
 * A fireball and an ice shard were told apart by colour alone; now each element brings
 * its own physical behaviour - heat that rises, cold that snaps, light that falls.
 */
export function elementCastFx(
  scene: Phaser.Scene,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  color: number,
  accent: number,
  element: DamageType,
  scale: number,
  duration: number,
): void {
  const allowed = limits();
  const angle = Math.atan2(targetY - y, targetX - x);
  const size = Math.max(1, scale);
  // Every element lights the caster for a moment, so the cast starts from the body.
  bloomFx(scene, x, y - 4, color, 34 * size + 14, 0.2, Math.max(200, duration * 0.7), y + 4, 1.4);
  if (!allowed.motion) return;

  switch (element) {
    case "fire": {
      embers(scene, targetX, targetY, allowed.count, color, duration);
      shardFan(scene, x, y, angle, 0.7, 30 * size, 0xfff0d0, color, duration, y + 6);
      // A heat haze that swells where the skill landed.
      const haze = scene.add.circle(targetX, targetY - 6, 12 * size, color, 0.16).setDepth(targetY + 5).setBlendMode(ADD);
      scene.tweens.add({
        targets: haze,
        scale: 2.2,
        alpha: 0,
        duration: Math.max(300, duration),
        ease: "Sine.easeOut",
        onComplete: () => haze.destroy(),
      });
      break;
    }
    case "ice": {
      // Cold snaps: hard straight shards that grow out of the landing point.
      for (let i = 0; i < Math.min(6, allowed.count); i += 1) {
        const at = (Math.PI / 3) * i + 0.3;
        const spike = scene.add
          .triangle(
            targetX + Math.cos(at) * 12 * size,
            targetY + Math.sin(at) * 7 * size,
            0,
            5,
            4,
            0,
            -4,
            5,
            i % 2 === 0 ? accent : color,
            0.9,
          )
          .setDepth(targetY + 3)
          .setScale(0.2)
          .setBlendMode(ADD);
        scene.tweens.add({
          targets: spike,
          scaleX: 1,
          scaleY: 1,
          duration: 180,
          delay: i * 26,
          ease: "Back.easeOut",
        });
        scene.tweens.add({
          targets: spike,
          alpha: 0,
          delay: Math.max(220, duration),
          duration: 260,
          onComplete: () => spike.destroy(),
        });
      }
      shardFan(scene, x, y, angle, 0.5, 32 * size, accent, 0xffffff, duration, y + 6);
      break;
    }
    case "arcane": {
      // Revolving diamonds, the mark of magic that has no element of its own.
      const ring = scene.add.graphics().setPosition(x, y).setDepth(y + 7).setBlendMode(ADD);
      const reach = 22 * size;
      for (let i = 0; i < 5; i += 1) {
        const at = (Math.PI * 2 * i) / 5;
        const cx = Math.cos(at) * reach;
        const cy = Math.sin(at) * reach * 0.6;
        ring.lineStyle(2, i % 2 === 0 ? color : accent, 0.9);
        ring.lineBetween(cx, cy - 5, cx + 5, cy);
        ring.lineBetween(cx + 5, cy, cx, cy + 5);
        ring.lineBetween(cx, cy + 5, cx - 5, cy);
        ring.lineBetween(cx - 5, cy, cx, cy - 5);
      }
      scene.tweens.add({
        targets: ring,
        angle: 120,
        scaleX: 1.3,
        scaleY: 1.3,
        alpha: 0,
        duration: Math.max(260, duration),
        ease: "Cubic.easeOut",
        onComplete: () => ring.destroy(),
      });
      break;
    }
    case "holy": {
      // Light falls: straight rays from above onto the landing spot.
      const rays = scene.add.graphics().setDepth(targetY + 6).setBlendMode(ADD);
      for (let i = 0; i < Math.min(5, allowed.count); i += 1) {
        const off = (i - 2) * 9 * size;
        rays.lineStyle(i % 2 === 0 ? 0xffffff : color, 0.55);
        rays.lineBetween(targetX + off, targetY - 52 * size, targetX + off * 1.4, targetY - 4);
      }
      scene.tweens.add({
        targets: rays,
        scaleX: 1.35,
        alpha: 0,
        duration: Math.max(280, duration),
        ease: "Cubic.easeOut",
        onComplete: () => rays.destroy(),
      });
      bloomFx(scene, targetX, targetY - 16 * size, color, 46 * size + 20, 0.3, Math.max(260, duration), targetY + 4, 1.6);
      break;
    }
    case "shadow": {
      // Tendrils curling up from the floor and reaching toward the target.
      for (let i = 0; i < Math.min(5, allowed.count); i += 1) {
        const from = x + (Math.random() * 2 - 1) * 18;
        const tendril = scene.add.circle(from, y + 4, 3 + Math.random() * 3, color, 0.35).setDepth(y + 3).setBlendMode(ADD);
        scene.tweens.add({
          targets: tendril,
          x: targetX + (Math.random() * 2 - 1) * 10,
          y: targetY - 6,
          scale: 0.4,
          alpha: 0,
          delay: i * 34,
          duration: Math.max(260, duration),
          ease: "Sine.easeIn",
          onComplete: () => tendril.destroy(),
        });
      }
      break;
    }
    case "nature": {
      // Leaves spiralling outward, then settling on the ground.
      for (let i = 0; i < Math.min(6, allowed.count); i += 1) {
        const at = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const leaf = scene.add
          .ellipse(x, y, 5, 2.6, i % 2 === 0 ? accent : color, 0.85)
          .setDepth(y + 6)
          .setAngle(Math.random() * 360)
          .setBlendMode(ADD);
        scene.tweens.add({
          targets: leaf,
          x: x + Math.cos(at) * 34 * size,
          y: y + Math.sin(at) * 20 * size - 10,
          angle: leaf.angle + 200,
          alpha: 0,
          duration: Math.max(300, duration * 1.1),
          ease: "Sine.easeOut",
          onComplete: () => leaf.destroy(),
        });
      }
      break;
    }
    case "poison": {
      // Bubbles that swell and pop where the skill lands.
      for (let i = 0; i < Math.min(5, allowed.count); i += 1) {
        const bx = targetX + (Math.random() * 2 - 1) * 16 * size;
        const by = targetY + (Math.random() * 2 - 1) * 8 * size;
        const bubble = scene.add.circle(bx, by, 2.5, color, 0.5).setDepth(targetY + 3).setBlendMode(ADD);
        scene.tweens.add({
          targets: bubble,
          scale: 2.1,
          alpha: 0,
          delay: i * 70,
          duration: Math.max(320, duration),
          ease: "Sine.easeOut",
          onComplete: () => bubble.destroy(),
        });
      }
      break;
    }
    default: {
      // Steel: hard bright sparks skipping along the floor away from the blow.
      debrisFx(scene, targetX, targetY, color, 0xffffff, Math.round(4 * size) + 2, 0.9 * size, targetY + 8, Math.max(320, duration));
      groundWaveFx(scene, targetX, targetY, accent, 20 * size, 1, Math.max(240, duration * 0.8));
      break;
    }
  }

  // The floor under any element keeps a brief coloured pool, so the ground is lit
  // rather than merely painted - the same trick the big shapes already rely on.
  bloomFx(scene, targetX, targetY, color, 30 * size + 16, 0.16, Math.max(220, duration), targetY + 2, 1.5);
}
