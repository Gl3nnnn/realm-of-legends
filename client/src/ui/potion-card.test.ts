import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index";
import { itemDetailHtml } from "./helpers";

function boot(name = "Sip", chapel = 5): GameSession {
  const save = createCharacter(name, "warrior");
  // Each chapel level is worth 10% to every potion brewed in the village.
  save.village.chapel = chapel;
  const session = new GameSession(save);
  session.save.inventory[0] = { itemId: "health_potion", qty: 3 };
  session.save.inventory[1] = { itemId: "mana_potion", qty: 3 };
  return session;
}

describe("the potion card quotes the sip you actually get", () => {
  it("adds the chapel bonus to the health it promises", () => {
    const without = itemDetailHtml({ itemId: "health_potion", qty: 1 }, null, 0);
    const withBrew = itemDetailHtml({ itemId: "health_potion", qty: 1 }, null, 50);

    // The plain potion heals 60; a rebuilt chapel should promise 90.
    expect(without).toContain("Restores 60 health");
    expect(withBrew).toContain("Restores 90 health");
    expect(withBrew).toContain("50% from the chapel");
    expect(without).not.toContain("from the chapel");
  });

  it("never prints two different numbers for the same sip", () => {
    const withBrew = itemDetailHtml({ itemId: "health_potion", qty: 1 }, null, 50);

    // The written description must step aside once the stat line quotes the brewed amount.
    expect(withBrew).not.toContain("Restores 60 health");
    expect(withBrew.match(/Restores \d+ health/g)).toEqual(["Restores 90 health"]);
  });

  it("adds the same bonus to a resource potion", () => {
    const withBrew = itemDetailHtml({ itemId: "mana_potion", qty: 1 }, null, 30);

    expect(withBrew).toContain("Restores 78 resource");
    expect(withBrew).toContain("30% from the chapel");
  });

  it("never promises a smaller sip when the number is nonsense", () => {
    const negative = itemDetailHtml({ itemId: "health_potion", qty: 1 }, null, -40);

    expect(negative).toContain("Restores 60 health");
    expect(negative).not.toContain("from the chapel");
  });

  it("promises exactly what the game heals", () => {
    const session = boot();
    expect(session.villageEffects.potionPct).toBe(50);
    session.save.hp = 1;
    const promised = Number(/Restores (\d+) health/.exec(itemDetailHtml(session.save.inventory[0], null, session.villageEffects.potionPct))![1]);

    session.useItem(0);

    expect(session.save.hp - 1).toBe(promised);
  });

  it("promises exactly what the game restores", () => {
    const session = boot();
    session.save.resource = 0;
    const promised = Number(/Restores (\d+) resource/.exec(itemDetailHtml(session.save.inventory[1], null, session.villageEffects.potionPct))![1]);

    session.useItem(1);

    expect(session.save.resource).toBe(promised);
  });
});
