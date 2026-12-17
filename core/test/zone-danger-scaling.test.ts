import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../src/index";
import { ZONES } from "../src/generated/world-data";
import {
  scalingDeadliness,
  zoneLevelBandOf,
  zoneStrength,
} from "../src/worldLookup";
import { zoneDanger, zoneDangerFor, waypointRows } from "../src/sim/journal";
import { tormentTier } from "../src/data/torment";

/**
 * The map, the travel list and the arrival banner all answer one question: "is this
 * ground above me?" They used to answer it from the printed monster level alone, so
 * Nightmare and the Torment tiers - which multiply health and damage without touching
 * that level - left every label reading as though the realm was untouched.
 */

function heroIn(zone: keyof typeof ZONES, difficulty: "story" | "normal" | "nightmare", torment = 0): GameSession {
  const save = createCharacter("Tester", "warrior");
  save.zone = zone;
  save.difficulty = difficulty;
  save.torment = torment;
  save.level = 20;
  return new GameSession(save);
}

describe("the deadliness a difficulty dial adds", () => {
  it("reads exactly 1 when nothing is scaling anything", () => {
    expect(scalingDeadliness(undefined)).toBe(1);
    expect(scalingDeadliness({ hp: 1, attack: 1 })).toBe(1);
  });

  it("averages health and damage rather than taking one of them", () => {
    // Torment 1 is 1.25x health and 1.1x damage, so the creature is 17.5% deadlier.
    expect(scalingDeadliness({ hp: 1.25, attack: 1.1 })).toBeCloseTo(1.175, 6);
  });

  it("ignores nonsense instead of turning the label into NaN", () => {
    // A broken save must not print "NaN% deadlier" on a map row.
    const broken = scalingDeadliness({ hp: Number.NaN, attack: 1 });
    expect(Number.isFinite(broken)).toBe(true);
    expect(broken).toBe(1);
  });
});

describe("one band, shared by every panel", () => {
  it("gives the journal and the map the same level for every zone", () => {
    for (const zone of Object.values(ZONES)) {
      if (zone.safe) continue;
      const band = zoneLevelBandOf(zone.id);
      const danger = zoneDanger(zone.id);
      expect(band, `${zone.id} should have a band`).not.toBeNull();
      // The journal names the middle of the band the map prints as its ends.
      expect(danger.level, `${zone.id} level`).toBe(Math.round((band!.min + band!.max) / 2));
    }
  });
});

describe("a zone's verdict honours the rules in force", () => {
  it("calls ground the hero has outgrown hard once Torment makes it deadly again", () => {
    const forging = (
      ["story", "normal", "nightmare"] as const
    ).flatMap((difficulty) => [0, 5, 10].map((torment) => ({ difficulty, torment })));

    let caughtUnsafe = 0;
    for (const zone of Object.values(ZONES)) {
      if (zone.safe) continue;
      const band = zoneLevelBandOf(zone.id);
      if (!band) continue;
      // A hero comfortably above the zone: every creature here is well below them.
      const heroLevel = band.max + 6;

      for (const { difficulty, torment } of forging) {
        const plain = zoneStrength(zone.id, heroLevel);
        const scaledSession = heroIn(zone.id as keyof typeof ZONES, difficulty, torment);
        const scaled = zoneStrength(zone.id, heroLevel, scaledSession.difficultyScale);

        expect(plain, zone.id).not.toBeNull();
        expect(scaled, zone.id).not.toBeNull();
        // Reading the level alone always says the same thing, whatever the dials say.
        expect(plain!.min).toBe(scaled!.min);
        expect(plain!.max).toBe(scaled!.max);

        const extraPct = Math.round((scalingDeadliness(scaledSession.difficultyScale) - 1) * 100);
        if (extraPct >= 50) {
          expect(scaled!.verdict, `${zone.id} at ${difficulty} T${torment}, +${extraPct}%`)
            .not.toBe("safe");
          caughtUnsafe += 1;
        } else if (extraPct <= 0) {
          expect(scaled!.verdict, `${zone.id} at ${difficulty} T${torment}`).toBe("safe");
        }
      }
    }

    // The sweep has to have actually proved something, not passed on an empty loop.
    expect(caughtUnsafe).toBeGreaterThan(0);
  });

  it("turns a fair zone hard when Torment 10 more than doubles the danger", () => {
    const scaled = heroIn("marsh", "nightmare", 10);
    const band = zoneLevelBandOf("marsh")!;
    // One level below the weakest creature here: level alone says fair ground.
    const heroLevel = band.min - 1;

    const plain = zoneStrength("marsh", heroLevel);
    const dialled = zoneStrength("marsh", heroLevel, scaled.difficultyScale);

    expect(plain!.verdict).toBe("fair");
    expect(dialled!.verdict).not.toBe("fair");
    expect(dialled!.note ?? "").toContain("%");
  });

  it("names the extra deadliness in words, so the number is not a mystery", () => {
    const session = heroIn("marsh", "nightmare", 10);
    const extraPct = Math.round((scalingDeadliness(session.difficultyScale) - 1) * 100);
    expect(extraPct).toBeGreaterThanOrEqual(30);

    const strength = zoneStrength("marsh", 1, session.difficultyScale);
    expect(strength!.note).toContain(`${extraPct}% deadlier`);
  });
});

