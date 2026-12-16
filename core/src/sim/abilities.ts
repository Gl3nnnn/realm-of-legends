import type { AbilityDef, AbilityEffect, DamageType, MonsterInstance, Vec2 } from "../types";
import { PLAYER_RADIUS } from "../constants";
import { dist2, length, normalize } from "./geometry";
import { mergeStatus } from "./statuses";
import type { GameSession } from "./GameSession";
import { DAMAGE_COLORS } from "./GameSession";

/** Fires the ability's projectiles along the aim direction. */
export function castDirection(s: GameSession, ability: AbilityDef, dir: Vec2): void {
  const damageEffects = ability.effects.filter((e) => e.kind === "damage");
  if (damageEffects.length === 0) {
    castSelf(s, ability);
    return;
  }
  const dashEffect = ability.effects.find((effect) => effect.kind === "dash");
  if (dashEffect) {
    dash(s, dashEffect.amount ?? 80);
    const center = { x: s.save.x, y: s.save.y };
    const radius = damageEffects.find((effect) => effect.radius)?.radius ?? 40;
    const targets = s.monsters.filter((monster) =>
      monster.state !== "dead"
      && dist2(monster.x, monster.y, center.x, center.y) <= (radius + 12) ** 2
      && s.hasLineOfSight(center.x, center.y, monster.x, monster.y));
    const impactAbility = { ...ability, effects: ability.effects.filter((effect) => effect.kind !== "dash") };
    applyEffects(s, impactAbility, targets, center);
    return;
  }
  const healingOnHit = ability.effects
    .filter((effect) => effect.kind === "heal")
    .reduce((sum, effect) => sum + (effect.amount ?? 0) + (effect.scaling ?? 0) * s.stats.attack, 0);
  // Several arrows (like Multi-Shot) fan out in a tight spread instead of stacking.
  const count = damageEffects.length;
  const spreadStep = count > 1 ? 0.14 : 0;
  damageEffects.forEach((effect, index) => {
    const speed = effect.projectile?.speed ?? 430;
    const radius = effect.projectile?.radius ?? 6;
    const damageType = effect.damageType ?? "physical";
    const { damage, crit: rolledCrit } = s.effectDamage(effect, ability.id);
    const crit = damage > 0 && rolledCrit;
    const angle = (index - (count - 1) / 2) * spreadStep;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const aimX = dir.x * cos - dir.y * sin;
    const aimY = dir.x * sin + dir.y * cos;
    s.projectiles.push({
      uid: s.nextUid("p"),
      abilityId: ability.id,
      abilityName: ability.name,
      x: s.save.x + aimX * 14,
      y: s.save.y + aimY * 14,
      dirX: aimX,
      dirY: aimY,
      speed,
      ttl: Math.max(0, ability.range - 14) / speed,
      radius,
      damage,
      crit: crit ? 1 : 0,
      damageType,
      color: DAMAGE_COLORS[damageType],
      statuses: s.statusesFromEffects(ability.effects, damageType),
      owner: "player",
      healingOnHit: healingOnHit > 0 ? healingOnHit : undefined,
      armorPiercing: effect.armorPiercing,
      ricochetsRemaining: effect.ricochets,
      hitTargets: [],
    });
  });
}

/** Hits the monsters inside the area around a chosen point. */
export function castPoint(s: GameSession, ability: AbilityDef, point: Vec2): void {
  const radius = ability.effects.find((e) => e.radius)?.radius ?? 40;
  const cone = ability.effects.some((effect) => effect.shape === "cone");
  const direction = normalize(point.x - s.save.x, point.y - s.save.y);
  const range = Math.min(ability.range || 160, length(point.x - s.save.x, point.y - s.save.y));
  const targets = s.monsters.filter((m) =>
    m.state !== "dead"
    && (cone
      ? dist2(m.x, m.y, s.save.x, s.save.y) <= range ** 2
        && normalize(m.x - s.save.x, m.y - s.save.y).x * direction.x
          + normalize(m.x - s.save.x, m.y - s.save.y).y * direction.y >= Math.cos(Math.PI / 4)
      : dist2(m.x, m.y, point.x, point.y) <= (radius + 12) ** 2)
    && (cone
      ? s.hasLineOfSight(s.save.x, s.save.y, m.x, m.y)
      : s.hasLineOfSight(s.save.x, s.save.y, point.x, point.y)
        && s.hasLineOfSight(point.x, point.y, m.x, m.y)));
  if (targets.length === 0) {
    // A swing at nothing still makes a sound and draws a ring where the air was cut,
    // so a miss never feels like the key did not register.
    const angle = Math.atan2(point.y - s.save.y, point.x - s.save.x);
    s.emit({ type: "miss", abilityId: ability.id, x: point.x, y: point.y, angle });
  }
  const projectileEffects = ability.effects.filter((effect) => effect.kind === "damage" && effect.projectile);
  if (projectileEffects.length > 0) {
    projectileEffects.forEach((effect, index) => {
      const target = targets[index % Math.max(1, targets.length)];
      const aim = target ? { x: target.x - s.save.x, y: target.y - s.save.y } : { x: point.x - s.save.x, y: point.y - s.save.y };
      const dir = normalize(aim.x, aim.y);
      const speed = effect.projectile?.speed ?? 430;
      const damageType = effect.damageType ?? "physical";
      const { damage, crit } = s.effectDamage(effect, ability.id);
      s.projectiles.push({
        uid: s.nextUid("p"),
        abilityId: ability.id,
        abilityName: ability.name,
        x: s.save.x + dir.x * 14,
        y: s.save.y + dir.y * 14,
        dirX: dir.x,
        dirY: dir.y,
        speed,
        ttl: Math.max(0, ability.range - 14) / speed,
        radius: effect.projectile?.radius ?? 6,
        damage,
        crit: damage > 0 && crit ? 1 : 0,
        damageType,
        color: DAMAGE_COLORS[damageType],
        statuses: s.statusesFromEffects(ability.effects, damageType),
        owner: "player",
        armorPiercing: effect.armorPiercing,
        ricochetsRemaining: effect.ricochets,
        hitTargets: [],
        // This shot chose a creature, so it follows that creature rather than the
        // ground it stood on when the key was pressed.
        targetUid: target?.uid,
      });
    });
  }
  const directEffects = ability.effects.filter((effect) => effect.kind !== "damage" || !effect.projectile);
  if (directEffects.length > 0) applyEffects(s, { ...ability, effects: directEffects }, targets, point);
}

