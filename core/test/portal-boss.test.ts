import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// Recall and fast travel both refuse to leave while a boss holds the hero
// ("Something will not let you leave"), but stepping through a portal had no
// such check - walking onto the portal tile next to a boss was a free escape
// from the very fight the other two exits refuse to skip. Portal travel now
// shares the same boss-proximity hold.

function dungeonSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "dungeon";
  save.hp = 100;
  save.waypoints = ["village", "dungeon"];
  return new GameSession(save);
}

describe("portal travel during a boss fight", () => {
  it("refuses the portal while a boss holds the hero, then allows it once clear", () => {
    const session = dungeonSession();
    const boss = session.monsters.find((monster) => monster.defId === "bone_warden")!;
    expect(boss).toBeTruthy();
    const portal = session.portalById("to_forest_exit")!;
    expect(portal).toBeTruthy();
    const cx = portal.x + portal.w / 2;
    const cy = portal.y + portal.h / 2;

    // Standing on the portal with the boss on top of the hero: using the
    // portal refuses and the hero stays in the dungeon.
    session.save.x = cx;
    session.save.y = cy;
    boss.x = cx;
    boss.y = cy;
    session.interact();
    expect(session.save.zone).toBe("dungeon");

    // Boss lured off and back to its ground: the same portal works again.
    boss.x = cx + 1000;
    session.interact();
    expect(session.save.zone).toBe("forest");
  });
});
