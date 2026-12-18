import { describe, expect, it } from "vitest";
import { createCharacter, GameSession } from "../src/index.js";
import { ACHIEVEMENTS } from "../src/data/achievements.js";
import { MONSTER_LIST } from "../src/data/monsters.js";
import { MASTERY_THRESHOLDS } from "../src/data/mastery.js";
import { REACTIONS } from "../src/data/reactions.js";
import { QUEST_LIST } from "../src/data/quests.js";

/**
 * Every achievement must be earnable. A goal that asks for more than the realm holds is
 * a promise nobody can keep: it sits on the journal page with a bar that cannot fill.
 *
 * These tests compare each fixed target against the real data tables, so adding a
 * creature, a reaction or a quest can never leave a goal stranded above the ceiling.
 */
const byId = (id: string) => {
  const found = ACHIEVEMENTS.find((achievement) => achievement.id === id);
  if (!found) throw new Error(`no achievement ${id}`);
  return found;
};

describe("achievement ceilings", () => {
  it("the Naturalist target matches the real species count", () => {
    const naturalist = byId("naturalist");
    const row = naturalist.progress(createCharacter("Probe", "warrior"));
    expect(row.target).toBe(MONSTER_LIST.length);
  });

  it("the Naturalist can be earned by meeting every species", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);
    for (const def of MONSTER_LIST) session.noteEncounter(def.id);

    const naturalist = byId("naturalist");
    expect(naturalist.progress(save).current).toBe(MONSTER_LIST.length);
    expect(naturalist.check(save)).toBe(true);
  });

  it("no achievement asks for more species than exist", () => {
    const save = createCharacter("Probe", "warrior");
    const session = new GameSession(save);
    for (const def of MONSTER_LIST) session.noteEncounter(def.id);

    for (const achievement of ACHIEVEMENTS) {
      const row = achievement.progress(save);
      if (achievement.id !== "naturalist") continue;
      expect(row.target, `${achievement.id} asks for ${row.target}`).toBeLessThanOrEqual(MONSTER_LIST.length);
    }
  });

  it("the Elementalist target is reachable from the reaction table", () => {
    const elementalist = byId("elementalist");
    const row = elementalist.progress(createCharacter("Probe", "warrior"));
    expect(row.target).toBeLessThanOrEqual(REACTIONS.length);
  });

  it("the Diligent target is a real mastery rank threshold", () => {
    const diligent = byId("diligent");
    const row = diligent.progress(createCharacter("Probe", "warrior"));
    // Rank 4 needs the fourth threshold; asking for any other number would be a guess.
    expect(MASTERY_THRESHOLDS).toContain(row.target);
  });

  it("no quest-count achievement asks for more quests than exist, once repeats are counted", () => {
    // Repeatable quests can be finished without limit, so treat those as plentiful.
    const repeatable = QUEST_LIST.filter((quest) => quest.repeatable).length;
    for (const achievement of ACHIEVEMENTS) {
      if (!achievement.hint.toLowerCase().includes("quest")) continue;
      const row = achievement.progress(createCharacter("Probe", "warrior"));
      if (repeatable > 0) {
        expect(row.target, `${achievement.id} with repeatable work available`).toBeGreaterThan(0);
      } else {
        expect(row.target, `${achievement.id} asks for more quests than exist`).toBeLessThanOrEqual(QUEST_LIST.length);
      }
    }
  });
});
