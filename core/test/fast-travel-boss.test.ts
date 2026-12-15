import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// Recall has always refused to leave a boss fight ("Something will not let
// you leave"), but fast travel - the map panel and the gold doors - had no
// such check, so opening the map mid-boss was a free escape. Both now share
// one boss-proximity hold.

function dungeonSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "dungeon";
  save.hp = 100;
  save.waypoints = ["village", "dungeon"];
  return new GameSession(save);
}

describe("fast travel during a boss fight", () => {
  it("refuses to leave while a boss holds the hero, then allows it once clear", () => {
    const session = dungeonSession();
    const boss = session.monsters.find((monster) => monster.defId === "bone_warden")!;
    expect(boss).toBeTruthy();

    // Standing on the boss: recall and fast travel both refuse.
    session.save.x = boss.x;
    session.save.y = boss.y;
    expect(session.recallBlock).toBe("boss");
    expect(session.fastTravel("village")).toBe(false);
    expect(session.save.zone).toBe("dungeon");

    // Clear of the boss, fast travel works again.
    session.save.x = boss.x + 1000;
    session.save.y = boss.y;
    expect(session.fastTravel("village")).toBe(true);
    expect(session.save.zone).toBe("village");
  });
});
