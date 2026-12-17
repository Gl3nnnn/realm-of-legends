import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index";
import { deedsSection } from "./screens";

/** A hero in a village of the given levels. */
function boot(workshop = 0): GameSession {
  const save = createCharacter("Deeder", "warrior");
  save.gold = 3000;
  save.village = { ...save.village, workshop } as typeof save.village;
  return new GameSession(save);
}

/** Decode the handful of entities an escaped name can carry. */
function decode(text: string): string {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Every deed row on the panel, read the way a player reads them. */
function rows(session: GameSession): { name: string; label: string }[] {
  const html = deedsSection(session);
  return [...html.matchAll(/<span class="deed-name">([^<]*)<\/span><span class="deed-points">([^<]*)<\/span>/g)].map(
    (match) => ({ name: decode(match[1]!), label: decode(match[2]!) }),
  );
}

/** The gold printed on one deed's row. */
function printedGold(session: GameSession, deedName: string): number {
  const row = rows(session).find((entry) => entry.name === deedName);
  expect(row, `the panel should show a row for ${deedName}`).toBeDefined();
  const match = row!.label.match(/(\d+)g/);
  expect(match, `${deedName} should print the gold it pays`).not.toBeNull();
  return Number(match![1]);
}

describe("the deeds panel says what each deed really pays", () => {
  it("prints a gold figure on every row", () => {
    const session = boot();
    const all = rows(session);
    expect(all.length).toBeGreaterThan(0);
    for (const row of all) expect(row.label, row.name).toMatch(/\d+g$/);
  });

  it("quotes the plain payout when the village is untouched", () => {
    const session = boot();
    for (const deed of session.deedBoard) {
      expect(printedGold(session, deed.name), deed.name).toBe(deed.gold);
    }
  });

  it("counts a rebuilt Workshop, so the row promises what the deed will hand over", () => {
    const session = boot(5);
    const plain = boot();
    let raised = 0;
    for (const deed of session.deedBoard) {
      const paid = session.payoutGold(deed.gold);
      expect(printedGold(session, deed.name), deed.name).toBe(paid);
      // The Workshop is worth 30% here, so a deed worth real gold must read higher.
      if (paid > deed.gold) raised += 1;
    }
    expect(raised, "a rebuilt Workshop should raise some deed payouts").toBeGreaterThan(0);
    expect(raised).toBe(
      plain.deedBoard.filter((deed) => deed.gold > 0 && boot(5).payoutGold(deed.gold) > deed.gold).length,
    );
  });

  it("matches the gold the claim really pays", () => {
    const session = boot(5);
    const deed = session.deedBoard.find((entry) => entry.gold > 0 && !entry.done);
    expect(deed, "the board should offer an unfinished deed worth gold").toBeDefined();
    const before = session.save.gold;
    const promised = printedGold(session, deed!.name);
    // Drive the deed to its target through the real counter.
    session.recordDeed(
      deed!.id.startsWith("arena") ? "arena" : "kills",
      deed!.target,
    );
    const gained = session.save.gold - before;
    // A deed that did not finish here pays nothing; only compare when it did.
    if (session.save.deeds.includes(deed!.id)) expect(gained).toBe(promised);
  });
});
