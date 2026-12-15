import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// Two more one-time gold payouts must not be spent cheap at a near-full purse:
// the secret wall's cache (paid once, when the wall breaks) and an NPC's
// five-gold thanks for a kind word (paid once per villager).
const MAX_GOLD = 9_999_999;

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

describe("one-time gold at a near-full purse", () => {
  it("a secret wall stays shut instead of clipping its cache", () => {
    const session = forestSession();
    const internals = session as unknown as {
      secretWall: { id: string; tx: number; ty: number } | null;
      zone: { tileWidth: number; tileHeight: number };
    };
    internals.secretWall = { id: "test_wall", tx: 2, ty: 10 };
    const px = 2 * internals.zone.tileWidth + internals.zone.tileWidth / 2;
    const py = 10 * internals.zone.tileHeight + internals.zone.tileHeight / 2;

    session.save.gold = MAX_GOLD - 10;
    expect(session.crackSecretWall(px, py, 50, false)).toBe(false);
    expect(session.save.secretWalls).not.toContain("test_wall");
    expect(internals.secretWall).not.toBeNull();

    session.save.gold = 0;
    expect(session.crackSecretWall(px, py, 50, false)).toBe(true);
    expect(session.save.secretWalls).toContain("test_wall");
  });

  it("a kind word keeps its thanks when the purse is full", () => {
    const session = forestSession();
    session.save.gold = MAX_GOLD;
    expect(session.pickNpcChoice("merchant", "kind")).toBe(true);
    // The trust still rises - that was the player's choice - but the one-time
    // five gold is not burned for nothing.
    expect(session.save.relationships["merchant"]).toBe(1);
    expect(session.save.npcKindRewards).not.toContain("merchant");

    session.save.gold = 100;
    expect(session.pickNpcChoice("merchant", "kind")).toBe(true);
    expect(session.save.npcKindRewards).toContain("merchant");
    expect(session.save.gold).toBe(105);
  });
});
