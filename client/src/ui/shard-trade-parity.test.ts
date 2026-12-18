import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index";
import { descentSection } from "./screens";

/** A hero standing in a village whose Workshop raises every gold payout. */
function hero(workshop: number): GameSession {
  const save = createCharacter("Trader", "warrior");
  save.village = { ...save.village, workshop } as typeof save.village;
  return new GameSession(save);
}

/** The gold the Descent panel's trade button promises for the hero's shards. */
function promisedGold(session: GameSession): number {
  const match = /Trade \d+ shards for (\d+) gold/.exec(descentSection(session));
  if (!match) throw new Error("the trade button did not print a price");
  return Number(match[1]);
}

describe("the shard trade button", () => {
  it("prints the plain price when the village is untouched", () => {
    const session = hero(0);
    session.save.descentShards = 12;
    expect(promisedGold(session)).toBe(240);
  });

  it("counts the Workshop on the button, not just at the till", () => {
    const session = hero(5);
    session.save.descentShards = 12;
    // The Workshop lifts every payout, so the button has to show the raised figure.
    expect(promisedGold(session)).toBe(session.payoutGold(240));
    expect(promisedGold(session)).toBeGreaterThan(240);
  });

  it("pays exactly what the button promised", () => {
    const session = hero(5);
    session.save.descentShards = 12;
    session.save.gold = 0;
    const promised = promisedGold(session);

    expect(session.cashOutShards()).toBe(true);

    expect(session.save.gold).toBe(promised);
    expect(session.save.descentShards).toBe(0);
  });

  it("keeps the shards the purse cannot pay for", () => {
    const session = hero(0);
    session.save.descentShards = 10;
    // Only room for a single shard's worth of gold.
    session.save.gold = 9_999_999 - 20;

    expect(session.cashOutShards()).toBe(true);

    expect(session.save.gold).toBe(9_999_999);
    expect(session.save.descentShards).toBe(9);
  });

  it("trades nothing when the purse has no room at all", () => {
    const session = hero(0);
    session.save.descentShards = 10;
    session.save.gold = 9_999_999;

    expect(session.cashOutShards()).toBe(false);

    expect(session.save.descentShards).toBe(10);
    expect(session.save.gold).toBe(9_999_999);
  });

  it("trades nothing when the hero has no shards", () => {
    const session = hero(0);
    session.save.descentShards = 0;

    expect(session.cashOutShards()).toBe(false);
    expect(session.save.descentShards).toBe(0);
  });
});
