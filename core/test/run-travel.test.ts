import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { travel } from "../src/sim/world";

// A Hollow Ring run lives in the hero's current zone: its monsters are spawned
// around them and its flags and counters track them. Leaving the zone swaps the
// monsters out (loadZone) but keeps the flags, so a run left behind by fast
// travel, recall or a portal neither plays nor ends - its counters go stale and
// it only resumes, torn, if the hero happens to come back. Every way out now
// refuses while a run is live, like death already ends one properly.

function runSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.hp = 100;
  save.waypoints = ["village", "dungeon"];
  return new GameSession(save);
}

describe("leaving the zone during a ring run", () => {
  it("refuses fast travel, recall and portal travel until the run is left", () => {
    const session = runSession();
    expect(session.runActive).toBe(false);
    expect(session.enterDescent()).toBe(true);
    expect(session.runActive).toBe(true);

    // The map cannot carry the hero (and the run) out of the zone.
    expect(session.fastTravel("dungeon")).toBe(false);
    expect(session.save.zone).toBe("village");

    // Recall says why, in the same words the chip shows.
    expect(session.recallBlock).toBe("run");
    expect(session.recallHome()).toBe(false);
    expect(session.save.zone).toBe("village");

    // A portal on foot waits too.
    const portal = session.zone.portals[0];
    expect(portal).toBeTruthy();
    travel(session, portal);
    expect(session.save.zone).toBe("village");

    // Left properly, the way out opens again.
    expect(session.leaveDescent()).toBe(true);
    expect(session.runActive).toBe(false);
    expect(session.fastTravel("dungeon")).toBe(true);
    expect(session.save.zone).toBe("dungeon");
  });

  it("refuses New Game+ while a run is live, then allows it once left", () => {
    const session = runSession();
    session.save.defeatedBosses = ["hollow_king"];
    expect(session.enterArena()).toBe(true);
    expect(session.startNewGamePlus()).toBe(false);
    expect(session.save.ngPlus).toBe(0);
    expect(session.leaveArena()).toBe(true);
    expect(session.startNewGamePlus()).toBe(true);
    expect(session.save.ngPlus).toBe(1);
  });
});
