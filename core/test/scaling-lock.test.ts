import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// Difficulty and Torment rescale every monster at once: health immediately
// (rescaleMonster) and attack on the next blow (difficultyScale). Opening
// Settings beside a boss froze the fight, so a player could drop to Story,
// fight the boss softened to a sliver, raise the stakes again and collect the
// full reward. Both switches now hold while a boss is near or a Ring run is
// live - the same holds recall and fast travel already use.

function dungeonSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "dungeon";
  save.hp = 100;
  save.waypoints = ["village", "dungeon"];
  return new GameSession(save);
}

describe("scaling changes during a fight", () => {
  it("refuses difficulty and Torment changes beside a live boss, then allows them once clear", () => {
    const session = dungeonSession();
    const boss = session.monsters.find((monster) => monster.defId === "bone_warden")!;
    expect(boss).toBeTruthy();
    session.save.torment = 1;

    session.save.x = boss.x;
    session.save.y = boss.y;
    expect(session.bossNearby).toBe(true);
    expect(session.setDifficulty("story")).toBe(false);
    expect(session.save.difficulty).not.toBe("story");
    expect(session.setTorment(0)).toBe(false);
    expect(session.save.torment).toBe(1);

    session.save.x = boss.x + 1000;
    session.save.y = boss.y;
    expect(session.bossNearby).toBe(false);
    expect(session.setDifficulty("story")).toBe(true);
    expect(session.save.difficulty).toBe("story");
    expect(session.setTorment(0)).toBe(true);
    expect(session.save.torment).toBe(0);
  });

  it("refuses both changes while a ring run is live, then allows them once left", () => {
    const save = createCharacter("Tester", "warrior");
    save.hp = 100;
    save.waypoints = ["village", "dungeon"];
    const session = new GameSession(save);

    expect(session.enterDescent()).toBe(true);
    expect(session.runActive).toBe(true);
    expect(session.setDifficulty("nightmare")).toBe(false);
    expect(session.save.difficulty).not.toBe("nightmare");
    session.save.torment = 1;
    expect(session.setTorment(0)).toBe(false);
    expect(session.save.torment).toBe(1);

    expect(session.leaveDescent()).toBe(true);
    expect(session.setDifficulty("nightmare")).toBe(true);
    expect(session.setTorment(0)).toBe(true);
  });
});
