import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { dayKey, previousDayKey } from "../src/data/season";

// The daily card must never show a dead streak next to a day-1 claim button:
// a missed day breaks the streak, so the displayed streak falls to zero until
// today is claimed, then grows again. A live streak (claimed yesterday, or
// already claimed today) keeps its count.

function session(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

function twoDaysAgo(): string {
  return previousDayKey(previousDayKey(dayKey()));
}

describe("daily streak display", () => {
  it("a missed day shows no living streak and restarts at day 1", () => {
    const s = session();
    s.save.dailyClaimedOn = twoDaysAgo();
    s.save.dailyStreak = 5;
    const status = s.dailyStatus;
    expect(status.available).toBe(true);
    expect(status.streak).toBe(0);
    expect(status.nextStreak).toBe(1);
    expect(status.reward.gold).toBe(40);
  });

  it("a hero who never claimed shows no living streak", () => {
    const s = session();
    expect(s.dailyStatus.streak).toBe(0);
    expect(s.dailyStatus.nextStreak).toBe(1);
  });

  it("claiming yesterday keeps the streak alive", () => {
    const s = session();
    s.save.dailyClaimedOn = previousDayKey(dayKey());
    s.save.dailyStreak = 3;
    const status = s.dailyStatus;
    expect(status.streak).toBe(3);
    expect(status.nextStreak).toBe(4);
  });

  it("already claimed today keeps the count", () => {
    const s = session();
    s.save.dailyClaimedOn = dayKey();
    s.save.dailyStreak = 4;
    const status = s.dailyStatus;
    expect(status.available).toBe(false);
    expect(status.streak).toBe(4);
  });
});
