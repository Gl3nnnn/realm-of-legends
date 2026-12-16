import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "@realm/core";
import { pausePanelHtml } from "./screens";

/**
 * The three numbers the pause screen prints, read back the way a player sees them.
 * Every row is `<span class="pause-stat-label">Attack</span><span class="pause-stat-value">12.5</span>`.
 */
function pauseStats(html: string): { attack: number; defence: number; health: number } {
  const read = (label: string): number => {
    const row = html.match(new RegExp(`pause-stat-label">${label}</span><span class="pause-stat-value">([\\d.,]+)`));
    expect(row, `the pause screen should print ${label}`).toBeTruthy();
    return Number(row![1].replace(/,/g, ""));
  };
  return { attack: read("Attack"), defence: read("Defence"), health: read("Health") };
}

/** A hero wearing real gear, so the screen has something beyond bare class growth to show. */
function gearedHero(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.level = 12;
  return new GameSession(save);
}

describe("the pause screen stat block", () => {
  it("prints the hero's real attack instead of bare class growth", () => {
    const session = gearedHero();
    // The screen used to derive stats from level and gear alone, so anything earned past
    // that - talents, Awakening, relics, the village, a companion - simply did not appear.
    session.save.awakening = 6;
    expect(session.save.awakening).toBeGreaterThan(0);

    const shown = pauseStats(pausePanelHtml(session));
    expect(shown.attack).toBe(Math.round(session.stats.attack * 10) / 10);
  });

  it("carries the Awakening power bonus through to all three numbers", () => {
    const plain = gearedHero();
    const awakened = gearedHero();
    awakened.save.awakening = 10;

    const before = pauseStats(pausePanelHtml(plain));
    const after = pauseStats(pausePanelHtml(awakened));

    // Rank 10 is +56% power, so a screen reading real stats must show a real jump.
    expect(after.attack).toBeGreaterThan(before.attack);
    expect(after.defence).toBeGreaterThan(before.defence);
    expect(after.health).toBeGreaterThan(before.health);
  });

  it("matches the character sheet for the same hero", () => {
    const session = gearedHero();
    session.save.awakening = 4;
    const shown = pauseStats(pausePanelHtml(session));

    expect(shown.attack).toBe(Math.round(session.stats.attack * 10) / 10);
    expect(shown.defence).toBe(Math.round(session.stats.defense * 10) / 10);
    expect(shown.health).toBe(Math.floor(session.stats.maxHp));
  });
});
