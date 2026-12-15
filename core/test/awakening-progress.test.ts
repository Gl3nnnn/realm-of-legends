import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { LEVEL_CAP } from "../src/constants";
import { AWAKENING_COSTS, AWAKENING_MAX } from "../src/data/awakening";

function cappedSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.level = LEVEL_CAP;
  return new GameSession(save);
}

describe("awakening progress at the cap", () => {
  it("reports the full rank cost, not just what is still missing", () => {
    const session = cappedSession();
    session.save.awakening = 0;
    session.save.xp = 10_000;
    const info = session.awakeningInfo;
    // Halfway to rank 1 (cost 20,000): still-needed is 10,000, the bar's
    // denominator must be the whole 20,000 or it reads 100% done.
    expect(info.atCap).toBe(true);
    expect(info.xpToNext).toBe(10_000);
    expect(info.xpCost).toBe(AWAKENING_COSTS[0]);
    expect(info.xpCost).toBe(20_000);
    expect(session.save.xp / info.xpCost).toBeCloseTo(0.5);
  });

  it("keeps the denominator steady as overflow grows", () => {
    const session = cappedSession();
    session.save.awakening = 2;
    session.save.xp = 33_000;
    const info = session.awakeningInfo;
    expect(info.xpToNext).toBe(1_000);
    expect(info.xpCost).toBe(AWAKENING_COSTS[2]);
    expect(Math.min(100, (session.save.xp / info.xpCost) * 100)).toBeCloseTo(97.06, 1);
  });

  it("reports no cost once the ladder is finished", () => {
    const session = cappedSession();
    session.save.awakening = AWAKENING_MAX;
    session.save.xp = 0;
    const info = session.awakeningInfo;
    expect(info.xpCost).toBe(0);
    expect(info.xpToNext).toBe(0);
  });

  it("reports no awakening cost before the cap", () => {
    const session = new GameSession(createCharacter("Tester", "warrior"));
    const info = session.awakeningInfo;
    expect(info.atCap).toBe(false);
    expect(info.xpCost).toBe(0);
  });
});
