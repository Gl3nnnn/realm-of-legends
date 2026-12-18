import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index.js";
import { QUEST_LIST } from "../../../core/src/data/quests.js";
import { questsPanelHtml } from "./screens.js";

/**
 * The Archive raises every reward's experience, and so does a Blood Moon. Each screen that
 * prints an XP reward must quote the figure the claim really credits, so the promise and the
 * payment come from one rule.
 */

function boot(archiveLevel = 0): GameSession {
  const save = createCharacter("Probe", "warrior");
  save.zone = "village";
  const session = new GameSession(save);
  session.save.village.archive = archiveLevel;
  return session;
}

/** Every Work board row as `name → the XP figure it printed`. */
function boardXp(html: string): Map<string, number> {
  const rows = new Map<string, number>();
  for (const block of html.split("board-row").slice(1)) {
    const name = /<strong>([^<]+)<\/strong>/.exec(block)?.[1];
    const xp = /board-reward">([\d,]+) XP/.exec(block)?.[1];
    if (name && xp) rows.set(name, Number(xp.replace(/,/g, "")));
  }
  return rows;
}

/** Unescape the entities the panel writes into quest names. */
function plain(name: string): string {
  return name.replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

describe("reward XP parity", () => {
  it("reads a raised XP figure once the Archive is built", () => {
    expect(boot(5).payoutXp(100)).toBe(120);
  });

  it("credits exactly what payoutXp quotes", () => {
    const session = boot(5);
    const before = session.save.xp;
    session.gainXp(100);
    expect(session.save.level).toBe(1);
    expect(session.save.xp - before).toBe(session.payoutXp(100));
  });

  it("leaves a plain hero's experience untouched", () => {
    const session = boot(0);
    expect(session.payoutXp(100)).toBe(100);
    const before = session.save.xp;
    session.gainXp(100);
    expect(session.save.xp - before).toBe(100);
  });

  it("prints the credited XP on every Work board row", () => {
    const session = boot(5);
    const rows = boardXp(questsPanelHtml(session));
    expect(rows.size).toBeGreaterThan(0);

    let compared = 0;
    let raised = 0;
    for (const quest of QUEST_LIST) {
      const printed = rows.get(plain(quest.name));
      if (printed === undefined) continue;
      expect(`${quest.name}: ${printed}`).toBe(`${quest.name}: ${session.payoutXp(quest.rewards.xp)}`);
      compared += 1;
      if (quest.rewards.xp > 0 && session.payoutXp(quest.rewards.xp) > quest.rewards.xp) raised += 1;
    }

    // A board that listed nothing would pass vacuously, so insist on real comparisons.
    expect(compared).toBeGreaterThan(0);
    // And at least one row must show a raised figure, or the test could not see the bug.
    expect(raised).toBeGreaterThan(0);
  });

  it("prints a raised figure rather than the base on a known row", () => {
    const session = boot(5);
    const rows = boardXp(questsPanelHtml(session));
    const slime = QUEST_LIST.find((quest) => quest.name === "Slime Trouble");
    expect(slime).toBeTruthy();
    expect(slime!.rewards.xp).toBe(150);
    expect(rows.get("Slime Trouble")).toBe(180);
  });
});
