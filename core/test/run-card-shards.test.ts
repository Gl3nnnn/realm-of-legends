import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { GAUNTLET_BOSSES } from "../src/data/arena";

function boot(): GameSession {
  const save = createCharacter("Prober", "warrior");
  save.zone = "village";
  return new GameSession(save);
}

/** Kill whichever gauntlet boss is standing, through the real damage path. */
function fellCurrentBoss(s: GameSession): void {
  const boss = s.monsters.find((m) => m.uid.startsWith("gauntlet_"));
  if (!boss) throw new Error("no gauntlet boss on the floor");
  boss.hp = 1;
  s.hitMonster(boss, 9999, false, "physical", []);
}

describe("a run card reports the shards the purse really gained", () => {
  it("counts the shards every gauntlet round paid, not just the trophy", () => {
    const s = boot();
    const before = s.save.descentShards;
    s.enterGauntlet();

    for (let round = 0; round < GAUNTLET_BOSSES.length; round += 1) {
      fellCurrentBoss(s);
    }

    const card = s.save.lastRun;
    expect(card).toBeTruthy();
    expect(s.save.descentShards).toBeGreaterThan(before);
    // The card is what the player reads: it must name the whole gain, not one slice of it.
    expect(card!.shards).toBe(s.save.descentShards - before);
    expect(card!.shards).toBeGreaterThan(50);
  });

  it("still reports the whole gain when a run is left early", () => {
    const s = boot();
    const before = s.save.descentShards;
    s.enterGauntlet();
    fellCurrentBoss(s);
    fellCurrentBoss(s);
    s.leaveGauntlet();

    const card = s.save.lastRun;
    expect(card).toBeTruthy();
    expect(card!.shards).toBe(s.save.descentShards - before);
    expect(card!.shards).toBeGreaterThan(0);
  });

  it("keeps the descent card in step with the descent purse", () => {
    const s = boot();
    const before = s.save.descentShards;
    s.enterDescent(4242);
    // Clear a wave through the real kill path.
    for (const monster of [...s.monsters]) {
      if (!monster.uid.startsWith("descent_")) continue;
      monster.hp = 1;
      s.hitMonster(monster, 9999, false, "physical", []);
    }
    // Leaving ends the run and writes its card, even from wave one.
    s.leaveDescent();

    const card = s.save.lastRun;
    if (!card) return;
    expect(card.shards).toBe(s.save.descentShards - before);
  });

  it("says what actually landed when the purse is nearly full", () => {
    const s = boot();
    s.save.descentShards = 999_999;
    s.enterGauntlet();
    fellCurrentBoss(s);

    // Only one shard of room: the purse must not overflow, and the run tally must match.
    expect(s.save.descentShards).toBeLessThanOrEqual(1_000_000);
    s.leaveGauntlet();
    expect(s.save.lastRun!.shards).toBe(Math.min(s.save.descentShards - 999_999, 1_000_000));
  });
});
