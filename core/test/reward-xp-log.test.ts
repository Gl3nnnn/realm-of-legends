import { describe, expect, it } from "vitest";
import { GameSession, QUESTS, achievementReward, createCharacter } from "../src/index.js";
import type { SimEvent } from "../src/types.js";
import { turnInQuest } from "../src/sim/quests.js";

/**
 * The log line that follows a reward has to quote the experience the purse really
 * gains. `gainXp` raises the base figure by the village Archive and a Blood Moon,
 * so printing `rewards.xp` tells the player they earned less than they did - and
 * the same mistake is easy to make once per reward screen.
 */

/** A hero whose Archive raises every experience gain, and a clean event stream. */
function boot(): GameSession {
  const session = new GameSession(createCharacter("Probe", "warrior"));
  session.save.village.archive = 5;
  return session;
}

/** Every log line this session has emitted since the last drain. */
function logs(session: GameSession): string[] {
  return session
    .drainEvents()
    .filter((event: SimEvent): event is Extract<SimEvent, { type: "log" }> => event.type === "log")
    .map((event) => event.text);
}

/** The Archive bonus is worth having, or these tests would pass on a zero bonus. */
const QUEST = Object.values(QUESTS).find((quest) => quest.rewards.xp > 0 && !quest.choose);
if (!QUEST) throw new Error("no plain quest pays experience");

describe("a reward log names the experience that actually lands", () => {
  it("raises the archive bonus above zero, so the comparison is real", () => {
    const session = boot();
    expect(session.villageEffects.xpPct).toBeGreaterThan(0);
    expect(session.payoutXp(100)).toBeGreaterThan(100);
  });

  it("quotes the raised figure on a quest turn-in", () => {
    const session = boot();
    session.save.quests = [];
    expect(session.acceptQuest(QUEST.id)).toBe(true);
    const state = session.save.quests.find((entry) => entry.id === QUEST.id);
    if (!state) throw new Error("quest was not accepted");
    state.completed = true;
    logs(session);

    const xpBefore = session.save.xp;
    const levelBefore = session.save.level;
    expect(turnInQuest(session, QUEST.id)).toBe(true);

    // What the purse and bar gained, measured rather than assumed. A level-up spends
    // experience on the next level, so only compare the bar when no level was gained.
    const credited = session.save.level === levelBefore ? session.save.xp - xpBefore : null;
    const line = logs(session).find((text) => text.startsWith("Turned in"));
    expect(line).toBeDefined();

    const quoted = Number(/and (\d+) XP/.exec(line ?? "")?.[1] ?? Number.NaN);
    expect(quoted).toBe(session.payoutXp(QUEST.rewards.xp));
    expect(quoted).toBeGreaterThan(QUEST.rewards.xp);
    if (credited !== null) expect(quoted).toBe(credited);
  });

  it("quotes the raised figure on an achievement claim", () => {
    const session = boot();
    const id = "first_blood";
    if (!session.save.achievements.includes(id)) session.save.achievements.push(id);
    session.save.achievementClaims = [];
    logs(session);

    expect(session.claimAchievement(id)).toBe(true);

    const line = logs(session).find((text) => text.startsWith("Collected the reward"));
    expect(line).toBeDefined();
    const baseXp = achievementReward(id).xp;
    const quoted = Number(/, (\d+) xp/.exec(line ?? "")?.[1] ?? Number.NaN);
    expect(baseXp).toBeGreaterThan(0);
    // The quoted figure is the raised one, and raising it again must change it - so
    // this pins the log to `payoutXp` rather than to a value that happens to pass.
    expect(quoted).toBe(session.payoutXp(baseXp));
    expect(quoted).toBeGreaterThan(baseXp);
  });

  it("keeps the plain figure when the village gives no bonus", () => {
    const session = new GameSession(createCharacter("Plain", "warrior"));
    session.save.quests = [];
    expect(session.acceptQuest(QUEST.id)).toBe(true);
    const state = session.save.quests.find((entry) => entry.id === QUEST.id);
    if (!state) throw new Error("quest was not accepted");
    state.completed = true;
    logs(session);

    expect(turnInQuest(session, QUEST.id)).toBe(true);
    const line = logs(session).find((text) => text.startsWith("Turned in"));
    const quoted = Number(/and (\d+) XP/.exec(line ?? "")?.[1] ?? Number.NaN);
    expect(quoted).toBe(QUEST.rewards.xp);
  });
});
