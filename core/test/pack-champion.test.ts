import { describe, expect, it } from "vitest";
import { createCharacter, GameSession, MONSTERS, rivalGrudge } from "../src/index";
import type { MonsterInstance } from "../src/index";

/**
 * Pack champions.
 *
 * A zone can roll a pack: one creature is promoted to be its champion and two mates follow.
 * The promotion used to be painted on after the creature was built, so a champion wore an
 * elite affix with an ordinary body - the name promised a harder fight the numbers never
 * delivered. These pin the numbers to the name.
 */

const PACK_ZONE = "forest";

function sessionFor(seed: number): GameSession {
  const save = createCharacter(`Pack${seed}`, "warrior");
  save.zone = PACK_ZONE;
  save.x = 72;
  save.y = 360;
  save.hp = 100;
  return new GameSession(save);
}

/** The health the game itself says a creature of this species should have at this depth. */
function expectedMaxHp(session: GameSession, monster: MonsterInstance): number {
  const base = MONSTERS[monster.defId].maxHp ?? 0;
  return Math.max(
    1,
    Math.round(base * session.difficultyScale.hp * (monster.elite ? 1.6 : 1) * rivalGrudge(session.save.rival, monster.defId).hp),
  );
}

function leadersAcross(count: number): { leader: MonsterInstance; session: GameSession }[] {
  const found: { leader: MonsterInstance; session: GameSession }[] = [];
  for (let seed = 0; seed < count; seed += 1) {
    const session = sessionFor(seed);
    for (const leader of session.monsters.filter((m) => m.packLeader)) found.push({ leader, session });
  }
  return found;
}

describe("a pack champion is as strong as its name says", () => {
  it("wears an elite affix when it leads a pack", () => {
    const leaders = leadersAcross(60);
    expect(leaders.length).toBeGreaterThan(0);
    for (const { leader } of leaders) expect(leader.elite).toBeTruthy();
  });

  it("has the body of an elite, not an ordinary one", () => {
    // The exact rule, not a loose inequality: at difficulty 1.15 an ordinary body is
    // already above the definition's base, so only the elite's 60% proves the promotion
    // reached the numbers.
    const leaders = leadersAcross(60);
    expect(leaders.length).toBeGreaterThan(0);
    for (const { leader, session } of leaders) {
      expect(leader.maxHp).toBe(expectedMaxHp(session, leader));
      // And that is genuinely more than the same creature would have had unpromoted.
      const asPlain = expectedMaxHp(session, { ...leader, elite: undefined });
      expect(leader.maxHp ?? 0).toBeGreaterThan(asPlain);
    }
  });

  it("builds every creature in the zone by the same rule", () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const session = sessionFor(seed);
      for (const monster of session.monsters) {
        if (monster.invulnerable) continue;
        expect(monster.maxHp).toBe(expectedMaxHp(session, monster));
      }
    }
  });
});
