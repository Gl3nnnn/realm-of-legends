import { describe, expect, it } from "vitest";
import { ZONES } from "../src/generated/world-data";
import { MONSTERS } from "../src/data/monsters";
import { zoneStrength } from "../src/worldLookup";

describe("zone strength", () => {
  it("reads the band from the creatures the zone actually places", () => {
    for (const zone of Object.values(ZONES)) {
      const strength = zoneStrength(zone.id, 1);
      if (zone.safe) {
        // Safe ground holds a training dummy, not danger, so it has no band at all.
        expect(strength).toBeNull();
        continue;
      }

      const levels = zone.monsterSpawns
        .map((spawn) => MONSTERS[spawn.id]?.level)
        .filter((level): level is number => level !== undefined);
      expect(strength).not.toBeNull();
      expect(strength!.min).toBe(Math.min(...levels));
      expect(strength!.max).toBe(Math.max(...levels));
    }
  });

  it("calls a zone well above a low hero deadly and names the gap", () => {
    const marsh = zoneStrength("marsh", 1);
    expect(marsh?.verdict).toBe("deadly");
    expect(marsh?.note).toContain("Levels");
  });

  it("calls a zone fair once the hero has caught up, and safe once past it", () => {
    const frost = zoneStrength("frost", 1);
    expect(frost?.verdict).toBe("deadly");

    const fresh = zoneStrength("frost", frost!.min);
    expect(fresh?.verdict).toBe("safe");

    const behind = zoneStrength("frost", frost!.min - 1);
    expect(behind?.verdict === "hard" || behind?.verdict === "fair").toBe(true);
  });

  it("never reports a band for a zone that holds nothing hostile", () => {
    expect(zoneStrength("village", 30)).toBeNull();
  });

  it("answers the same thing every time it is asked", () => {
    const first = zoneStrength("throne", 12);
    const second = zoneStrength("throne", 12);
    expect(second).toEqual(first);
  });
});
