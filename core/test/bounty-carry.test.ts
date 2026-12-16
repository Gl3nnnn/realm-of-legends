import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, migrateSave } from "../src/index";
import { BOUNTY_BLOCK_SECONDS } from "../src/sim/bounties";

/**
 * A bounty used to be payable only inside the ten minutes it was rolled for. The board
 * listed nothing but the current block, so a job finished with the clock running out
 * became unclaimable at the rollover and was pruned from the save entirely - the kills
 * were done and the purse was gone.
 */

const IDLE = { moveX: 0, moveY: 0, skills: [], dodge: false, potion: false } as never;

function boot(name: string): GameSession {
  return new GameSession(createCharacter(name, "warrior"));
}

describe("a finished bounty that outlives its block", () => {
  it("stays on the board after the rollover, with its purse", () => {
    const session = boot("Bounty Keeper");
    const before = session.bounties[0]!;

    // Finish the job, then let the clock roll past its block.
    session.save.bounties.push({
      key: before.key,
      progress: before.need,
      claimed: false,
      monsterId: before.monsterId,
      monsterName: before.monsterName,
      need: before.need,
      gold: before.gold,
      xp: before.xp,
      zone: before.zone,
      zoneName: before.zoneName,
      level: before.level,
    });
    session.save.playtime = BOUNTY_BLOCK_SECONDS + 5;

    const after = session.bounties;
    const carried = after.find((entry) => entry.key === before.key);
    expect(carried).toBeDefined();
    expect(carried?.gold).toBe(before.gold);
    expect(carried?.monsterName).toBe(before.monsterName);
    // The new block is still posted alongside it.
    expect(after.filter((entry) => entry.key !== before.key).length).toBeGreaterThan(0);
    expect(session.readyBountyCount).toBe(1);
  });

  it("can still be collected after the rollover", () => {
    const session = boot("Late Collector");
    const before = session.bounties[0]!;
    session.save.bounties.push({
      key: before.key,
      progress: before.need,
      claimed: false,
      monsterId: before.monsterId,
      monsterName: before.monsterName,
      need: before.need,
      gold: before.gold,
      xp: before.xp,
      zone: before.zone,
      zoneName: before.zoneName,
      level: before.level,
    });
    session.save.playtime = BOUNTY_BLOCK_SECONDS + 5;

    const goldBefore = session.save.gold;
    expect(session.claimBounty(before.key)).toBe(true);
    expect(session.save.gold).toBeGreaterThan(goldBefore);
    // Paid once, and gone from the board afterwards.
    expect(session.claimBounty(before.key)).toBe(false);
    expect(session.bounties.some((entry) => entry.key === before.key)).toBe(false);
  });

  it("drops an unfinished job with its block, and never resurrects a paid one", () => {
    const session = boot("Tidy Board");
    const before = session.bounties[0]!;
    session.save.bounties.push({
      key: before.key,
      progress: before.need - 1,
      claimed: false,
      monsterId: before.monsterId,
      monsterName: before.monsterName,
      need: before.need,
      gold: before.gold,
      xp: before.xp,
      zone: before.zone,
      zoneName: before.zoneName,
      level: before.level,
    });
    session.save.bounties.push({
      key: "b0_paid",
      progress: 9,
      claimed: true,
      monsterId: before.monsterId,
      monsterName: before.monsterName,
      need: 9,
      gold: 50,
      xp: 50,
    });
    session.save.playtime = BOUNTY_BLOCK_SECONDS + 5;

    expect(session.bounties.some((entry) => entry.key === before.key)).toBe(false);
    expect(session.bounties.some((entry) => entry.key === "b0_paid")).toBe(false);
  });

  it("survives a save and reload with its purse intact", () => {
    const session = boot("Reload Advocate");
    const before = session.bounties[0]!;
    session.save.bounties.push({
      key: before.key,
      progress: before.need,
      claimed: false,
      monsterId: before.monsterId,
      monsterName: before.monsterName,
      need: before.need,
      gold: before.gold,
      xp: before.xp,
      zone: before.zone,
      zoneName: before.zoneName,
      level: before.level,
    });
    session.save.playtime = BOUNTY_BLOCK_SECONDS + 5;

    const reloaded = new GameSession(migrateSave(JSON.parse(JSON.stringify(session.save))));
    const carried = reloaded.bounties.find((entry) => entry.key === before.key);
    expect(carried).toBeDefined();
    expect(carried?.gold).toBe(before.gold);
    expect(reloaded.claimBounty(before.key)).toBe(true);

    // A tick now and then keeps the loop honest about the reloaded state.
    reloaded.step(0.1, IDLE);
    expect(reloaded.save.bounties.find((entry) => entry.key === before.key)?.claimed).toBe(true);
  });
});