/** Affects the monsters around the hero, or heals and buffs the hero. */
export function castSelf(s: GameSession, ability: AbilityDef): void {
  const radius = ability.effects.find((e) => e.radius)?.radius ?? 72;
  const damageEffects = ability.effects.some((e) => e.kind === "damage");
  const targets = damageEffects
    ? s.monsters.filter((m) =>
      m.state !== "dead"
      && dist2(m.x, m.y, s.save.x, s.save.y) <= (radius + 12) ** 2
      && s.hasLineOfSight(s.save.x, s.save.y, m.x, m.y))
    : [];
  applyEffects(s, ability, targets, { x: s.save.x, y: s.save.y });
}

/** Hits the closest enemy in the aim direction, plus any enemies near it. */
export function castMelee(s: GameSession, ability: AbilityDef, dir: Vec2): void {
  const candidates = s.monsters
    .filter((m) => m.state !== "dead")
    .map((m) => ({ m, d: length(m.x - s.save.x, m.y - s.save.y), dot: normalize(m.x - s.save.x, m.y - s.save.y).x * dir.x + normalize(m.x - s.save.x, m.y - s.save.y).y * dir.y }))
    .filter((entry) => entry.d <= ability.range + 14 && (entry.d < 0.001 || entry.dot >= Math.cos(Math.PI / 3)) && s.hasLineOfSight(s.save.x, s.save.y, entry.m.x, entry.m.y))
    .sort((a, b) => b.dot - a.dot || a.d - b.d);
  const primary = candidates[0]?.m;
  const radius = ability.effects.find((e) => e.radius)?.radius;
  const targets = primary
    ? s.monsters.filter((m) =>
      m.state !== "dead"
      && (m === primary || (radius && dist2(m.x, m.y, primary.x, primary.y) <= radius * radius && s.hasLineOfSight(primary.x, primary.y, m.x, m.y))))
    : [];
  if (targets.length === 0) {
    if (ability.targeting === "melee" && dir.x !== 0) s.facing = dir.x > 0 ? "right" : "left";
    const angle = Math.atan2(dir.y, dir.x);
    const reach = ability.range > 0 ? ability.range : 30;
    s.emit({ type: "miss", abilityId: ability.id, x: s.save.x + dir.x * reach, y: s.save.y + dir.y * reach, angle });
  }
  applyEffects(s, ability, targets, primary ? { x: primary.x, y: primary.y } : { x: s.save.x + dir.x * 30, y: s.save.y + dir.y * 30 });
}

/**
 * The element a status from this ability should tick as.
 *
 * A dot rarely names its own element: it sits beside the damage effect that carried it.
 * Reading only the effect left it falling back to physical, so a flame that scalded for a
 * moment and then burned for three seconds ticked as a plain cut.
 */
function abilityElement(ability: AbilityDef, effect: AbilityEffect): DamageType {
  if (effect.damageType) return effect.damageType;
  const carrier = ability.effects.find((e) => e.damageType);
  return carrier?.damageType ?? "physical";
}

