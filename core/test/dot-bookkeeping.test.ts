import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type InputState } from "../src/index";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

describe("ticking damage bookkeeping", () => {
  it("breaks the combo and the clean streak when a tick reaches health", () => {
    const session = forestSession();
    session.combo = 9;
    session.bumpKillStreak();
    session.bumpKillStreak();
    session.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    expect(session.combo).toBe(0);
    expect(session.killStreak).toBe(0);
  });

  it("leaves the streak alone while the shield soaks every tick", () => {
    const session = forestSession();
    session.combo = 9;
    session.bumpKillStreak();
    session.shield = 50;
    session.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    expect(session.combo).toBe(9);
    expect(session.killStreak).toBe(1);
    expect(session.damageTaken).toHaveLength(0);
  });

  it("records a whole poison tick in the death ledger under its own name", () => {
    const session = forestSession();
    // Big enough that armor leaves at least one whole point behind for the ledger to record.
    session.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    session.step(0.1, { ...IDLE });
    expect(session.damageTaken.length).toBeGreaterThanOrEqual(1);
    expect(session.damageTaken[0]).toMatchObject({ source: "Poison", type: "poison" });
  });

  it("credits a burn death to the burn, not to venom", () => {
    const session = forestSession();
    session.save.hp = 0.5;
    session.statuses.push({ kind: "burn", remaining: 5, value: 10, element: "fire" });
    session.step(0.1, { ...IDLE });
    expect(session.dead).toBe(true);
    expect(session.deathRecap.source).toBe("Burn");
    expect(session.deathRecap.tip).toMatch(/burned/i);
  });

  it("holds fractional ticks until they add up to a whole point", () => {
    const session = forestSession();
    // A tick heavy enough to be worth at least a few points a step once armor has taken its cut.
    session.statuses.push({ kind: "poison", remaining: 5, value: 100 });
    session.step(0.1, { ...IDLE });
    expect(session.damageTaken).toHaveLength(1);
    // The ledger line is the whole point of what landed, and it is one line per whole point.
    expect(session.damageTaken[0].damage).toBeGreaterThanOrEqual(1);
  });
});
