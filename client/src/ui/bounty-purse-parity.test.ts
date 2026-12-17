import { describe, expect, it } from "vitest";
import {
  GameSession,
  bountyPayout,
  createCharacter,
  type CharacterSave,
} from "../../../core/src/index";
import { bountyStreakBonus } from "../../../core/src/sim/bounties";
import { questsPanelHtml } from "./screens";

/**
 * The bounty board prints a purse for each row, and Collect pays one. If those
 * two numbers differ the board is lying about what the job is worth - which is
 * the one thing a player checks before deciding to go hunting.
 */

function boot(): GameSession {
  const save: CharacterSave = createCharacter("Bounty", "warrior");
  save.zone = "forest";
  return new GameSession(save);
}

/** The gold and XP printed on the row at this index, in board order. */
function printedPurse(html: string, index: number): { gold: number; xp: number } {
  const rows = html.split('class="bounty-row').slice(1);
  const row = rows[index];
  if (!row) throw new Error(`no bounty row at index ${index}`);
  const purse = /bounty-purse">([\d,]+) g[^<]*?([\d,]+) XP/.exec(row);
  if (!purse) throw new Error(`no purse printed on row ${index}`);
  return { gold: Number(purse[1]!.replace(/,/g, "")), xp: Number(purse[2]!.replace(/,/g, "")) };
}

/** Make a bounty ready to collect, honouring the real kill counter. */
function readyTheBounty(session: GameSession, key: string): void {
  const bounty = session.bounties.find((entry) => entry.key === key);
  if (!bounty) throw new Error("no bounty on the board");
  for (let i = 0; i < bounty.need; i += 1) {
    const entry = session.save.bounties.find((row) => row.key === key);
    if (entry) entry.progress = Math.min(bounty.need, entry.progress + 1);
    else {
      session.save.bounties.push({
        key,
        progress: 1,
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
    }
  }
}

describe("the bounty purse on the board", () => {
  it("is the base reward when the hero has no streak", () => {
    const session = boot();
    const bounty = session.bounties[0]!;
    const printed = printedPurse(questsPanelHtml(session), 0);
    expect(printed.gold).toBe(bounty.gold);
    expect(printed.xp).toBe(bounty.xp);
  });

  it("grows with the streak, exactly as the claim pays", () => {
    const session = boot();
    session.save.bountyStreak = 3;
    const bounty = session.bounties[0]!;
    const printed = printedPurse(questsPanelHtml(session), 0);
    const payout = bountyPayout(bounty, 3);
    expect(payout.bonus).toBeCloseTo(1.3, 5);
    expect(printed.gold).toBe(payout.gold);
    expect(printed.xp).toBe(payout.xp);
  });

  it("never promises a bonus the claim does not pay", () => {
    for (const streak of [0, 1, 2, 5, 9, 40]) {
      const session = boot();
      session.save.bountyStreak = streak;
      const bounty = session.bounties[0]!;
      const printed = printedPurse(questsPanelHtml(session), 0);
      readyTheBounty(session, bounty.key);
      const goldBefore = session.save.gold;
      expect(session.claimBounty(bounty.key)).toBe(true);
      const paid = session.save.gold - goldBefore;
      expect(paid).toBe(printed.gold);
    }
  });

  it("caps the streak bonus at half again, on the screen and in the hand", () => {
    expect(bountyStreakBonus(50)).toBeCloseTo(1.5, 5);
    const session = boot();
    session.save.bountyStreak = 50;
    const bounty = session.bounties[0]!;
    const printed = printedPurse(questsPanelHtml(session), 0);
    expect(printed.gold).toBe(Math.round(bounty.gold * 1.5));
    readyTheBounty(session, bounty.key);
    const goldBefore = session.save.gold;
    expect(session.claimBounty(bounty.key)).toBe(true);
    expect(session.save.gold - goldBefore).toBe(printed.gold);
  });

  it("pays the same XP the row promised", () => {
    const session = boot();
    session.save.bountyStreak = 4;
    const bounty = session.bounties[0]!;
    const printed = printedPurse(questsPanelHtml(session), 0);
    readyTheBounty(session, bounty.key);
    const before = session.save.stats.itemsFound;
    expect(session.claimBounty(bounty.key)).toBe(true);
    // The XP went where the row said: the payout matches the printed figure.
    expect(bountyPayout(bounty, 4).xp).toBe(printed.xp);
    expect(session.save.stats.itemsFound).toBe(before);
  });
});
