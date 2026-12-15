import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";

// The purse caps at 9,999,999 gold (constants.ts). Selling or trading at that
// limit must never destroy the items or shards handed over for nothing.
const MAX_GOLD = 9_999_999;

function session(): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

describe("selling and trading at a full purse", () => {
  it("bulk material sales refuse instead of destroying the materials", () => {
    const s = session();
    s.save.gold = MAX_GOLD;
    s.save.inventory = [{ itemId: "iron_ore", qty: 5 }];
    expect(s.sellAllMaterials()).toBe(0);
    expect(s.countItem("iron_ore")).toBe(5);
    expect(s.save.gold).toBe(MAX_GOLD);
  });

  it("bulk junk sales refuse instead of destroying the gear", () => {
    const s = session();
    s.save.gold = MAX_GOLD;
    const weaponId = s.save.equipment.weapon!.itemId;
    s.save.inventory = [{ itemId: weaponId, qty: 1 }];
    expect(s.sellAllJunk()).toBe(0);
    expect(s.countItem(weaponId)).toBe(1);
  });

  it("a full purse trades no shards at all", () => {
    const s = session();
    s.save.gold = MAX_GOLD;
    s.save.descentShards = 500;
    expect(s.cashOutShards()).toBe(false);
    expect(s.save.descentShards).toBe(500);
  });

  it("a near-full purse spends only the shards the gold actually bought", () => {
    const s = session();
    s.save.gold = MAX_GOLD - 100;
    s.save.descentShards = 1_000;
    expect(s.cashOutShards()).toBe(true);
    expect(s.save.gold).toBe(MAX_GOLD);
    // 100 gold at 20 per shard buys 5 shards; the other 995 stay with the hero.
    expect(s.save.descentShards).toBe(995);
  });

  it("a normal purse trades every shard as before", () => {
    const s = session();
    s.save.gold = 0;
    s.save.descentShards = 10;
    expect(s.cashOutShards()).toBe(true);
    expect(s.save.gold).toBe(200);
    expect(s.save.descentShards).toBe(0);
  });

  it("a near-full purse refuses a single sale instead of clipping the price", () => {
    const s = session();
    s.save.gold = MAX_GOLD - 1;
    s.save.inventory = [{ itemId: "iron_ore", qty: 5 }];
    expect(s.sell(0, 5)).toBe(false);
    expect(s.countItem("iron_ore")).toBe(5);
    expect(s.save.gold).toBe(MAX_GOLD - 1);
  });

  it("a near-full purse refuses bulk material sales instead of clipping the price", () => {
    const s = session();
    s.save.gold = MAX_GOLD - 1;
    s.save.inventory = [{ itemId: "iron_ore", qty: 5 }];
    expect(s.sellAllMaterials()).toBe(0);
    expect(s.countItem("iron_ore")).toBe(5);
    expect(s.save.gold).toBe(MAX_GOLD - 1);
  });

  it("a near-full purse refuses bulk junk sales instead of clipping the price", () => {
    const s = session();
    s.save.gold = MAX_GOLD - 1;
    const weaponId = s.save.equipment.weapon!.itemId;
    s.save.inventory = [{ itemId: weaponId, qty: 1 }];
    expect(s.sellAllJunk()).toBe(0);
    expect(s.countItem(weaponId)).toBe(1);
    expect(s.save.gold).toBe(MAX_GOLD - 1);
  });

  it("a normal single sale still pays and removes the item", () => {
    const s = session();
    s.save.gold = 0;
    s.save.inventory = [{ itemId: "iron_ore", qty: 2 }];
    expect(s.sell(0, 2)).toBe(true);
    expect(s.countItem("iron_ore")).toBe(0);
    expect(s.save.gold).toBeGreaterThan(0);
  });
});
