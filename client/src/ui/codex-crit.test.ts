import { describe, expect, it } from "vitest";
import { CLASS_LIST, GameSession, createCharacter } from "@realm/core";
import { codexSectionHtml } from "./screens";

function codex(session: GameSession, search = ""): string {
  return codexSectionHtml(session, search);
}

/**
 * Read the codex the way a player does: one card per class. Each card starts with its own
 * frame, so splitting there keeps a class name that another card's text mentions from
 * stealing the wrong stat line.
 */
function critByClass(html: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const card of html.split(`<details class="codex-class`).slice(1)) {
    const name = card.match(/codex-name">([^<]+)</);
    const crit = card.match(/Crit (\d+)%/);
    if (name && crit) out.set(name[1].trim(), Number(crit[1]));
  }
  return out;
}

describe("the class codex stat line", () => {
  it("shows each class's real crit chance, not a rounded fraction", () => {
    const session = new GameSession(createCharacter("Tester", "warrior"));
    const shown = critByClass(codex(session));

    // Every class in the game, checked against the number the simulation fights with.
    for (const def of CLASS_LIST) {
      const expected = Math.round(def.base.crit * 100);
      expect(shown.get(def.name), `${def.name} is missing from the codex`).toBe(expected);
    }
  });

  it("never claims a class has no crit chance", () => {
    const session = new GameSession(createCharacter("Tester", "assassin"));
    const html = codex(session);

    // The bug rounded fractions to a whole number, so all 25 classes read "Crit 0%".
    expect(html).not.toContain("Crit 0%");
  });

  it("gives a crit class a different number from a tanky one", () => {
    const session = new GameSession(createCharacter("Tester", "warrior"));
    const shown = critByClass(codex(session));

    // The assassin crits four times as often as a warrior; the codex has to say so.
    expect(shown.get("Assassin")).toBe(20);
    expect(shown.get("Warrior")).toBe(5);
  });
});
