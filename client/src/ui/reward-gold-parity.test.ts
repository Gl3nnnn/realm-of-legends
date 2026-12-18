import { describe, expect, it } from "vitest";
import { GameSession, QUESTS, createCharacter } from "../../../core/src/index";
import { acceptQuest } from "../../../core/src/sim/quests";
import { questsPanelHtml, seasonSection } from "./screens";

/** A hero in a village with the Workshop at the given level, which raises every payout. */
function boot(workshop = 0): GameSession {
  const save = createCharacter("Delver", "warrior");
  save.gold = 500;
  save.village = { ...save.village, workshop } as typeof save.village;
  return new GameSession(save);
}

/** The number printed just before `g` or `gold` inside one block of markup. */
function printed(block: string, pattern: RegExp): number | null {
  const match = block.match(pattern);
  return match ? Number(match[1]!.replace(/,/g, "")) : null;
}

/** The Work board markup, which the journal renders inside its quests panel. */
function boardHtml(session: GameSession): string {
  return questsPanelHtml(session).split('id="journal-noticeboard"')[1] ?? "";
}

/** The gold on the Work board row for one quest, or null when that row is not shown. */
function boardGold(session: GameSession, questName: string): number | null {
  const chunks = boardHtml(session).split('<div class="board-row').slice(1);
  const row = chunks.find((entry) => entry.includes(questName));
  if (!row) return null;
  return printed(row, /(\d+) g<\/span>/);
}

/** The gold on the quests panel row for one quest, or null when that row is not shown. */
function questPanelGold(session: GameSession, questName: string): number | null {
  const chunks = questsPanelHtml(session).split('<div class="quest-row').slice(1);
  const row = chunks.find((entry) => entry.includes(questName));
  if (!row) return null;
  return printed(row, /<span class="quest-reward gold">([\d,]+) gold<\/span>/);
}

/** The gold on the daily card. */
function dailyGold(session: GameSession): number | null {
  const card = seasonSection(session).split('<div class="daily-card').slice(1)[0] ?? "";
  return printed(card, /([\d,]+) gold/);
}

/** The first quest the Work board actually lists, so the test reads a row a player can see. */
function firstListedQuest(session: GameSession): { id: string; name: string; gold: number } {
  const html = boardHtml(session);
  for (const quest of Object.values(QUESTS)) {
    if (html.includes(quest.name)) return { id: quest.id, name: quest.name, gold: quest.rewards.gold };
  }
  throw new Error("the Work board should list at least one quest");
}

describe("the reward panels promise the gold a claim really pays", () => {
  it("prints what the payout rule says when the village is untouched", () => {
    const session = boot();
    const quest = firstListedQuest(session);

    // The Work board only lists jobs not yet taken, so read it before accepting.
    const onBoard = boardGold(session, quest.name);
    expect(acceptQuest(session, quest.id), `${quest.name} should be takeable`).toBe(true);

    expect(onBoard, `Work board: ${quest.name}`).toBe(session.payoutGold(quest.gold));
    expect(questPanelGold(session, quest.name), `Quests panel: ${quest.name}`).toBe(session.payoutGold(quest.gold));
    expect(dailyGold(session), "the daily card").toBe(session.payoutGold(session.dailyStatus.reward.gold));
  });

  it("counts a rebuilt Workshop, so a row promises what the claim hands over", () => {
    const plain = boot();
    const raised = boot(5);
    const quest = firstListedQuest(plain);
    const plainBoard = boardGold(plain, quest.name);
    const raisedBoard = boardGold(raised, quest.name);
    expect(acceptQuest(plain, quest.id), "the plain hero should take the quest").toBe(true);
    expect(acceptQuest(raised, quest.id), "the raised hero should take the quest").toBe(true);

    expect(plainBoard, `Work board: ${quest.name}`).toBe(plain.payoutGold(quest.gold));
    expect(raisedBoard, `Work board: ${quest.name}`).toBe(raised.payoutGold(quest.gold));
    expect(raised.payoutGold(quest.gold), "the Workshop should raise the payout").toBeGreaterThan(
      plain.payoutGold(quest.gold),
    );

    expect(questPanelGold(raised, quest.name), "Quests panel").toBe(raised.payoutGold(quest.gold));
    expect(dailyGold(raised), "daily card").toBe(raised.payoutGold(raised.dailyStatus.reward.gold));
  });

  it("quotes the gold the daily claim actually credits", () => {
    const session = boot(5);
    const promised = dailyGold(session);
    expect(promised, "the daily card should name a figure").not.toBeNull();

    const before = session.save.gold;
    expect(session.claimDaily(), "the daily should be ready on a fresh hero").toBe(true);
    expect(session.save.gold - before, "gold credited by the claim").toBe(promised);
  });

  it("agrees with the rule across every listed quest, not just the first", () => {
    const session = boot(5);
    const html = boardHtml(session);
    let checked = 0;
    for (const quest of Object.values(QUESTS)) {
      if (!html.includes(quest.name)) continue;
      const shown = boardGold(session, quest.name);
      if (shown === null) continue;
      expect(shown, quest.name).toBe(session.payoutGold(quest.rewards.gold));
      checked += 1;
    }
    expect(checked, "the board should list several quests to compare").toBeGreaterThan(1);
  });
});
