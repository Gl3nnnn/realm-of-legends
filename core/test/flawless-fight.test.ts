import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { killMonster } from "../src/sim/combat";

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

/** Kill one creature, then bring another into the field so the next fight can happen. */
function nextMonster(session: GameSession) {
  const monster = session.monsters.find((m) => m.state !== "dead");
  expect(monster).toBeTruthy();
  return monster!;
}

describe("fights won without a scratch", () => {
  it("counts a kill made with the hero untouched", () => {
    const session = forestSession();
    expect(session.save.stats.flawlessFights).toBe(0);
    killMonster(session, nextMonster(session));
    expect(session.save.stats.flawlessFights).toBe(1);
  });

  it("does not count a kill made after the hero was hit", () => {
    const session = forestSession();
    // Any wound ends the clean fight: the streak reset is the single hook every wound uses.
    session.resetKillStreak();
    killMonster(session, nextMonster(session));
    expect(session.save.stats.flawlessFights).toBe(0);
  });

  it("starts the next fight clean, so one wound does not ruin the rest of the run", () => {
    const session = forestSession();
    session.resetKillStreak();
    killMonster(session, nextMonster(session));
    killMonster(session, nextMonster(session));
    expect(session.save.stats.flawlessFights).toBe(1);
  });

  it("reaches the Unbroken deed after ten clean fights", () => {
    const session = forestSession();
    for (let i = 0; i < 10; i += 1) killMonster(session, nextMonster(session));
    expect(session.save.stats.flawlessFights).toBe(10);
  });
});
