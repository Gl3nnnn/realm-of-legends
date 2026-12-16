import { describe, expect, it } from "vitest";
import { createCharacter, GameSession } from "../src/index";

const IDLE = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };
const QUEST = "trail_of_ash";

function boot(heroName = "Sig", level = 6): GameSession {
  const session = new GameSession(createCharacter(heroName, "warrior"));
  session.save.level = level;
  return session;
}

describe("the quest marker signature", () => {
  it("holds still while nothing about quests changes", () => {
    const session = boot();
    const first = session.questMarkSignature;
    session.step(0.1, IDLE);
    session.step(0.1, IDLE);
    expect(session.questMarkSignature).toBe(first);
  });

  it("moves when a quest is taken on", () => {
    const session = boot();
    const before = session.questMarkSignature;
    expect(session.acceptQuest(QUEST), "a level 6 hero should be offered this job").toBe(true);
    expect(session.questMarkSignature).not.toBe(before);
  });

  it("moves when a quest's progress moves", () => {
    const session = boot();
    session.acceptQuest(QUEST);
    const before = session.questMarkSignature;
    const state = session.save.quests.find((quest) => quest.id === QUEST);
    expect(state).toBeDefined();
    state!.progress = state!.progress.map((value) => value + 1);
    expect(session.questMarkSignature).not.toBe(before);
  });

  it("moves when the hero levels up", () => {
    const session = boot();
    const before = session.questMarkSignature;
    session.save.level += 1;
    expect(session.questMarkSignature).not.toBe(before);
  });

  it("moves when a quest is handed in", () => {
    const session = boot();
    session.acceptQuest(QUEST);
    const state = session.save.quests.find((quest) => quest.id === QUEST)!;
    const before = session.questMarkSignature;
    state.completed = true;
    state.completions = 1;
    expect(session.questMarkSignature).not.toBe(before);
    expect(session.questMarkSignature).toContain(`${QUEST}:1:1`);
  });
});
