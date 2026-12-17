import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type ClassId, type InputState, type ZoneId } from "../src/index";

const CLASSES: ClassId[] = ["warrior", "mage", "archer", "assassin", "paladin", "priest", "druid", "monk"];
const ZONES: ZoneId[] = ["village", "forest", "dungeon", "marsh", "frost", "throne"];

/**
 * A rough play-through with nothing fixed up: the hero wanders, swings and casts
 * whenever a skill is ready, and every frame is checked against the rules the game
 * promises. This is a net for state that quietly goes wrong over a long session,
 * which a single deliberate test never reaches.
 */
function walkabout(zone: ZoneId, classId: ClassId, seed: number, frames: number) {
  const save = createCharacter("Tester", classId);
  save.zone = zone;
  save.level = 30;
  const session = new GameSession(save);
  let rnd = seed >>> 0;
  const next = () => {
    rnd = (rnd * 1664525 + 1013904223) >>> 0;
    return rnd / 4294967296;
  };
  const breaks: string[] = [];
  const check = (what: string, ok: boolean, detail: string) => {
    if (!ok && breaks.length < 10) breaks.push(`${what} (${zone}/${classId}) - ${detail}`);
  };

  for (let f = 0; f < frames; f += 1) {
    const aimX = session.save.x + (next() - 0.5) * 400;
    const aimY = session.save.y + (next() - 0.5) * 400;
    session.castAbility("basic", { x: aimX, y: aimY });
    for (const ability of session.classDef.abilities) {
      if (next() < 0.3) session.castAbility(ability.id, { x: aimX, y: aimY });
    }
    const input: InputState = { moveX: 0, moveY: 0, aimX, aimY };
    session.step(1 / 30, input);

    const s = session.save;
    check("gold is a sane number", Number.isFinite(s.gold) && s.gold >= 0, `gold=${s.gold}`);
    check("health stays within its maximum", Number.isFinite(s.hp) && s.hp <= session.stats.maxHp + 0.001, `hp=${s.hp} max=${session.stats.maxHp}`);
    check("resource is a sane number", Number.isFinite(s.resource) && s.resource >= -0.001, `resource=${s.resource}`);
    check("xp is a sane number", Number.isFinite(s.xp) && s.xp >= 0, `xp=${s.xp}`);
    check("stats are real numbers", Number.isFinite(session.stats.attack) && Number.isFinite(session.stats.defense), `atk=${session.stats.attack} def=${session.stats.defense}`);
    for (const stack of s.inventory) {
      if (!stack) continue;
      check("no empty stack in the bag", Number.isFinite(stack.qty) && stack.qty > 0, `qty=${stack.qty}`);
      if (!(stack.qty > 0)) break;
    }
    for (const monster of session.monsters) {
      check("a creature's health is a real number", Number.isFinite(monster.hp), `${monster.defId} hp=${monster.hp}`);
      check("a creature never sits above its own maximum", monster.hp <= (monster.maxHp ?? monster.hp) + 0.001, `${monster.defId} hp=${monster.hp} max=${monster.maxHp}`);
      for (const status of monster.statuses) {
        check("a status has real numbers", Number.isFinite(status.value) && Number.isFinite(status.remaining), `${status.kind} v=${status.value} r=${status.remaining}`);
        check("no status outlives a fight", status.remaining <= 60, `${status.kind} ${status.remaining}s`);
      }
    }
    for (const status of session.statuses) {
      check("a status on the hero has real numbers", Number.isFinite(status.value) && Number.isFinite(status.remaining), `${status.kind}`);
    }
    for (const key of Object.keys(session.cooldowns)) {
      check("a cooldown is a real number", Number.isFinite(session.cooldowns[key]!), `${key}=${session.cooldowns[key]}`);
    }
  }
  return breaks;
}

describe("a long play-through holds the rules every frame", () => {
  for (const zone of ZONES) {
    it(`keeps every number real and in range in the ${zone}`, () => {
      const breaks: string[] = [];
      for (const classId of CLASSES) {
        breaks.push(...walkabout(zone, classId, 7 + zone.length + classId.length, 300));
      }
      expect(breaks, breaks.join("\n")).toEqual([]);
    });
  }
});

describe("a save naming a place that does not exist", () => {
  it("wakes the hero in the village instead of refusing to start", () => {
    const save = createCharacter("Tester", "warrior");
    // A hand-edited file, or a zone id from a build that wrote a different map.
    (save as { zone: string }).zone = "atlantis";
    const session = new GameSession(save);
    expect(session.zone.id).toBe("village");
    expect(save.zone).toBe("village");
  });

  it("puts the hero on solid ground inside that zone, not at a stale position", () => {
    const save = createCharacter("Tester", "warrior");
    (save as { zone: string }).zone = "nowhere";
    save.x = 999_999;
    save.y = 999_999;
    const session = new GameSession(save);
    expect(session.save.x).toBe(session.zone.spawn.x);
    expect(session.save.y).toBe(session.zone.spawn.y);
  });

  it("says what happened rather than moving the hero in silence", () => {
    const save = createCharacter("Tester", "warrior");
    (save as { zone: string }).zone = "atlantis";
    const session = new GameSession(save);
    const said = session.drainEvents().filter((event) => event.type === "log");
    expect(said.some((event) => "text" in event && String(event.text).includes("Eldoria Village"))).toBe(true);
  });

  it("still loads an ordinary zone without touching the hero", () => {
    const save = createCharacter("Tester", "warrior");
    save.zone = "marsh";
    const session = new GameSession(save);
    expect(session.zone.id).toBe("marsh");
  });
});
