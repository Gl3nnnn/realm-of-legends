import { describe, expect, it } from "vitest";
import { CLASS_LIST, GameSession, createCharacter } from "@realm/core";
import { codexSectionHtml, findSectionHtml } from "./screens";

type Skill = { id: string; name: string; cost: number; cooldown: number };

/** A hero of the given class, ready to read the codex against. */
function boot(classId: string, name = "Reader"): GameSession {
  return new GameSession(createCharacter(name, classId as never));
}

/** Every skill of one class, in the order the codex draws them. */
function skillsOf(classId: string): Skill[] {
  const def = CLASS_LIST.find((entry) => entry.id === classId) as unknown as {
    basic: Skill;
    abilities: Skill[];
  };
  return [def.basic, ...def.abilities];
}

/**
 * The codex draws one card per class, so the card itself says which class its skills
 * belong to. Walking the cards in order avoids matching two classes that share a skill
 * name -- Primal Convergence is a different skill for the summoner and the elementalist.
 */
function codexCards(html: string): { classId: string; rows: { name: string; cost: number; cooldown: number }[] }[] {
  const cards: { classId: string; rows: { name: string; cost: number; cooldown: number }[] }[] = [];
  const order = CLASS_LIST.map((entry) => entry.id as string);
  const chunks = html.split(`<details class="codex-class`).slice(1);
  chunks.forEach((chunk, index) => {
    const rows: { name: string; cost: number; cooldown: number }[] = [];
    for (const row of chunk.split(`<li class="codex-skill`).slice(1)) {
      const name = row.match(/<strong>([^<]+)<\/strong>/);
      const meta = row.match(/codex-skill-meta">([^<]+)</);
      if (!name || !meta) continue;
      const cost = meta[1].match(/(\d+) resource/);
      if (!cost) continue;
      const cooldown = meta[1].match(/([\d.]+)s cooldown/);
      rows.push({
        name: name[1].trim().replace(/&#39;/g, "'").replace(/&amp;/g, "&"),
        cost: Number(cost[1]),
        cooldown: cooldown ? Number(cooldown[1]) : 0,
      });
    }
    cards.push({ classId: order[index] ?? "", rows });
  });
  return cards;
}

describe("the codex quotes what a skill really costs", () => {
  it("draws every class card with its own skills", () => {
    const cards = codexCards(codexSectionHtml(boot("warrior")));
    expect(cards.length, "one card per class").toBe(CLASS_LIST.length);
    for (const card of cards) {
      expect(card.rows.length, `${card.classId} drew no skills`).toBe(skillsOf(card.classId).length);
    }
  });

  it("quotes each class's own cost, so a foreign skill never reads as free", () => {
    const hero = boot("warrior");
    for (const card of codexCards(codexSectionHtml(hero))) {
      const skills = skillsOf(card.classId);
      card.rows.forEach((row, index) => {
        const skill = skills[index]!;
        expect(row.name, `row ${index} of ${card.classId}`).toBe(skill.name);
        expect(row.cost, `${card.classId} ${skill.name} cost`).toBe(hero.abilityCost(skill.id));
      });
    }
  });

  it("drops the cost and cooldown once mastery is earned", () => {
    const session = boot("warrior");
    const ability = session.classDef.abilities[0]!;
    const baseCost = session.abilityCost(ability.id);
    const baseCooldown = session.abilityCooldownDuration(ability.id);
    // Rank 5 mastery: 500 casts, worth a fifth off the cost and a good slice off the cooldown.
    session.save.abilityUses[ability.id] = 500;

    const masteredCost = session.abilityCost(ability.id);
    const masteredCooldown = session.abilityCooldownDuration(ability.id);
    expect(masteredCost, "mastery really does make the skill cheaper").toBeLessThan(baseCost);
    expect(masteredCooldown, "mastery really does make it quicker").toBeLessThan(baseCooldown);

    const card = codexCards(codexSectionHtml(session)).find((entry) => entry.classId === "warrior")!;
    const line = card.rows.find((row) => row.name === ability.name)!;
    expect(line, `${ability.name} is missing from the warrior card`).toBeTruthy();
    expect(line.cost, "the codex must quote the mastered cost, not the printed one").toBe(masteredCost);
    expect(line.cooldown, "the codex must quote the mastered cooldown").toBeCloseTo(masteredCooldown, 1);
  });

  it("quotes the same mastered figure in the search box", () => {
    const session = boot("warrior");
    const ability = session.classDef.abilities[0]!;
    session.save.abilityUses[ability.id] = 500;

    const html = findSectionHtml(session, ability.name);
    expect(html, `searching for ${ability.name} found nothing`).toContain(ability.name);
    const quoted = html.match(/(\d+) resource/);
    expect(quoted, `the search row for ${ability.name} shows no cost`).toBeTruthy();
    expect(Number(quoted![1]), "the search row must quote the mastered cost").toBe(session.abilityCost(ability.id));
  });
});
