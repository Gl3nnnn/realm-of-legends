import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { ALL_GEM_ITEM_IDS } from "../src/data/gems";

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

describe("ring re-entry", () => {
  it("refuses to restart a live arena run", () => {
    const session = forestSession();
    expect(session.enterArena()).toBe(true);
    const wave = session.arenaStatus.wave;
    const arenaCount = session.monsters.filter((m) => m.uid.startsWith("arena_")).length;
    expect(arenaCount).toBeGreaterThan(0);
    // A second entry would zero the wave counters while this wave still
    // stands, so its kills would pay out against a fresh wave.
    expect(session.enterArena()).toBe(false);
    expect(session.arenaStatus.wave).toBe(wave);
    expect(session.monsters.filter((m) => m.uid.startsWith("arena_")).length).toBe(arenaCount);
    // Leaving properly frees the ring for the next run.
    expect(session.leaveArena()).toBe(true);
    expect(session.enterArena()).toBe(true);
  });
});

describe("gem fuse rows", () => {
  it("only lists gems that can actually fuse (three of a kind)", () => {
    const session = forestSession();
    const gemId = ALL_GEM_ITEM_IDS[0]!;
    expect(session.addItem(gemId, 2)).toBe(0);
    expect(session.gemFuseRows.some((row) => row.gemId === gemId)).toBe(false);
    expect(session.addItem(gemId, 1)).toBe(0);
    const row = session.gemFuseRows.find((r) => r.gemId === gemId);
    expect(row?.qty).toBe(3);
  });
});
