import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, migrateSave } from "../src/index";

describe("junk filter persistence", () => {
  it("stays off after a reload instead of quietly switching back on", () => {
    const session = new GameSession(createCharacter("Tester", "warrior"));
    session.autoSalvageJunk = false;
    const reloaded = new GameSession(migrateSave(JSON.parse(JSON.stringify(session.snapshot()))));
    expect(reloaded.autoSalvageJunk).toBe(false);
    expect(reloaded.save.junkFilter).toBe(false);
  });

  it("defaults to on for a new hero and for an older save without the field", () => {
    const fresh = new GameSession(createCharacter("Tester", "warrior"));
    expect(fresh.autoSalvageJunk).toBe(true);

    const raw = JSON.parse(JSON.stringify(fresh.snapshot())) as Record<string, unknown>;
    delete raw.junkFilter;
    const migrated = migrateSave(raw);
    expect(migrated.junkFilter).toBe(true);
    expect(new GameSession(migrated).autoSalvageJunk).toBe(true);
  });
});
