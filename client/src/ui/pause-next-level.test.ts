import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, deriveStats } from "@realm/core";
import { pausePanelHtml } from "./screens";

/**
 * The "Next level: +N health, +N attack" line printed under the pause stats.
 * It lives in `<div class="small pause-next">...</div>`.
 */
function nextLevelLine(html: string): string {
  const row = html.match(/class="small pause-next">([^<]*)</);
  expect(row, "the pause screen should print a next-level line").toBeTruthy();
  return row![1]!;
}

/** A warrior with a talent spent, so the real stats sit above bare level-and-gear figures. */
function talentedHero(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.level = 12;
  save.talents = ["warrior:1:1"];
  return new GameSession(save);
}

describe("the pause screen next-level line", () => {
  it("still promises a gain to a hero whose talents lifted their real stats", () => {
    const session = talentedHero();
    // The bug: the screen compared the raw next level against the hero's real stats.
    // A talent lifts attack above the raw figure, so `next.attack > stats.attack` was
    // false and the whole line collapsed to "Every skill is already yours."
    const line = nextLevelLine(pausePanelHtml(session));
    expect(line).not.toBe("Every skill is already yours.");
    expect(line).toMatch(/^Next level: /);
  });

  it("quotes the gain a level actually brings, not the gap to the real stats", () => {
    const session = talentedHero();
    const save = session.save;
    const classDef = session.classInfo;

    // Both sides of the comparison must be the same kind of reading.
    const rawNow = deriveStats(classDef, save.level, save.equipment);
    const rawNext = deriveStats(classDef, save.level + 1, save.equipment);
    const owedHealth = rawNext.maxHp - rawNow.maxHp;
    const owedAttack = Math.round((rawNext.attack - rawNow.attack) * 10) / 10;

    expect(owedHealth).toBeGreaterThan(0);
    expect(owedAttack).toBeGreaterThan(0);

    const line = nextLevelLine(pausePanelHtml(session));
    expect(line).toContain(`+${owedHealth} health`);
    expect(line).toContain(`+${owedAttack} attack`);
  });

  it("does not let an Awakening rank change the size of the level's own gain", () => {
    const plain = nextLevelLine(pausePanelHtml(talentedHero()));

    // Awakening ranks lift real stats but never touch the raw derivation, so the
    // promised health and attack must read exactly the same with a rank in hand.
    const awakened = talentedHero();
    awakened.save.awakening = 6;
    expect(nextLevelLine(pausePanelHtml(awakened))).toBe(plain);
  });
});