describe("the travel list agrees with the map", () => {
  it("shows the same danger a hero would find on arrival, at every difficulty", () => {
    for (const difficulty of ["story", "normal", "nightmare"] as const) {
      for (const torment of [0, 3, 10]) {
        const session = heroIn("village", difficulty, torment);
        session.save.waypoints = Object.keys(ZONES) as (keyof typeof ZONES)[];

        const rows = waypointRows(session.save, session.difficultyScale);
        expect(rows.length).toBe(Object.keys(ZONES).length);

        for (const row of rows) {
          const onMap = zoneStrength(row.id, session.save.level, session.difficultyScale);
          if (!onMap) {
            // Safe ground holds no danger to compare, so both sides must be quiet.
            expect(row.safe || row.danger.level === 1).toBe(true);
            continue;
          }
          expect(row.danger.level, `${row.id} level at ${difficulty} T${torment}`)
            .toBe(Math.round((onMap.min + onMap.max) / 2));
        }
      }
    }
  });

  it("reads a zone more kindly at Story than at Torment 10, never the other way round", () => {
    const rank = (verdict: string): number =>
      (["too easy", "fair", "risky", "deadly"] as string[]).indexOf(verdict);

    const story = heroIn("village", "story", 0);
    story.save.waypoints = ["marsh"];
    story.save.level = 14;

    const torment = heroIn("village", "nightmare", 10);
    torment.save.waypoints = ["marsh"];
    torment.save.level = 14;

    const kind = waypointRows(story.save, story.difficultyScale)[0]!;
    const harsh = waypointRows(torment.save, torment.difficultyScale)[0]!;

    expect(rank(kind.danger.verdict)).toBeLessThan(rank(harsh.danger.verdict));
  });
});

describe("difficulty itself is read, not guessed", () => {
  it("scales harder with every Torment tier, in the order the table lists them", () => {
    let previous = 0;
    for (let tier = 0; tier <= 10; tier += 1) {
      const settings = tormentTier(tier);
      const deadliness = scalingDeadliness({ hp: settings.hp, attack: settings.attack });
      expect(deadliness).toBeGreaterThanOrEqual(previous);
      previous = deadliness;
    }
    expect(previous).toBeGreaterThan(1);
  });

  it("agrees with the session's own scale, which is what the fights actually use", () => {
    const normal = heroIn("marsh", "normal", 0);
    const nightmare = heroIn("marsh", "nightmare", 0);

    // Both heroes sit in the same week, so the weekly mood cancels out and only the
    // difficulty dial is left to explain the difference.
    expect(nightmare.difficultyScale.hp / normal.difficultyScale.hp).toBeCloseTo(1.6, 6);
    expect(nightmare.difficultyScale.attack / normal.difficultyScale.attack).toBeCloseTo(1.35, 6);

    const higher = heroIn("marsh", "nightmare", 6);
    expect(higher.difficultyScale.hp).toBeGreaterThan(nightmare.difficultyScale.hp);
    expect(zoneDangerFor(higher.save, "marsh", higher.difficultyScale).verdict).toBeDefined();
  });
});
