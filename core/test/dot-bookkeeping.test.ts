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
    session.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    // One tick is 10 x 0.1s = 1, so exactly one ledger line of 1.
    expect(session.damageTaken).toHaveLength(1);
    expect(session.damageTaken[0]).toMatchObject({ source: "Poison", damage: 1, type: "poison" });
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
    session.statuses.push({ kind: "poison", remaining: 5, value: 2 });
    // Each 0.1s step hurts 0.2; four steps are still under a point, five reach one.
    for (let i = 0; i < 4; i++) session.step(0.1, { ...IDLE });
    expect(session.damageTaken).toHaveLength(0);
    session.step(0.1, { ...IDLE });
    expect(session.damageTaken).toHaveLength(1);
    expect(session.damageTaken[0].damage).toBe(1);
  });
});
