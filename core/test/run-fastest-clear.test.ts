import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index.js";

/**
 * The "fastest clear" line was never printed. `recordMedal` wrote the new time into the save
 * before `finishRun` looked that same slot up as "the previous best", so every run was
 * compared against itself and always looked like a tie.
 *
 * Ring depth 5 medals: gold at 40s or less, silver at 60s, bronze at 90s.
 */

function runRing(save: ReturnType<typeof createCharacter>, wave: number, clock: number): string[] {
  const session = new GameSession(save) as any;
  session.enterArena();
  // The depth a run is timed at is the floors it cleared, so that is what a finished run holds.
  session.ringCleared = wave;
  session.ringClock = clock;
  session.drainEvents();
  session.leaveArena();
  return session
    .drainEvents()
    .filter((event: { type: string }) => event.type === "log")
    .map((event: { text: string }) => event.text);
}

const fastestClear = (lines: string[]) => lines.filter((text) => text.startsWith("Fastest clear of the Ring"));

describe("a run's fastest-clear line", () => {
  it("is written on a first clear", () => {
    const save = createCharacter("Lapper", "warrior");
    const lines = runRing(save, 5, 60);
    expect(fastestClear(lines)).toHaveLength(1);
    expect(fastestClear(lines)[0]).toContain("1m 0s");
    expect(save.medals["ring:5"]).toBe(60);
  });

  it("is written again when a later run is faster", () => {
    const save = createCharacter("Lapper", "warrior");
    runRing(save, 5, 60);
    const lines = runRing(save, 5, 30);
    expect(fastestClear(lines)).toHaveLength(1);
    expect(fastestClear(lines)[0]).toContain("depth 5: 30s");
    expect(save.medals["ring:5"]).toBe(30);
  });

  it("stays quiet when a run is slower than the record", () => {
    const save = createCharacter("Lapper", "warrior");
    runRing(save, 5, 30);
    const lines = runRing(save, 5, 60);
    expect(fastestClear(lines)).toHaveLength(0);
    // A slower run never overwrites the record either.
    expect(save.medals["ring:5"]).toBe(30);
  });

  it("is written for the Descent and the gauntlet on the same rule", () => {
    for (const mode of ["descent", "gauntlet"] as const) {
      const save = createCharacter("Lapper", "warrior");
      const session = new GameSession(save) as any;
      const enter = mode === "descent" ? "enterDescent" : "enterGauntlet";
      const leave = mode === "descent" ? "leaveDescent" : "leaveGauntlet";
      const waveField = mode === "descent" ? "descentCleared" : "gauntletIndex";
      const clockField = mode === "descent" ? "descentClock" : "gauntletClock";

      session[enter]();
      session[waveField] = 2;
      session[clockField] = 45;
      session.drainEvents();
      session[leave]();
      const lines = session
        .drainEvents()
        .filter((event: { type: string }) => event.type === "log")
        .map((event: { text: string }) => event.text);

      expect(lines.filter((text: string) => text.startsWith("Fastest clear")).length, mode).toBe(1);
    }
  });
});
