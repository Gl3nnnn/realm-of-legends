import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { dayKey, previousDayKey } from "../src/data/season";

// One-time claims (bounties, daily, achievements, Journey stops, quest rewards,
// and chests) must never be spent for a clipped payment. At a near-full purse
// every claim refuses and waits; once gold is spent it pays in full.
const MAX_GOLD = 9_999_999;

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

function killSlimes(session: GameSession, count: number): void {
  for (const slime of session.monsters.filter((monster) => monster.defId === "slime").slice(0, count)) {
    session.hitMonster(slime, 1_000_000, false, "physical", []);
  }
}

describe("claiming rewards at a near-full purse", () => {
  it("a finished bounty waits instead of being spent for clipped gold", () => {
    const session = forestSession();
    const bounty = session.bounties[0]!;
    session.save.bounties = [{ key: bounty.key, progress: bounty.need, claimed: false }];
    session.save.gold = MAX_GOLD - 1;
    expect(session.claimBounty(bounty.key)).toBe(false);
    expect(session.save.bounties.find((entry) => entry.key === bounty.key)?.claimed).toBe(false);
    expect(session.save.bountyStreak).toBe(0);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.claimBounty(bounty.key)).toBe(true);
    expect(session.save.bounties.find((entry) => entry.key === bounty.key)?.claimed).toBe(true);
    expect(session.save.gold).toBeGreaterThan(0);
  });

  it("the daily reward waits instead of consuming the day", () => {
    const session = forestSession();
    session.save.dailyClaimedOn = previousDayKey(dayKey());
    session.save.dailyStreak = 2;
    session.save.gold = MAX_GOLD - 1;
    expect(session.claimDaily()).toBe(false);
    expect(session.save.dailyClaimedOn).toBe(previousDayKey(dayKey()));
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.claimDaily()).toBe(true);
    expect(session.save.dailyClaimedOn).toBe(dayKey());
  });

  it("an achievement reward waits instead of recording the claim", () => {
    const session = forestSession();
    session.save.achievements = ["first_blood"];
    session.save.gold = MAX_GOLD - 1;
    expect(session.claimAchievement("first_blood")).toBe(false);
    expect(session.save.achievementClaims).toEqual([]);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.claimAchievement("first_blood")).toBe(true);
    // first_blood is achievement index 0, whose prize is 120 gold.
    expect(session.save.gold).toBe(120);
  });

  it("a Journey stop waits instead of being spent for clipped gold", () => {
    const session = forestSession();
    session.save.gold = MAX_GOLD - 1;
    expect(session.claimJourney()).toBe(0);
    expect(session.save.journeyClaimed).toBe(0);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.claimJourney()).toBe(1);
    // The first stop pays 40 gold.
    expect(session.save.gold).toBe(40);
  });

  it("a finished quest waits instead of completing for clipped gold", () => {
    const session = forestSession();
    expect(session.acceptQuest("slime_trouble")).toBe(true);
    killSlimes(session, 5);
    const state = session.save.quests.find((quest) => quest.id === "slime_trouble")!;
    expect(state.completed).toBe(true);

    session.save.gold = MAX_GOLD - 1;
    expect(session.turnInQuest("slime_trouble")).toBe(false);
    expect(state.completions).toBe(0);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.turnInQuest("slime_trouble")).toBe(true);
    expect(state.completions).toBe(1);
    expect(session.save.gold).toBeGreaterThan(0);
  });

  it("a quest reward pick waits instead of recording the choice", () => {
    const session = forestSession();
    expect(session.acceptQuest("forest_keeper_gift")).toBe(true);
    killSlimes(session, 3);
    const state = session.save.quests.find((quest) => quest.id === "forest_keeper_gift")!;
    expect(state.completed).toBe(true);

    session.save.gold = MAX_GOLD - 1;
    expect(session.pickQuestReward("forest_keeper_gift", 0)).toBe(false);
    expect(state.claimedReward).toBeUndefined();
    expect(state.completions).toBe(0);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    expect(session.pickQuestReward("forest_keeper_gift", 0)).toBe(true);
    expect(state.claimedReward).toBe(0);
  });

  it("a chest stays shut and unopened at a near-full purse", () => {
    const save = createCharacter("Tester", "warrior");
    save.zone = "village";
    save.hp = 100;
    const session = new GameSession(save);
    const chest = session.zone.chests[0]!;
    session.save.x = chest.x;
    session.save.y = chest.y;
    session.save.gold = MAX_GOLD - 1;
    session.interact();
    expect(session.save.openedChests).not.toContain(chest.id);
    expect(session.save.gold).toBe(MAX_GOLD - 1);

    session.save.gold = 0;
    session.interact();
    expect(session.save.openedChests).toContain(chest.id);
    expect(session.save.gold).toBeGreaterThan(0);
  });
});
