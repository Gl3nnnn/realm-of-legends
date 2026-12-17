import { describe, expect, it } from "vitest";
import { AFFIX_NOTES, type InspectInfo } from "./inspectInfo";
import { inspectText } from "./inspectText";

function info(over: Partial<InspectInfo> = {}): InspectInfo {
  return {
    name: "Mire Wisp",
    level: 14,
    hp: 60,
    maxHp: 60,
    x: 0,
    y: 0,
    ...over,
  };
}

describe("the hover card's health follows the fight", () => {
  it("prints the health the body has right now", () => {
    expect(inspectText(info({ hp: 42 })).meta).toContain("42 / 60 HP");
  });

  it("changes its rewrite key when the health changes, so the card is redrawn", () => {
    // The card only rewrites when this key moves. Health left out of the key was the
    // bug: the pointer lands, the fight carries on, and the card keeps reading full.
    const before = inspectText(info({ hp: 60 })).contentKey;
    const after = inspectText(info({ hp: 31 })).contentKey;
    expect(after).not.toBe(before);
  });

  it("keeps the same key while nothing has changed, so the card is not rewritten every frame", () => {
    expect(inspectText(info()).contentKey).toBe(inspectText(info()).contentKey);
  });

  it("does not re-measure the box just because a number moved", () => {
    // The box's height is set by the lines it prints, not by the digits in them.
    const full = inspectText(info({ hp: 60 }));
    const hurt = inspectText(info({ hp: 7 }));
    expect(hurt.layoutKey).toBe(full.layoutKey);
    expect(hurt.contentKey).not.toBe(full.contentKey);
  });

  it("never shows less than zero health", () => {
    expect(inspectText(info({ hp: -12 })).meta).toContain("0 / 60 HP");
  });

  it("rounds a barely-alive body up, so the card cannot read 0 while it still stands", () => {
    expect(inspectText(info({ hp: 0.4 })).meta).toContain("1 / 60 HP");
  });
});

describe("the hover card explains an elite", () => {
  it("names the affix in the title and explains its rule", () => {
    const text = inspectText(info({ elite: "armored" }));
    expect(text.name).toBe("Mire Wisp \u00b7 Armored");
    expect(text.note).toBe(AFFIX_NOTES.armored.note);
    expect(text.affixColor).toBe(AFFIX_NOTES.armored.color);
  });

  it("says nothing extra for an ordinary creature", () => {
    const text = inspectText(info());
    expect(text.name).toBe("Mire Wisp");
    expect(text.note).toBe("");
  });

  it("has a line for every affix the game can roll", () => {
    for (const affix of ["swift", "armored", "venomous", "volatile"] as const) {
      expect(AFFIX_NOTES[affix].note.length).toBeGreaterThan(10);
      expect(inspectText(info({ elite: affix })).note).toBe(AFFIX_NOTES[affix].note);
    }
  });

  it("re-measures the box when the affix line appears", () => {
    expect(inspectText(info({ elite: "swift" })).layoutKey).not.toBe(inspectText(info()).layoutKey);
  });
});

describe("the hover card names a weakness only when there is one", () => {
  it("quotes the bonus as a percentage", () => {
    const text = inspectText(info({ weakness: { type: "fire", bonus: 0.4, note: "Dry as old straw." } }));
    expect(text.weak).toBe("Weak to fire (+40%): Dry as old straw.");
    expect(text.weakColor).toBe("#ff9a5c");
  });

  it("stays quiet when the creature has no weakness", () => {
    expect(inspectText(info({ weakness: { type: "fire", bonus: 0, note: "Nothing." } })).weak).toBe("");
    expect(inspectText(info()).weak).toBe("");
  });
});
