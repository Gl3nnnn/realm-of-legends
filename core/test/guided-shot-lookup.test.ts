import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

const IDLE = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, dash: false } as any;

/** A real zone with real creatures, so nothing here depends on a hand-made monster. */
function boot(): GameSession {
  const save = createCharacter("Probe", "gunslinger");
  save.zone = "forest";
  const session = new GameSession(save);
  session.save.level = 30;
  return session;
}

/**
 * Puts a shot in the air flying due east, and places the creature it is aimed at to the
 * north east of it. A shot that follows its target must bend upward; one that has lost
 * its target keeps flying straight.
 */
function fireGuidedAtNorthEast(session: GameSession, target: MonsterLike): void {
  session.monsters.push(target as any);
  session.projectiles.push({
    uid: "test-shot",
    abilityId: "ricochet_shot",
    x: target.x - 40,
    y: target.y + 40,
    dirX: 1,
    dirY: 0,
    speed: 200,
    ttl: 2,
    radius: 6,
    damage: 1,
    crit: 0,
    damageType: "physical",
    color: "#fff",
    statuses: [],
    owner: "player",
    targetUid: target.uid,
  } as any);
}

type MonsterLike = GameSession["monsters"][number];

function makeTarget(session: GameSession, x: number, y: number): MonsterLike {
  const template = session.monsters[0] as any;
  return { ...template, uid: "probe-target", x, y, hp: 99999, maxHp: 99999, state: "idle" };
}

describe("the creature lookup guided shots use", () => {
  it("bends toward the creature it was aimed at", () => {
    const session = boot();
    const target = makeTarget(session, 400, 400);
    fireGuidedAtNorthEast(session, target);

    session.step(1 / 30, IDLE);

    const shot = session.projectiles[0];
    expect(shot).toBeDefined();
    // East is 0 radians and the target sits to the north east, so the shot turns upward.
    expect(shot.dirY).toBeLessThan(-0.1);
    expect(session.projectiles[0].targetUid).toBe("probe-target");
  });

  it("stops bending once the creature is off the field", () => {
    const session = boot();
    const target = makeTarget(session, 400, 400);
    fireGuidedAtNorthEast(session, target);

    session.step(1 / 30, IDLE);
    const bent = session.projectiles[0].dirY;
    expect(bent).toBeLessThan(-0.1);

    // The creature is gone. Without a fresh lookup the shot would keep homing on the body.
    session.monsters = session.monsters.filter((monster) => monster.uid !== "probe-target");
    session.projectiles[0].dirX = 1;
    session.projectiles[0].dirY = 0;
    session.step(1 / 30, IDLE);

    expect(session.projectiles[0].dirY).toBe(0);
  });

  it("follows the creature as it walks between frames", () => {
    const session = boot();
    const target = makeTarget(session, 400, 400);
    fireGuidedAtNorthEast(session, target);

    session.step(1 / 30, IDLE);
    const firstBend = session.projectiles[0].dirY;

    // Same creature, further north now: a lookup that rebuilt picks up the new spot.
    target.y = 340;
    session.step(1 / 30, IDLE);

    expect(session.projectiles[0].dirY).toBeLessThan(firstBend);
  });
});