/** Applies each effect of an ability in order. */
export function applyEffects(s: GameSession, ability: AbilityDef, targets: MonsterInstance[], center: Vec2): void {
  for (const effect of ability.effects) {
    if (effect.kind === "damage") {
      const { damage, crit } = s.effectDamage(effect, ability.id);
      const statuses = s.statusesFromEffects(ability.effects, effect.damageType ?? "physical");
      if (targets.length === 0) continue;
      for (const target of targets) s.hitMonster(target, damage, crit, effect.damageType ?? "physical", statuses, effect.armorPiercing);
    } else if (effect.kind === "heal") {
      const amount = (effect.amount ?? 0) + (effect.scaling ?? 0) * s.stats.attack;
      s.healPlayer(amount);
    } else if (effect.kind === "buff" && effect.stat && effect.duration) {
      const existing = s.buffs.find((b) => b.name === (effect.name ?? ability.name) && b.stat === effect.stat);
      if (existing) {
        existing.remaining = Math.max(existing.remaining, effect.duration);
        existing.percent = Math.max(existing.percent, effect.percent ?? 0);
      } else {
        s.buffs.push({
          name: effect.name ?? ability.name,
          stat: effect.stat,
          percent: effect.percent ?? 20,
          remaining: effect.duration,
        });
      }
      s.emit({ type: "log", text: `${effect.name ?? ability.name} activated.`, tone: "good" });
    } else if (effect.kind === "shield") {
      s.addShield(effect.amount ?? 30, effect.duration ?? 8);
      s.emit({ type: "log", text: `A shield absorbs incoming damage.`, tone: "good" });
    } else if (effect.kind === "summon") {
      summon(s, effect);
    } else if (effect.kind === "knockback") {
      // Pushes each target away from the centre of the hit by its distance.
      const push = effect.amount ?? 40;
      for (const target of targets) {
        const away = normalize(target.x - center.x, target.y - center.y);
        s.pushMonster(target, away.x * push, away.y * push);
      }
    } else if (effect.kind === "dash") {
      dash(s, effect.amount ?? 80);
    } else if (effect.kind === "trap") {
      placeTrap(s, effect, center);
    } else if (effect.kind === "dot" || effect.kind === "slow" || effect.kind === "stun" || effect.kind === "mark") {
      if (targets.length === 0) continue;
      // The whole effect list is handed over, not the dot alone: the builder then finds the
      // element of the damage effect that carried it. Passing the dot alone made it fall
      // back to "physical" and wash the real element off a tick the damage effect had
      // already set.
      const statuses = s.statusesFromEffects(ability.effects, abilityElement(ability, effect));
      for (const target of targets) {
        for (const status of statuses) mergeStatus(target.statuses, status);
      }
    }
  }
}

/** Moves the hero forward in the aim direction, stopping at walls. */
export function dash(s: GameSession, distance: number): void {
  const dir = s.lastAim;
  const steps = 14;
  const step = distance / steps;
  for (let i = 0; i < steps; i += 1) {
    if (s.isBlockedAt(s.save.x + dir.x * step, s.save.y + dir.y * step, PLAYER_RADIUS)) break;
    s.save.x += dir.x * step;
    s.save.y += dir.y * step;
  }
}

/** Calls companions that fight beside the hero for a while. */
export function summon(s: GameSession, effect: AbilityEffect): void {
  const count = effect.summonCount ?? 1;
  const kind = effect.summonId === "skeleton_minion" ? "skeleton" : effect.summonId === "spirit_wolf" ? "wolf" : "familiar";
  const maxPets = 4;
  const summoned = Math.min(count, maxPets);
  if (s.pets.length + summoned > maxPets) s.pets.splice(0, s.pets.length + summoned - maxPets);
  for (let i = 0; i < summoned; i += 1) {
    const angle = (Math.PI * 2 * i) / summoned + s.rng.next();
    s.pets.push({
      uid: s.nextUid("pet"),
      kind,
      x: s.save.x + Math.cos(angle) * 28,
      y: s.save.y + Math.sin(angle) * 28,
      hp: 100,
      ttl: effect.summonDuration ?? 15,
      attackTimer: 0,
      damage: Math.round((8 + s.save.level * 2 + s.stats.attack * 0.4) * 10) / 10,
    });
  }
  s.emit({ type: "log", text: `${summoned > 1 ? summoned + " companions answer" : "A companion answers"} your call.`, tone: "good" });
}

/** Sets a trap on the ground that springs when a monster steps on it. */
export function placeTrap(s: GameSession, effect: AbilityEffect, center: Vec2): void {
  s.traps.push({
    uid: s.nextUid("trap"),
    x: center.x,
    y: center.y,
    radius: effect.radius ?? 40,
    damage: Math.round((effect.amount ?? 20) + (effect.scaling ?? 0) * s.stats.attack),
    kind: "snare",
    armed: true,
    rearmTimer: 0,
    rearmDelay: 0,
    statusEffect: { kind: "stun", remaining: effect.duration ?? 1.5, value: 0 },
  });
  s.emit({ type: "log", text: "A trap is set.", tone: "info" });
}
