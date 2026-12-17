import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index.js";
import { acceptQuest, pickQuestReward, turnInQuest } from "../src/sim/quests.js";

/**
 * The Forest Keeper's Gift is the one quest that makes the player pick a gift
 * before it is really over. Handing it in and then picking are two halves of a
 * single quest, so the tally must move once - at the pick, the moment the quest
 * is actually finished - while the gift itself is still paid in full.
 */

const QUEST = "forest_keeper_gift";

function boot(): GameSession {
  const session = new GameSession(createCharacter("Probe", "warrior"));
  session.save.quests = [];
  expect(acceptQuest(session, QUEST)).toBe(true);
  const state = session.save.quests.find((q) => q.id === QUEST);
  if (!state) throw new Error("quest was not accepted");
  // The kill objective is the only gate; mark it met so the turn-in is legal.
  state.completed = true;
  return session;
}

describe("a quest with a reward choice counts once", () => {
  it("counts the quest at the pick, not at the turn-in as well", () => {
    const session = boot();
    const state = session.save.quests.find((q) => q.id === QUEST)!;
    const questsBefore = session.save.stats.questsCompleted;

    expect(turnInQuest(session, QUEST)).toBe(true);
    expect(state.completions).toBe(0);
    expect(session.save.stats.questsCompleted).toBe(questsBefore);

    expect(pickQuestReward(session, QUEST, 0)).toBe(true);
    expect(state.completions).toBe(1);
    expect(session.save.stats.questsCompleted).toBe(questsBefore + 1);
  });

  it("fills the village quest deed once, not twice", () => {
    const session = boot();
    const deed = "village_errands";
    expect(session.save.deedProgress[deed] ?? 0).toBe(0);

    expect(turnInQuest(session, QUEST)).toBe(true);
    expect(session.save.deedProgress[deed] ?? 0).toBe(0);

    expect(pickQuestReward(session, QUEST, 0)).toBe(true);
    expect(session.save.deedProgress[deed] ?? 0).toBe(1);
  });

  it("still pays the gift in full", () => {
    const session = boot();
    const goldBefore = session.save.gold;
    const choice = { gold: 150, items: 1 };

    expect(turnInQuest(session, QUEST)).toBe(true);
    const gemsBefore = session.countItem("gemstone");
    expect(pickQuestReward(session, QUEST, 2)).toBe(true);
    expect(session.save.gold).toBe(goldBefore + choice.gold);
    expect(session.countItem("gemstone")).toBe(gemsBefore + choice.items);
  });

  it("still refuses a second pick", () => {
    const session = boot();
    expect(turnInQuest(session, QUEST)).toBe(true);
    expect(pickQuestReward(session, QUEST, 0)).toBe(true);
    const completions = session.save.quests.find((q) => q.id === QUEST)!.completions;
    expect(pickQuestReward(session, QUEST, 1)).toBe(false);
    expect(session.save.quests.find((q) => q.id === QUEST)!.completions).toBe(completions);
  });
});
