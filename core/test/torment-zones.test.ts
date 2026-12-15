import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// Raising the Torment tier used to re-scale only the monsters in the zone the
// hero was standing in. Every other zone the hero had visited kept its old,
// gentler scaling in cache, so the tier could be dodged simply by walking
// somewhere already seen. Changing Torment now re-scales every held monster,
// and a restored zone is re-scaled to the present rules on the way back in.

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.level = 30;
  save.hp = 5000;
  save.waypoints = ["forest", "marsh"];
  return new GameSession(save);
}

describe("torment scaling across zones", () => {
  it("re-scales a cached zone when the tier rises elsewhere", () => {
    const session = forestSession();
    const target = session.monsters.find((monster) => !monster.elite && monster.state !== "dead")!;
    expect(target).toBeTruthy();
    const before = target.maxHp!;

    // Leave the forest, raise Torment in the marsh, come back.
    expect(session.fastTravel("marsh")).toBe(true);
    expect(session.setTorment(2)).toBe(true);
    expect(session.fastTravel("forest")).toBe(true);

    const restored = session.monsters.find((monster) => monster.uid === target.uid)!;
    expect(restored).toBeTruthy();
    // Torment 2 multiplies monster health by 1.55 over the plain game.
    expect(restored.maxHp!).toBeGreaterThan(before);
    expect(restored.maxHp! / before).toBeCloseTo(1.55, 1);
    expect(session.save.torment).toBe(2);
  });
});
