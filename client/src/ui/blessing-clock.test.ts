import { describe, expect, it } from "vitest";
import { GameSession, createCharacter } from "../../../core/src/index";
import { npcPanelHtml } from "./screens";

/**
 * The shrine's blessing clock. A skill's buff lasts a few seconds and belongs to the fight,
 * not to the shrine: a hero who has bought nothing must never be told a blessing is running,
 * and one who has bought one must see the real time left.
 */

function boot(): GameSession {
  const save = createCharacter("Clock", "warrior");
  save.gold = 500;
  return new GameSession(save);
}

describe("shrine blessing clock", () => {
  it("reads zero when only a skill buff is running", () => {
    const session = boot();
    session.buffs.push({ name: "Blessing", stat: "attack", percent: 25, remaining: 8 });

    expect(session.blessingRemaining).toBe(0);
    expect(npcPanelHtml(session, "healer")).not.toContain("blessing-clock");
  });

  it("reports a bought blessing and shows it at the shrine", () => {
    const session = boot();
    expect(session.buyBlessing("hearth")).toBe(true);

    expect(session.blessingRemaining).toBe(600);

    const html = npcPanelHtml(session, "healer");
    expect(html).toContain("blessing-clock");
    expect(html).toContain("A blessing is still on you: 10m 0s left.");
  });

  it("shows the longer of two bought blessings, not the skill buff on top", () => {
    const session = boot();
    session.buyBlessing("hunt");
    session.buffs.push({ name: "Battle Cry", stat: "attack", percent: 30, remaining: 3 });

    expect(session.blessingRemaining).toBe(600);
    expect(npcPanelHtml(session, "healer")).toContain("10m 0s left");
  });

  it("counts down as play continues", () => {
    const session = boot();
    session.buyBlessing("hearth");
    // A frame is clamped to a tenth of a second, so half a minute of play is 300 frames.
    for (let i = 0; i < 300; i += 1) session.step(0.1, {} as never);

    const left = session.blessingRemaining;
    expect(left).toBeLessThan(600);
    expect(left).toBeCloseTo(570, 0);
    expect(npcPanelHtml(session, "healer")).toContain("9m 30s left");
  });
});
