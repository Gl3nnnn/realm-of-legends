import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type InputState } from "../src/index";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function forestSession(): GameSession {
  const save = createCharacter("Stunned", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 500;
  return new GameSession(save);
}

/** A blow from a creature that leaves the hero stunned, the way a boss telegraph does. */
function stunHero(session: GameSession): void {
  session.statuses.push({ kind: "stun", remaining: 1.2, value: 0 });
}

describe("a stun holds the whole hero", () => {
  it("refuses the basic attack while stunned", () => {
    const session = forestSession();
    expect(session.castAbility("basic", { x: 400, y: 360 })).toBe(true);

    session.cooldowns = {};
    stunHero(session);
    expect(session.castAbility("basic", { x: 400, y: 360 })).toBe(false);
  });

  it("refuses a skill while stunned, and spends nothing for the attempt", () => {
    const session = forestSession();
    stunHero(session);
    session.save.resource = session.stats.maxResource;
    const before = session.save.resource;

    const skill = session.classInfo.abilities[0]!.id;
    expect(session.castAbility(skill, { x: 400, y: 360 })).toBe(false);
    expect(session.save.resource).toBe(before);
    expect(session.cooldowns[skill] ?? 0).toBe(0);
  });

  it("lets the hero act again the moment the stun runs out", () => {
    const session = forestSession();
    stunHero(session);

    // The status ticks away in real frames, so the test walks the clock the same way.
    for (let i = 0; i < 90; i += 1) session.step(1 / 60, IDLE);
    expect(session.statuses.some((status) => status.kind === "stun")).toBe(false);

    session.cooldowns = {};
    session.save.resource = session.stats.maxResource;
    expect(session.castAbility("basic", { x: 400, y: 360 })).toBe(true);
  });

  it("still lets a stunned hero drink a potion", () => {
    const session = forestSession();
    session.save.hp = 120;
    session.save.inventory.push({ itemId: "relic_potion_health_1", qty: 1 });
    stunHero(session);

    expect(session.drinkBestPotion()).toBe(true);
    expect(session.save.hp).toBeGreaterThan(120);
  });

  it("says why the cast was refused, once per stun", () => {
    const session = forestSession();
    stunHero(session);
    session.castAbility("basic", { x: 400, y: 360 });
    session.castAbility("basic", { x: 400, y: 360 });

    const said = session.drainEvents().filter((event) => event.type === "log" && /stunned/i.test(event.text));
    expect(said).toHaveLength(1);
  });
});
