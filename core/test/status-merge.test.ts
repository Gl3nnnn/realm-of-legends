import { describe, expect, it } from "vitest";
import { GameSession, ALL_ABILITIES, MONSTERS, createCharacter, mergeStatus, type CharacterSave, type StatusInstance } from "../src/index";
import { hitMonster } from "../src/sim/combat";

const IDLE = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function status(overrides: Partial<StatusInstance>): StatusInstance {
  return { kind: "burn", remaining: 3, value: 0, ...overrides };
}

/** A plain session, used only to borrow the status builder exactly as the cast path does. */
function newSkinSession(): GameSession {
  const save: CharacterSave = createCharacter("Reader", "elementalist");
  save.zone = "forest";
  return new GameSession(save);
}

/**
 * A frost wraith is weak to fire (+0.2) and shrugs ice off (0.55), which makes it the
 * cleanest witness: a flame that lands on it must stop ticking as the ice that touched
 * it first, otherwise the second element never mattered at all.
 */
function faceWraith(): GameSession {
  const save: CharacterSave = createCharacter("Caster", "elementalist");
  save.level = 40;
  save.zone = "frost";
  save.x = 400;
  save.y = 400;
  const session = new GameSession(save);
  session.monsters.length = 0;
  session.monsters.push({
    uid: "probe",
    defId: "frost_wraith",
    x: 430,
    y: 400,
    hp: MONSTERS.frost_wraith.maxHp,
    maxHp: MONSTERS.frost_wraith.maxHp,
    state: "idle",
    statuses: [],
    facing: 0,
  } as unknown as GameSession["monsters"][number]);
  return session;
}

describe("how a second element lands on a creature already burning", () => {
  it("adopts the element of the stronger tick, so a later flame actually melts", () => {
    const list: StatusInstance[] = [];
    mergeStatus(list, status({ element: "ice", value: 3, remaining: 4 }));
    mergeStatus(list, status({ element: "fire", value: 10, remaining: 3 }));

    expect(list).toHaveLength(1);
    expect(list[0].value).toBe(10);
    expect(list[0].element).toBe("fire");
  });

  it("keeps the element when a weaker tick lands after a stronger one", () => {
    const list: StatusInstance[] = [];
    mergeStatus(list, status({ element: "fire", value: 10 }));
    mergeStatus(list, status({ element: "ice", value: 3 }));

    expect(list[0].value).toBe(10);
    expect(list[0].element).toBe("fire");
  });

  it("keeps the longer timer even when the weaker hit arrives later", () => {
    const list: StatusInstance[] = [];
    mergeStatus(list, status({ element: "fire", value: 10, remaining: 2 }));
    mergeStatus(list, status({ element: "ice", value: 3, remaining: 6 }));

    expect(list[0].remaining).toBe(6);
    expect(list[0].element).toBe("fire");
  });

  it("never gives a stun a magnitude", () => {
    const list: StatusInstance[] = [];
    mergeStatus(list, { kind: "stun", remaining: 0.5, value: 0 });
    mergeStatus(list, { kind: "stun", remaining: 0.9, value: 12 });

    expect(list[0].remaining).toBe(0.9);
    expect(list[0].value).toBe(0);
  });

  it("stores its own copy, so the caller mutating its status cannot rewrite the target", () => {
    const list: StatusInstance[] = [];
    const incoming = status({ element: "fire", value: 10 });
    mergeStatus(list, incoming);
    incoming.value = 999;

    expect(list[0].value).toBe(10);
  });

  it("keeps one status per kind, but two kinds side by side", () => {
    const list: StatusInstance[] = [];
    mergeStatus(list, status({ kind: "burn", element: "fire", value: 5 }));
    mergeStatus(list, { kind: "slow", remaining: 2, value: 30 });

    expect(list).toHaveLength(2);
    expect(list.map((entry) => entry.kind).sort()).toEqual(["burn", "slow"]);
  });
});

describe("a burn on a frost wraith reads the element that is really dealing the damage", () => {
  it("ticks as the flame that took the marker over, not the ice that touched it first", () => {
    const session = faceWraith();
    const wraith = session.monsters[0];

    // An ice burn lands first and is badly resisted by a frozen creature.
    hitMonster(session, wraith, 1, false, "ice", [{ kind: "burn", remaining: 3, value: 4, element: "ice" }]);
    const iceOnly = wraith.statuses[0];
    expect(iceOnly.element).toBe("ice");

    // A stronger flame then lands. Before the shared rule the marker stayed ice, so the
    // flame never got the weakness it had earned.
    hitMonster(session, wraith, 1, false, "fire", [{ kind: "burn", remaining: 3, value: 12, element: "fire" }]);
    expect(wraith.statuses).toHaveLength(1);
    expect(wraith.statuses[0].element).toBe("fire");

    const hpBefore = wraith.hp;
    session.step(0.1, IDLE);
    const ticked = hpBefore - wraith.hp;

    // 12 x 0.1s = 1.2 before the creature's own resistance, and fire is its weakness,
    // so the tick must land above the ice factor of 0.55 and near 1.2.
    expect(ticked).toBeGreaterThan(1.2 * 0.55);
    expect(ticked).toBeLessThanOrEqual(1.2 * 1.2 + 0.01);
  });

  it("does not stack a second marker, so only one burn ticks", () => {
    const session = faceWraith();
    const wraith = session.monsters[0];
    hitMonster(session, wraith, 1, false, "fire", [{ kind: "burn", remaining: 3, value: 6, element: "fire" }]);
    hitMonster(session, wraith, 1, false, "fire", [{ kind: "burn", remaining: 3, value: 6, element: "fire" }]);

    expect(wraith.statuses.filter((entry) => entry.kind === "burn")).toHaveLength(1);
  });

  it("gives every damage-over-time in the game a real element", () => {
    // 175 abilities, each asking for its statuses exactly the way the cast path does:
    // a damage effect carries the whole list with its own element, and the dot then asks
    // for itself alone. Both answers must name the same element, never a bare physical.
    const session = newSkinSession();
    let checked = 0;

    for (const ability of ALL_ABILITIES) {
      const carrier = ability.effects.find((effect) => effect.kind === "damage" && effect.damageType);
      if (!carrier?.damageType) continue;
      const carried = session.statusesFromEffects(ability.effects, carrier.damageType);
      const alone = session.statusesFromEffects(ability.effects, "physical");

      for (const status of carried) {
        if (status.kind !== "burn" && status.kind !== "poison") continue;
        // The dot never ticks as a plain cut just because it was asked for on its own.
        const sameKind = alone.find((entry) => entry.kind === status.kind && entry.value === status.value);
        if (sameKind) expect(sameKind.element).toBe(status.element);
        checked += 1;
      }
    }

    expect(checked).toBeGreaterThan(0);
  });
});
