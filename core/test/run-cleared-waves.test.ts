import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

/**
 * A run's depth is the floors it cleared, not the floor still standing.
 *
 * The Ring and the Descent both put the first wave on the floor the moment the run starts,
 * and the wave counter names that wave. Timing a medal against it meant a hero who stepped
 * in and straight back out was credited with clearing it: a gold medal at depth 1 after four
 * seconds of standing still, with nothing killed.
 */
function tick(session: GameSession, seconds: number): void {
  const input = {
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    attack: false,
    dodge: false,
    interact: false,
  };
  const steps = Math.round(seconds / 0.1);
  for (let index = 0; index < steps; index += 1) session.step(0.1, input as never);
}

describe("a run only counts the waves it cleared", () => {
  it("records no medal and no recap for a ring run that never fought", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);

    expect(session.enterArena()).toBe(true);
    tick(session, 4);
    expect(session.leaveArena()).toBe(true);

    expect(Object.keys(save.medals)).toHaveLength(0);
    expect(save.lastRun).toBeNull();
  });

  it("records no medal and no recap for a descent that never fought", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);

    expect(session.enterDescent()).toBe(true);
    tick(session, 4);
    expect(session.leaveDescent()).toBe(true);

    expect(Object.keys(save.medals)).toHaveLength(0);
    expect(save.lastRun).toBeNull();
  });

  it("does not let a free first wave overwrite a real record", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);

    session.enterArena();
    tick(session, 4);
    session.leaveArena();
    expect(save.medals.ring_1).toBeUndefined();
  });

  it("keeps the wave preview off the medal board until a floor is cleared", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);

    session.enterArena();
    tick(session, 3);
    // The standing wave is 1, but nothing has been beaten, so no medal is on offer yet.
    expect(session.medalStatus.live).toHaveLength(1);
    expect(session.medalStatus.live[0].depth).toBe(0);
    expect(session.medalStatus.live[0].tier).toBeNull();
  });
});
