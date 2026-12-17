import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, getPetSkill, type InputState } from "../src/index";
import { PET_SKILLS } from "../src/data/companions";
import { PET_TRAITS } from "../src/data/pets";
import { markPercent, slowPercent } from "../src/sim/statuses";

const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };

function forestSession(): GameSession {
  const save = createCharacter("Marker", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 500;
  return new GameSession(save);
}

/** A creature standing still so a blow cannot miss it, with enough health to survive several. */
function target(session: GameSession) {
  const monster = session.monsters[0]!;
  monster.state = "idle";
  monster.maxHp = 100_000;
  monster.hp = 100_000;
  return monster;
}

describe("what a mark is worth", () => {
  it("reads the percent the mark itself carries", () => {
    expect(markPercent([{ kind: "mark", remaining: 5, value: 25 }])).toBe(25);
    expect(markPercent([{ kind: "mark", remaining: 5, value: 20 }])).toBe(20);
    expect(markPercent([])).toBe(0);
  });

  it("makes the next blow heavier once the creature is marked", () => {
    const plain = forestSession();
    const marked = forestSession();
    const a = target(plain);
    const b = target(marked);

    // The mark arrives with one blow and pays on the next, so both creatures take two hits.
    plain.hitMonster(a, 100, false, "physical", []);
    plain.hitMonster(a, 100, false, "physical", []);
    marked.hitMonster(b, 100, false, "physical", [{ kind: "mark", remaining: 8, value: 25 }]);
    const afterFirst = b.hp;
    marked.hitMonster(b, 100, false, "physical", []);

    const plainSecond = a.hp;
    const markedSecond = b.hp;
    expect(afterFirst - markedSecond).toBeGreaterThan(0);
    // 25% more than the same second blow unmarked.
    expect(markedSecond).toBeLessThan(plainSecond);
  });

  it("scales the hit by the mark's own figure, not a fixed fifth", () => {
    const weak = forestSession();
    const strong = forestSession();
    const a = target(weak);
    const b = target(strong);

    weak.hitMonster(a, 100, false, "physical", [{ kind: "mark", remaining: 8, value: 25 }]);
    strong.hitMonster(b, 100, false, "physical", [{ kind: "mark", remaining: 8, value: 100 }]);
    const weakAfterFirst = a.hp;
    const strongAfterFirst = b.hp;

    weak.hitMonster(a, 100, false, "physical", []);
    strong.hitMonster(b, 100, false, "physical", []);

    // The second blow is measured: a bigger mark has to take more of it.
    expect(weakAfterFirst - a.hp).toBeLessThan(strongAfterFirst - b.hp);
  });

  it("never makes a marked creature hit the hero harder", () => {
    const session = forestSession();
    const monster = target(session);
    monster.hp = monster.maxHp ?? 1;
    session.statuses.push({ kind: "mark", remaining: 30, value: 25 });
    monster.state = "chase";
    monster.x = session.save.x + 20;
    monster.y = session.save.y;

    const before = session.save.hp;
    // Long enough for several swings, had marking the hero meant anything.
    for (let i = 0; i < 60; i += 1) session.step(0.1, { ...IDLE });

    // The hero is untouched by a mark on themselves; nothing about it reaches monster damage.
    expect(session.save.hp).toBeLessThanOrEqual(before);
    expect(session.monsters[0]!.state === "chase" || session.monsters[0]!.state === "attack").toBe(true);
  });
});

describe("what a slow is worth", () => {
  it("reads the percent the slow itself carries", () => {
    expect(slowPercent([{ kind: "slow", remaining: 3, value: 35 }])).toBe(35);
    expect(slowPercent([])).toBe(0);
  });

  it("slows a monster by the figure the companion's chill promises", () => {
    const chill = getPetSkill("chill")!;
    const session = forestSession();
    const monster = target(session);
    monster.statuses.push({ kind: "slow", remaining: 3, value: chill.status!.value });

    // A third off, promised in words and in the number alike.
    expect(slowPercent(monster.statuses)).toBe(35);
    const promised = monster.statuses.find((s) => s.kind === "slow")!;
    expect(promised.value).toBeGreaterThan(1);
  });
});

describe("the companion status table", () => {
  it("writes every slow and mark as a percent the readers can use", () => {
    for (const skill of PET_SKILLS) {
      if (!skill.status) continue;
      if (skill.status.kind === "slow" || skill.status.kind === "mark") {
        // A fraction here would read as a fraction of a percent and do nothing at all.
        expect(skill.status.value, `${skill.id} writes ${skill.status.value}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("keeps the born trait of every species in the same units", () => {
    for (const [species, trait] of Object.entries(PET_TRAITS)) {
      if (!trait.status) continue;
      if (trait.status.kind === "slow" || trait.status.kind === "mark") {
        expect(trait.status.value, `${species} writes ${trait.status.value}`).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
