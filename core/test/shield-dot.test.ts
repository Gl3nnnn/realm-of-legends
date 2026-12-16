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

/** What a tick of `raw` becomes after the hero's own armor, the way a blow is mitigated. */
function armoured(session: GameSession, raw: number): number {
  return raw * (100 / (100 + session.stats.defense * 2));
}

describe("damage over time against the shield", () => {
  it("soaks a poison tick in the shield first, like any blow", () => {
    const session = forestSession();
    const hpBefore = session.save.hp;
    session.shield = 50;
    session.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    // One tick is 10 x 0.1s = 1 raw; armor trims it, and all of what is left lands on the shield.
    expect(session.shield).toBeCloseTo(50 - armoured(session, 1), 5);
    expect(session.save.hp).toBeGreaterThanOrEqual(hpBefore);
  });

  it("hurts health only once the shield is spent", () => {
    const session = forestSession();
    const hpBefore = session.save.hp;
    session.shield = 0.4;
    session.statuses.push({ kind: "burn", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    // Tick is 1, shield pays 0.4, health pays the other 0.6.
    expect(session.shield).toBe(0);
    expect(session.save.hp).toBeLessThan(hpBefore);
    expect(hpBefore - session.save.hp).toBeGreaterThan(0.3);
    expect(hpBefore - session.save.hp).toBeLessThan(0.9);
  });

  it("still bites health when there is no shield at all", () => {
    const session = forestSession();
    const hpBefore = session.save.hp;
    session.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    session.step(0.1, { ...IDLE });
    expect(session.shield).toBe(0);
    expect(session.save.hp).toBeLessThan(hpBefore);
  });

  it("counts only the time a status had left, then sheds it", () => {
    const session = forestSession();
    session.shield = 50;
    session.statuses.push({ kind: "poison", remaining: 0.05, value: 10 });
    session.step(0.1, { ...IDLE });
    // Half a tick's worth (0.05s of the 0.1s step), after armor, and the spent status is gone.
    expect(session.shield).toBeCloseTo(50 - armoured(session, 0.5), 5);
    expect(session.statuses).toHaveLength(0);
  });

  it("keeps ticking a monster's poison for its element after the rewrite", () => {
    const session = forestSession();
    const monster = session.monsters.find((candidate) => candidate.state !== "dead");
    if (!monster) throw new Error("the forest spawn produced no living monster");
    const hpBefore = monster.hp;
    monster.statuses.push({ kind: "poison", remaining: 5, value: 10 });
    const element = session.elementFactor(monster.defId, "poison");
    session.step(0.1, { ...IDLE });
    expect(hpBefore - monster.hp).toBeCloseTo(1 * element, 5);
  });
});
