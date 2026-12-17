import { ITEMS, GEM_ITEM_IDS, createItemInstance, isEquippable } from "../data/items";
import { getMonster, SUMMON_IDS } from "../data/monsters";
import { STORY_CHAPTERS, NG_PLUS_HOLLOW_ENDING } from "../data/story";
import { length } from "./geometry";
import { markPercent, mergeStatus } from "./statuses";
import { writeDiary } from "./diary";
import type { DamageType, ItemStack, MonsterInstance, StatusInstance } from "../types";
import type { GameSession } from "./GameSession";

// Take damage that already has the hero's own reduction applied; kills the hero when hp reaches 0.
export function damagePlayer(s: GameSession, raw: number, source: string, damageType: DamageType = "physical", sourceUid = ""): void {
  if (s.dead) return;
  if (s.invulnerable > 0) {
    if (s.perfectDodgeTimer > 0) {
      s.perfectDodgeTimer = 0;
      s.rewardPerfectDodge();
    }
    if (s.elapsed - s.lastImmuneEvent > 0.35) {
      s.lastImmuneEvent = s.elapsed;
      s.emit({ type: "immune", x: s.save.x, y: s.save.y });
    }
    return;
  }
  const stats = s.stats;
  const reduced = raw * (1 - s.modifiers.damageReduction / 100);
  const mitigated = Math.max(1, Math.round(reduced * (100 / (100 + stats.defense * 2))));
  let damage = mitigated;
  // Spiked Hide and Thorn Mail: whatever hits the hero takes part of it back.
  const thorns = s.fightSpecials.thorns;
  if (thorns > 0 && sourceUid) {
    const attacker = s.monsters.find((monster) => monster.uid === sourceUid);
    if (attacker && attacker.state !== "dead" && !attacker.invulnerable) {
      const back = Math.max(1, Math.round(mitigated * (thorns / 100)));
      s.hitMonster(attacker, back, false, "physical", []);
    }
  }
  // Whatever lands is remembered for the death screen, so a loss actually teaches something.
  s.rememberHit(source, damage, damageType);
  if (s.shield > 0) {
    const absorbed = Math.min(s.shield, damage);
    s.shield -= absorbed;
    damage -= absorbed;
    if (absorbed > 0) s.emit({ type: "log", text: `Shield absorbs ${Math.round(absorbed)} damage.`, tone: "info" });
  }
  s.save.hp = Math.max(0, s.save.hp - damage);
  s.lastCombat = s.elapsed;
  // Any real hit breaks the clean streak and the hit chain, so both always mean something.
  if (damage > 0) s.breakCombo();
  if (damage > 0) s.resetKillStreak();
  if (damage > 0) s.emit({ type: "damage", target: "player", amount: Math.round(damage), crit: false, x: s.save.x, y: s.save.y, damageType });
  if (s.save.hp <= 0) s.killPlayer(source);
}

// Unlock the next story chapter once its boss has fallen, and replay the ending on later cycles.
export function advanceStoryFromBoss(s: GameSession): void {
  // A boss defeated out of order is still recorded, so its chapter unlocks when the earlier chapters are done.
  while (s.save.storyChapter < STORY_CHAPTERS.length - 1) {
    const nextChapter = STORY_CHAPTERS[s.save.storyChapter + 1];
    if (!nextChapter || !nextChapter.bossId || !s.save.defeatedBosses.includes(nextChapter.bossId)) break;
    s.save.storyChapter += 1;
    const next = STORY_CHAPTERS[s.save.storyChapter];
    s.emit({ type: "story", title: next.title, text: next.text, closing: next.closing, bossIndex: s.save.storyChapter - 1 });
  }
  // The final boss's ending changes on later cycles, so a replay has a new story to see.
  const finalChapter = STORY_CHAPTERS[STORY_CHAPTERS.length - 1];
  if (s.save.ngPlus > 0 && s.save.defeatedBosses.includes("hollow_king") && s.save.storyChapter === STORY_CHAPTERS.length - 1) {
    s.emit({ type: "story", title: finalChapter.title, text: finalChapter.text, closing: NG_PLUS_HOLLOW_ENDING, bossIndex: STORY_CHAPTERS.length - 1 });
  }
}

