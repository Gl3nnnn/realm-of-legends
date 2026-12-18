import { describe, expect, it } from "vitest";
import { GameSession, createCharacter, type InputState, type SimEvent } from "../src/index";
import { MONSTERS } from "../src/data/monsters";
import { monsterTell } from "../src/data/tells";
import type { EliteAffix } from "../src/types";

/**
 * An elite is the meanest creature in a zone and the one most worth dodging, so it is
 * the last thing that should swing out of nowhere. It used to: the attack branch
 * skipped the wind-up whenever `monster.elite` was set, on the belief that an affix
 * brought its own swing. No affix does — volatile bursts on death, venomous poisons a
 * normal hit, swift and armored change speed and guard. So an elite simply lost its
 * tell, and the table's own promise ("a heavy attack is always announced first")
 * became false for exactly the fights that mattered most.
 */
const IDLE: InputState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };
const AFFIXES: EliteAffix[] = ["swift", "armored", "venomous", "volatile"];

function forestSession(): GameSession {
  const save = createCharacter("Dodger", "warrior");
  save.zone = "forest";
  save.x = 72;
  save.y = 360;
  save.hp = 5000;
  return new GameSession(save);
}

/**
 * A wolf with the hero standing beside it, and every other body cleared off the field.
 *
 * The hero moves, not the wolf: walking a creature away from its spawn puts it past its
 * leash, and a leashed creature just walks home instead of fighting. The other creatures
 * are removed because the forest holds four wolves, and a wind-up from any of them would
 * satisfy a test meant to prove that *this* wolf announces its own.
 */
function cornered(session: GameSession, elite?: EliteAffix) {
  const wolf = session.monsters.find((candidate) => candidate.defId === "wolf");
  expect(wolf, "the forest should hold a wolf").toBeDefined();
  const monster = wolf!;
  session.monsters = [monster];
  monster.elite = elite;
  monster.state = "chase";
  monster.attackTimer = 0;
  session.save.x = monster.x + 20;
  session.save.y = monster.y;
  return monster;
}

/**
 * How many wind-ups this creature was announced to make. The announcement is the point
 * of a tell, so the test reads the same log line a player reads. It is filtered by the
 * creature's own name: the forest holds more than one body, and counting every
 * "winds up a" in the zone would pass on a slime's wind-up while the wolf stayed silent.
 *
 * `step` returns the events it produced and empties the queue itself, so the return
 * value is the only place they can be read.
 */
function windUps(events: SimEvent[], name: string): number {
  const line = new RegExp(`${name} winds up a`);
  return events.filter((event) => event.type === "log" && line.test(event.text)).length;
}

function fight(session: GameSession, frames = 400): number {
  const wolf = session.monsters.find((candidate) => candidate.defId === "wolf")!;
  let total = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    total += windUps(session.step(0.1, { ...IDLE }), "Grey Wolf");
    // Hold the hero beside the wolf, so the fixture cannot drift out of range.
    session.save.x = wolf.x + 20;
    session.save.y = wolf.y;
    session.save.hp = 5000;
  }
  return total;
}

describe("an elite still announces its heavy attack", () => {
  it("keeps the wolf's wind-up for every elite affix", () => {
    expect(monsterTell("wolf"), "a wolf should have a tell at all").toBeDefined();

    for (const affix of AFFIXES) {
      const session = forestSession();
      cornered(session, affix);
      const tells = fight(session);
      expect(tells, `an ${affix} wolf never announced a heavy attack`).toBeGreaterThan(0);
    }
  });

  it("announces the same way an ordinary wolf of the same family does", () => {
    const plain = forestSession();
    cornered(plain);
    const plainTells = fight(plain);

    const elite = forestSession();
    cornered(elite, "armored");
    const eliteTells = fight(elite);

    expect(plainTells, "an ordinary wolf should wind up").toBeGreaterThan(0);
    expect(eliteTells, "an elite wolf should wind up too").toBeGreaterThan(0);
  });

  it("gives no tell to creatures that never use the melee branch", () => {
    expect(monsterTell("training_dummy"), "the dummy is not fought").toBeUndefined();
    for (const def of Object.values(MONSTERS)) {
      if (def.role === "support" || def.role === "ranged" || def.boss) {
        expect(monsterTell(def.id), `${def.id} does not use the melee branch`).toBeUndefined();
      }
    }
  });
});
