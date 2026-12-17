import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { killMonster } from "../src/sim/combat";
import { GAUNTLET_BOSSES } from "../src/data/arena";

function forestSession(): GameSession {
  const save = createCharacter("Buoy", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 5000;
  return new GameSession(save);
}

/** The gauntlet's current boss, whichever round is standing. */
function gauntletBossOnFloor(session: GameSession) {
  const boss = session.monsters.find((monster) => monster.uid.startsWith("gauntlet_"));
  if (!boss) throw new Error("the gauntlet should always have a name standing");
  return boss;
}

/** Win every round of the gauntlet, one boss at a time, on a running clock. */
function clearGauntlet(session: GameSession): void {
  for (let round = 0; round < GAUNTLET_BOSSES.length; round += 1) {
    if (!session.gauntletActive) break;
    // A medal needs a real clock, the way a real run has one.
    session.step(0.1, { moveX: 0, moveY: 0, aimX: 1, aimY: 0 });
    killMonster(session, gauntletBossOnFloor(session));
  }
}

describe("a finished gauntlet", () => {
  it("leaves the same recap card and medal that leaving early does", () => {
    const session = forestSession();
    expect(session.enterGauntlet()).toBe(true);

    clearGauntlet(session);

    expect(session.gauntletActive).toBe(false);
    const card = session.lastRunCard;
    expect(card).not.toBeNull();
    expect(card!.mode).toBe("gauntlet");
    expect(card!.depth).toBe(GAUNTLET_BOSSES.length);
    expect(Object.keys(session.save.medals).some((key) => key.startsWith("gauntlet"))).toBe(true);
  });

  it("tells the UI with a recap event, not just a log line", () => {
    const session = forestSession();
    session.enterGauntlet();
    clearGauntlet(session);

    const recaps = session.events.filter((event) => event.type === "run-recap");
    expect(recaps).toHaveLength(1);
    expect(recaps[0]).toMatchObject({ type: "run-recap", mode: "gauntlet", depth: GAUNTLET_BOSSES.length });
  });

  it("counts every one of its own kills on the card", () => {
    const session = forestSession();
    session.enterGauntlet();
    clearGauntlet(session);

    expect(session.lastRunCard!.kills).toBe(GAUNTLET_BOSSES.length);
  });

  it("clears its counters, so the next run starts from nothing", () => {
    const session = forestSession();
    session.enterGauntlet();
    clearGauntlet(session);

    expect(session.runKills).toBe(0);
    expect(session.runGold).toBe(0);
    expect(session.gauntletIndex).toBe(0);
  });
});

describe("a kill outside a run", () => {
  it("does not count towards the next run's kills", () => {
    const session = forestSession();
    const wolf = session.monsters[0];
    if (!wolf) throw new Error("the forest needs a creature for this test");

    killMonster(session, wolf);

    expect(session.runKills).toBe(0);
  });

  it("still counts when the hero really is inside a run", () => {
    const session = forestSession();
    expect(session.enterArena()).toBe(true);
    const wave = session.monsters.find((monster) => monster.uid.startsWith("arena_"));
    if (!wave) throw new Error("the arena should bring in a wave");

    killMonster(session, wave);

    expect(session.runKills).toBe(1);
  });
});
