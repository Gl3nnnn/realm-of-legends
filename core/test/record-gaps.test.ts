import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, journalStats, migrateSave } from "../src/index";

/**
 * Two counters the Records page never told the truth about: the dummy's best blow
 * was shown but never remembered, and bounty gold was remembered but never shown.
 */
describe("records that were monitored about", () => {
  it("remembers the best single blow on the dummy", () => {
    const save = createCharacter("Dummy", "warrior");
    const session = new GameSession(save);

    session.recordDummyHit(120);
    session.recordDummyHit(430);
    session.recordDummyHit(95);

    expect(session.save.stats.bestDummyHit).toBe(430);
  });

  it("keeps the dummy record through a save and reload", () => {
    const save = createCharacter("Dummy", "warrior");
    const session = new GameSession(save);
    session.recordDummyHit(999);

    const reloaded = new GameSession(migrateSave(JSON.parse(JSON.stringify(session.save))));
    expect(reloaded.save.stats.bestDummyHit).toBe(999);
  });

  it("never lowers the dummy record on a weaker blow", () => {
    const save = createCharacter("Dummy", "warrior");
    save.stats.bestDummyHit = 5000;
    const session = new GameSession(save);

    session.recordDummyHit(40);

    expect(session.save.stats.bestDummyHit).toBe(5000);
  });

  it("reports the bounty gold the hero has collected", () => {
    const save = createCharacter("Hunter", "warrior");
    save.stats.bountyGold = 1234;
    const rows = journalStats(save);
    const row = rows.find((entry) => entry.label === "Bounty gold");

    expect(row?.value).toContain("1,234");
    expect(row?.note).toBe("paid out on the notice board");
  });

  it("tells a new hero where bounty gold comes from", () => {
    const save = createCharacter("Newcomer", "warrior");
    const row = journalStats(save).find((entry) => entry.label === "Bounty gold");

    expect(row?.value).toBe("0");
    expect(row?.note).toBe("Finish a board job and collect it");
  });
});
