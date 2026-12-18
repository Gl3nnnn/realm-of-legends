import { describe, expect, it } from "vitest";
import { DEEDS, GameSession, createCharacter } from "../src/index";

const MAX_GOLD = 9_999_999;

function villageSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "village";
  save.hp = 100;
  return new GameSession(save);
}

/**
 * Finish a named deed by driving the counter it really reads, one short of its target first.
 * These tests are about the purse, not about which counter a deed happens to use, so they ask
 * the deed table instead of hard-coding a kind that could be retargeted later.
 */
function driveNearFinish(session: GameSession, deedId: string): void {
  const deed = DEEDS.find((entry) => entry.id === deedId);
  expect(deed, `the deed table should hold ${deedId}`).toBeDefined();
  session.save.deedProgress[deedId] = deed!.target - 1;
  session.recordDeed(deed!.kind, 1);
}

function logTexts(session: GameSession): string[] {
  return session.events
    .flatMap((event) => (event.type === "log" ? [event.text] : []));
}

describe("deed gold pays through the purse", () => {
  it("pays in full and counts what landed", () => {
    const session = villageSession();
    const goldBefore = session.save.gold;
    const earnedBefore = session.save.stats.goldEarned;
    driveNearFinish(session, "village_first_blood");
    expect(session.save.deeds).toContain("village_first_blood");
    // The deed pays 25 gold; a fresh village session has no payout bonuses.
    expect(session.save.gold).toBe(goldBefore + 25);
    expect(session.save.stats.goldEarned).toBe(earnedBefore + 25);
    expect(logTexts(session).some((text) => text.includes("+25 gold"))).toBe(true);
  });

  it("at a full purse the deed still finishes, but no gold is promised or counted", () => {
    const session = villageSession();
    session.save.gold = MAX_GOLD;
    const earnedBefore = session.save.stats.goldEarned;
    driveNearFinish(session, "village_first_blood");
    expect(session.save.deeds).toContain("village_first_blood");
    expect(session.save.journeyPoints).toBeGreaterThan(0);
    expect(session.save.gold).toBe(MAX_GOLD);
    expect(session.save.stats.goldEarned).toBe(earnedBefore);
    const deedLine = logTexts(session).find((text) => text.includes("Deed done"));
    expect(deedLine).toContain("no gold landed");
    expect(deedLine).not.toContain("+25 gold");
  });
});

describe("arena wave gold pays through the purse", () => {
  it("lands in the purse, the lifetime counter and the run recap", () => {
    const session = villageSession();
    session.arenaActive = true;
    session.arenaWaveNumber = 1;
    session.arenaAlive = 1;
    const goldBefore = session.save.gold;
    const earnedBefore = session.save.stats.goldEarned;
    (session as unknown as { onArenaKill(): void }).onArenaKill();
    const gained = session.save.gold - goldBefore;
    expect(gained).toBeGreaterThan(0);
    expect(session.save.stats.goldEarned).toBe(earnedBefore + gained);
    expect(session.runGold).toBe(gained);
    expect(logTexts(session).some((text) => text.includes(`+${gained} gold`))).toBe(true);
  });

  it("at a full purse nothing is counted and the log promises nothing", () => {
    const session = villageSession();
    session.save.gold = MAX_GOLD;
    const earnedBefore = session.save.stats.goldEarned;
    session.arenaActive = true;
    session.arenaWaveNumber = 1;
    session.arenaAlive = 1;
    (session as unknown as { onArenaKill(): void }).onArenaKill();
    expect(session.save.gold).toBe(MAX_GOLD);
    expect(session.save.stats.goldEarned).toBe(earnedBefore);
    expect(session.runGold).toBe(0);
    expect(logTexts(session).some((text) => text.includes("+0 gold"))).toBe(true);
  });
});