export function killMonster(s: GameSession, monster: MonsterInstance): void {
  if (monster.state === "dead") return;
  // The training dummy cannot die: it swallows every hit and pays nothing for it.
  if (monster.invulnerable) return;
  monster.state = "dead";
  const def = getMonster(monster.defId);
  // Arena, Descent and gauntlet bosses are echoes, not story kills: they pay the mode, not the chapter.
  const modeKill = monster.uid.startsWith("arena_") || monster.uid.startsWith("descent_") || monster.uid.startsWith("gauntlet_");
  // A boss that was already defeated never comes back, so it has no respawn timer.
  monster.respawnTimer = def.respawn > 0 && !def.boss ? def.respawn : 0;
  s.emit({ type: "death", who: "monster", defId: def.id, x: monster.x, y: monster.y, boss: def.boss });
  // Every death passes through here, so this is where a mode hears about its own kill.
  s.onModeKill(monster);
  // Deed credit belongs here too: this is the one place every death lands, whether it came
  // from a swing, a damage-over-time tick, a trap or a reaction chain. Crediting it in a
  // wrapper above this instead meant only some kill paths ever advanced a kill deed.
  s.settleRival(def.id);
  s.recordDeed("kills", def.boss ? 0 : 1);
  s.lastCombat = s.elapsed;
  const firstBossKill = !modeKill && def.boss && !s.save.defeatedBosses.includes(def.id);
  if (firstBossKill) {
    s.save.defeatedBosses.push(def.id);
    writeDiary(s.save, "boss", `Defeated ${def.name} in ${s.zone.name}.`);
    if (def.id === "bone_warden") s.openDungeonWing();
    // The boss deed counts the defeat that just happened, now that the push above has
    // landed. Reading it from outside this function meant only the paths that reused a
    // wrapper ever paid, and paying it separately would have counted the same boss twice.
    s.recordDeed("bosses", 1);
  }
  if (def.boss && !modeKill) advanceStoryFromBoss(s);
  // Lifetime counters, and the kill streak that a clean fight builds up.
  s.save.stats.monstersSlain += 1;
  // A kill with no wound since the last one was a fight won without a scratch.
  s.creditFlawlessFight();
  if (def.boss && firstBossKill) s.save.stats.bossesSlain += 1;
  // Glutton and the Reaper's Toll relic: a kill gives a little health back.
  const healOnKill = s.fightSpecials.healOnKill;
  if (healOnKill > 0) s.healPlayer(s.stats.maxHp * (healOnKill / 100));
  const petStageBefore = s.petStage.stage;
  // Only a hatched companion earns experience: kills made before the egg hatches
  // must not arrive pre-grown, and the total stops at the level-20 cap.
  if (s.save.companion?.hatched) {
    s.save.petXp = Math.min(19 * 140, s.save.petXp + (def.boss ? 60 : 6));
  }
  // The companion grows in stages: say so the moment it changes, so the player sees it happen.
  if (s.petStage.stage > petStageBefore) {
    s.emit({ type: "pet-stage", stage: s.petStage.stage, name: s.petStage.name });
    writeDiary(s.save, "loot", `${s.save.companion?.name ?? "Your companion"} grew into a ${s.petStage.name}.`);
  }
  s.bumpKillStreak();
  s.recordBurstKill(monster.x, monster.y);
  // A kill gives back a slice of every cooldown. It is small on purpose: a clean chain
  // speeds a fight up without ever letting a skill be held down forever.
  const killRefund = def.boss ? 4 : 1.4;
  for (const key of Object.keys(s.cooldowns)) {
    if (s.cooldowns[key] > 0) s.cooldowns[key] = Math.max(0, s.cooldowns[key] - killRefund);
  }
  if (s.dodgeCooldown > 0) s.dodgeCooldown = Math.max(0, s.dodgeCooldown - killRefund * 0.5);
  s.recordBountyKill(def.id);
  if (monster.elite === "volatile" && length(s.save.x - monster.x, s.save.y - monster.y) <= 90) {
    damagePlayer(s, def.attack * s.difficultyScale.attack * 1.4, `${def.name} (Volatile)`, "physical", monster.uid);
    s.emit({ type: "log", text: `${def.name} bursts in a volatile blast!`, tone: "bad" });
  }
  if (SUMMON_IDS.has(def.id)) return;
  // A boss pays its xp, gold and loot only on the first kill.
  if (def.boss && !firstBossKill) return;
  const eliteReward = monster.elite ? 1.5 : 1;
  if (def.xp > 0) s.gainXp(Math.round(def.xp * s.difficultyScale.xp * eliteReward));
  const gold = Math.round(s.rng.int(def.goldMin, def.goldMax) * s.difficultyScale.gold * eliteReward);
  if (gold > 0) s.gainGold(gold);
  const drops: ItemStack[] = [];
  // Rain and ash make the beasts leave a little more behind, and a red sky leaves more still.
  const weatherDrop = (1 + s.weather.effects.dropBonus / 100) * (1 + s.bloodMoonEffects.dropBonus);
  for (const entry of def.loot) {
    const dropChance = (monster.elite ? Math.min(1, entry.chance * 1.5) : entry.chance) * weatherDrop;
    if (!s.rng.chance(dropChance)) continue;
    const item = ITEMS[entry.itemId];
    const qty = s.rng.int(entry.min, entry.max);
    const instance = item && isEquippable(item) ? createItemInstance(entry.itemId, s.rng, 0, s.wishlistItems) : undefined;
    drops.push({ itemId: entry.itemId, qty: instance ? 1 : qty, instance });
  }
  // A boss leaves one gem behind, so the sockets fill from real fights and not only from the shop.
  if (def.boss && !modeKill) {
    drops.push({ itemId: s.rng.pick(GEM_ITEM_IDS), qty: 1 });
  }
  for (const drop of drops) {
    const item = ITEMS[drop.itemId];
    if (!item) continue;
    s.pushLoot({
      uid: s.nextUid("l"),
      itemId: drop.itemId,
      qty: drop.qty,
      x: monster.x + s.rng.between(-10, 10),
      y: monster.y + s.rng.between(-10, 10),
      ttl: 90,
      instance: drop.instance,
    });
    s.emit({ type: "loot", itemId: drop.itemId, qty: drop.qty, x: monster.x, y: monster.y });
  }
  s.recordKill(def.id);
}

