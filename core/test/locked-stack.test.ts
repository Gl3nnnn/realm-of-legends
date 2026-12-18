import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

/** A hero with an empty bag and an empty vault, ready for stack work. */
function boot() {
  const save = createCharacter("Locker", "warrior");
  save.inventory = Array.from({ length: 24 }, () => null);
  save.stash = Array.from({ length: 40 }, () => null);
  return new GameSession(save);
}

/**
 * Put a stack into its own square. `addItem` merges matching stacks, so a test that
 * needs two stacks of one material has to place the second square by hand.
 */
function place(session: GameSession, itemId: string, qty: number, locked = false) {
  const free = session.save.inventory.findIndex((stack) => stack === null);
  expect(free, "the test bag should have a free square").toBeGreaterThanOrEqual(0);
  session.save.inventory[free] = locked ? { itemId, qty, locked: true } : { itemId, qty };
  return free;
}

/** Every log line the simulation emitted since the last drain. */
function logTexts(session: GameSession): string[] {
  return session
    .drainEvents()
    .flatMap((event) => (event.type === "log" ? [event.text] : []));
}

describe("a locked stack stays put", () => {
  it("survives the bulk material sale and says what was kept", () => {
    const session = boot();
    place(session, "iron_ore", 5, true);
    const goldBefore = session.save.gold;

    const gained = session.sellAllMaterials();

    expect(gained).toBe(0);
    expect(session.save.gold).toBe(goldBefore);
    expect(session.countItem("iron_ore")).toBe(5);
    expect(logTexts(session).some((text) => text.includes("5 locked material"))).toBe(true);
  });

  it("sells the unlocked stacks beside it and leaves the locked one whole", () => {
    const session = boot();
    place(session, "iron_ore", 4, true);
    place(session, "iron_ore", 2);
    place(session, "wolf_pelt", 3);

    const gained = session.sellAllMaterials();

    expect(gained).toBeGreaterThan(0);
    expect(session.countItem("iron_ore")).toBe(4);
    expect(session.countItem("wolf_pelt")).toBe(0);
    expect(session.save.inventory.some((stack) => stack?.itemId === "iron_ore" && stack.locked)).toBe(true);
    expect(logTexts(session).some((text) => text.includes("locked material"))).toBe(true);
  });

  it("cannot be burned as fuel when fusing gems", () => {
    const session = boot();
    place(session, "gem_ruby", 3, true);

    const fused = session.fuseGems("gem_ruby");

    expect(fused).toBeNull();
    expect(session.countItem("gem_ruby")).toBe(3);
    expect(logTexts(session).some((text) => text.includes("locked"))).toBe(true);
  });

  it("fuses unlocked stones while a locked stack sits beside them", () => {
    const session = boot();
    const lockedSlot = place(session, "gem_ruby", 3, true);
    place(session, "gem_ruby", 3);

    const fused = session.fuseGems("gem_ruby");

    expect(fused).not.toBeNull();
    expect(session.save.inventory[lockedSlot]).toMatchObject({ itemId: "gem_ruby", qty: 3, locked: true });
    expect(session.countUnlockedItem("gem_ruby")).toBe(0);
  });

  it("counts and takes only unlocked stock", () => {
    const session = boot();
    place(session, "iron_ore", 4, true);
    place(session, "iron_ore", 2);

    expect(session.countItem("iron_ore")).toBe(6);
    expect(session.countUnlockedItem("iron_ore")).toBe(2);
    expect(session.removeUnlockedItem("iron_ore", 3)).toBe(false);
    expect(session.countItem("iron_ore")).toBe(6);
    expect(session.removeUnlockedItem("iron_ore", 2)).toBe(true);
    expect(session.countItem("iron_ore")).toBe(4);
  });
});
