import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

const IDLE = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, skills: [], dodge: false };

function forestSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

/** Fill every slot with a stack-1 weapon, so nothing merges and nothing is free. */
function fillBag(session: GameSession): void {
  session.save.inventory = session.save.inventory.map(() => ({
    itemId: "starter_stormcaller_rod",
    qty: 1,
  }));
}

/** Step the world and collect every log line it produced. */
function stepAndLog(session: GameSession, steps: number): string[] {
  const texts: string[] = [];
  for (let i = 0; i < steps; i += 1) {
    for (const event of session.step(0.1, IDLE)) {
      if (event.type === "log") texts.push(event.text);
    }
  }
  return texts;
}

function dropAtHero(session: GameSession, uid: string, ttl: number): void {
  session.loot.push({
    uid,
    itemId: "health_potion",
    qty: 1,
    x: session.save.x,
    y: session.save.y,
    ttl,
  });
}

describe("a drop under a full bag", () => {
  it("says the bag is full instead of failing silently", () => {
    const session = forestSession();
    fillBag(session);
    dropAtHero(session, "probe-drop", 60);

    const said = stepAndLog(session, 1).filter((text) => text.includes("bag is full"));
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("Health Potion");
    // The drop has to stay put so it can be taken once there is room.
    expect(session.loot.some((drop) => drop.uid === "probe-drop")).toBe(true);
  });

  it("does not repeat the line every frame", () => {
    const session = forestSession();
    fillBag(session);
    dropAtHero(session, "probe-drop", 60);

    const said = stepAndLog(session, 20).filter((text) => text.includes("bag is full"));
    expect(said).toHaveLength(1);
  });

  it("takes the drop the moment a square is free", () => {
    const session = forestSession();
    fillBag(session);
    dropAtHero(session, "probe-drop", 60);
    stepAndLog(session, 1);
    expect(session.loot.some((drop) => drop.uid === "probe-drop")).toBe(true);

    // Free one square, and the drop that was waiting at the hero's feet comes up.
    session.save.inventory[0] = null;
    stepAndLog(session, 1);

    expect(session.loot.some((drop) => drop.uid === "probe-drop")).toBe(false);
    expect(session.save.inventory.some((stack) => stack?.itemId === "health_potion")).toBe(true);
  });

  it("warns a blocked drop to free a square instead of telling it to walk over", () => {
    const session = forestSession();
    fillBag(session);
    dropAtHero(session, "probe-drop", 12);

    // Forty steps is four seconds, so the drop crosses the ten second warning line.
    const warning = stepAndLog(session, 40).filter((text) => text.includes("fades in a few seconds"));
    expect(warning).toHaveLength(1);
    expect(warning[0]).toContain("free a square");
  });
});