export function hitMonster(
  s: GameSession,
  monster: MonsterInstance,
  raw: number,
  crit: boolean,
  damageType: DamageType,
  statuses: StatusInstance[],
  armorPiercing = false,
): void {
  if (monster.state === "dead") return;
  // A purse imp never takes the blow: it runs instead, which is the whole chase.
  if (monster.defId === "loot_imp" && monster.state !== "flee") {
    s.startImpFlee(monster);
    return;
  }
  const def = getMonster(monster.defId);
  const mods = s.modifiers;
  const specials = s.fightSpecials;
  // The dummy is a measuring stick: it takes the hit, reports it, and is never killed.
  // It does not build a combo, so a metered hit cannot charge an ultimate.
  if (monster.invulnerable) {
    const dummyHp = monster.maxHp ?? def.maxHp;
    const dummyMitigated = Math.max(1, Math.round(raw * (armorPiercing ? 1 : 100 / (100 + def.defense * 2.5))));
    monster.hp = dummyHp;
    s.recordDummyHit(dummyMitigated);
    s.emit({ type: "damage", target: "monster", uid: monster.uid, amount: dummyMitigated, crit, x: monster.x, y: monster.y, damageType });
    s.lastCombat = s.elapsed;
    return;
  }
  const marked = markPercent(monster.statuses);
  const maxHp = monster.maxHp ?? def.maxHp;
  // Executioner, Bloodletter and Reaper's Toll all make a low-health foe the better target.
  const execute = (monster.hp / maxHp <= 0.3 ? 1 + mods.execute / 100 : 1) * (monster.hp / maxHp <= 0.3 ? 1 + specials.execute / 100 : 1);
  const eliteDefense = monster.elite === "armored" ? 1.35 : 1;
  const defenseMultiplier = armorPiercing ? 1 : 100 / (100 + def.defense * 2.5 * eliteDefense);
  // Every creature has one element it cannot stand and one it barely feels, both printed in
  // the bestiary. A weakness pays as its own number below; a resistance is cut out of the hit
  // itself, so the same swing simply lands smaller and the boss card already said why.
  const element = s.elementFactor(def.id, damageType);
  const resisted = element < 1 ? element : 1;
  const mitigated = Math.max(1, Math.round(raw * defenseMultiplier * (1 + marked / 100) * execute * resisted));
  const weakness = element > 1 ? element : 1;
  const weaknessDamage = weakness > 1 ? Math.max(1, Math.round(mitigated * weakness) - mitigated) : 0;
  if (weakness > 1) s.recordWeaknessHit(def.id);
  if (element < 1) s.recordResistedHit(def.id);
  monster.hp -= weaknessDamage;
  if (weaknessDamage > 0) {
    s.emit({ type: "damage", target: "monster", uid: monster.uid, amount: weaknessDamage, crit: false, x: monster.x, y: monster.y, damageType });
  }
  // The hit itself carries how much was shrugged off, so the screen can say so. Without
  // it a resisted blow reads as an ordinary small number and the bestiary's warning is
  // the only place the player ever learns why.
  const resistNote = element < 1 ? element : undefined;
  // A landed hit builds the momentum chain, which is what a clean fight is made of.
  s.bumpCombo();
  monster.hp -= mitigated;
  // Small blows chip a heavy body's guard and big ones knock it out. A broken guard
  // staggers, which is the window a light class needs to win a heavy fight.
  if (monster.poiseMax && monster.poise !== undefined) {
    monster.poise -= Math.max(1, Math.round(mitigated * 0.45 + (crit ? 6 : 0)));
    if (monster.poise <= 0) {
      monster.poise = monster.poiseMax;
      monster.poiseDelay = 2;
      monster.statuses.push({ kind: "stun", remaining: 0.55, value: 0 });
      s.emit({ type: "poise-break", uid: monster.uid, x: monster.x, y: monster.y });
    }
  }
  // A shove that ends against stone hurts more than one that ends in open ground.
  // A heavy blow near a secret wall breaks it open and the room behind pays out.
  s.crackSecretWall(monster.x, monster.y, mitigated, crit);
  if (monster.poiseMax && (monster.slamLock ?? 0) <= s.elapsed) {
    const dx = monster.x - s.save.x;
    const dy = monster.y - s.save.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (s.isBlockedAt(monster.x + (dx / dist) * (def.radius + 5), monster.y + (dy / dist) * (def.radius + 5), 2)) {
      const slam = Math.max(1, Math.round(mitigated * 0.6));
      monster.hp -= slam;
      monster.slamLock = s.elapsed + 1.2;
      s.emit({ type: "wall-slam", x: monster.x, y: monster.y, amount: slam });
    }
  }
  // Hitting a burning or frozen thing with a different element wakes a reaction for a little extra.
  const reactionBonus = s.wakeReaction(monster, damageType, mitigated);
  if (reactionBonus > 0) {
    const bonus = Math.max(1, Math.round(mitigated * reactionBonus));
    monster.hp -= bonus;
    s.emit({
      type: "damage",
      target: "monster",
      uid: monster.uid,
      amount: bonus,
      crit: false,
      x: monster.x,
      y: monster.y,
      damageType,
    });
  }
  if (mitigated > s.save.stats.bestHit) s.save.stats.bestHit = mitigated;
  if (mods.lifesteal > 0) s.healPlayer(mitigated * (mods.lifesteal / 100));
  // Leech and the Blood Pact relic: every hit gives a little back, so a long run holds together.
  if (specials.lifesteal > 0) s.healPlayer(mitigated * (specials.lifesteal / 100));
  s.lastCombat = s.elapsed;
  s.emit({
    type: "damage",
    target: "monster",
    uid: monster.uid,
    amount: mitigated,
    crit,
    x: monster.x,
    y: monster.y,
    damageType,
    source: s.hatchlingHitting ? "hatchling" : undefined,
    resisted: resistNote,
  });
  for (const status of statuses) {
    if (status.kind === "poison" || status.kind === "burn") {
      // A resisted tick counts like a resisted blow. The hit that lit it can carry a
      // different element than the tick itself (a stronger burn taking the marker over,
      // for one), and then the count above never fired for this application: a kill
      // earned entirely by resisted ticks would leave the Records counter at zero and
      // its one teaching line unspoken. Only count here when the blow itself was not
      // already counted, so one application is never tallied twice.
      const tickElement = status.element ?? (status.kind === "burn" ? "fire" : "poison");
      if (element >= 1 && s.elementFactor(def.id, tickElement) < 1) s.recordResistedHit(def.id);
    }
    // The merge rule lives in statuses.ts: the stronger tick wins, and it brings its
    // element with it so a later flame actually melts what the first hit did not.
    mergeStatus(monster.statuses, status);
  }
  if (monster.hp <= 0) {
    if (mods.healOnKill > 0) s.healPlayer(s.stats.maxHp * (mods.healOnKill / 100));
    killMonster(s, monster);
  }
}
