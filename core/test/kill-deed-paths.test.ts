import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, getZone } from "../src/index";

/**
 * A kill deed must advance whichever way the body fell. The deed was credited in a wrapper
 * around the kill, so only the paths that reused that wrapper ever paid: a swing, a trap or a
 * reaction chain credited nothing, and the whole Journey board sat at zero for real players.
 */
function forestSession(): GameSession {
  const session = new GameSession(createCharacter("Deeder", "warrior"));
  session.save.zone = "forest";
  const zone = getZone("forest");
  session.save.x = zone.spawn.x;
  session.save.y = zone.spawn.y;
  session.loadZone();
  return session;
}

function firstLiving(session: GameSession) {
  const living = session.monsters.filter((monster) => monster.state !== "dead" && !monster.invulnerable);
  expect(living.length).toBeGreaterThan(0);
  return living[0];
}

describe("kill deeds are credited on every death path", () => {
  it("advances when the hero's own blow lands the kill", () => {
    const session = forestSession();
    const before = session.save.deedProgress["forest_cull"] ?? 0;

    const target = firstLiving(session);
    target.hp = 1;
    session.hitMonster(target, 500, false, "physical", []);

    expect(target.state).toBe("dead");
    expect(session.save.deedProgress["forest_cull"] ?? 0).toBe(before + 1);
  });

  it("advances when a damage-over-time tick lands the kill", () => {
    const session = forestSession();
    const before = session.save.deedProgress["forest_cull"] ?? 0;

    const target = firstLiving(session);
    target.hp = 1;
    target.statuses.push({ kind: "burn", remaining: 1, value: 500, element: "fire" });

    for (let i = 0; i < 40 && target.state !== "dead"; i += 1) {
      session.step(0.1, { moveX: 0, moveY: 0, aimX: 1, aimY: 0 });
    }

    expect(target.state).toBe("dead");
    expect(session.save.deedProgress["forest_cull"] ?? 0).toBe(before + 1);
  });

  it("keeps the deed still for a kill in another zone", () => {
    const session = forestSession();
    const before = session.save.deedProgress["village_first_blood"] ?? 0;

    const target = firstLiving(session);
    target.hp = 1;
    session.hitMonster(target, 500, false, "physical", []);

    expect(session.save.deedProgress["village_first_blood"] ?? 0).toBe(before);
  });

  it("credits a boss deed the first time that boss falls", () => {
    const session = forestSession();
    const before = session.save.deedProgress["dungeon_warden"] ?? 0;

    session.save.zone = "dungeon";
    const zone = getZone("dungeon");
    session.save.x = zone.spawn.x;
    session.save.y = zone.spawn.y;
    session.loadZone();

    const warden = session.monsters.find((monster) => monster.defId === "bone_warden");
    expect(warden).toBeDefined();
    warden!.hp = 1;
    session.hitMonster(warden!, 500, false, "physical", []);

    expect(session.save.defeatedBosses).toContain("bone_warden");
    expect(session.save.deedProgress["dungeon_warden"] ?? 0).toBe(before + 1);
  });

  it("never counts the same boss twice when it falls again", () => {
    const session = forestSession();
    session.save.zone = "dungeon";
    const zone = getZone("dungeon");
    session.save.x = zone.spawn.x;
    session.save.y = zone.spawn.y;
    session.loadZone();

    const warden = session.monsters.find((monster) => monster.defId === "bone_warden");
    expect(warden).toBeDefined();
    warden!.hp = 1;
    session.hitMonster(warden!, 500, false, "physical", []);
    const afterFirst = session.save.deedProgress["dungeon_warden"] ?? 0;

    // A second body of the same boss cannot exist in a real save, but a rescue or a cache
    // could carry one; a repeat defeat must not advance the deed past its target.
    const again = { ...warden!, uid: "repeat_warden", state: "idle" as const, hp: 1 };
    session.monsters.push(again);
    session.hitMonster(again, 500, false, "physical", []);

    expect(session.save.deedProgress["dungeon_warden"] ?? 0).toBe(afterFirst);
  });
});
