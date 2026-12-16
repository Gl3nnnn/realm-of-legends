import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, migrateSave } from "@realm/core";
import { rivalSection } from "./screens";

/**
 * The journal's rival card has to read the way the fight plays.
 *
 * The card prints two things: what the record is worth *today*, and what one win
 * buys. A grudge is 12% health and 8% damage for each win over the hero, so a
 * rival with five wins fights at 1.6x health - and calling that 60% "for every
 * win" tells the player each of their five losses cost them 60%, which is not
 * what happened at the table.
 */
function cardFor(wins: number): string {
  const save = createCharacter("Probe", "warrior");
  save.rival = { name: "Nine-Scars", species: "wolf", faces: "wolf", wins, losses: 1 };
  const session = new GameSession(migrateSave(JSON.parse(JSON.stringify(save))));
  return rivalSection(session);
}

describe("the rival card's grudge line", () => {
  it("states the running total, not a per-win figure", () => {
    const html = cardFor(5);
    // Five wins at 12% health is 60% tougher in total, and five at 8% is 40% harder.
    expect(html).toContain("60% tougher");
    expect(html).toContain("40% harder");
    expect(html).not.toMatch(/harder<\/strong> for every win/);
  });

  it("says what one win is worth, and it is not the total", () => {
    const html = cardFor(5);
    expect(html).toContain("12% and 8% more for each");
    expect(html).not.toContain("60% and 40% more for each");
  });

  it("names how many wins the record holds", () => {
    expect(cardFor(5)).toContain("5 wins over you");
    // One win is written as one win, not "1 wins".
    expect(cardFor(1)).toContain("1 win over you");
    expect(cardFor(1)).not.toContain("1 wins over you");
  });

  it("matches the numbers the fight actually uses at every win count", () => {
    for (const wins of [1, 2, 5, 8]) {
      const html = cardFor(wins);
      const hp = Math.min(1.9, 1 + wins * 0.12);
      const attack = Math.min(1.5, 1 + wins * 0.08);
      expect(html).toContain(`${Math.round((hp - 1) * 100)}% tougher`);
      expect(html).toContain(`${Math.round((attack - 1) * 100)}% harder`);
    }
  });
});
