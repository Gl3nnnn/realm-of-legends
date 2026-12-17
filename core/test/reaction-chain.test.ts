import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { killMonster } from "../src/sim/combat";

function forestSession(): GameSession {
  const save = createCharacter("Buoy", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 5000;
  return new GameSession(save);
}

/**
 * Park two creatures side by side: the one that carries a burn, and a bystander close
 * enough for a reaction's spill to reach. Both are held still so neither wanders off.
 */
function pair(session: GameSession, bystanderHp: number) {
  const [carrier, bystander] = session.monsters;
  if (!carrier || !bystander) throw new Error("the forest needs two creatures for this test");

  carrier.x = 100;
  carrier.y = 360;
  carrier.state = "idle";
  carrier.maxHp = 100_000;
  carrier.hp = 100_000;
  carrier.statuses.push({ kind: "burn", remaining: 6, value: 0, element: "fire" });

  bystander.x = 130;
  bystander.y = 360;
  bystander.state = "idle";
  bystander.maxHp = Math.max(bystanderHp, 1);
  bystander.hp = bystanderHp;

  return { carrier, bystander };
}

describe("what a reaction chain is worth", () => {
  it("scales the spill with the blow that woke it, not with the reaction's own fraction", () => {
    const session = forestSession();
    const { carrier, bystander } = pair(session, 1_000_000);

    const before = bystander.hp;
    session.hitMonster(carrier, 400, false, "ice", []);
    const spill = before - bystander.hp;

    // The old rule read only the reaction's own 0.45 fraction, which rounds to nothing on
    // every ordinary hit, so the floor of one point was all a chain ever carried.
    expect(spill).toBeGreaterThan(50);
  });

  it("grows with a heavier blow", () => {
    const spillFor = (damage: number): number => {
      const session = forestSession();
      const { carrier, bystander } = pair(session, 1_000_000);
      const before = bystander.hp;
      session.hitMonster(carrier, damage, false, "ice", []);
      return before - bystander.hp;
    };

    expect(spillFor(600)).toBeGreaterThan(spillFor(300));
  });

  it("credits a kill that the chain itself lands", () => {
    const session = forestSession();
    const { carrier, bystander } = pair(session, 40);
    const doomedUid = bystander.uid;

    session.hitMonster(carrier, 600, false, "ice", []);

    // A finished body is marked dead at once and culled by the session's own sweep, so the
    // chain has to hand its kill to the same path rather than spending the health quietly.
    const doomed = session.monsters.find((entry) => entry.uid === doomedUid);
    expect(doomed?.state).toBe("dead");
  });

  it("copes with a chain whose neighbour is already gone", () => {
    const session = forestSession();
    const { carrier, bystander } = pair(session, 1_000_000);

    killMonster(session, bystander);

    expect(() => session.hitMonster(carrier, 600, false, "ice", [])).not.toThrow();
  });
});
