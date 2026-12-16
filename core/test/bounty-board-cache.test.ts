import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { BOUNTY_BLOCK_SECONDS } from "../src/sim/bounties";

/**
 * The board is rebuilt from the clock and the level, and the HUD asks for it on every
 * frame. That rebuild walks every monster and every zone, so it is now kept until one of
 * its real inputs changes - and it must never hand back a stale board.
 */

function boot(name: string): GameSession {
  return new GameSession(createCharacter(name, "warrior"));
}

describe("the bounty board held between frames", () => {
  it("gives the same board twice while nothing has changed", () => {
    const session = boot("Board Keeper");
    const first = session.bounties;
    const second = session.bounties;
    expect(second).toBe(first);
    expect(second.map((bounty) => bounty.key)).toEqual(first.map((bounty) => bounty.key));
  });

  it("posts a new board once the clock reaches the next block", () => {
    const session = boot("Board Keeper");
    const first = session.bounties;
    session.save.playtime = BOUNTY_BLOCK_SECONDS;
    const second = session.bounties;
    expect(second).not.toBe(first);
    expect(second[0]!.key.startsWith("b1_")).toBe(true);
  });

  it("rebuilds as soon as a job counts a kill", () => {
    const session = boot("Board Keeper");
    const bounty = session.bounties[0]!;
    session.save.bounties.push({ key: bounty.key, progress: 1, claimed: false });
    const after = session.bounties;
    // The board itself is unchanged, but it must be a fresh read rather than a stale one.
    expect(after.some((entry) => entry.key === bounty.key)).toBe(true);
    expect(session.bountyProgress(bounty.key)).toBe(1);
  });

  it("rebuilds when a late hero levels into a different hunting ground", () => {
    const session = boot("Board Keeper");
    const first = session.bounties;
    session.save.level = 26;
    const second = session.bounties;
    expect(second).not.toBe(first);
  });

  it("still shows a job finished after its block passed", () => {
    const session = boot("Board Keeper");
    const bounty = session.bounties[0]!;
    session.save.bounties.push({
      key: bounty.key,
      progress: bounty.need,
      claimed: false,
      monsterId: bounty.monsterId,
      monsterName: bounty.monsterName,
      need: bounty.need,
      gold: bounty.gold,
      xp: bounty.xp,
      zone: bounty.zone,
      zoneName: bounty.zoneName,
      level: bounty.level,
    });
    session.save.playtime = BOUNTY_BLOCK_SECONDS * 2;
    const carried = session.bounties.find((entry) => entry.key === bounty.key);
    expect(carried).toBeDefined();
    expect(carried!.gold).toBe(bounty.gold);
  });
});
