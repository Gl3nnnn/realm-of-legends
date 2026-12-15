import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

function villageSession(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "village";
  save.hp = 100;
  return new GameSession(save);
}

describe("friend gifts at full standing", () => {
  it("refuses the gift instead of eating it for nothing", () => {
    const session = villageSession();
    session.save.relationships.merchant = 10;
    session.addItem("gemstone", 1);
    expect(session.giveFriendGift("merchant")).toBe(false);
    expect(session.countItem("gemstone")).toBe(1);
    expect(session.save.relationships.merchant).toBe(10);
  });

  it("still takes a gift that raises standing", () => {
    const session = villageSession();
    session.save.relationships.merchant = 9;
    session.addItem("gemstone", 1);
    expect(session.giveFriendGift("merchant")).toBe(true);
    expect(session.countItem("gemstone")).toBe(0);
    expect(session.save.relationships.merchant).toBe(10);
  });
});
