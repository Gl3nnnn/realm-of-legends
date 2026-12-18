import {
  COMBAT_TIMEOUT,
  AUTOLOOT_RADIUS,
  DODGE_COOLDOWN,
  DODGE_DURATION,
  DODGE_INVULN,
  DODGE_SPEED,
  INTERACT_RANGE,
  INVENTORY_SIZE,
  LOOT_WARN_SECONDS,
  MAX_LOOT_DROPS,
  PICKUP_RANGE,
  PERFECT_DODGE_WINDOW,
  PLAYER_RADIUS,
  POTION_COOLDOWN,
  RESOURCE_LABELS,
  MAX_GOLD,
  MAX_SHARDS,
  STASH_CAPACITIES,
  STASH_SIZE,
  STASH_UPGRADE_COSTS,
  DUMMY_MONSTER_ID,
  DUMMY_RESET_SECONDS,
} from "../constants";
import { ALL_ABILITIES, getClass } from "../data/classes";
import {
  createItemInstance,
  getItem,
  getRecipe,
  isKeepsake,
  itemSellValue,
  shopPriceFor,
  ITEMS,
  ITEM_LIST,
  MAX_UPGRADE,
  canClassUse,
  isEquippable,
  itemStats,
  AFFIX_IDS,
  socketCount,
  socketedGems,
} from "../data/items";
import { ALL_GEM_ITEM_IDS, gemFuseTarget, getGem, isGem } from "../data/gems";
import { getVillageBuilding, villageEffects, villageLevel, villageRows, VILLAGE_MAX_TIER } from "../data/village";
import { getPetGear, getPetSkill, petLoadoutBonus, petSkillsAvailable, type PetGearSlot } from "../data/companions";
import { forgedRunewords, runewordRows } from "../data/runewords";
import { petStageFor, nextPetStage, petTrait } from "../data/pets";
import { achievementReward, getAchievement } from "../data/achievements";
import { TORMENT_TIERS, tormentTier, unlockedTorment } from "../data/torment";
import { AWAKENING_COSTS, AWAKENING_MAX, awakeningRank, awakeningXpToNext } from "../data/awakening";
import { COSMETIC_AURAS, auraColor, getAura } from "../data/cosmetics";
import { MEDAL_LABELS, MEDAL_MODES, medalClock, medalCounts, medalFor, medalKey, medalRank, medalRows, medalTargets, type MedalMode, type MedalRow, type MedalTier } from "../data/medals";
import { FRIEND_GIFTS, FRIEND_KEEPSAKES, KEEPSAKE_HEARTS, KEEPSAKE_WORDS, friendRows, heartLevel, type FriendRow } from "../data/friends";
import { monsterTell } from "../data/tells";
import { GAMBLE_BLURB, GAMBLE_KINDS, GAMBLE_ODDS, GAMBLE_PRICE, gambleLuckBonus, gambleOddsLine, type GambleKind } from "../data/gamble";
import { BLOOD_MOON_ENDED, BLOOD_MOON_EFFECTS, BLOOD_MOON_RISING, BLOOD_MOON_WARNING, bloodMoonClock, bloodMoonState, type BloodMoonState } from "../data/bloodmoon";
import { MONSTERS, getMonster } from "../data/monsters";
import { HEAL_COST_PER_HP, HEAL_MIN_COST, NPCS, SHOPS } from "../data/npcs";
import { pendingAchievements, availableTitles } from "../data/achievements";
import { findReaction, REACTIONS, statusElement } from "../data/reactions";
import { masteryCostCut, masteryCooldownCut, masteryRows, rankFor, type MasteryState } from "../data/mastery";
import { writeDiary } from "./diary";
import { CLASS_INTROS, NG_PLUS_OPENINGS } from "../data/story";
import {
  getTalentChoice,
  talentBonuses,
  talentAbilityModifiers as computeTalentAbilityModifiers,
  talentModifiers as computeTalentModifiers,
  talentTierChosen,
  type TalentModifiers,
} from "../data/talents";
import { getZone, ZONES } from "../generated/world-data";
import { deriveStats, isAbilityUnlocked, rageDecayPerSecond, resourceRegen, unlockedAbilities, xpToNext, type DerivedStats } from "../progression";
import { Rng } from "../rng";
import { dist2, length, normalize, segmentDistanceSquared } from "./geometry";
import { travel, openChest, gatherNode } from "./world";
import { killPlayer, respawn, respawnMonster } from "./death";
import * as combat from "./combat";
import * as abilities from "./abilities";
import { mergeStatus, slowPercent } from "./statuses";
import * as quests from "./quests";
import { weatherFor, type WeatherState } from "./weather";
import * as bountyBoard from "./bounties";
import { bountyPayout } from "./bounties";
import type { BountyDef } from "./bounties";
import { blessingDay as blessingDayOf, getBlessing } from "../data/blessings";
import { bossLore } from "../data/boss-lore";
import { isWeaknessHit, monsterResistance, monsterWeakness, weaknessMultiplier, elementMultiplier } from "../data/weakness";
import { weaponElementOf } from "../data/weaponElements";
import { arenaWave, gauntletBoss, gauntletReward, GAUNTLET_BOSSES } from "../data/arena";
import {
  DESCENT_SEED_MAX,
  boonChoiceIds,
  descentBoon,
  descentPact,
  descentRelic,
  descentWave,
  type DescentBoon,
  type DescentPact,
  type DescentRelic,
  type DescentSpecial,
} from "../data/descent";
import {
  dailyReward,
  dailySeed,
  dayKey,
  previousDayKey,
  weekKey,
  weeklyModifierFor,
  weeklySeed,
  type DailyReward,
  type WeeklyModifier,
} from "../data/season";
import { DEEDS, getDeed, journeyLevelFor, journeyNextStop, journeyPointsToNext, JOURNEY_STOPS, TOTAL_DEED_POINTS } from "../data/journey";
import { pickRival, rivalFlavour, rivalGrudge, type RivalDef } from "../data/rival";
import { cloneSave } from "../save/schema";
import { LEVEL_CAP } from "../constants";
import type {
  AbilityDef,
  AbilityEffect,
  MemorialEntry,
  BuffInstance,
  CharacterSave,
  ChestSpawn,
  ClassDef,
  DamageType,
  Direction,
  EliteAffix,
  GatherSpawn,
  GroundLoot,
  InputState,
  InteractResult,
  ItemStack,
  LastRunRecord,
  MonsterDef,
  MonsterInstance,
  NpcSpawn,
  PetInstance,
  PortalDef,
  ProjectileInstance,
  QuestDef,
  QuestState,
  SimEvent,
  StatusInstance,
  TelegraphInstance,
  TrapInstance,
  Vec2,
  ZoneData,
  ZoneId,
} from "../types";

export const DAMAGE_COLORS: Record<DamageType, string> = {
  physical: "#ffeccb",
  fire: "#ff7a2e",
  ice: "#8fe6ff",
  arcane: "#c98bff",
  holy: "#ffe27a",
  shadow: "#9a5cf0",
  nature: "#6ff09a",
  poison: "#b8f04a",
};

const RESOURCE_GAIN: Record<ClassDef["resource"], number> = { rage: 9, energy: 6, mana: 4 };

/** Kills inside this window count as one burst, the way arena games tally a multi-kill. */
const BURST_WINDOW = 4;
/** What each tally is called, and what it pays on top of the kills themselves. */
const BURST_LABELS: Record<number, string> = { 2: "Double kill", 3: "Triple kill", 4: "Quadra kill" };
const BURST_GOLD: Record<number, number> = { 3: 25, 4: 60 };

export class GameSession {
  readonly save: CharacterSave;
  zone: ZoneData;
  monsters: MonsterInstance[] = [];
  pets: PetInstance[] = [];
  hatchlingAttackTimer = 0;
  hatchlingHitting = false;
  projectiles: ProjectileInstance[] = [];
  loot: GroundLoot[] = [];
  traps: TrapInstance[] = [];
  telegraphs: TelegraphInstance[] = [];
  statuses: StatusInstance[] = [];
  buffs: BuffInstance[] = [];
  cooldowns: Record<string, number> = {};
  shield = 0;
  shieldRemaining = 0;
  dodgeCooldown = 0;
  dodgeTimer = 0;
  invulnerable = 0;
  perfectDodgeTimer = 0;
  potionCooldown = 0;
  /** Set while a stun is holding the hero, so the refusal is said once per stun. */
  private stunRefusalSaid = false;
  /** Drink a healing potion by itself when health falls under this fraction (0 = off).
   *  Set from the client's preference so the rule lives with the rest of the fight maths. */
  autoPotionBelow = 0;
  dead = false;
  respawnTimer = 0;
  facing: Direction = "down";
  moving = false;
  animationTime = 0;
  elapsed = 0;

  events: SimEvent[] = [];
  rng: Rng;
  uidCounter = 1;
  readonly classDef: ClassDef;
  lastCombat = -999;
  gathered = new Set<string>();
  questSurvivalElapsed = new Map<string, number>();
  lastAim: Vec2 = { x: 0, y: 1 };
  dodgeDir: Vec2 = { x: 0, y: 1 };
  lastImmuneEvent = -999;
  /** Monsters killed in a row without being hit; shown as a chip and used by achievements. */
  killStreak = 0;
  /** Set the moment the hero is hurt, cleared by the next kill: a fight won without a scratch. */
  scratchedSinceKill = false;
  /** Recent kills, so a fast chain of them can be called out as one burst. */
  recentKills: { at: number; x: number; y: number }[] = [];
  /** Seconds since the hero last took damage, so a streak can be judged fairly. */
  hurtRecently = 0;
  private achievementTimer = 0;
  /** Weather is re-rolled a few times a second rather than every frame. */
  private weatherTimer = 0;
  private weatherState: WeatherState | null = null;
  /** Set when a fresh boss notices the hero, so its warning plays once per fight. */
  private bossSeen = new Set<string>();
  /** When the hero last asked to go home; blocks the recall until the marker runs out. */
  private recallBlockedUntil = 0;
  /** The biggest hit the hero has taken recently, shown on the death screen. */
  lastHitSource = "";
  lastHitAmount = 0;
  /** The heaviest single blow taken since the last recovery, for the death card. */
  private biggestHitSource = "";
  private biggestHitAmount = 0;
  /** Everything that has hurt the hero since the last recovery, newest last. */
  private hitLedger: { source: string; damage: number; type: DamageType }[] = [];
  /**
   * Ticking damage held back until it adds up to a whole point, so the ledger records
   * one honest line for a poison instead of forty empty ones. The source and element
   * follow whichever tick hurt most recently, and a death flushes whatever is held.
   */
  private dotLedgerHeld = 0;
  private dotLedgerSource = "";
  private dotLedgerType: DamageType = "poison";
  /**
   * The lifetime counters as they stood when this sitting began, so the Journal
   * can show what the last few hours actually added instead of only totals.
   */
  private sittingStart: Record<string, number> = {};
  /** When this sitting began, in milliseconds, for the pace lines. */
  private sittingStartedAt = Date.now();
  /** Seconds since the hero's feet last moved, used to count the distance walked. */
  private walkedSinceSample = 0;
  private lastStepX = 0;
  private lastStepY = 0;
  /** Set by combat when a reaction just fired, so the next hit does not pay for it twice. */
  private lastReactionAt = -999;
  /**
   * Momentum: the chain of hits landed without taking one. It builds on every
   * landed hit, breaks the moment something lands on the hero, and pays out at
   * milestones so a clean fight feels better than a scrappy one.
   */
  combo = 0;
  /** Seconds left before the chain expires on its own. */
  comboTimer = 0;
  /** The strongest chain reached this run, for the HUD's "best" line. */
  comboBest = 0;
  /** Set on the cast that triggers the ultimate, so the HUD can flash. */
  ultimateReady = false;
  /** The Hollow Ring run in progress, or null when the hero is not in the ring. */
  arenaWaveNumber = 0;
  arenaAlive = 0;
  arenaActive = false;
  private arenaAnnounced = -1;
  /** The Endless Descent run in progress. Boons last only for the run. */
  descentActive = false;
  descentWaveNumber = 0;
  descentAlive = 0;
  descentBoonIds: string[] = [];
  descentPendingBoons: string[] = [];
  descentSeed = 1;
  /** True while the Ring's gauntlet is running: one boss after another, no waves between. */
  gauntletActive = false;
  /** Index into GAUNTLET_BOSSES of the boss currently standing. */
  gauntletIndex = 0;
  gauntletAlive = 0;
  /** The chase in progress: a purse imp running for the zone edge. */
  /** Seconds the run in progress has taken. A run's clock is what a medal is measured against. */
  private ringClock = 0;
  private descentClock = 0;
  private gauntletClock = 0;
  /**
   * Waves the run in progress has actually cleared. The wave number counts the floor standing
   * on the ground, so it is one ahead of the work done and must never time a medal: a hero who
   * stepped in and straight back out would otherwise post a gold medal at depth one.
   */
  private ringCleared = 0;
  private descentCleared = 0;
  /**
   * Junk filter: when on, gear that is not worth keeping turns into ore the moment it is picked up.
   * It reads and writes the save directly, so turning it off survives a reload instead of
   * quietly switching back on and converting drops the player asked to keep.
   */
  get autoSalvageJunk(): boolean {
    return this.save.junkFilter ?? true;
  }
  set autoSalvageJunk(value: boolean) {
    this.save.junkFilter = value;
  }
  private fleeTimer = 0;
  private treasureTimer = 0;
  /** The one wall in each zone that hides a room, until a hard enough blow finds it. */
  private secretWall: { id: string; tx: number; ty: number } | null = null;
  /** The zone's own clock for ambushes and supply carts. */
  private zoneEventTimer = 60;
  /** The training dummy's meter: hits, total damage and clean chain since it was last reset. */
  dummyHits = 0;
  dummyDamage = 0;
  dummyCombo = 0;
  dummyBestHit = 0;
  /** Seconds of real time the current measuring run has been going. */
  private dummySeconds = 0;
  /** The finished run, kept so a new relic or talent can be compared against the last one. */
  private dummyLastDps = 0;
  private dummyLastDamage = 0;
  private dummyLastSeconds = 0;
  private dummyTimer = 0;
  private descentAnnounced = -1;
  /** Counters for the run in progress, so the recap card can report real numbers. */
  runGold = 0;
  runXp = 0;
  runKills = 0;
  runShards = 0;
  /** Blood Moons the hero has lived through, and the last run they finished. */
  bloodMoonSeen = 0;
  lastRun: LastRunRecord | null = null;
  /** The Blood Moon phase the log last spoke about, so each change prints once. */
  private bloodMoonPhase: "calm" | "warning" | "rising" = "calm";
  private zoneStates = new Map<string, { monsters: MonsterInstance[]; loot: GroundLoot[] }>();
  /** Floors restored from the save, handed back to their zone the first time it loads. */
  private savedLoot = new Map<string, GroundLoot[]>();
  private zoneLoaded = false;
  /**
   * Every kill leaves a body behind, and a body that never comes back never stops
   * being walked past. Counted down here so the sweep can go round after the fights.
   */
  private cullTimer = 0;
  /**
   * Every creature by uid, rebuilt once per frame. A guided shot asks where its target
   * is on every frame it is in the air, and answering that by scanning the whole list
   * made a busy zone cost a full sweep per shot, per frame. Rebuilt only when the
   * monster list itself changes, so it can never go stale mid-frame.
   */
  private monsterByUid = new Map<string, MonsterInstance>();

  constructor(save: CharacterSave) {
    this.save = save;
    this.classDef = getClass(save.classId);
    // A sitting is measured from here, so the Journal can report what this stretch
    // of play added rather than repeating the lifetime totals.
    this.sittingStart = { ...save.stats };
    this.sittingStartedAt = Date.now();
    this.rng = new Rng(save.rngState);
    // The floor each zone held when the hero last saved. Entries naming items that no
    // longer exist are dropped here, so a stale or tampered save cannot put a ghost
    // drop on the ground for the renderer to trip over.
    for (const [zoneId, drops] of Object.entries(save.lootByZone ?? {})) {
      const kept = (drops ?? []).filter((drop) => ITEMS[drop.itemId]);
      if (kept.length > 0) this.savedLoot.set(zoneId, kept);
    }
    // Bought blessings still running when the hero last saved. Only long ones are
    // restored, and each is rechecked here so a tampered save cannot invent a buff.
    this.buffs = (save.activeBuffs ?? [])
      .filter((buff) => buff.longLasting === true && buff.remaining > 0 && Number.isFinite(buff.remaining) && Number.isFinite(buff.percent) && buff.name.length > 0 && buff.name.length <= 40)
      .map((buff) => ({ ...buff }));
    // A save can reach the session without passing the file check - a hand-edited
    // file, a zone id from a later build, or a caller that built its own object.
    // Reading a missing zone gave `undefined`, and the copy inside loadZone threw on
    // its first array, so the whole game refused to start instead of putting the hero
    // somewhere they could walk out of. The village is always a safe floor to stand on.
    this.ensureKnownZone();
    this.zone = getZone(save.zone);
    this.loadZone();
    const stats = this.stats;
    this.save.hp = Math.max(0, Math.min(this.save.hp, stats.maxHp));
    this.save.resource = Math.max(0, Math.min(this.save.resource, stats.maxResource));
    if (!this.save.introShown) {
      this.save.introShown = true;
      this.emit({ type: "log", text: CLASS_INTROS[save.classId] ?? "Your adventure begins.", tone: "info" });
    }
  }

  get classInfo(): ClassDef {
    return this.classDef;
  }

  get statSources(): { label: string; value: string; tone: string }[] {
    const out: { label: string; value: string; tone: string }[] = [];
    const base = deriveStats(this.classDef, this.save.level, this.save.equipment, talentBonuses(this.save.classId, this.save.talents));
    const gearOnly = deriveStats(this.classDef, this.save.level, {}, talentBonuses(this.save.classId, this.save.talents));
    out.push({ label: `Class growth (level ${this.save.level})`, value: `${Math.round(gearOnly.attack)} attack`, tone: "common" });
    const gearAttack = base.attack - gearOnly.attack;
    if (Math.abs(gearAttack) >= 0.5) out.push({ label: "Gear and set bonuses", value: `${gearAttack > 0 ? "+" : ""}${Math.round(gearAttack)} attack`, tone: "rare" });
    const awakened = awakeningRank(this.save.awakening).powerPct;
    if (awakened > 0) out.push({ label: `Awakening ${this.save.awakening}`, value: `+${awakened}% to all`, tone: "legendary" });
    const relics = this.relicStats;
    if (relics.attack > 0 || relics.maxHp > 0) out.push({ label: "Relics kept forever", value: `+${Math.round(relics.attack)}% attack, +${Math.round(relics.maxHp)}% health`, tone: "epic" });
    const village = this.villageEffects;
    if (village.attackPct > 0 || village.defenseFlat > 0) out.push({ label: "Rebuilt village", value: `+${Math.round(village.attackPct)}% attack, +${Math.round(village.defenseFlat)} defence`, tone: "uncommon" });
    const pet = petStageFor(this.petLevel).bonus;
    const petLoadout = this.petLoadout;
    if (this.hasCompanion && pet.attack + petLoadout.attack > 0) out.push({ label: `${this.save.companion?.name ?? "Companion"} beside you`, value: `+${Math.round(pet.attack + petLoadout.attack)} attack, +${Math.round(pet.maxHp + petLoadout.maxHp)} health`, tone: "uncommon" });
    const boons = this.descentBonuses;
    if (boons.attack > 0 || boons.maxHp > 0) out.push({ label: "Descent boons this run", value: `+${Math.round(boons.attack)}% attack, +${Math.round(boons.maxHp)}% health`, tone: "rare" });
    if (this.buffs.length > 0) {
      const named = this.buffs.map((buff) => `${buff.stat} ${buff.percent > 0 ? "+" : ""}${Math.round(buff.percent)}%`).join(", ");
      out.push({ label: "Temporary buffs", value: named, tone: "legendary" });
    }
    return out;
  }

  /**
   * What this sitting has added to the hero's record, next to how long it has run.
   * Lifetime totals only ever climb, so without this a player who just cleared two
   * zones sees the same numbers they saw yesterday. Sorted by what moved most.
   */
  get sittingStats(): { label: string; value: string; note?: string }[] {
    const now = this.save.stats as unknown as Record<string, number>;
    const start = this.sittingStart;
    const gained = (key: string): number => Math.max(0, Math.round((now[key] ?? 0) - (start[key] ?? 0)));
    const rows: { label: string; value: string; note?: string; weight: number }[] = [];
    const add = (label: string, key: string, suffix = "", weight = 1): void => {
      const amount = gained(key);
      if (amount > 0) rows.push({ label, value: `${amount.toLocaleString()}${suffix}`, weight: amount * weight });
    };
    add("Monsters defeated", "monstersSlain", "", 1);
    add("Bosses defeated", "bossesSlain", "", 600);
    add("Quests finished", "questsCompleted", "", 200);
    add("Chests opened", "chestsOpened", "", 60);
    add("Gold earned", "goldEarned", "g", 0.4);
    add("Items found", "itemsFound", "", 20);
    add("Potions drunk", "potionsUsed", "", 15);
    add("Distance walked", "distanceWalked", " m", 1);
    add("Perfect dodges", "perfectDodges", "", 25);
    add("Times fallen", "deaths", "", 300);
    const minutes = Math.max(0, (Date.now() - this.sittingStartedAt) / 60000);
    rows.sort((a, b) => b.weight - a.weight);
    const timeNote = minutes >= 1 ? `in ${minutes < 60 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} h`}` : "just started";
    return rows.slice(0, 6).map((row, index) => (index === 0 ? { ...row, note: timeNote } : { label: row.label, value: row.value }));
  }

  /**
   * How much of the hero's final attack each source added. Every stage multiplies the
   * running number, so a share is what that stage contributed on top of the one before
   * it - added up, the shares equal the attack the sheet shows.
   */
  get attackShares(): { label: string; tone: string; attack: number; percent: number }[] {
    const talents = talentBonuses(this.save.classId, this.save.talents);
    const growth = deriveStats(this.classDef, this.save.level, {});
    const geared = deriveStats(this.classDef, this.save.level, this.save.equipment, talents);
    const stages: { label: string; tone: string; before: number; after: number }[] = [
      { label: "Class growth", tone: "common", before: 0, after: growth.attack },
    ];
    let running = growth.attack;
    const gearGain = geared.attack - running;
    if (Math.abs(gearGain) >= 0.5) {
      stages.push({ label: "Gear and set bonuses", tone: "rare", before: running, after: geared.attack });
      running = geared.attack;
    }
    const bump = (label: string, tone: string, percent: number) => {
      if (percent <= 0) return;
      const before = running;
      running *= 1 + percent / 100;
      stages.push({ label, tone, before, after: running });
    };
    // Two attack buffs stack, so they are summed into one stage instead of repeated rows.
    const buffPercent = this.buffs.filter((buff) => buff.stat === "attack").reduce((sum, buff) => sum + buff.percent, 0);
    bump("Temporary buffs", "legendary", buffPercent);
    bump("Descent boons this run", "rare", this.descentBonuses.attack);
    bump("Relics kept forever", "epic", this.relicStats.attack);
    bump(`Awakening ${this.save.awakening}`, "legendary", awakeningRank(this.save.awakening).powerPct);
    bump("Rebuilt village", "uncommon", this.villageEffects.attackPct);
    const petFlat = this.hasCompanion ? petStageFor(this.petLevel).bonus.attack + this.petLoadout.attack : 0;
    if (petFlat > 0) {
      const before = running;
      running += petFlat;
      stages.push({ label: `${this.save.companion?.name ?? "Companion"} beside you`, tone: "uncommon", before, after: running });
    }
    const final = running;
    if (final <= 0) return [];
    return stages
      .filter((stage) => stage.after - stage.before > 0)
      .map((stage) => ({
        label: stage.label,
        tone: stage.tone,
        attack: Math.round((stage.after - stage.before) * 10) / 10,
        percent: ((stage.after - stage.before) / final) * 100,
      }));
  }

  get stats(): DerivedStats {
    return this.computeStats();
  }

  get resourceLabel(): string {
    return RESOURCE_LABELS[this.classDef.resource];
  }

  /**
   * A slow day-and-night clock that follows play time rather than the real clock, so a session
   * always starts in the morning and the world darkens as the hero keeps adventuring.
   * One full day is twenty minutes of play.
   */
  get dayTime(): number {
    return (0.28 + this.save.playtime / 1200) % 1;
  }

  get dayPhase(): { key: "dawn" | "day" | "dusk" | "night"; label: string; icon: string } {
    const t = this.dayTime;
    if (t < 0.22) return { key: "night", label: "Night", icon: "🌙" };
    if (t < 0.34) return { key: "dawn", label: "Dawn", icon: "🌅" };
    if (t < 0.68) return { key: "day", label: "Day", icon: "☀" };
    if (t < 0.8) return { key: "dusk", label: "Dusk", icon: "🌇" };
    return { key: "night", label: "Night", icon: "🌙" };
  }

  /** Level of the hatched companion, earned from the experience it shares with the hero. */
  get petLevel(): number {
    // An unhatched egg has no level: experience an older save gathered while it
    // was still an egg sits on the save, but the egg is still just an egg.
    if (!this.hasCompanion) return 1;
    return Math.min(20, 1 + Math.floor(this.save.petXp / 140));
  }

  /** Experience still needed for the companion's next level, or 0 at the cap. */
  get petXpToNext(): number {
    if (!this.hasCompanion) return 140;
    if (this.petLevel >= 20) return 0;
    return 140 - (this.save.petXp % 140);
  }

  /** The species trait the companion was born with: element, bite, tempo and what it leaves behind. */
  get petTrait() {
    return petTrait(this.save.companion?.species);
  }

  /** How much the companion's own hits grow with its level, its stage and what it wears. */
  get petPower(): number {
    return (1 + (this.petLevel - 1) * 0.08) * petStageFor(this.petLevel).power * this.villageEffects.petPower * this.petLoadout.power;
  }

  /**
   * Seconds between the companion's bites. The species sets the base pace, and worn gear
   * buys it speed: a Warden's Collar promising +18% tempo had no reader at all, so a
   * collared companion bit exactly as often as a bare one. The panel shows this same
   * figure, so the pace on screen is the pace in the fight.
   */
  get petBiteInterval(): number {
    const base = 1.6 * this.petTrait.tempo;
    const hastened = base * (1 - Math.min(0.6, Math.max(0, this.petLoadout.tempo)));
    // A floor and a ceiling keep a nonsensical species or a stacked loadout from turning
    // the companion into a machine gun or a statue.
    return Math.min(3, Math.max(0.6, hastened));
  }

  /** The stage the companion has reached, and what it gives its hero. */
  get petStage() {
    return petStageFor(this.petLevel);
  }

  /** The next stage the companion is heading for, or null when it is already an Elder. */
  get petStageNext() {
    return nextPetStage(this.petLevel) ?? null;
  }

  /** Standing with one villager, from -10 to 10. */
  npcTrust(npcId: string): number {
    return Math.max(-10, Math.min(10, this.save.relationships[npcId] ?? 0));
  }

  /**
   * Trust turns into a real discount: every two points of standing with the villager who
   * keeps the shop or the shrine knocks 5% off, to a maximum of 15%.
   */
  private trustPercent(kind: "shop" | "heal"): number {
    let best = 0;
    for (const [id, def] of Object.entries(NPCS)) {
      if (kind === "heal" && !def.healer) continue;
      if (kind === "shop" && !def.shop) continue;
      best = Math.max(best, this.npcTrust(id));
    }
    return Math.min(15, Math.max(0, Math.floor(best / 2) * 5));
  }

  /** Percent off shop prices, earned by being kind to the merchant and by rebuilding the marketplace. */
  get shopDiscountPercent(): number {
    return Math.min(60, this.trustPercent("shop") + this.villageEffects.shopDiscountPct);
  }

  /** Percent off healing at the shrine, earned by being kind to the healer. */
  get healDiscountPercent(): number {
    return this.trustPercent("heal");
  }

  /** Titles the hero may wear right now. */
  get titles(): string[] {
    return availableTitles(this.save);
  }

  /** The weather over the hero's head right now, and what it is doing to them. */
  get weather(): WeatherState {
    if (!this.weatherState) this.weatherState = weatherFor(this.zone.id, this.save.playtime);
    return this.weatherState;
  }

  /** How much faster or slower the hero moves because of the sky. */
  get weatherMoveBonus(): number {
    return this.weather.effects.moveSpeed;
  }

  /**
   * The three jobs on the bounty board right now, plus anything finished after its block
   * passed. The board is rebuilt from the clock, the level and the save, and the HUD asks
   * for it twenty times a second, so the last answer is kept until one of those changes.
   */
  get bounties(): BountyDef[] {
    return this.bountyCacheFor();
  }

  private bountyCacheKey = "";
  private bountyCache: BountyDef[] = [];

  private bountyCacheFor(): BountyDef[] {
    const block = Math.floor(this.save.playtime / bountyBoard.BOUNTY_BLOCK_SECONDS);
    // Progress on any job changes the answer, so every job's counter is part of the key.
    let progress = "";
    for (const entry of this.save.bounties) progress += `${entry.key}:${entry.progress}:${entry.claimed ? 1 : 0},`;
    const key = `${this.save.id}|${this.save.level}|${block}|${progress}`;
    if (key !== this.bountyCacheKey) {
      this.bountyCacheKey = key;
      this.bountyCache = bountyBoard.currentBounties(this.save);
    }
    return this.bountyCache;
  }

  /** Bounty progress for one job, already capped at what it needs. */
  bountyProgress(key: string): number {
    return bountyBoard.bountyProgress(this.save, key);
  }

  /** Bounties finished and waiting to be collected. */
  get readyBountyCount(): number {
    return bountyBoard.readyBounties(this.save, this.bounties);
  }

  /**
   * Take the purse for a finished bounty. The reward grows with the streak of bounties
   * turned in without dying, so a careful run pays better than a reckless one.
   */
  claimBounty(key: string): boolean {
    const bounty = this.bounties.find((entry) => entry.key === key);
    if (!bounty) return false;
    if (this.bountyProgress(key) < bounty.need) {
      this.emit({ type: "log", text: `That bounty needs ${bounty.need} ${bounty.monsterName} kills.`, tone: "info" });
      return false;
    }
    const payout = bountyPayout(bounty, this.save.bountyStreak);
    const amount = payout.gold;
    // A purse at its limit would clip this payment and still spend the bounty.
    // Refuse before claiming, so the finished bounty waits until gold is spent.
    if (this.purseWouldClip(amount)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was claimed - spend some gold first.", tone: "bad" });
      return false;
    }
    if (!bountyBoard.markBountyClaimed(this.save, key, bounty.need)) return false;
    const gold = this.gainGold(amount);
    this.gainXp(payout.xp);
    this.save.bountyStreak += 1;
    this.save.stats.bountyGold = (this.save.stats.bountyGold ?? 0) + gold;
    const streakNote = payout.bonus > 1 ? ` (streak bonus +${Math.round((payout.bonus - 1) * 100)}%)` : "";
    this.emit({ type: "log", text: `Bounty paid: ${gold} gold and ${this.payoutXp(payout.xp)} XP${streakNote}.`, tone: "good" });
    return true;
  }

  /** Which blessing this hero can still buy today, and what it costs after trust. */
  blessingStatus(): { available: boolean; reason: string; cost: number } {
    const day = blessingDayOf(this.save.playtime);
    const available = this.save.blessingDay !== day;
    return {
      available,
      reason: available ? "" : "Elara can only bless you once a day.",
      cost: this.blessingCost(),
    };
  }

  /** Blessing price after the healer's trust discount. */
  blessingCost(base = 35): number {
    const off = this.healDiscountPercent;
    return Math.max(5, Math.round(base * (1 - off / 100)));
  }

  /** Buy one shrine blessing. One per in-game day, so it stays a treat rather than a crutch. */
  buyBlessing(id: string): boolean {
    if (this.dead) return false;
    const blessing = getBlessing(id);
    if (!blessing) return false;
    const day = blessingDayOf(this.save.playtime);
    if (this.save.blessingDay === day) {
      this.emit({ type: "log", text: "Elara can only bless you once a day. Come back tomorrow.", tone: "info" });
      return false;
    }
    const cost = this.blessingCost(blessing.cost);
    if (this.save.gold < cost) {
      this.emit({ type: "log", text: `That blessing costs ${cost} gold.`, tone: "bad" });
      return false;
    }
    this.save.gold -= cost;
    this.save.blessingDay = day;
    const existing = this.buffs.find((buff) => buff.name === blessing.buff.name);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, blessing.duration);
      existing.longLasting = true;
    } else this.buffs.push({ ...blessing.buff, remaining: blessing.duration, longLasting: true });
    this.syncLongBuffsToSave();
    this.emit({ type: "log", text: `${blessing.name} settles over you for ${Math.round(blessing.duration / 60)} minutes.`, tone: "good" });
    return true;
  }

  /**
   * Seconds of shrine blessing left, or 0 when none is running. Only bought blessings
   * count: a skill's few seconds are a fight buff, not a blessing, and reading them here
   * made the shrine claim time the hero had not bought.
   */
  get blessingRemaining(): number {
    return this.buffs
      .filter((buff) => buff.longLasting === true && buff.remaining > 0)
      .reduce((longest, buff) => Math.max(longest, buff.remaining), 0);
  }

  /**
   * Recall home: leave a fight behind and wake up at the village shrine. Free, instant, and
   * always available, but never during a boss fight so it cannot be used to skip one.
   */
  recallHome(): boolean {
    const blocked = this.recallBlock;
    if (blocked === "dead") return false;
    if (blocked === "cooldown") {
      this.emit({ type: "log", text: "You cannot gather yourself yet. Steady your breath.", tone: "info" });
      return false;
    }
    if (blocked === "boss") {
      this.emit({ type: "log", text: "Something will not let you leave. Deal with it first.", tone: "bad" });
      return false;
    }
    if (blocked === "run") {
      this.emit({ type: "log", text: "Finish or leave the run first.", tone: "bad" });
      return false;
    }
    if (blocked === "home") {
      this.emit({ type: "log", text: "You are already home.", tone: "info" });
      return false;
    }
    const village = ZONES.village;
    this.save.zone = "village";
    this.save.x = village.spawn.x;
    this.save.y = village.spawn.y;
    this.unlockWaypoint("village");
    this.dodgeTimer = 0;
    this.loadZone();
    this.recallBlockedUntil = this.elapsed + 6;
    this.emit({ type: "zone", zone: "village" });
    this.emit({ type: "log", text: "You follow Elara's light home to Eldoria Village.", tone: "good" });
    return true;
  }

  /** Whether the recall would work right now. */
  get canRecall(): boolean {
    return this.recallBlock === "ready";
  }

  /** Seconds until the recall's short cooldown runs out, for the HUD chip. */
  get recallCooldownRemaining(): number {
    return Math.max(0, this.recallBlockedUntil - this.elapsed);
  }

  /** Whether a live boss is close enough to hold the hero here. Shared by recall, fast travel
   * and portal travel - every way out of the zone, so a boss fight cannot be skipped by any
   * of them. Public because portal travel lives in world.ts. */
  get bossNearby(): boolean {
    return this.monsters.some((monster) => monster.state !== "dead" && getMonster(monster.defId).boss && length(this.save.x - monster.x, this.save.y - monster.y) < 320);
  }

  /** Whether a Hollow Ring run (arena, Descent or gauntlet) is live. Leaving the zone would
   * orphan it: loadZone swaps the run's monsters out but keeps its flags and counters, so the
   * run neither plays nor ends. Every way out of the zone refuses while one is live - the run
   * must be left properly first, exactly as death already ends it. */
  get runActive(): boolean {
    return this.arenaActive || this.descentActive || this.gauntletActive;
  }

  /**
   * Why a recall would be refused, or "ready". The HUD chip and `recallHome` both read this, so
   * what the button claims and what it does can never drift apart.
   */
  get recallBlock(): "ready" | "dead" | "cooldown" | "run" | "boss" | "home" {
    if (this.dead) return "dead";
    if (this.elapsed < this.recallBlockedUntil) return "cooldown";
    if (this.runActive) return "run";
    if (this.bossNearby) return "boss";
    if (this.save.zone === "village") return "home";
    return "ready";
  }

  /** Put on one of the earned titles, or fall back to the default one. */
  setTitle(title: string): boolean {
    if (!this.titles.includes(title)) return false;
    if (this.save.title === title) return false;
    this.save.title = title;
    this.emit({ type: "log", text: `You now go by ${title}.`, tone: "good" });
    return true;
  }

  /**
   * Hand out any achievement the hero has just earned. Cheap enough to call a couple of
   * times a second, and it never fires the same one twice.
   */
  checkAchievements(): boolean {
    const earned = pendingAchievements(this.save);
    if (earned.length === 0) return false;
    for (const achievement of earned) {
      this.save.achievements.push(achievement.id);
      this.emit({ type: "achievement", id: achievement.id, name: achievement.name, title: achievement.title });
      writeDiary(this.save, "achievement", `Earned ${achievement.name}.`);
    }
    return true;
  }

  /** Record a kill in the streak, and remember the best one the hero ever managed. */
  bumpKillStreak(): void {
    this.killStreak += 1;
    if (this.killStreak > this.save.stats.bestStreak) this.save.stats.bestStreak = this.killStreak;
    if (this.killStreak === 5 || this.killStreak === 10 || this.killStreak % 25 === 0) {
      this.emit({ type: "log", text: `${this.killStreak} kills in a row without a scratch!`, tone: "good" });
    }
  }

  /**
   * A kill lands. Kills that fall inside the burst window are tallied together, so the shell
   * can shout "Triple kill" instead of three separate lines in the log.
   */
  recordBurstKill(x: number, y: number): void {
    this.recentKills.push({ at: this.elapsed, x, y });
    this.recentKills = this.recentKills.filter((kill) => this.elapsed - kill.at <= BURST_WINDOW);
    const count = this.recentKills.length;
    if (!BURST_LABELS[count]) return;
    const last = this.recentKills[this.recentKills.length - 1];
    const span = Math.max(0.1, this.elapsed - this.recentKills[0].at);
    this.emit({ type: "multi-kill", count, label: BURST_LABELS[count], seconds: span, x: last.x, y: last.y });
    // A big burst pays a small bonus on top, so chaining bodies is worth doing on purpose.
    const bonus = BURST_GOLD[count] ?? 0;
    if (bonus > 0) {
      const gained = this.gainGold(bonus);
      if (gained > 0) this.emit({ type: "log", text: `${BURST_LABELS[count]} ${gained} gold in one breath.`, tone: "good" });
    }
  }

  /** Any hit taken ends the clean streak. */
  resetKillStreak(): void {
    if (this.killStreak >= 5) {
      this.emit({ type: "log", text: `Your ${this.killStreak}-kill streak ends.`, tone: "info" });
    }
    this.killStreak = 0;
    this.hurtRecently = 0;
    // The hero is scratched, so no fight won from here can be called flawless. Set here
    // because every wound arrives through this call: a blow, a trap, a burn, a fall.
    this.scratchedSinceKill = true;
  }

  /**
   * A fight ends. If no wound landed since the last kill, it was won without a scratch
   * and counts toward the Unbroken deed. The flag is cleared either way, so the next
   * fight starts clean.
   */
  creditFlawlessFight(): void {
    if (!this.scratchedSinceKill) this.save.stats.flawlessFights += 1;
    this.scratchedSinceKill = false;
  }

  get modifiers(): TalentModifiers {
    return computeTalentModifiers(this.save.classId, this.save.talents);
  }

  get abilityTalentModifiers(): ReturnType<typeof computeTalentAbilityModifiers> {
    return computeTalentAbilityModifiers(this.save.classId, this.save.talents);
  }

  /**
   * What the grudge is worth on this species right now: (1, 1) when no rival wears it.
   * Read at spawn, at rescale and on every blow, so a grudge is felt in the fight itself.
   */
  private grudgeFor(species: string): { hp: number; attack: number } {
    return rivalGrudge(this.save.rival, species);
  }

  get difficultyScale(): { hp: number; attack: number; xp: number; gold: number } {
    const base = this.save.difficulty === "story"
      ? { hp: 0.8, attack: 0.8, reward: 0.9 }
      : this.save.difficulty === "nightmare"
        ? { hp: 1.6, attack: 1.35, reward: 1.3 }
        : { hp: 1, attack: 1, reward: 1 };
    const cycle = 1 + this.save.ngPlus * 0.35;
    const weekly = this.weeklyModifier;
    // The Torment tier multiplies on top of everything else, so a tier is a real jump.
    const torment = tormentTier(this.save.torment);
    return {
      hp: base.hp * cycle * weekly.hp * torment.hp,
      attack: base.attack * cycle * weekly.attack * torment.attack,
      xp: base.reward * (1 + this.save.ngPlus * 0.15) * weekly.xp * torment.reward,
      gold: base.reward * (1 + this.save.ngPlus * 0.15) * weekly.gold * torment.reward,
    };
  }

  /**
   * Whether the scaling rules are locked for now. Difficulty and Torment rescale every
   * monster at once - health immediately, attack on the next blow - so changing them
   * beside a live boss would soften the fight, and raising them again before the killing
   * blow would pay the full reward for a weakened fight. The same holds inside a Ring
   * run, whose monsters are the prize being chased. True (and logged) when locked.
   */
  private scalingLocked(): boolean {
    if (this.bossNearby) {
      this.emit({ type: "log", text: "Something will not let you change that mid-fight. Finish it first.", tone: "bad" });
      return true;
    }
    if (this.runActive) {
      this.emit({ type: "log", text: "Finish or leave the run first.", tone: "bad" });
      return true;
    }
    return false;
  }

  setDifficulty(difficulty: CharacterSave["difficulty"]): boolean {
    if (this.dead) return false;
    if (!["story", "normal", "nightmare"].includes(difficulty)) return false;
    if (this.scalingLocked()) return false;
    this.save.difficulty = difficulty;
    this.rescaleAllMonsters();
    this.emit({ type: "log", text: `Difficulty set to ${difficulty}.`, tone: "info" });
    return true;
  }

  /** Re-scale every monster the session holds, in this zone and in the cached ones. */
  private rescaleAllMonsters(): void {
    const seen = new Set<string>();
    for (const monster of this.monsters) {
      seen.add(monster.uid);
      this.rescaleMonster(monster);
    }
    for (const state of this.zoneStates.values()) {
      for (const monster of state.monsters) {
        if (seen.has(monster.uid)) continue;
        seen.add(monster.uid);
        this.rescaleMonster(monster);
      }
    }
  }

  private rescaleMonster(monster: MonsterInstance): void {
    // The training dummy is fixed furniture, not a fight: scaling it would break its meter.
    if (monster.invulnerable) return;
    const def = getMonster(monster.defId);
    const previousMaxHp = monster.maxHp ?? def.maxHp;
    const nextMaxHp = Math.max(1, Math.round(def.maxHp * this.difficultyScale.hp * (monster.elite ? 1.6 : 1) * this.grudgeFor(monster.defId).hp));
    monster.hp = monster.state === "dead" ? 0 : Math.max(1, Math.round(monster.hp / previousMaxHp * nextMaxHp));
    monster.maxHp = nextMaxHp;
  }

  canNewGamePlus(): boolean {
    return this.save.ngPlus < 99 && this.save.defeatedBosses.includes("hollow_king");
  }

  startNewGamePlus(): boolean {
    if (!this.canNewGamePlus()) {
      const message = this.save.ngPlus >= 99
        ? "New Game+ has reached the maximum cycle."
        : "Defeat the Hollow King before beginning a new cycle.";
      this.emit({ type: "log", text: message, tone: "info" });
      return false;
    }
    if (this.runActive) {
      this.emit({ type: "log", text: "Finish or leave the run first.", tone: "info" });
      return false;
    }

    this.save.ngPlus += 1;
    this.save.storyChapter = 0;
    this.save.defeatedBosses = [];
    this.save.quests = [];
    this.save.openedChests = [];
    this.save.gatherCooldowns = {};
    this.save.zone = "village";
    this.zoneStates.clear();
    this.zoneLoaded = false;
    this.monsters = [];
    this.loot = [];
    // The floor belongs to the cycle it was dropped in: gear left lying in the forest
    // would otherwise be handed to a hero who has just begun the realm again.
    // Blessings go with it, for the same reason.
    this.savedLoot.clear();
    this.save.lootByZone = {};
    this.buffs = [];
    this.save.activeBuffs = [];
    this.cooldowns = {};
    const village = ZONES.village;
    this.save.x = village.spawn.x;
    this.save.y = village.spawn.y;
    this.loadZone();
    const stats = this.stats;
    this.save.hp = stats.maxHp;
    this.save.resource = this.classDef.resource === "rage" ? 0 : stats.maxResource;
    this.emit({ type: "zone", zone: "village" });
    this.emit({ type: "log", text: `New Game+ ${this.save.ngPlus} begins. The realm grows harsher.`, tone: "good" });
    const opening = NG_PLUS_OPENINGS[Math.min(this.save.ngPlus - 1, NG_PLUS_OPENINGS.length - 1)];
    this.emit({ type: "log", text: opening, tone: "info" });
    return true;
  }

  private computeStats(): DerivedStats {
    const base = deriveStats(this.classDef, this.save.level, this.save.equipment, talentBonuses(this.save.classId, this.save.talents));
    let attack = base.attack;
    let defense = base.defense;
    let maxHp = base.maxHp;
    let moveSpeed = base.moveSpeed;
    for (const buff of this.buffs) {
      if (buff.stat === "attack") attack *= 1 + buff.percent / 100;
      else if (buff.stat === "defense") defense *= 1 + buff.percent / 100;
      else if (buff.stat === "maxHp") maxHp *= 1 + buff.percent / 100;
      else if (buff.stat === "moveSpeed") moveSpeed *= 1 + buff.percent / 100;
    }
    // Descent boons and the relics bought with shards are permanent for the run, so they are folded in after temporary buffs.
    const boons = this.descentBonuses;
    attack *= 1 + boons.attack / 100;
    defense *= 1 + boons.defense / 100;
    maxHp *= 1 + boons.maxHp / 100;
    moveSpeed *= 1 + boons.moveSpeed / 100;
    // Relics are kept forever, so they count in every zone and every mode.
    const relics = this.relicStats;
    attack *= 1 + relics.attack / 100;
    defense *= 1 + relics.defense / 100;
    maxHp *= 1 + relics.maxHp / 100;
    moveSpeed *= 1 + relics.moveSpeed / 100;
    // Awakening ranks are the only reward for play past the cap, so they lift
    // the three numbers a finished hero already leans on.
    const awakening = awakeningRank(this.save.awakening).powerPct / 100;
    attack *= 1 + awakening;
    defense *= 1 + awakening;
    maxHp *= 1 + awakening;
    // A rebuilt village helps every hero on this account, so its bonus lands here too.
    const village = this.villageEffects;
    attack *= 1 + village.attackPct / 100;
    defense += village.defenseFlat;
    maxHp *= 1 + village.maxHpPct / 100;
    moveSpeed *= 1 + village.moveSpeedPct / 100;
    // A grown companion lends part of its strength to the hero it followed, and
    // its collar, charm and taught skill add a little more on top. An egg gives
    // its hero nothing at all until it hatches.
    if (this.hasCompanion) {
      const pet = petStageFor(this.petLevel).bonus;
      const petLoadout = this.petLoadout;
      const petGift = this.petTrait.hero;
      attack += pet.attack + petLoadout.attack + Math.round((pet.attack + petLoadout.attack) * ((petGift.attack ?? 0) / 100));
      maxHp += pet.maxHp + petLoadout.maxHp + Math.round((pet.maxHp + petLoadout.maxHp) * ((petGift.maxHp ?? 0) / 100));
      moveSpeed += pet.moveSpeed + petLoadout.moveSpeed + Math.round((pet.moveSpeed + petLoadout.moveSpeed) * ((petGift.moveSpeed ?? 0) / 100));
      defense += petLoadout.defense + Math.round(petLoadout.defense * ((petGift.defense ?? 0) / 100));
    }
    return {
      maxHp: Math.floor(maxHp),
      maxResource: base.maxResource,
      attack: Math.round(attack * 10) / 10,
      defense: Math.round(defense * 10) / 10,
      crit: base.crit,
      moveSpeed: Math.round(moveSpeed * 10) / 10,
      sellBonus: base.sellBonus,
    };
  }

  nextUid(prefix: string): string {
    this.uidCounter += 1;
    return `${prefix}_${this.uidCounter}`;
  }

  emit(event: SimEvent): void {
    this.events.push(event);
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /**
   * Puts a hero carrying an unknown zone id back in the village, saying so once, so a
   * bad id costs a walk home rather than the whole game.
   */
  private ensureKnownZone(): void {
    if (getZone(this.save.zone)) return;
    const from = String(this.save.zone ?? "");
    this.save.zone = "village";
    const start = getZone("village");
    this.save.x = start.spawn.x;
    this.save.y = start.spawn.y;
    this.emit({ type: "log", text: `That place is not on any map (${from.slice(0, 24) || "nowhere"}). You wake in Eldoria Village.`, tone: "bad" });
  }

  loadZone(): void {
    if (this.zoneLoaded) this.zoneStates.set(this.zone.id, { monsters: this.monsters, loot: this.loot });
    this.ensureKnownZone();
    const baseZone = getZone(this.save.zone);
    const zone = {
      ...baseZone,
      blocked: [...baseZone.blocked],
      portals: [...baseZone.portals],
      traps: [...baseZone.traps],
      npcs: [...baseZone.npcs],
      chests: [...baseZone.chests],
      gatherNodes: [...baseZone.gatherNodes],
      monsterSpawns: [...baseZone.monsterSpawns],
    };
    this.zone = zone;
    this.findSecretWall();
    if (zone.id === "dungeon" && this.save.defeatedBosses.includes("bone_warden")) {
      this.openDungeonWing(false);
    }
    const savedState = this.zoneStates.get(zone.id);
    this.monsters = savedState?.monsters ?? this.spawnZoneMonsters(zone);
    // A cached zone was scaled by the rules in force when it was left. Torment,
    // difficulty and the weekly turn can all have moved since, so restored
    // monsters are re-scaled to the present before they are fought again.
    if (savedState) for (const monster of this.monsters) this.rescaleMonster(monster);
    // The training dummy never rejoins a fight: its page in the meter starts clean.
    this.dummyTimer = 0;
    this.traps = zone.traps.map((trap) => ({
      uid: trap.id,
      x: trap.x,
      y: trap.y,
      radius: trap.radius,
      damage: trap.damage,
      kind: "hazard",
      armed: true,
      rearmTimer: 0,
      rearmDelay: trap.cooldown,
    }));
    this.projectiles = [];
    this.pets = [];
    if (savedState) {
      this.loot = savedState.loot;
    } else {
      this.loot = this.savedLoot.get(zone.id) ?? [];
      this.savedLoot.delete(zone.id);
    }
    // A save written before the floor had a ceiling could hold more than it should, so the
    // excess is shed on the way in - commons before rares - rather than trusting what is on disk.
    while (this.loot.length > MAX_LOOT_DROPS) this.retireOneDrop();
    this.telegraphs = [];
    this.statuses = [];
    // A short skill buff ends with the fight, but a bought blessing lasts minutes
    // of play and must survive walking out of the village it was bought in.
    this.buffs = this.buffs.filter((buff) => buff.longLasting === true && buff.remaining > 0);
    this.gathered = new Set(zone.gatherNodes
      .filter((node) => (this.save.gatherCooldowns[`${zone.id}:${node.id}`] ?? 0) > this.save.playtime)
      .map((node) => node.id));
    this.dead = false;
    this.respawnTimer = 0;
    this.shield = 0;
    this.shieldRemaining = 0;
    this.save.x = Math.max(8, Math.min(this.save.x, zone.width * zone.tileWidth - 8));
    this.save.y = Math.max(8, Math.min(this.save.y, zone.height * zone.tileHeight - 8));
    this.zoneLoaded = true;
  }

  openDungeonWing(emitEvent = true): void {
    if (this.zone.id !== "dungeon") return;
    const x = 37;
    const y = 21;
    const width = 1;
    const height = 3;
    for (let row = y; row < y + height; row += 1) {
      this.zone.blocked[row * this.zone.width + x] = false;
    }
    const portal = this.zone.portals.find((entry) => entry.id === "to_marsh_after_warden") ?? {
      id: "to_marsh_after_warden",
      x: 45 * this.zone.tileWidth,
      y: 21 * this.zone.tileHeight,
      w: 2 * this.zone.tileWidth,
      h: 2 * this.zone.tileHeight,
      targetZone: "marsh" as const,
      targetX: 72,
      targetY: 360,
      label: "Ashen Marsh",
    };
    if (!this.zone.portals.some((entry) => entry.id === portal.id)) this.zone.portals.push(portal);
    if (emitEvent) {
      this.emit({ type: "passage", zone: "dungeon", x, y, width, height, portal });
      this.emit({ type: "log", text: "The Bone Warden's defeat opens the eastern crypt passage to Ashen Marsh.", tone: "quest" });
    }
  }

  /**
   * Lay out a zone's monsters. One spawn in a dangerous zone may become a pack: a champion
   * and two of its kind around it, so a fight can be found on purpose rather than one at a time.
   */
  private spawnZoneMonsters(zone: ZoneData): MonsterInstance[] {
    const living = zone.monsterSpawns.filter((spawn) => !(getMonster(spawn.id).boss && this.save.defeatedBosses.includes(spawn.id)));
    const monsters: MonsterInstance[] = [];
    let packRolled = false;
    for (const spawn of living) {
      const def = getMonster(spawn.id);
      const canPack = !zone.safe && !def.boss && !packRolled && this.rng.chance(0.18);
      if (!canPack) {
        monsters.push(this.makeMonster(spawn));
        continue;
      }
      packRolled = true;
      // The promotion is decided before the creature is built, so the champion is spawned as
      // an elite rather than relabelled after its body was already sized as an ordinary one.
      const promoted = this.rollElite(spawn.id) ?? this.rng.pick(["swift", "armored", "venomous", "volatile"] as const);
      const champion = this.makeMonster(spawn, undefined, promoted);
      champion.packLeader = true;
      monsters.push(champion);
      for (let index = 0; index < 2; index += 1) {
        const angle = this.rng.between(0, Math.PI * 2);
        const mate = this.makeMonster({
          id: spawn.id,
          x: spawn.x + Math.cos(angle) * this.rng.between(34, 58),
          y: spawn.y + Math.sin(angle) * this.rng.between(34, 58),
        });
        mate.state = "idle";
        monsters.push(mate);
      }
      this.emit({ type: "log", text: `A pack of ${def.name.toLowerCase()}s holds this ground, led by a champion.`, tone: "info" });
    }
    return monsters;
  }

  private makeMonster(spawn: { id: string; x: number; y: number }, uid?: string, forcedElite?: EliteAffix): MonsterInstance {
    const def = getMonster(spawn.id);
    // The dummy is a tool, never a threat: it takes every hit and returns none.
    const dummy = spawn.id === DUMMY_MONSTER_ID;
    const elite = forcedElite ?? this.rollElite(def.id);
    return this.monsterFromDef(spawn, def, dummy, elite, uid);
  }

  /** Whether this creature spawns as an elite, rolled from its own id. */
  private rollElite(defId: string): EliteAffix | undefined {
    const def = getMonster(defId);
    if (def.boss || defId === DUMMY_MONSTER_ID) return undefined;
    const eliteChance = Math.min(0.5, 0.08 + this.save.ngPlus * 0.02);
    return this.rng.chance(eliteChance) ? this.rng.pick(["swift", "armored", "venomous", "volatile"] as const) : undefined;
  }

  /**
   * The whole instance, built once, with the elite decision already made.
   */
  private monsterFromDef(
    spawn: { id: string; x: number; y: number },
    def: MonsterDef,
    dummy: boolean,
    elite: EliteAffix | undefined,
    uid?: string,
  ): MonsterInstance {
    const maxHp = dummy ? def.maxHp : Math.max(1, Math.round(def.maxHp * this.difficultyScale.hp * (elite ? 1.6 : 1) * this.grudgeFor(spawn.id).hp));
    return {
      uid: uid ?? this.nextUid("m"),
      defId: spawn.id,
      x: spawn.x,
      y: spawn.y,
      spawnX: spawn.x,
      spawnY: spawn.y,
      hp: maxHp,
      maxHp,
      state: "idle",
      facing: 1,
      attackTimer: 0,
      respawnTimer: 0,
      statuses: [],
      wanderTimer: this.rng.between(0.5, 3),
      wanderX: spawn.x,
      wanderY: spawn.y,
      elite,
      phase: 0,
      // A guard comes from size and armour: a boss holds out far longer than a whelp.
      ...(dummy
        ? {}
        : {
            poiseMax: Math.max(30, Math.round((def.boss ? 150 : def.maxHp * 0.05) * (elite ? 1.25 : 1))),
            poise: Math.max(30, Math.round((def.boss ? 150 : def.maxHp * 0.05) * (elite ? 1.25 : 1))),
            poiseDelay: 0,
          }),
      ...(dummy ? { invulnerable: true } : {}),
    };
  }

  isBlockedAt(x: number, y: number, radius: number): boolean {
    const tw = this.zone.tileWidth;
    const th = this.zone.tileHeight;
    if (x < radius || y < radius || x > this.zone.width * tw - radius || y > this.zone.height * th - radius) return true;
    const minTx = Math.max(0, Math.floor((x - radius) / tw));
    const maxTx = Math.min(this.zone.width - 1, Math.floor((x + radius) / tw));
    const minTy = Math.max(0, Math.floor((y - radius) / th));
    const maxTy = Math.min(this.zone.height - 1, Math.floor((y + radius) / th));
    for (let ty = minTy; ty <= maxTy; ty += 1) {
      for (let tx = minTx; tx <= maxTx; tx += 1) {
        if (!this.zone.blocked[ty * this.zone.width + tx]) continue;
        const left = tx * tw;
        const top = ty * th;
        const cx = Math.max(left, Math.min(x, left + tw));
        const cy = Math.max(top, Math.min(y, top + th));
        if (dist2(x, y, cx, cy) < radius * radius) return true;
      }
    }
    return false;
  }

  hasLineOfSight(fromX: number, fromY: number, toX: number, toY: number): boolean {
    const distance = length(toX - fromX, toY - fromY);
    const steps = Math.ceil(distance / 8);
    for (let i = 1; i < steps; i += 1) {
      const progress = i / steps;
      if (this.isBlockedAt(fromX + (toX - fromX) * progress, fromY + (toY - fromY) * progress, 2)) return false;
    }
    return true;
  }

  pushMonster(monster: MonsterInstance, dx: number, dy: number): void {
    const distance = length(dx, dy);
    const steps = Math.max(1, Math.ceil(distance / 4));
    const stepX = dx / steps;
    const stepY = dy / steps;
    const radius = getMonster(monster.defId).radius;
    for (let i = 0; i < steps; i += 1) {
      const canMoveX = !this.isBlockedAt(monster.x + stepX, monster.y, radius);
      const canMoveY = !this.isBlockedAt(monster.x, monster.y + stepY, radius);
      if (canMoveX) monster.x += stepX;
      if (canMoveY) monster.y += stepY;
      if (!canMoveX && !canMoveY) break;
    }
  }

  // Pushes a monster gently away from any other living monster standing too close,
  // so a crowd spreads out instead of stacking on one spot.
  private separationFrom(self: MonsterInstance, radius: number): { x: number; y: number } {
    let px = 0;
    let py = 0;
    const gap = radius * 2.2;
    for (const other of this.monsters) {
      if (other === self || other.state === "dead") continue;
      const dx = self.x - other.x;
      const dy = self.y - other.y;
      const d = length(dx, dy);
      if (d <= 0 || d >= gap) continue;
      const weight = (gap - d) / gap;
      px += (dx / d) * weight;
      py += (dy / d) * weight;
    }
    const m = length(px, py);
    if (m === 0) return { x: 0, y: 0 };
    const strength = Math.min(1, m) * 0.6;
    return { x: (px / m) * strength, y: (py / m) * strength };
  }

  // When the straight line to the target is blocked by a wall, pick the nearby
  // direction that gets closest to the target without being blocked, so monsters
  // walk round obstacles instead of sliding into them.
  private routeAround(
    entity: { x: number; y: number },
    target: { x: number; y: number },
    radius: number,
  ): { x: number; y: number } {
    const dir = normalize(target.x - entity.x, target.y - entity.y);
    const step = radius * 1.5;
    if (!this.isBlockedAt(entity.x + dir.x * step, entity.y + dir.y * step, radius)) return dir;
    let best = { x: 0, y: 0 };
    let bestDist = dist2(entity.x, entity.y, target.x, target.y);
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const cx = Math.cos(angle);
      const cy = Math.sin(angle);
      const nx = entity.x + cx * step;
      const ny = entity.y + cy * step;
      if (this.isBlockedAt(nx, ny, radius)) continue;
      const d = dist2(nx, ny, target.x, target.y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: cx, y: cy };
      }
    }
    return best;
  }

  private moveEntity(entity: { x: number; y: number }, dx: number, dy: number, radius: number): boolean {
    let moved = false;
    if (dx !== 0 && !this.isBlockedAt(entity.x + dx, entity.y, radius)) {
      entity.x += dx;
      moved = true;
    }
    if (dy !== 0 && !this.isBlockedAt(entity.x, entity.y + dy, radius)) {
      entity.y += dy;
      moved = true;
    }
    return moved;
  }

  step(dt: number, input: InputState): SimEvent[] {
    const clamped = Math.max(0, Math.min(dt, 0.1));
    this.emitTime(clamped);
    if (this.dead) {
      this.respawnTimer -= clamped;
      if (this.respawnTimer <= 0) this.respawn();
      this.clampSave();
      return this.drainEvents();
    }

    this.save.playtime += clamped;
    // The sky runs on its own clock, and the hero only hears about it when it changes.
    this.updateBloodMoon();
    // A run's clock only moves while that run is on, so a stroll in the village costs nothing.
    if (this.arenaActive) this.ringClock += clamped;
    if (this.descentActive) this.descentClock += clamped;
    if (this.gauntletActive) this.gauntletClock += clamped;
    if (this.shieldRemaining > 0) {
      this.shieldRemaining = Math.max(0, this.shieldRemaining - clamped);
      if (this.shieldRemaining <= 1e-6) {
        this.shieldRemaining = 0;
        this.shield = 0;
      }
    }
    for (const node of this.zone.gatherNodes) {
      const key = `${this.zone.id}:${node.id}`;
      if ((this.save.gatherCooldowns[key] ?? 0) <= this.save.playtime) {
        delete this.save.gatherCooldowns[key];
        this.gathered.delete(node.id);
      }
    }
    for (const key of Object.keys(this.cooldowns)) {
      this.cooldowns[key] = Math.max(0, this.cooldowns[key] - clamped);
    }
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - clamped);
    this.invulnerable = Math.max(0, this.invulnerable - clamped);
    this.potionCooldown = Math.max(0, this.potionCooldown - clamped);
    this.maybeAutoPotion();
    // The hit chain fades on its own if the hero stops swinging, so it cannot be banked.
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - clamped);
      if (this.comboTimer <= 0 && this.combo > 0) {
        this.combo = 0;
      }
    }
    this.ultimateReady = this.ultimateCharged;
    this.tickStatuses(clamped);
    this.tickBuffs(clamped);
    // The sky changes slowly; a couple of times a second is plenty.
    this.weatherTimer += clamped;
    if (this.weatherTimer >= 0.5) {
      this.weatherTimer = 0;
      this.weatherState = null;
    }

    const stats = this.stats;
    const currentStats = stats;
    const slow = this.statuses.find((s) => s.kind === "slow");
    const stunned = this.statuses.some((s) => s.kind === "stun");
    const speed = currentStats.moveSpeed * (1 - slowPercent(this.statuses) / 100) * (1 + this.weatherMoveBonus / 100);
    const dodging = this.dodgeTimer > 0 && !stunned;
    let moving = !stunned && (input.moveX !== 0 || input.moveY !== 0);
    if (dodging) {
      const dodgeSpeed = DODGE_SPEED * (slow ? 0.85 : 1);
      this.moveEntity(this.save, this.dodgeDir.x * dodgeSpeed * clamped, this.dodgeDir.y * dodgeSpeed * clamped, PLAYER_RADIUS);
      this.dodgeTimer = Math.max(0, this.dodgeTimer - clamped);
      this.animationTime += clamped;
      moving = true;
    } else if (moving) {
      const dir = normalize(input.moveX, input.moveY);
      this.moveEntity(this.save, dir.x * speed * clamped, dir.y * speed * clamped, PLAYER_RADIUS);
      if (Math.abs(input.moveX) > Math.abs(input.moveY)) this.facing = input.moveX > 0 ? "right" : "left";
      else if (input.moveY !== 0) this.facing = input.moveY > 0 ? "down" : "up";
      this.animationTime += clamped;
    }
    this.moving = moving;
    // Distance walked, sampled once a second so it stays cheap.
    this.walkedSinceSample += clamped;
    if (this.walkedSinceSample >= 1) {
      this.walkedSinceSample = 0;
      const step = Math.hypot(this.save.x - this.lastStepX, this.save.y - this.lastStepY) / 32;
      if (step < 20) this.save.stats.distanceWalked += step;
      this.lastStepX = this.save.x;
      this.lastStepY = this.save.y;
    }
    // Achievements are checked a few times a second rather than every frame.
    this.achievementTimer += clamped;
    if (this.achievementTimer >= 0.5) {
      this.achievementTimer = 0;
      this.checkAchievements();
    }

    if (this.classDef.resource === "rage") {
      if (this.elapsed - this.lastCombat > COMBAT_TIMEOUT) {
        this.save.resource = Math.max(0, this.save.resource - rageDecayPerSecond() * clamped);
      }
    } else {
      this.save.resource = Math.min(currentStats.maxResource, this.save.resource + resourceRegen(this.classDef.resource, currentStats.maxResource) * clamped);
    }

    this.updateMonsters(clamped);
    if (this.dead) {
      this.clampSave();
      return this.drainEvents();
    }
    this.updateDummy(clamped);
    this.updateSurprises(clamped);
    this.announceBosses();
    quests.advanceSurvival(this, clamped);
    this.updatePets(clamped);
    this.updateHatchling(clamped);
    this.updateProjectiles(clamped);
    this.updateTraps(clamped);
    this.updateTelegraphs(clamped);
    this.perfectDodgeTimer = Math.max(0, this.perfectDodgeTimer - clamped);
    this.updateLoot(clamped);
    this.cullBodies(clamped);
    this.clampSave();
    return this.drainEvents();
  }

  /**
   * Takes the dead off the field. A body is kept while it still has a respawn timer
   * running; everything else is gone. That matters twice over — a killed monster
   * otherwise stayed in the list for the rest of the run, and every dead entry was
   * searched again on every frame by the target picking.
   */
  private cullBodies(dt: number): void {
    this.cullTimer += dt;
    if (this.cullTimer < 0.5) return;
    this.cullTimer = 0;
    const keep: MonsterInstance[] = [];
    for (const monster of this.monsters) {
      const finished = monster.state === "dead" && !(monster.respawnTimer > 0);
      if (!finished) keep.push(monster);
    }
    // Only pay the copy when something actually left, so an empty field stays still.
    if (keep.length !== this.monsters.length) this.monsters = keep;
  }

  private emitTime(_dt: number): void {
    this.elapsed += _dt;
  }

  private tickStatuses(dt: number): void {
    // One pass, no throwaway arrays: this runs for every creature on every frame, so it
    // counts its ticks and sheds the spent ones in place instead of filtering twice.
    let playerDot = 0;
    let poisonDot = 0;
    let burnDot = 0;
    let burnElement: DamageType = "fire";
    let kept = 0;
    for (const status of this.statuses) {
      if (status.kind === "poison" || status.kind === "burn") {
        const tick = status.value * Math.min(dt, Math.max(0, status.remaining));
        playerDot += tick;
        if (status.kind === "poison") poisonDot += tick;
        else { burnDot += tick; burnElement = status.element ?? "fire"; }
      }
      status.remaining -= dt;
      if (status.remaining > 0) this.statuses[kept++] = status;
    }
    this.statuses.length = kept;
    if (this.stunRefusalSaid && !this.statuses.some((status) => status.kind === "stun")) this.stunRefusalSaid = false;
    if (playerDot > 0 && !this.dead) {
      // A tick is damage, so the talent that promises "take less damage" has to cover it.
      // It used to walk straight past that talent and past armor, which meant the back half
      // of the game — where poison and burn do the real work — quietly ignored a whole tier.
      const ticking = playerDot * (1 - this.modifiers.damageReduction / 100);
      // Armor covers a tick too. The defensive skills promise "reducing incoming damage" and
      // raise Defense for it, but Defense only ever shaped a blow: a poisoned or burning hero
      // took the full tick through mail, a shield skill's Defense buff and Scaled Armor alike.
      // Same formula as damagePlayer, so one Defense figure means one thing everywhere.
      const armored = ticking * (100 / (100 + this.stats.defense * 2));
      // The shield soaks a ticking poison or burn exactly like a blow. The glossary promises
      // the shield is a cushion in front of health, and a tick that walked straight past it
      // broke that promise while the numbers on screen told a different story.
      const absorbed = Math.min(this.shield, armored);
      this.shield -= absorbed;
      const hurt = armored - absorbed;
      if (hurt > 0) {
        this.save.hp = Math.max(0, this.save.hp - hurt);
        // A tick that reaches health breaks the chain and the clean streak exactly like
        // a blow does, and lands in the death ledger under its own name. Without this a
        // poisoned hero kept a "flawless" streak, and a burn death was credited to Venom.
        const burning = burnDot >= poisonDot;
        const source = burning ? "Burn" : "Poison";
        this.lastCombat = this.elapsed;
        this.breakCombo();
        this.resetKillStreak();
        this.dotLedgerHeld += hurt;
        this.dotLedgerSource = source;
        this.dotLedgerType = burning ? burnElement : "poison";
        if (this.dotLedgerHeld >= 1) {
          this.rememberHit(this.dotLedgerSource, this.dotLedgerHeld, this.dotLedgerType);
          this.dotLedgerHeld = 0;
        }
        if (this.save.hp <= 0) {
          if (this.dotLedgerHeld > 0) {
            this.rememberHit(this.dotLedgerSource, Math.max(1, this.dotLedgerHeld), this.dotLedgerType);
            this.dotLedgerHeld = 0;
          }
          this.killPlayer(source);
        }
      }
    }
    for (const monster of this.monsters) {
      if (monster.state === "dead") continue;
      let damage = 0;
      kept = 0;
      for (const status of monster.statuses) {
        // A burn ticks as the element that lit it and a poison ticks as poison, so the
        // same weakness and resistance that shape a swing also shape what is still burning.
        if (status.kind === "burn" || status.kind === "poison") {
          const element = this.elementFactor(monster.defId, status.element ?? (status.kind === "burn" ? "fire" : "poison"));
          damage += status.value * Math.min(dt, Math.max(0, status.remaining)) * element;
        }
        status.remaining -= dt;
        if (status.remaining > 0) monster.statuses[kept++] = status;
      }
      monster.statuses.length = kept;
      if (damage > 0) {
        monster.hp -= damage;
        if (monster.hp <= 0) this.killMonster(monster);
      }
    }
  }

  private tickBuffs(dt: number): void {
    for (const buff of this.buffs) buff.remaining -= dt;
    this.buffs = this.buffs.filter((b) => b.remaining > 0);
    this.syncLongBuffsToSave();
  }

  /** Writes the still-running bought blessings onto the save, so a reload keeps them. */
  private syncLongBuffsToSave(): void {
    this.save.activeBuffs = this.buffs.filter((buff) => buff.longLasting === true).map((buff) => ({ ...buff }));
  }

  private clampSave(): void {
    const stats = this.stats;
    this.save.hp = Math.max(0, Math.min(this.save.hp, stats.maxHp));
    this.save.resource = Math.max(0, Math.min(this.save.resource, stats.maxResource));
    this.save.rngState = this.rng.state >>> 0;
    this.save.x = Math.max(0, Math.min(this.save.x, this.zone.width * this.zone.tileWidth));
    this.save.y = Math.max(0, Math.min(this.save.y, this.zone.height * this.zone.tileHeight));
  }

  /**
   * The training dummy's meter, in plain numbers. It exists so a build can be measured
   * instead of guessed at: the same skill, before and after a relic or a talent.
   */
  get dummyStatus(): { hits: number; damage: number; combo: number; bestHit: number; bestCombo: number; resetting: boolean; seconds: number; dps: number; lastDps: number; lastDamage: number; lastSeconds: number } {
    const dummy = this.monsters.find((monster) => monster.invulnerable);
    return {
      hits: this.dummyHits,
      damage: this.dummyDamage,
      combo: this.dummyCombo,
      bestHit: this.dummyBestHit,
      bestCombo: this.save.stats.bestDummyCombo,
      resetting: Boolean(dummy && this.dummyTimer > 0),
      seconds: this.dummySeconds,
      dps: this.dummySeconds > 0.3 ? this.dummyDamage / this.dummySeconds : 0,
      lastDps: this.dummyLastDps,
      lastDamage: this.dummyLastDamage,
      lastSeconds: this.dummyLastSeconds,
    };
  }

  /** Wipe the dummy's meter by hand, for a fresh comparison. */
  resetDummy(): boolean {
    const dummy = this.monsters.find((monster) => monster.invulnerable);
    if (!dummy) return false;
    this.dummyHits = 0;
    this.dummyDamage = 0;
    this.dummyCombo = 0;
    this.dummyBestHit = 0;
    this.dummySeconds = 0;
    this.dummyTimer = 0;
    this.emit({ type: "log", text: "The dummy's meter is wiped. Hit it again.", tone: "info" });
    return true;
  }

  /** Feed the dummy's meter with one landed hit. Combat calls this for the training dummy. */
  recordDummyHit(amount: number): void {
    this.dummyHits += 1;
    this.dummyDamage += amount;
    this.dummyCombo += 1;
    this.dummyBestHit = Math.max(this.dummyBestHit, amount);
    // The single best blow on the dummy is a record worth keeping between visits too.
    if (amount > this.save.stats.bestDummyHit) this.save.stats.bestDummyHit = amount;
    // The clock restarts on every hit, so the seconds counted are seconds spent fighting.
    this.dummyTimer = DUMMY_RESET_SECONDS;
    if (this.dummyCombo > this.save.stats.bestDummyCombo) this.save.stats.bestDummyCombo = this.dummyCombo;
  }

  private updateDummy(dt: number): void {
    const dummy = this.monsters.find((monster) => monster.invulnerable);
    if (!dummy) return;
    // Every hit fills it back up, so the same skill can be hit again without waiting.
    dummy.hp = dummy.maxHp ?? 100000;
    if (this.dummyTimer > 0) {
      this.dummySeconds += dt;
      this.dummyTimer = Math.max(0, this.dummyTimer - dt);
      if (this.dummyTimer === 0) {
        // A finished run is filed away before the meter clears, so the next run
        // can be read against it and a new relic proves its worth.
        if (this.dummyHits > 0) {
          this.dummyLastDamage = this.dummyDamage;
          this.dummyLastSeconds = this.dummySeconds;
          this.dummyLastDps = this.dummySeconds > 0 ? this.dummyDamage / this.dummySeconds : 0;
        }
        this.dummyHits = 0;
        this.dummyDamage = 0;
        this.dummyCombo = 0;
        this.dummyBestHit = 0;
        this.dummySeconds = 0;
      }
    }
  }

  /**
   * One tier of the world's surprises, rolled a few times a second: a purse imp that
   * runs when it is hit, and a coin that points at a hidden chest.
   */
  private updateSurprises(dt: number): void {
    if (this.dead) return;
    // Dead thieves are swept out of the floor, so a long session does not fill up with ghosts.
    // An imp sent by a zone event carries an `event_` uid, and an escaped one is marked dead,
    // so both prefixes are swept or an escaped cart would wait for the next zone trip.
    const isThief = (monster: MonsterInstance): boolean => monster.uid.startsWith("imp_") || (monster.defId === "loot_imp" && monster.uid.startsWith("event_"));
    if (this.monsters.some((monster) => monster.state === "dead" && isThief(monster))) {
      this.monsters = this.monsters.filter((monster) => !(monster.state === "dead" && isThief(monster)));
    }
    this.fleeTimer -= dt;
    if (this.fleeTimer <= 0) {
      this.fleeTimer = this.rng.between(30, 60);
      const hostiles = this.monsters.filter((monster) => !monster.invulnerable && monster.state !== "dead" && monster.state !== "flee" && !getMonster(monster.defId).boss);
      // A thief only shows up when the hero is in a dangerous zone, and never in the village.
      if (!this.zone.safe && hostiles.length > 0 && this.rng.chance(0.35)) {
        const angle = this.rng.between(0, Math.PI * 2);
        const x = Math.min(this.zone.width * this.zone.tileWidth - 20, Math.max(20, this.save.x + Math.cos(angle) * 180));
        const y = Math.min(this.zone.height * this.zone.tileHeight - 20, Math.max(20, this.save.y + Math.sin(angle) * 180));
        const imp = this.makeMonster({ id: "loot_imp", x, y }, `imp_${this.nextUid("i")}`);
        imp.state = "chase";
        this.monsters.push(imp);
        this.emit({ type: "log", text: "A purse imp bolts past you, dragging a fat purse. Hit it before it gets away!", tone: "quest" });
      }
    }
    this.updateZoneEvent(dt);
    this.treasureTimer -= dt;
    if (this.treasureTimer <= 0) {
      this.treasureTimer = this.rng.between(90, 180);
      if (this.zone.safe || !this.rng.chance(0.25)) return;
      const honored = this.takeTreasureHunt();
      if (!honored) return;
    }
  }

  /** Find a free square away from walls and hand the hero a coin to walk there. */
  private takeTreasureHunt(): boolean {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const x = this.rng.between(40, this.zone.width * this.zone.tileWidth - 40);
      const y = this.rng.between(40, this.zone.height * this.zone.tileHeight - 40);
      if (length(x - this.save.x, y - this.save.y) < 220) continue;
      if (this.isBlockedAt(x, y, 14)) continue;
      const chestId = `hunt_${this.zone.id}_${Math.round(x)}_${Math.round(y)}`;
      if (this.zone.chests.some((chest) => chest.id === chestId)) return false;
      this.zone.chests.push({ id: chestId, x, y });
      const hint = `Something is buried ${this.compassWord(x, y)}. Follow the coin.`;
      this.emit({ type: "treasure", zone: this.zone.id, x: this.save.x, y: this.save.y, claimX: x, claimY: y, hint });
      this.emit({ type: "log", text: hint, tone: "quest" });
      return true;
    }
    return false;
  }

  /**
   * Pick the one wall in this zone that hides something. It is chosen from the zone
   * and the hero's save, so the same zone always hides it in the same place, and a
   * room already opened is never chosen twice.
   */
  private findSecretWall(): void {
    this.secretWall = null;
    if (this.zone.safe) return;
    const zone = this.zone;
    const candidates: { tx: number; ty: number; id: string }[] = [];
    for (let ty = 2; ty < zone.height - 2; ty += 1) {
      for (let tx = 2; tx < zone.width - 2; tx += 1) {
        if (!zone.blocked[ty * zone.width + tx]) continue;
        // It must be a wall, not the inside of a block of rock: it needs open ground
        // on all four sides, so the room behind it is a room and not solid stone.
        const above = zone.blocked[(ty - 1) * zone.width + tx];
        const below = zone.blocked[(ty + 1) * zone.width + tx];
        const left = zone.blocked[ty * zone.width + tx - 1];
        const right = zone.blocked[ty * zone.width + tx + 1];
        if (above || below || left || right) continue;
        candidates.push({ tx, ty, id: `${zone.id}_secret_${tx}_${ty}` });
      }
    }
    if (candidates.length === 0) return;
    // Sorted by id so the pick is stable for everyone in the same zone.
    candidates.sort((a, b) => (a.id < b.id ? -1 : 1));
    const unopened = candidates.filter((entry) => !this.save.secretWalls.includes(entry.id));
    if (unopened.length === 0) return;
    const seed = zone.id.length * 7 + zone.width * 3 + zone.height;
    const pick = unopened[seed % unopened.length];
    this.secretWall = { id: pick.id, tx: pick.tx, ty: pick.ty };
  }

  /**
   * A blow lands near the hidden wall. A small hit only rattles it; a heavy one -
   * a crit, or anything past forty damage - breaks it open and pays for the find.
   */
  crackSecretWall(hitX: number, hitY: number, damage: number, crit: boolean): boolean {
    const wall = this.secretWall;
    if (!wall) return false;
    const px = wall.tx * this.zone.tileWidth + this.zone.tileWidth / 2;
    const py = wall.ty * this.zone.tileHeight + this.zone.tileHeight / 2;
    if (length(hitX - px, hitY - py) > 48) return false;
    if (!crit && damage < 40) return false;
    // The cache inside pays up to 120 gold once. A purse that would clip it
    // leaves the wall shut, so the find waits instead of being spent cheap.
    if (this.purseWouldClip(120)) {
      this.emit({ type: "log", text: "Something shifts behind the loose stones, but your purse cannot hold its gold. Spend some first - the wall will keep.", tone: "info" });
      return false;
    }
    this.zone.blocked[wall.ty * this.zone.width + wall.tx] = false;
    this.save.secretWalls.push(wall.id);
    this.secretWall = null;
    // The room behind it holds three things worth the walk: gold, a gem or a drink, and gear.
    this.gainGold(this.rng.int(40, 120));
    const bonus = this.rng.pick(["health_potion", "mana_potion", "gem_ruby"] as const);
    const gear = this.rng.pick(["iron_sword", "oak_staff", "steel_sword"] as const);
    const dropped: string[] = [];
    for (const itemId of [bonus, gear]) {
      const def = ITEMS[itemId];
      if (!def) continue;
      const instance = isEquippable(def) ? createItemInstance(itemId, this.rng, 1, this.save.wishlist) : undefined;
      this.pushLoot({
        uid: this.nextUid("l"),
        itemId,
        qty: instance ? 1 : 2,
        x: px + this.rng.between(-14, 14),
        y: py + this.rng.between(-10, 10),
        ttl: 120,
        instance,
      });
      dropped.push(def.name);
    }
    this.emit({ type: "secret-room", zone: this.zone.id, x: px, y: py, count: dropped.length });
    this.emit({ type: "log", text: "The wall gives way. A hidden room behind it, and something still inside.", tone: "good" });
    return true;
  }

  /**
   * The zone lives on its own clock. Every so often something happens that the hero
   * did not start: a supply cart to chase down, or an ambush that starts on them.
   */
  private updateZoneEvent(dt: number): void {
    this.zoneEventTimer -= dt;
    if (this.zoneEventTimer > 0) return;
    this.zoneEventTimer = this.rng.between(150, 260);
    if (this.zone.safe || this.dead) return;
    if (!this.rng.chance(0.2)) return;
    if (this.rng.chance(0.5)) {
      const kind = this.rng.pick(["loot_imp"] as const);
      const angle = this.rng.between(0, Math.PI * 2);
      const x = Math.min(this.zone.width * this.zone.tileWidth - 20, Math.max(20, this.save.x + Math.cos(angle) * 200));
      const y = Math.min(this.zone.height * this.zone.tileHeight - 20, Math.max(20, this.save.y + Math.sin(angle) * 200));
      const imp = this.makeMonster({ id: kind, x, y }, `event_${this.nextUid("e")}`);
      imp.state = "chase";
      this.monsters.push(imp);
      this.emit({ type: "zone-event", kind: "supply", label: "A supply cart rattles past - chase it down", x, y });
      this.emit({ type: "log", text: "A supply cart rattles past you. Run it down before it escapes.", tone: "quest" });
      return;
    }
    // An ambush: three of the zone's own creatures close in, so the fight starts on them.
    const species = this.zone.monsterSpawns.filter((spawn) => !getMonster(spawn.id).boss).map((spawn) => spawn.id);
    if (species.length === 0) return;
    for (let i = 0; i < 3; i += 1) {
      const angle = (Math.PI * 2 * i) / 3 + this.rng.between(0, 1);
      const x = Math.min(this.zone.width * this.zone.tileWidth - 20, Math.max(20, this.save.x + Math.cos(angle) * 130));
      const y = Math.min(this.zone.height * this.zone.tileHeight - 20, Math.max(20, this.save.y + Math.sin(angle) * 130));
      if (this.isBlockedAt(x, y, 10)) continue;
      const ambusher = this.makeMonster({ id: this.rng.pick(species), x, y }, `event_${this.nextUid("e")}`);
      ambusher.state = "chase";
      this.monsters.push(ambusher);
    }
    this.emit({ type: "zone-event", kind: "ambush", label: "Ambush!", x: this.save.x, y: this.save.y });
    this.emit({ type: "log", text: "An ambush! Something was waiting for you here.", tone: "bad" });
  }

  /** The affixes this hero is hunting: a drop that carries one glows like a beacon. */
  get wishlistItems(): string[] {
    return this.save.wishlist;
  }

  toggleWish(affixId: string): boolean {
    const list = this.save.wishlist;
    const at = list.indexOf(affixId);
    if (at >= 0) {
      list.splice(at, 1);
      return false;
    }
    if (list.length >= 8) return false;
    list.push(affixId);
    return true;
  }

  /** True when this bag slot is locked against bulk selling. */
  isLocked(slotIndex: number): boolean {
    return Boolean(this.save.inventory[slotIndex]?.locked);
  }

  /** Lock or unlock a bag slot, so junk-selling can never take a favourite. */
  toggleLock(slotIndex: number): boolean | null {
    const stack = this.save.inventory[slotIndex];
    if (!stack) return null;
    stack.locked = !stack.locked;
    return Boolean(stack.locked);
  }

  /** Rename the hero. Returns the name actually kept, or null when the input was unusable. */
  renameHero(rawName: string): string | null {
    const name = rawName.replace(/\s+/g, " ").trim().slice(0, 16);
    if (name.length === 0) return null;
    this.save.name = name;
    return name;
  }

  /** True when an item on the ground carries at least one wanted affix. */
  isWanted(instance: { affixes: string[] } | undefined): boolean {
    if (!instance || this.save.wishlist.length === 0) return false;
    return instance.affixes.some((affix) => this.save.wishlist.includes(affix));
  }

  /** A plain-words direction, so the hint is readable without a map marker. */
  private compassWord(x: number, y: number): string {
    const dx = x - this.save.x;
    const dy = y - this.save.y;
    const ns = dy < -40 ? "north" : dy > 40 ? "south" : "";
    const ew = dx > 40 ? "east" : dx < -40 ? "west" : "";
    if (ns && ew) return `${ns}-${ew} of you`;
    if (ns) return `${ns} of you`;
    if (ew) return `${ew} of you`;
    return "right beside you";
  }

  /**
   * A purse imp bolts the moment it is hurt, running for the far edge of the zone.
   * Catch it before the timer runs out and its purse is yours.
   */
  startImpFlee(monster: MonsterInstance): void {
    if (monster.state === "flee") return;
    monster.state = "flee";
    monster.fleeTimer = 3.2;
    const away = normalize(monster.x - this.save.x, monster.y - this.save.y);
    monster.fleeX = Math.min(this.zone.width * this.zone.tileWidth - 16, Math.max(16, monster.x + away.x * 700));
    monster.fleeY = Math.min(this.zone.height * this.zone.tileHeight - 16, Math.max(16, monster.y + away.y * 700));
    this.emit({ type: "log", text: "The purse imp bolts! Three seconds to catch it.", tone: "bad" });
  }

  /** The imp got away, and the purse with it. */
  private escapeImp(monster: MonsterInstance): void {
    if (monster.state === "dead") return;
    monster.state = "dead";
    monster.respawnTimer = 0;
    this.emit({ type: "log", text: "The purse imp is gone, and the purse with it.", tone: "bad" });
  }

  private updateMonsters(dt: number): void {
    const player = this.save;
    for (const monster of this.monsters) {
      if (monster.state === "dead") {
        // Respawn timers only advance for the loaded zone; cached zones resume when re-entered.
        if (monster.respawnTimer > 0) {
          monster.respawnTimer -= dt;
          if (monster.respawnTimer <= 0) this.respawnMonster(monster);
        }
        continue;
      }
      const def = getMonster(monster.defId);
      const stunned = monster.statuses.some((s) => s.kind === "stun");
      monster.attackTimer = Math.max(0, monster.attackTimer - dt);
      // A guard fills back up once nothing has hit the body for a moment, so a long
      // fight of small blows never leaves a monster permanently broken.
      if (monster.poiseMax) {
        monster.poiseDelay = Math.max(0, (monster.poiseDelay ?? 0) - dt);
        if (monster.poiseDelay <= 0 && (monster.poise ?? 0) < monster.poiseMax) {
          monster.poise = Math.min(monster.poiseMax, (monster.poise ?? 0) + monster.poiseMax * 0.35 * dt);
        }
      }
      monster.wanderTimer -= dt;

      // A badly wounded body stops fighting carefully. It is a one-way door, so the
      // fight gets harder to finish, never easier, and the hero sees why.
      if (!monster.enraged && !monster.invulnerable && monster.state !== "idle" && !def.boss) {
        const maxHp = monster.maxHp ?? def.maxHp;
        if (maxHp > 0 && monster.hp / maxHp <= 0.3) {
          monster.enraged = true;
          monster.attackTimer = Math.min(monster.attackTimer, 0.25);
          this.emit({ type: "enrage", uid: monster.uid, name: def.name, x: monster.x, y: monster.y });
        }
      }

      const playerDist = length(player.x - monster.x, player.y - monster.y);
      const leashDist = length(monster.spawnX - monster.x, monster.spawnY - monster.y);
      // A fleeing imp is already leaving; dragging it back to its post would cancel the chase.
      if (monster.state !== "flee" && leashDist > def.leashRadius) {
        monster.state = "return";
      } else if (monster.state === "idle" && playerDist <= def.aggroRadius && !this.dead) {
        monster.state = "chase";
        // Meeting a creature is enough to fill its bestiary page, before the first kill.
        this.noteEncounter(def.id);
      }

      if (stunned) continue;
      const speed = def.speed * (monster.elite === "swift" ? 1.3 : 1) * (1 - slowPercent(monster.statuses) / 100) * (1 + this.weather.effects.monsterSpeed / 100) * (monster.enraged ? 1.15 : 1);

      // A fleeing purse imp ignores the fight and runs for the zone edge instead.
      if (monster.state === "flee" && monster.fleeX !== undefined && monster.fleeY !== undefined) {
        monster.fleeTimer = (monster.fleeTimer ?? 0) - dt;
        const dir = normalize(monster.fleeX - monster.x, monster.fleeY - monster.y);
        // It runs a little slower than the hero, so the chase is winnable on foot.
        this.moveEntity(monster, dir.x * 62 * dt, dir.y * 62 * dt, def.radius);
        monster.facing = dir.x >= 0 ? 1 : -1;
        if (monster.fleeTimer <= 0) this.escapeImp(monster);
        continue;
      }

      if (monster.state === "return") {
        const dir = normalize(monster.spawnX - monster.x, monster.spawnY - monster.y);
        if (leashDist < 6) {
          monster.state = "idle";
          monster.hp = monster.maxHp ?? def.maxHp;
          monster.statuses = [];
        } else {
          this.moveEntity(monster, dir.x * speed * dt, dir.y * speed * dt, def.radius);
          monster.facing = dir.x >= 0 ? 1 : -1;
        }
        continue;
      }

      if (monster.state === "chase") {
        if (playerDist <= def.attackRange + PLAYER_RADIUS) {
          if (def.role && playerDist < def.attackRange * 0.55) {
            const away = normalize(monster.x - player.x, monster.y - player.y);
            const sep = this.separationFrom(monster, def.radius);
            this.moveEntity(monster, (away.x + sep.x) * speed * dt, (away.y + sep.y) * speed * dt, def.radius);
            monster.facing = away.x >= 0 ? 1 : -1;
          } else {
            monster.state = "attack";
          }
        } else {
          const dir = this.routeAround(monster, player, def.radius);
          const sep = this.separationFrom(monster, def.radius);
          this.moveEntity(monster, (dir.x + sep.x) * speed * dt, (dir.y + sep.y) * speed * dt, def.radius);
          monster.facing = dir.x >= 0 ? 1 : -1;
          if (leashDist > def.leashRadius * 1.4) monster.state = "return";
        }
      }

      if (monster.state === "attack") {
        if (playerDist > def.attackRange + PLAYER_RADIUS + 12 || (def.role && playerDist < def.attackRange * 0.45)) {
          monster.state = "chase";
        } else if (!this.hasLineOfSight(monster.x, monster.y, player.x, player.y)) {
          monster.state = "chase";
        } else if (monster.attackTimer <= 0) {
          monster.attackTimer = def.attackCooldown * (monster.enraged ? 0.75 : 1);
          const modeScale = this.descentActive && monster.uid.startsWith("descent_") ? 1 + this.pact.attack / 100 : 1;
          // Everything hits harder under a red sky, which is what makes the fatter purse fair.
          const moonDanger = 1 + this.bloodMoonEffects.dangerBonus;
          const raw = def.attack * this.difficultyScale.attack * modeScale * moonDanger * this.grudgeFor(monster.defId).attack * this.rng.between(0.85, 1.15) * (monster.enraged ? 1.2 : 1);
          if (def.role === "support") {
            const ally = this.monsters
              .filter((candidate) =>
                candidate !== monster
                && candidate.state !== "dead"
                && length(candidate.x - monster.x, candidate.y - monster.y) <= 120
                && this.hasLineOfSight(monster.x, monster.y, candidate.x, candidate.y))
              .sort((a, b) => a.hp / (a.maxHp ?? getMonster(a.defId).maxHp) - b.hp / (b.maxHp ?? getMonster(b.defId).maxHp))[0];
            if (ally) {
              const maxHp = ally.maxHp ?? getMonster(ally.defId).maxHp;
              if (ally.hp < maxHp) {
                ally.hp = Math.min(maxHp, ally.hp + Math.max(1, Math.round(maxHp * 0.12)));
                this.emit({ type: "log", text: `${def.name} mends a nearby ally.`, tone: "bad" });
              } else {
                this.spawnTelegraph(monster.x, monster.y, def.attackRange, raw, 0.75, "line", Math.atan2(player.y - monster.y, player.x - monster.x), def.name, "enemy", monster.uid);
              }
            } else {
              this.spawnTelegraph(monster.x, monster.y, def.attackRange, raw, 0.75, "line", Math.atan2(player.y - monster.y, player.x - monster.x), def.name, "enemy", monster.uid);
            }
          } else if (def.role === "ranged") {
            this.spawnTelegraph(monster.x, monster.y, def.attackRange, raw, 0.75, "line", Math.atan2(player.y - monster.y, player.x - monster.x), def.name, "enemy", monster.uid);
          } else {
            // Every ordinary fighting family has one heavy attack, and it is always announced first.
            // An elite used to be exempt, on the belief that it had "its own affix swing". It has
            // none: volatile bursts on death, venomous poisons a normal hit, swift and armored only
            // move and guard. So an elite simply lost its wind-up, and the meanest creature in a
            // zone — the one worth dodging most — was the only one that struck out of nowhere.
            const tell = monsterTell(def.id);
            if (tell && this.rng.chance(tell.chance)) {
              monster.attackTimer = def.attackCooldown + tell.delay;
              // A cone or a line radiates outward from the attacker, so its shape has to start at the
              // attacker. Anchoring it on the hero's own feet left the cone's direction undefined and let
              // a hero who never moved step out of it. A spot or a ring is a patch of ground aimed at the
              // hero, so for those the hero's position is the right anchor.
              const tellAngle = Math.atan2(player.y - monster.y, player.x - monster.x);
              const coneLike = tell.shape === "cone" || tell.shape === "line";
              this.spawnTelegraph(coneLike ? monster.x : player.x, coneLike ? monster.y : player.y, tell.radius, raw * tell.damageMult, tell.delay, tell.shape, tellAngle, def.name, "tell", monster.uid);
              this.emit({ type: "log", text: `${def.name} winds up a ${tell.name}. Move out of the shape.`, tone: "bad" });
              continue;
            }
            const poison = monster.elite === "venomous"
              ? { kind: "poison" as const, remaining: 3, value: def.attack * 0.12 }
              : undefined;
            this.spawnTelegraph(player.x, player.y, 26, raw, 0.4, "spot", 0, def.name, "enemy", monster.uid, poison, poison ? "poison" : "physical");
          }
        }
      } else if (monster.state === "idle") {
        if (monster.wanderTimer <= 0) {
          monster.wanderTimer = this.rng.between(2, 5);
          const angle = this.rng.next() * Math.PI * 2;
          monster.wanderX = monster.spawnX + Math.cos(angle) * this.rng.between(0, 34);
          monster.wanderY = monster.spawnY + Math.sin(angle) * this.rng.between(0, 34);
        }
        const dir = normalize(monster.wanderX - monster.x, monster.wanderY - monster.y);
        if (length(monster.wanderX - monster.x, monster.wanderY - monster.y) > 6) {
          this.moveEntity(monster, dir.x * speed * 0.4 * dt, dir.y * speed * 0.4 * dt, def.radius);
        }
      }

      if (def.boss && monster.state !== "idle" && monster.attackTimer <= 0 && this.rng.chance(dt * 0.16)) {
        const phase = monster.phase ?? 0;
        this.spawnTelegraph(player.x, player.y, 62 + phase * 8, def.attack * this.difficultyScale.attack * (1.8 + phase * 0.2), 1.25 - phase * 0.15, this.bossShape(def.id, phase), Math.atan2(player.y - monster.y, player.x - monster.x), def.name, "boss", monster.uid, undefined, this.bossDamageType(def.id));
      }

      if (def.boss) {
        const maxHp = monster.maxHp ?? def.maxHp;
        const nextPhase = monster.hp / maxHp <= 0.33 ? 2 : monster.hp / maxHp <= 0.66 ? 1 : 0;
        if (nextPhase > (monster.phase ?? 0)) {
          monster.phase = nextPhase;
          monster.attackTimer = Math.max(monster.attackTimer, 0.8);
          this.emit({ type: "log", text: `${def.name} enters phase ${nextPhase + 1}!`, tone: "bad" });
          this.spawnTelegraph(player.x, player.y, 74 + nextPhase * 12, def.attack * this.difficultyScale.attack * (2.2 + nextPhase * 0.25), Math.max(0.8, 1.5 - nextPhase * 0.2), this.bossShape(def.id, nextPhase), Math.atan2(player.y - monster.y, player.x - monster.x), def.name, "boss", monster.uid, undefined, this.bossDamageType(def.id));
          if (def.id === "hollow_king") {
            for (let i = 0; i < nextPhase; i += 1) {
              const angle = (Math.PI * 2 * i) / nextPhase + this.rng.next();
              const add = this.makeMonster({
                id: "hollow_acolyte",
                x: monster.x + Math.cos(angle) * 56,
                y: monster.y + Math.sin(angle) * 56,
              });
              this.monsters.push(add);
            }
            this.emit({ type: "log", text: "Hollow acolytes answer their king's call.", tone: "bad" });
          }
        }
      }
    }
  }

  private bossShape(bossId: string, phase: number): "ring" | "line" | "cone" | "spot" {
    const shapes: Record<string, ("ring" | "line" | "cone" | "spot")[]> = {
      bone_warden: ["cone", "line", "ring"],
      miremother: ["spot", "cone", "ring"],
      frost_revenant: ["ring", "line", "cone"],
      hollow_king: ["line", "ring", "spot"],
    };
    const list = shapes[bossId] ?? ["ring", "cone"];
    return list[Math.min(phase, list.length - 1)]!;
  }

  private bossDamageType(defId: string): DamageType {
    if (defId === "miremother") return "poison";
    if (defId === "frost_revenant") return "ice";
    if (defId === "hollow_king") return "shadow";
    return "physical";
  }

  private spawnTelegraph(
    x: number,
    y: number,
    radius: number,
    damage: number,
    delay: number,
    shape: "ring" | "line" | "cone" | "spot" = "ring",
    angle = 0,
    source = "Bone Warden",
    kind: TelegraphInstance["kind"] = "boss",
    sourceUid?: string,
    statusEffect?: TelegraphInstance["statusEffect"],
    damageType: DamageType = "physical",
  ): void {
    const telegraph: TelegraphInstance = {
      uid: this.nextUid("t"),
      x,
      y,
      radius,
      remaining: delay,
      total: delay,
      damage,
      kind,
      shape,
      angle,
      source,
      sourceUid,
      statusEffect,
      damageType,
    };
    this.telegraphs.push(telegraph);
    this.emit({ type: "telegraph", x, y, radius, remaining: delay, shape, angle });
  }

  private updateTelegraphs(dt: number): void {
    for (const telegraph of this.telegraphs) {
      telegraph.remaining -= dt;
      if (telegraph.remaining <= 0) {
        const source = telegraph.sourceUid ? this.monsters.find((monster) => monster.uid === telegraph.sourceUid) : undefined;
        if (source?.state === "dead") continue;
        // A shape the hero stepped out of is the whole point of a tell: count it.
        if (telegraph.kind === "tell" && !this.telegraphHits(telegraph)) {
          this.save.stats.tellsDodged += 1;
        }
        if (this.telegraphHits(telegraph)) {
          const wasInvulnerable = this.invulnerable > 0;
          this.damagePlayer(telegraph.damage, telegraph.source ?? "Bone Warden", telegraph.damageType ?? "physical", telegraph.sourceUid ?? "");
          if (!wasInvulnerable && !this.dead && telegraph.statusEffect) {
            mergeStatus(this.statuses, telegraph.statusEffect);
          }
        }
      }
    }
    this.telegraphs = this.telegraphs.filter((telegraph) =>
      telegraph.remaining > 0
      && !this.monsters.some((monster) => monster.uid === telegraph.sourceUid && monster.state === "dead"));
  }

  private telegraphHits(t: TelegraphInstance): boolean {
    const px = this.save.x;
    const py = this.save.y;
    const shape = t.shape ?? "ring";
    if (shape === "ring" || shape === "spot") {
      return dist2(px, py, t.x, t.y) <= (t.radius + PLAYER_RADIUS) ** 2;
    }
    const dx = px - t.x;
    const dy = py - t.y;
    if (shape === "cone") {
      const distance = Math.hypot(dx, dy);
      if (distance > t.radius + PLAYER_RADIUS) return false;
      // Standing on the shape's own origin is inside it. The angle to the hero is undefined at
      // distance zero, and that undefined angle was what let a hero standing still escape a cone.
      if (distance <= PLAYER_RADIUS) return true;
      const a = Math.atan2(dy, dx);
      let diff = Math.abs(a - (t.angle ?? 0));
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return diff <= Math.PI / 4 + Math.asin(Math.min(1, PLAYER_RADIUS / Math.max(distance, PLAYER_RADIUS)));
    }
    // line: a thin strip reaching out from the boss along its angle
    const cos = Math.cos(t.angle ?? 0);
    const sin = Math.sin(t.angle ?? 0);
    const along = dx * cos + dy * sin;
    const across = -dx * sin + dy * cos;
    return along >= -PLAYER_RADIUS && along <= t.radius + PLAYER_RADIUS && Math.abs(across) <= 14 + PLAYER_RADIUS;
  }

  private updateTraps(dt: number): void {
    for (const trap of this.traps) {
      if (trap.kind === "snare") {
        if (!trap.armed) continue;
        const target = this.monsters.find((monster) =>
          monster.state !== "dead"
          && dist2(monster.x, monster.y, trap.x, trap.y) <= (trap.radius + getMonster(monster.defId).radius) ** 2);
        if (target) {
          this.hitMonster(target, trap.damage, false, "physical", trap.statusEffect ? [trap.statusEffect] : []);
          trap.armed = false;
        }
        continue;
      }
      if (trap.rearmTimer > 0) {
        trap.rearmTimer -= dt;
        if (trap.rearmTimer <= 0) trap.armed = true;
        continue;
      }
      if (!trap.armed) continue;
      if (dist2(this.save.x, this.save.y, trap.x, trap.y) <= trap.radius * trap.radius) {
        this.damagePlayer(trap.damage, "Ancient Trap");
        trap.armed = false;
        trap.rearmTimer = trap.rearmDelay;
        this.emit({ type: "log", text: "A hidden trap springs!", tone: "bad" });
      }
    }
    this.traps = this.traps.filter((trap) => trap.kind !== "snare" || trap.armed);
  }

  damagePlayer(raw: number, source: string, damageType: DamageType = "physical", sourceUid = ""): void {
    combat.damagePlayer(this, raw, source, damageType, sourceUid);
  }

  killPlayer(source: string, killerId = ""): void {
    killPlayer(this, source, killerId);
  }

  private killMonster(monster: MonsterInstance): void {
    combat.killMonster(this, monster);
  }

  /**
   * A monster died somewhere in the world. Called from the single death path in combat, so
   * the Ring, the Descent and the gauntlet all count their own kills whichever blow landed.
   */
  onModeKill(monster: MonsterInstance): void {
    // Only a run counts its kills. A wolf killed on the road is not a wave of the Ring,
    // and counting it would inflate the next recap card with work done outside the run.
    if (this.arenaActive || this.descentActive || this.gauntletActive) this.runKills += 1;
    if (monster.uid.startsWith("arena_")) this.onArenaKill();
    if (monster.uid.startsWith("descent_")) this.onDescentKill();
    if (monster.uid.startsWith("gauntlet_")) this.onGauntletKill();
  }

  /** Records that one deed counter went up, in every zone that counts it. */
  recordDeed(kind: "kills" | "bosses" | "chests" | "gathers" | "arena" | "quests", amount: number): void {
    if (amount <= 0) return;
    for (const deed of DEEDS) {
      if (deed.kind !== kind) continue;
      // "kills in the forest" only counts forest kills, so the zone has to match.
      if (kind !== "arena" && deed.zone !== this.save.zone) continue;
      if (this.save.deeds.includes(deed.id)) continue;
      const current = this.save.deedProgress[deed.id] ?? 0;
      const next = Math.min(deed.target, current + amount);
      this.save.deedProgress[deed.id] = next;
      if (next >= deed.target) this.finishDeed(deed.id);
    }
  }

  /** Pays a finished deed: journey points, gold and a line in the log. */
  private finishDeed(deedId: string): void {
    const deed = getDeed(deedId);
    if (!deed || this.save.deeds.includes(deed.id)) return;
    this.save.deeds.push(deed.id);
    this.save.journeyPoints += deed.points;
    // Paid through gainGold like every other payout: the purse cap clips honestly,
    // the lifetime counter moves by what landed, and the log says what that was
    // instead of promising the full amount while the purse quietly kept it.
    const gained = this.gainGold(deed.gold);
    const goldNote = gained < deed.gold
      ? gained > 0 ? `+${gained} gold (your purse took what it could hold)` : "no gold landed - your purse is full"
      : `+${gained} gold`;
    this.emit({ type: "log", text: `Deed done: ${deed.name}. +${deed.points} Journey, ${goldNote}.`, tone: "good" });
    writeDiary(this.save, "quest", `Finished the deed "${deed.name}".`);
    // A finished deed can push the journey over the next stop, so check it right away.
    this.checkJourneyStop();
    this.checkAchievements();
  }

  /** The whole Journey track as the journal shows it. */
  get journey(): { level: number; points: number; next: ReturnType<typeof journeyNextStop>; toNext: number; claimed: number; stops: { level: number; needed: number; gold: number; label: string; state: "claimed" | "ready" | "locked" }[] } {
    const points = this.save.journeyPoints;
    const level = journeyLevelFor(points);
    const stops = JOURNEY_STOPS;
    return {
      level,
      points,
      next: journeyNextStop(points),
      toNext: journeyPointsToNext(points),
      claimed: this.save.journeyClaimed,
      stops: stops.map((stop) => ({
        level: stop.level,
        needed: stop.needed,
        gold: stop.gold,
        label: stop.label,
        state: this.save.journeyClaimed >= stop.level ? "claimed" : points >= stop.needed ? "ready" : "locked",
      })),
    };
  }

  /** Which deeds are done, grouped by zone, with live progress. */
  get deedBoard(): { id: string; zone: string; name: string; task: string; progress: number; target: number; done: boolean; points: number; gold: number }[] {
    return DEEDS.map((deed) => ({
      id: deed.id,
      zone: this.zoneName(deed.zone),
      name: deed.name,
      task: deed.task,
      progress: Math.min(deed.target, this.save.deedProgress[deed.id] ?? 0),
      target: deed.target,
      done: this.save.deeds.includes(deed.id),
      points: deed.points,
      gold: deed.gold,
    }));
  }

  /** Claim every Journey stop the hero has reached but not yet collected. */
  claimJourney(): number {
    let claimed = 0;
    for (const stop of JOURNEY_STOPS) {
      if (this.save.journeyPoints < stop.needed) break;
      if (this.save.journeyClaimed >= stop.level) continue;
      // Journey gold is paid straight, without the payout bonuses, so it checks
      // against the purse itself. Claiming a stop that would clip spends it
      // for a partial payment, so the stop waits until some gold is spent.
      if (this.save.gold + stop.gold > MAX_GOLD) {
        this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was claimed - spend some gold first.", tone: "bad" });
        break;
      }
      this.save.journeyClaimed = stop.level;
      this.save.gold = Math.min(MAX_GOLD, this.save.gold + stop.gold);
      this.save.stats.goldEarned += stop.gold;
      if (stop.itemId) {
        const leftover = this.addItem(stop.itemId, 1);
        // A full bag must not quietly destroy the reward: what did not fit drops at the
        // hero's feet, the same mercy monster loot gets, instead of vanishing with the claim.
        if (leftover > 0) {
          this.pushLoot({ uid: this.nextUid("l"), itemId: stop.itemId, qty: leftover, x: this.save.x, y: this.save.y, ttl: 90 });
          this.emit({ type: "log", text: "Your bag is full — the Journey reward drops at your feet.", tone: "info" });
        }
      }
      claimed += 1;
      this.emit({ type: "log", text: `Journey ${stop.level}: ${stop.label}. +${stop.gold} gold.`, tone: "good" });
    }
    if (claimed === 0) this.emit({ type: "log", text: "Nothing to claim on the Journey yet. Finish a deed.", tone: "info" });
    return claimed;
  }

  private checkJourneyStop(): void {
    const level = journeyLevelFor(this.save.journeyPoints);
    // Only speak up when a new stop is waiting to be claimed, never twice for the same one.
    if (level > this.save.journeyClaimed) {
      this.emit({ type: "log", text: `Journey ${level} reached. Claim it in the journal.`, tone: "good" });
    }
  }

  /** Total journey points still available from unfinished deeds, for the journal header. */
  get deedPointsLeft(): number {
    return Math.max(0, TOTAL_DEED_POINTS - this.save.deeds.reduce((sum, id) => sum + (getDeed(id)?.points ?? 0), 0));
  }

  /** The zone display name for a deed row. */
  private zoneName(zone: CharacterSave["zone"]): string {
    return ZONES[zone].name;
  }

  /** The rival, levelled to the hero's own progress. */
  get rival(): RivalDef | null {
    if (!this.save.rival) return null;
    return rivalFlavour(this.save.rival, Math.max(1, this.save.level + this.save.rival.wins));
  }

  /**
   * The first death of a hero's life picks the monster that did it. Later deaths
   * feed the same grudge, so there is always one thing that got away.
   */
  pickRivalOnDeath(killerId: string): void {
    if (!killerId || getMonster(killerId)?.boss) return;
    if (!this.save.rival) {
      const picked = pickRival(this.save.metMonsters, killerId);
      this.save.rival = { ...picked, wins: 1, losses: 0 };
      this.emit({ type: "log", text: `Something remembers you: ${picked.name}. It will want another turn.`, tone: "bad" });
      writeDiary(this.save, "death", `${picked.name} put you down. It will come back.`);
      return;
    }
    if (this.save.rival.species === killerId) {
      this.save.rival.wins += 1;
      return;
    }
    // A different monster doing the job just makes the old one angrier.
    this.save.rival.wins += 1;
  }

  /** The rival fell: the grudge is settled, and a new one starts from a clean slate. */
  settleRival(monsterId: string): void {
    const rival = this.save.rival;
    if (!rival) return;
    if (rival.species !== monsterId) return;
    rival.losses += 1;
    if (rival.wins <= 0) {
      this.save.rival = null;
      this.emit({ type: "log", text: "The grudge is settled. Nothing is left to remember you.", tone: "good" });
      writeDiary(this.save, "kill", "Settled the score with the one that got away.");
      return;
    }
    rival.wins = Math.max(0, rival.wins - 1);
    this.emit({ type: "log", text: `${rival.name} went down. It has lost one of its wins back.`, tone: "good" });
    writeDiary(this.save, "kill", `Finally put ${rival.name} down.`);
  }

  /** Land one hit in the momentum chain. Milestones pay a little resource and a log line. */
  bumpCombo(): void {
    this.combo += 1;
    this.comboTimer = 4;
    if (this.combo > this.comboBest) this.comboBest = this.combo;
    if (this.combo > this.save.stats.bestCombo) this.save.stats.bestCombo = this.combo;
    if (this.combo === 10 || this.combo === 25 || this.combo === 50 || this.combo % 100 === 0) {
      this.save.resource = Math.min(this.stats.maxResource, this.save.resource + 8);
      this.emit({ type: "log", text: `${this.combo} hit chain! The rhythm carries you.`, tone: "good" });
    }
  }

  /** Anything landing on the hero ends the chain, which is what makes keeping it hard. */
  breakCombo(): void {
    if (this.combo >= 10) {
      this.emit({ type: "log", text: `The ${this.combo} hit chain breaks.`, tone: "info" });
    }
    this.combo = 0;
    this.comboTimer = 0;
  }

  /** True while the momentum chain is high enough that a special shows up. */
  get ultimateCharged(): boolean {
    return this.combo >= 20;
  }

  /** The Hollow Ring wave the hero is on, for the HUD and journal. */
  get arenaStatus(): { active: boolean; wave: number; alive: number; best: number } {
    return { active: this.arenaActive, wave: this.arenaWaveNumber, alive: this.arenaAlive, best: this.save.arenaBest };
  }

  /**
   * Enter the Hollow Ring: clears the arena's floor and brings in wave one.
   * Entering costs nothing, which is the whole point of the mode.
   */
  enterArena(): boolean {
    if (this.dead) return false;
    if (this.gauntletActive) {
      this.emit({ type: "log", text: "Finish the gauntlet before stepping into the ring.", tone: "info" });
      return false;
    }
    if (this.descentActive) {
      this.emit({ type: "log", text: "Finish the Descent before stepping into the ring.", tone: "info" });
      return false;
    }
    // Re-entering would zero the wave counters while the current wave still
    // stands on the floor, so its kills would pay out against the new wave.
    if (this.arenaActive) {
      this.emit({ type: "log", text: "You are already in the ring. Leave it before starting again.", tone: "info" });
      return false;
    }
    this.arenaActive = true;
    this.arenaWaveNumber = 0;
    this.ringCleared = 0;
    this.ringClock = 0;
    this.arenaAlive = 0;
    this.arenaAnnounced = -1;
    this.resetRunCounters();
    this.emit({ type: "log", text: "You step into the Hollow Ring. Nothing in here is on your side.", tone: "quest" });
    this.startArenaWave();
    return true;
  }

  /** Leave the ring and take nothing that is still standing with you. */
  leaveArena(): boolean {
    if (!this.arenaActive) return false;
    // The depth a ring run is timed at is the floors it cleared, not the one still standing.
    const newBest = this.recordMedal("ring", this.ringCleared, this.ringClock);
    this.finishRun("ring", this.ringCleared, this.ringClock, newBest);
    this.arenaActive = false;
    this.arenaWaveNumber = 0;
    this.arenaAlive = 0;
    this.ringCleared = 0;
    this.ringClock = 0;
    this.monsters = this.monsters.filter((monster) => !monster.uid.startsWith("arena_"));
    this.emit({ type: "log", text: "You step out of the ring. It will be waiting when you come back.", tone: "info" });
    return true;
  }

  /** Bring in the next wave around the hero, close enough to matter. */
  private startArenaWave(): void {
    const wave = arenaWave(this.arenaWaveNumber + 1);
    this.arenaWaveNumber = wave.wave;
    this.arenaAlive = 0;
    for (let index = 0; index < wave.count; index += 1) {
      const species = wave.species[index % wave.species.length];
      const angle = (Math.PI * 2 * index) / wave.count + this.rng.between(0, 6) / 10;
      const radius = 120 + this.rng.between(0, 60);
      const x = Math.min(this.zone.width * this.zone.tileWidth - 20, Math.max(20, this.save.x + Math.cos(angle) * radius));
      const y = Math.min(this.zone.height * this.zone.tileHeight - 20, Math.max(20, this.save.y + Math.sin(angle) * radius));
      const monster = this.makeMonster({ id: species, x, y }, `arena_${wave.wave}_${index}_${this.nextUid("a")}`);
      if (!monster) continue;
      // Waves scale with the hero, so the ring stays a test rather than a wall.
      const scale = 1 + wave.wave * 0.08;
      monster.hp = Math.round(monster.hp * scale);
      monster.maxHp = Math.round((monster.maxHp ?? monster.hp) * scale);
      this.monsters.push(monster);
      this.arenaAlive += 1;
    }
    if (this.arenaAnnounced !== wave.wave) {
      this.arenaAnnounced = wave.wave;
      this.emit({ type: "log", text: wave.announcement, tone: "quest" });
    }
  }

  /** One wave member down: when the floor is clear, the next wave walks in. */
  private onArenaKill(): void {
    if (!this.arenaActive) return;
    this.arenaAlive = Math.max(0, this.arenaAlive - 1);
    if (this.arenaAlive > 0) return;
    const wave = arenaWave(this.arenaWaveNumber);
    // Paid through gainGold like the Descent's waves: what lands is what the log
    // promises, the lifetime counter moves by that much, and the run recap sees it.
    const gained = this.gainGold(wave.gold);
    this.gainXp(wave.xp);
    this.recordDeed("arena", 1);
    this.ringCleared = this.arenaWaveNumber;
    if (this.arenaWaveNumber > this.save.arenaBest) {
      this.save.arenaBest = this.arenaWaveNumber;
      if (this.arenaWaveNumber % 5 === 0) {
        this.emit({ type: "log", text: `Deepest run yet: wave ${this.arenaWaveNumber}.`, tone: "good" });
      }
    }
    this.emit({ type: "log", text: `Wave ${this.arenaWaveNumber} cleared. +${gained} gold.`, tone: "good" });
    // A short breath between waves, then the next one is already on its way in.
    this.startArenaWave();
  }

  /** The weekly mood and the seed the Descent is rolled from. */
  get weeklyModifier(): WeeklyModifier {
    return weeklyModifierFor(weekKey());
  }

  get weeklyRunSeed(): number {
    return weeklySeed(weekKey(), this.save.id);
  }

  /** Today's login reward and whether it is still waiting to be claimed. */
  get dailyStatus(): { key: string; available: boolean; streak: number; nextStreak: number; reward: DailyReward; lastClaimed: string } {
    const key = dayKey();
    const available = this.save.dailyClaimedOn !== key;
    const nextStreak = available
      ? this.save.dailyClaimedOn === previousDayKey(key)
        ? Math.min(7, this.save.dailyStreak + 1)
        : 1
      : Math.max(1, this.save.dailyStreak);
    // The streak on display is the one still alive: a missed day breaks it, so
    // claiming today starts back at day 1 instead of extending the old count.
    const streak = available
      ? this.save.dailyClaimedOn === previousDayKey(key)
        ? Math.max(1, this.save.dailyStreak)
        : 0
      : Math.max(1, this.save.dailyStreak);
    return {
      key,
      available,
      streak,
      nextStreak,
      reward: dailyReward(nextStreak),
      lastClaimed: this.save.dailyClaimedOn,
    };
  }

  /** Collect today's reward. The streak grows only when yesterday was collected too. */
  claimDaily(): boolean {
    const status = this.dailyStatus;
    if (!status.available) {
      this.emit({ type: "log", text: "Today's reward is already collected. Come back tomorrow.", tone: "info" });
      return false;
    }
    const reward = status.reward;
    // The daily reward can only be collected once. A purse that would clip its
    // gold must not consume the day, so refuse and let it wait.
    if (this.purseWouldClip(reward.gold)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was claimed - spend some gold first.", tone: "bad" });
      return false;
    }
    const gold = this.gainGold(reward.gold);
    if (reward.xp > 0) this.gainXp(reward.xp);
    if (reward.itemId) this.grantReward(reward.itemId, 1);
    this.save.dailyClaimedOn = status.key;
    this.save.dailyStreak = status.nextStreak;
    const itemNote = reward.itemId ? ` and ${getItem(reward.itemId).name}` : "";
    this.emit({
      type: "log",
      text: `Daily reward: ${gold} gold${reward.xp > 0 ? `, ${this.payoutXp(reward.xp)} XP` : ""}${itemNote}. Streak: ${status.nextStreak} day${status.nextStreak === 1 ? "" : "s"}.`,
      tone: "good",
    });
    return true;
  }

  /** The Endless Descent run, for the journal and the HUD. */
  get descentStatus(): {
    active: boolean;
    wave: number;
    alive: number;
    best: number;
    shards: number;
    boons: DescentBoon[];
    pending: DescentBoon[];
    seed: number;
    weeklyBest: number;
    runs: { score: number; seed: number; at: number }[];
    relics: DescentRelic[];
    pact: DescentPact;
    specials: Record<DescentSpecial, number>;
  } {
    const boons = this.descentBoonIds.map((id) => descentBoon(id)).filter((boon): boon is DescentBoon => Boolean(boon));
    const pending = this.descentPendingBoons.map((id) => descentBoon(id)).filter((boon): boon is DescentBoon => Boolean(boon));
    return {
      active: this.descentActive,
      wave: this.descentWaveNumber,
      alive: this.descentAlive,
      best: this.save.descentBest,
      shards: this.save.descentShards,
      boons,
      pending,
      seed: this.descentSeed,
      weeklyBest: this.save.weeklyKey === weekKey() ? this.save.weeklyBest : 0,
      runs: this.save.descentRuns,
      relics: this.relics,
      pact: this.pact,
      specials: this.fightSpecials,
    };
  }

  /** Sum of every boon picked this run, as percentages. */
  get descentBonuses(): { attack: number; defense: number; maxHp: number; moveSpeed: number } {
    const total = { attack: 0, defense: 0, maxHp: 0, moveSpeed: 0 };
    for (const id of this.descentBoonIds) {
      const boon = descentBoon(id);
      if (!boon) continue;
      for (const [stat, value] of Object.entries(boon.stats) as [keyof typeof total, number][]) {
        total[stat] += value;
      }
    }
    return total;
  }

  /** The stat half of the relics bought with shards, kept forever. */
  get relicStats(): { attack: number; defense: number; maxHp: number; moveSpeed: number } {
    const total = { attack: 0, defense: 0, maxHp: 0, moveSpeed: 0 };
    for (const relic of this.relics) {
      for (const [stat, value] of Object.entries(relic.stats ?? {}) as [keyof typeof total, number][]) {
        total[stat] += value;
      }
    }
    return total;
  }

  /** Every relic the hero owns. */
  get relics(): DescentRelic[] {
    return this.save.descentRelics.map((id) => descentRelic(id)).filter((relic): relic is DescentRelic => Boolean(relic));
  }

  /**
   * The effects that change how a fight plays, added up across the run's boons and the
   * hero's permanent relics. The sim asks for these instead of hard-coding a number, so
   * buying a relic quietly changes every fight afterwards.
   */
  get fightSpecials(): Record<DescentSpecial, number> {
    const total: Record<DescentSpecial, number> = { lifesteal: 0, healOnKill: 0, thorns: 0, execute: 0, shardBonus: 0 };
    const add = (specials?: Partial<Record<DescentSpecial, number>>) => {
      if (!specials) return;
      for (const [key, value] of Object.entries(specials) as [DescentSpecial, number][]) total[key] += value;
    };
    for (const id of this.descentBoonIds) add(descentBoon(id)?.special);
    for (const relic of this.relics) add(relic.special);
    return total;
  }

  /** The risk dial the hero carries into the Descent. */
  get pact(): DescentPact {
    return descentPact(this.save.descentPact);
  }

  /** Choose how much risk to take on. Changed from the journal between runs. */
  setDescentPact(level: number): boolean {
    if (this.dead) return false;
    // The risk is chosen before the run, never in the middle of one.
    if (this.descentActive) {
      this.emit({ type: "log", text: "The risk is set before a run, not during one.", tone: "info" });
      return false;
    }
    const next = Math.max(0, Math.min(3, Math.floor(level)));
    if (next === this.save.descentPact) return false;
    this.save.descentPact = next;
    const pact = descentPact(next);
    this.emit({ type: "log", text: `Descent risk set to ${pact.name}. ${pact.description}`, tone: "info" });
    return true;
  }

  /** Buy a relic with shards. It is kept forever, which is what makes a bad run worth it. */
  buyDescentRelic(id: string): boolean {
    const relic = descentRelic(id);
    if (!relic) return false;
    // Relics are spent between runs, so a run's build cannot be bought halfway through it.
    if (this.descentActive) {
      this.emit({ type: "log", text: "Buy relics between runs, not during one.", tone: "info" });
      return false;
    }
    if (this.save.descentRelics.includes(id)) {
      this.emit({ type: "log", text: `${relic.name} is already yours.`, tone: "info" });
      return false;
    }
    if (this.save.descentShards < relic.cost) {
      this.emit({ type: "log", text: `${relic.name} costs ${relic.cost} shards and you have ${this.save.descentShards}.`, tone: "bad" });
      return false;
    }
    this.save.descentShards -= relic.cost;
    this.save.descentRelics.push(id);
    this.emit({ type: "log", text: `Relic bought: ${relic.name}. ${relic.description}`, tone: "good" });
    return true;
  }

  /** Walk into the Descent. A run is free, and every wave pays shards.
   * Pass a seed to race a friend's exact floors; leave it out for today's own run. */
  enterDescent(seed?: number): boolean {
    if (this.dead) return false;
    if (this.arenaActive) {
      this.emit({ type: "log", text: "Leave the Hollow Ring before descending.", tone: "info" });
      return false;
    }
    if (this.descentActive) return false;
    if (this.gauntletActive) {
      this.emit({ type: "log", text: "Finish the gauntlet before descending.", tone: "info" });
      return false;
    }
    // A seed the run cannot hold is refused, never wrapped: wrapping would hand the
    // hero a different run from the one they meant to race.
    if (seed !== undefined && !(Number.isFinite(seed) && Math.floor(seed) > 0 && Math.floor(seed) <= DESCENT_SEED_MAX)) {
      this.emit({ type: "log", text: "That seed is out of range, so the Descent stays closed.", tone: "bad" });
      return false;
    }
    this.descentActive = true;
    this.descentWaveNumber = 0;
    this.descentCleared = 0;
    this.descentClock = 0;
    this.descentAlive = 0;
    this.resetRunCounters();
    this.descentBoonIds = [];
    this.descentPendingBoons = [];
    this.descentAnnounced = -1;
    // A pasted seed wins when it is a real number, so two heroes can fight the same floors.
    const chosen = seed === undefined ? 0 : Math.floor(seed);
    this.descentSeed = chosen || ((dailySeed(dayKey(), this.save.id) ^ this.weeklyRunSeed) >>> 0);
    const pact = this.pact;
    this.emit({ type: "log", text: "You start down the Endless Descent. Every second wave offers a boon, and every fifth a boss.", tone: "quest" });
    if (pact.level > 0) this.emit({ type: "log", text: `${pact.name}: ${pact.description}`, tone: "bad" });
    this.startDescentWave();
    return true;
  }

  /** Leave the Descent; the run ends, but its shards and best wave stay earned. */
  leaveDescent(): boolean {
    if (!this.descentActive) return false;
    const newBest = this.recordMedal("descent", this.descentCleared, this.descentClock);
    this.finishRun("descent", this.descentCleared, this.descentClock, newBest);
    this.descentActive = false;
    this.descentWaveNumber = 0;
    this.descentAlive = 0;
    this.descentCleared = 0;
    this.descentClock = 0;
    this.descentBoonIds = [];
    this.descentPendingBoons = [];
    this.monsters = this.monsters.filter((monster) => !monster.uid.startsWith("descent_"));
    this.emit({ type: "log", text: "You climb out of the Descent. The dark keeps what it has not lost.", tone: "info" });
    return true;
  }

  /** Bring in the next wave. Boss waves arrive every fifth floor. */
  private startDescentWave(): void {
    const wave = descentWave(this.descentWaveNumber + 1);
    this.descentWaveNumber = wave.wave;
    this.descentAlive = 0;
    // A red sky sends more down the shaft, so a Blood Moon descent is a different run.
    const count = wave.count + (this.bloodMoonEffects.descentExtra > 0 ? BLOOD_MOON_EFFECTS.descentExtra : 0);
    for (let index = 0; index < count; index += 1) {
      const species = wave.species[index % wave.species.length]!;
      const angle = (Math.PI * 2 * index) / Math.max(1, wave.count) + this.rng.between(0, 6) / 10;
      const radius = 110 + this.rng.between(0, 70);
      const x = Math.min(this.zone.width * this.zone.tileWidth - 20, Math.max(20, this.save.x + Math.cos(angle) * radius));
      const y = Math.min(this.zone.height * this.zone.tileHeight - 20, Math.max(20, this.save.y + Math.sin(angle) * radius));
      const monster = this.makeMonster({ id: species, x, y }, `descent_${wave.wave}_${index}_${this.nextUid("d")}`);
      if (!monster) continue;
      // Waves grow with depth, and the risk dial piles on top of that.
      const pact = this.pact;
      const scale = (wave.boss ? 1 + wave.wave * 0.03 : 1 + wave.wave * 0.06) * (1 + pact.hp / 100);
      monster.hp = Math.round(monster.hp * scale);
      monster.maxHp = Math.round((monster.maxHp ?? monster.hp) * scale);
      this.monsters.push(monster);
      this.descentAlive += 1;
    }
    if (this.descentAnnounced !== wave.wave) {
      this.descentAnnounced = wave.wave;
      this.emit({ type: "log", text: wave.announcement, tone: "quest" });
    }
  }

  /** One descent monster down: pay the floor and offer a boon every second wave. */
  private onDescentKill(): void {
    if (!this.descentActive) return;
    this.descentAlive = Math.max(0, this.descentAlive - 1);
    if (this.descentAlive > 0) return;
    const wave = descentWave(this.descentWaveNumber);
    const weekly = this.weeklyModifier;
    const gold = this.gainGold(Math.round(wave.gold * weekly.gold));
    this.gainXp(Math.round(wave.xp * weekly.xp));
    const shards = Math.round((wave.shards + (wave.boss ? 3 : 0)) * (1 + this.pact.shards / 100 + this.fightSpecials.shardBonus / 100));
    const granted = this.creditShards(shards);
    this.descentCleared = wave.wave;
    this.recordDescentScore(wave.wave);
    this.emit({ type: "log", text: `Descent wave ${wave.wave} cleared. +${gold} gold, +${granted} shards.`, tone: "good" });
    if (wave.wave % 2 === 0) {
      this.descentPendingBoons = boonChoiceIds((this.descentSeed ^ Math.imul(wave.wave, 0x9e3779b1)) >>> 0);
      this.emit({ type: "log", text: "A boon is offered. Open the Journal (Q) to choose one.", tone: "quest" });
      return;
    }
    this.startDescentWave();
  }

  /** Pick one of the three offered boons and continue the run. */
  chooseDescentBoon(id: string): boolean {
    if (!this.descentActive || this.descentPendingBoons.length === 0) return false;
    if (!this.descentPendingBoons.includes(id)) return false;
    const boon = descentBoon(id);
    if (!boon) return false;
    this.descentBoonIds.push(id);
    this.descentPendingBoons = [];
    this.emit({ type: "log", text: `Boon taken: ${boon.name}. ${boon.description}`, tone: "good" });
    this.startDescentWave();
    return true;
  }

  /**
   * The Hollow Ring's gauntlet: every story boss in order, with no waves in between.
   * A boss that has already been beaten in its own zone still shows up here, because
   * the ring's bosses are echoes rather than the story's kills.
   */
  enterGauntlet(): boolean {
    if (this.dead) return false;
    if (this.descentActive || this.arenaActive || this.gauntletActive) {
      this.emit({ type: "log", text: "Finish what you started in the Ring first.", tone: "info" });
      return false;
    }
    this.gauntletActive = true;
    this.gauntletIndex = 0;
    this.gauntletAlive = 0;
    this.gauntletClock = 0;
    this.emit({ type: "log", text: "The gauntlet begins. There is no wave to rest between: only the next name.", tone: "quest" });
    this.startGauntletRound();
    return true;
  }

  /** Leave the gauntlet; the bosses it already paid for stay paid. */
  leaveGauntlet(): boolean {
    if (!this.gauntletActive) return false;
    const newBest = this.recordMedal("gauntlet", this.gauntletIndex, this.gauntletClock);
    this.finishRun("gauntlet", this.gauntletIndex, this.gauntletClock, newBest);
    this.gauntletActive = false;
    this.gauntletIndex = 0;
    this.gauntletAlive = 0;
    this.gauntletClock = 0;
    this.monsters = this.monsters.filter((monster) => !monster.uid.startsWith("gauntlet_"));
    this.emit({ type: "log", text: "You leave the gauntlet. The names wait where they stood.", tone: "info" });
    return true;
  }
  /** Put the next gauntlet boss on the floor, in front of the hero. */
  private startGauntletRound(): void {
    const bossId = gauntletBoss(this.gauntletIndex);
    const boss = getMonster(bossId);
    this.monsters = this.monsters.filter((monster) => !monster.uid.startsWith("gauntlet_"));
    const angle = this.rng.between(0, Math.PI * 2);
    const x = Math.min(this.zone.width * this.zone.tileWidth - 40, Math.max(40, this.save.x + Math.cos(angle) * 170));
    const y = Math.min(this.zone.height * this.zone.tileHeight - 40, Math.max(40, this.save.y + Math.sin(angle) * 170));
    const monster = this.makeMonster({ id: bossId, x, y }, `gauntlet_${this.gauntletIndex}_${this.nextUid("g")}`);
    this.gauntletAlive = 1;
    this.monsters.push(monster);
    const lore = bossLore(boss.id);
    // The shared boss announcer would say this again once the boss starts moving, so claim it here.
    this.bossSeen.add(monster.uid);
    this.emit({ type: "log", text: `Gauntlet ${this.gauntletIndex + 1} of ${GAUNTLET_BOSSES.length}: ${boss.name} steps in.`, tone: "quest" });
    this.emit({ type: "boss-intro", monsterId: boss.id, name: boss.name, text: lore.text, warning: lore.warning, level: boss.level });
  }

  /** One gauntlet boss down: pay the round, then call the next one in. */
  private onGauntletKill(): void {
    if (!this.gauntletActive) return;
    this.gauntletAlive = Math.max(0, this.gauntletAlive - 1);
    const bossId = gauntletBoss(this.gauntletIndex);
    const reward = gauntletReward(this.gauntletIndex);
    if (!this.save.gauntletCleared.includes(bossId)) this.save.gauntletCleared.push(bossId);
    const granted = this.creditShards(reward.shards);
    const gold = this.gainGold(reward.gold);
    this.gainXp(reward.xp);
    this.emit({ type: "log", text: `Gauntlet round ${this.gauntletIndex + 1} cleared. +${gold} gold, +${granted} shards.`, tone: "good" });
    this.gauntletIndex += 1;
    if (this.gauntletIndex >= GAUNTLET_BOSSES.length) {
      // The trophy is paid while the run still counts, so its gold and shards land on the
      // recap card with the rounds. Clearing the flag first quietly cut them both off.
      const trophy = this.gainGold(3000);
      const trophyShards = this.creditShards(50);
      this.gauntletActive = false;
      this.gauntletAlive = 0;
      this.emit({ type: "log", text: `The gauntlet is finished. Every name is settled: +${trophy} gold and ${trophyShards} shards.`, tone: "good" });
      writeDiary(this.save, "boss", "Cleared the Hollow Ring's gauntlet in one run.");
      // Winning the whole gauntlet is a finished run like any other, so it earns the same
      // medal and recap card that leaving early already did. Without this, the one clear
      // that deserves a card most was the only one that never got one.
      const newBest = this.recordMedal("gauntlet", this.gauntletIndex, this.gauntletClock);
      this.finishRun("gauntlet", this.gauntletIndex, this.gauntletClock, newBest);
      this.gauntletIndex = 0;
      this.gauntletAlive = 0;
      this.gauntletClock = 0;
      return;
    }
    this.startGauntletRound();
  }

  /** Progress for the gauntlet card in the journal. */
  get gauntletStatus(): { active: boolean; round: number; total: number; alive: number; next: string; cleared: string[] } {
    return {
      active: this.gauntletActive,
      round: this.gauntletIndex,
      total: GAUNTLET_BOSSES.length,
      alive: this.gauntletAlive,
      next: getMonster(gauntletBoss(this.gauntletIndex)).name,
      cleared: this.save.gauntletCleared,
    };
  }

  /** Trade descent shards for gold. One shard is worth 20 gold. */
  cashOutShards(): boolean {
    if (this.save.descentShards <= 0) {
      this.emit({ type: "log", text: "No shards to trade yet. Descend a little deeper.", tone: "info" });
      return false;
    }
    const room = MAX_GOLD - this.save.gold;
    if (room <= 0) {
      this.emit({ type: "log", text: "Your gold is already at its limit, so no shards were traded.", tone: "bad" });
      return false;
    }
    // A purse near its limit pays only part of the trade. Trade only the shards
    // whose gold actually fits, so the rest stay with the hero instead of vanishing.
    let spent = this.save.descentShards;
    if (this.shardGold(spent) > room) {
      let lo = 0;
      let hi = this.save.descentShards;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (this.shardGold(mid) <= room) lo = mid;
        else hi = mid - 1;
      }
      spent = lo;
    }
    const gold = this.shardGold(spent);
    if (spent <= 0 || gold <= 0) {
      this.emit({ type: "log", text: "Your purse cannot hold even one shard's worth. Spend some gold first.", tone: "bad" });
      return false;
    }
    this.save.descentShards -= spent;
    // The gold already carries the purse bonuses, so it goes straight in.
    this.creditGold(gold);
    const kept = this.save.descentShards;
    const keptNote = kept > 0 ? ` The other ${kept} shards stay with you.` : "";
    this.emit({ type: "log", text: `Traded ${spent} shards for ${gold} gold.${keptNote}`, tone: "good" });
    return true;
  }

  /** Keep the best wave, the weekly score and the local leaderboard in sync. */
  private recordDescentScore(score: number): void {
    if (score > this.save.descentBest) {
      this.save.descentBest = score;
      if (score % 5 === 0) this.emit({ type: "log", text: `Deepest descent yet: wave ${score}.`, tone: "good" });
    }
    const key = weekKey();
    if (this.save.weeklyKey !== key) {
      this.save.weeklyKey = key;
      this.save.weeklyBest = 0;
    }
    if (score > this.save.weeklyBest) this.save.weeklyBest = score;
    this.save.descentRuns = [...this.save.descentRuns, { score, seed: this.descentSeed, at: Date.now() }]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  /** What a reroll costs: coins and a little ore, so it stays a real choice. */
  rerollAffixCost(stack: ItemStack): { gold: number; ore: number } | null {
    if (!stack.instance || stack.instance.affixes.length === 0) return null;
    return { gold: 50 + stack.instance.affixes.length * 35, ore: 1 };
  }

  /**
   * Set the Torment tier. It only climbs as far as the hero has opened, so a new
   * player cannot accidentally drag the whole realm up to Mythic.
   */
  setTorment(tier: number): boolean {
    if (this.dead) return false;
    if (this.scalingLocked()) return false;
    const wanted = Math.max(0, Math.min(TORMENT_TIERS.length - 1, Math.floor(tier)));
    const open = this.tormentUnlocked;
    if (wanted > open) {
      const next = TORMENT_TIERS[open + 1];
      this.emit({ type: "log", text: `Torment ${wanted} is still locked. Reach level ${next?.level ?? 0}${next?.needsFinalBoss ? " and put the Hollow King down" : ""} first.`, tone: "bad" });
      return false;
    }
    if (this.save.torment === wanted) return false;
    this.save.torment = wanted;
    this.rescaleAllMonsters();
    this.emit({ type: "log", text: `${tormentTier(wanted).name}: ${tormentTier(wanted).description}`, tone: wanted > 0 ? "quest" : "info" });
    return true;
  }

  /** The highest Torment tier this hero has opened. */
  get tormentUnlocked(): number {
    return unlockedTorment(this.save.level, this.save.defeatedBosses);
  }

  /** The tier the hero is on, with its numbers, for the hero screen. */
  get tormentInfo() {
    const tier = tormentTier(this.save.torment);
    return { ...tier, unlocked: this.tormentUnlocked, max: TORMENT_TIERS.length - 1 };
  }

  /**
   * Set a gem into a piece of gear. Both the backpack slot and the two equip targets
   * share this one rule, so a socket behaves the same wherever the item is.
   */
  socketGem(stack: ItemStack, gemId: string): boolean {
    const gem = getGem(gemId);
    if (!gem) return false;
    if (this.countItem(gemId) < 1) {
      this.emit({ type: "log", text: `You have no ${gem.name} to set.`, tone: "bad" });
      return false;
    }
    const instance = stack.instance;
    if (!instance) {
      this.emit({ type: "log", text: "Only gear with a little character can hold a gem.", tone: "bad" });
      return false;
    }
    const sockets = socketCount(stack);
    if (socketedGems(stack).length >= sockets) {
      this.emit({ type: "log", text: `${getItem(stack.itemId).name} has no open socket left.`, tone: "bad" });
      return false;
    }
    this.removeItem(gemId, 1);
    instance.gems = [...socketedGems(stack), gemId];
    this.emit({ type: "log", text: `Set a ${gem.name} into ${getItem(stack.itemId).name}. ${gem.description}`, tone: "good" });
    return true;
  }

  /** Tap one gem out of a worn item, back into the backpack. */
  unsocketGem(slot: keyof CharacterSave["equipment"], gemIndex: number): boolean {
    const stack = this.save.equipment[slot];
    const instance = stack?.instance;
    if (!stack || !instance?.gems || gemIndex < 0 || gemIndex >= instance.gems.length) return false;
    const gemId = instance.gems[gemIndex];
    if (!gemId) return false;
    // The gem only leaves the socket once the bag can take it - spliced out first, a full bag
    // destroyed it outright, the same trap removePetGear already guards against.
    if (!this.canAdd(gemId, 1)) {
      this.emit({ type: "log", text: "Your bag is too full to take that gem out right now.", tone: "bad" });
      return false;
    }
    instance.gems.splice(gemIndex, 1);
    instance.gems = instance.gems.length ? instance.gems : undefined;
    this.addItem(gemId, 1);
    this.emit({ type: "log", text: `Took the ${getGem(gemId)?.name ?? "gem"} out of ${getItem(stack.itemId).name}.`, tone: "info" });
    return true;
  }

  /** The gems sitting in the backpack, so the socket window can offer them. */
  get backpackGems(): { slot: number; gemId: string; name: string; qty: number }[] {
    const rows: { slot: number; gemId: string; name: string; qty: number }[] = [];
    for (let i = 0; i < this.save.inventory.length; i += 1) {
      const stack = this.save.inventory[i];
      if (!stack || !isGem(stack.itemId)) continue;
      rows.push({ slot: i, gemId: stack.itemId, name: getGem(stack.itemId)?.name ?? stack.itemId, qty: stack.qty });
    }
    return rows;
  }

  /** Which achievements the hero has earned but not yet been paid for. */
  get claimableAchievements(): string[] {
    const claimed = new Set(this.save.achievementClaims);
    return this.save.achievements.filter((id) => !claimed.has(id));
  }

  /**
   * Collect the reward for one earned achievement. Each one pays once, and the
   * gold lands in the purse with a line in the log so it is obvious it happened.
   */
  claimAchievement(id: string): boolean {
    if (!this.save.achievements.includes(id)) return false;
    if (this.save.achievementClaims.includes(id)) return false;
    const reward = achievementReward(id);
    // Claiming is one-way, so a purse that would clip the gold refuses before
    // the claim is recorded. The reward waits until some gold is spent.
    if (this.purseWouldClip(reward.gold)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was claimed - spend some gold first.", tone: "bad" });
      return false;
    }
    this.save.achievementClaims.push(id);
    // The log quotes what lands, not the base figure: `gainXp` already applies the
    // village Archive and a Blood Moon, so the raised number is only for the message.
    const xp = this.payoutXp(reward.xp);
    const gained = this.gainGold(reward.gold);
    if (reward.xp > 0) this.gainXp(reward.xp);
    const def = getItem(reward.itemId);
    this.grantReward(reward.itemId, 1);
    this.emit({ type: "log", text: `Collected the reward for ${getAchievement(id)?.name ?? "the deed"}: ${gained} gold, ${xp} xp and a ${def.name}.`, tone: "good" });
    return true;
  }

  /** Collect every waiting achievement reward in one press. */
  claimAllAchievements(): number {
    let paid = 0;
    for (const id of [...this.claimableAchievements]) {
      if (this.claimAchievement(id)) paid += 1;
    }
    if (paid === 0) this.emit({ type: "log", text: "No achievement rewards are waiting.", tone: "info" });
    else this.emit({ type: "log", text: `Collected ${paid} achievement reward${paid === 1 ? "" : "s"}.`, tone: "good" });
    return paid;
  }

  // ---------------------------------------------------------------------------
  // The village rebuild
  // ---------------------------------------------------------------------------

  /** How far one village building has been rebuilt, 0 to 5. */
  villageLevel(buildingId: string): number {
    return villageLevel(this.save.village, buildingId);
  }

  /** Everything the rebuilt village gives the hero, added up. */
  get villageEffects() {
    return villageEffects(this.save.village);
  }

  /** The Awakening rank this hero stands at, and what it is called. */
  get awakeningInfo() {
    const atCap = this.save.level >= LEVEL_CAP;
    return {
      atCap,
      rank: this.save.awakening,
      max: AWAKENING_MAX,
      name: awakeningRank(this.save.awakening).name,
      powerPct: awakeningRank(this.save.awakening).powerPct,
      bountyPct: awakeningRank(this.save.awakening).bountyPct,
      xp: this.save.xp,
      xpToNext: atCap ? awakeningXpToNext(this.save.awakening, this.save.xp) : 0,
      // The full cost of the next rank, so a bar can divide progress by the
      // whole climb instead of by what is still missing (which shrinks as
      // overflow grows and would read 100% at the halfway mark).
      xpCost: atCap && this.save.awakening < AWAKENING_MAX ? (AWAKENING_COSTS[this.save.awakening] ?? 0) : 0,
    };
  }

  /** The color the light under the hero's feet is tinted with. */
  get auraColor(): number {
    return auraColor(this.save.aura);
  }

  /** Every aura in the shop, marked with what this hero already owns. */
  get auraRows() {
    const owned = new Set(this.save.aurasOwned);
    return COSMETIC_AURAS.filter((aura) => aura.id !== "aura_none").map((aura) => ({
      ...aura,
      owned: owned.has(aura.id),
      worn: this.save.aura === aura.id,
      affordable: this.save.gold >= aura.cost,
      levelMet: this.save.level >= aura.requiresLevel,
    }));
  }

  /** Buy one cosmetic aura. Every check is made here, not in the panel. */
  buyAura(id: string): boolean {
    const aura = getAura(id);
    if (!aura || aura.id === "aura_none") return false;
    if (this.save.aurasOwned.includes(aura.id)) {
      this.emit({ type: "log", text: `You already own ${aura.name}.`, tone: "info" });
      return false;
    }
    if (this.save.level < aura.requiresLevel) {
      this.emit({ type: "log", text: `${aura.name} needs level ${aura.requiresLevel}.`, tone: "bad" });
      return false;
    }
    if (this.save.gold < aura.cost) {
      this.emit({ type: "log", text: `${aura.name} costs ${aura.cost} gold.`, tone: "bad" });
      return false;
    }
    this.save.gold -= aura.cost;
    this.save.aurasOwned.push(aura.id);
    this.save.aura = aura.id;
    this.emit({ type: "log", text: `Bought ${aura.name} and put it on.`, tone: "good" });
    writeDiary(this.save, "loot", `Bought the ${aura.name} aura.`);
    return true;
  }

  /** Wear an aura already paid for, or take it off with null. */
  wearAura(id: string | null): boolean {
    if (id === null) {
      if (this.save.aura === null) return false;
      this.save.aura = null;
      this.emit({ type: "log", text: "Aura removed.", tone: "info" });
      return true;
    }
    if (!this.save.aurasOwned.includes(id)) return false;
    if (this.save.aura === id) return false;
    this.save.aura = id;
    this.emit({ type: "log", text: `Wearing ${getAura(id)?.name ?? id}.`, tone: "info" });
    return true;
  }

  /** The rows the village panel draws, with what each stage costs and whether it can be paid. */
  get villageRows() {
    const rows = villageRows(this.save.village);
    for (const row of rows) {
      if (!row.next) continue;
      const enoughGold = this.save.gold >= row.next.gold;
      const enoughMaterials = !row.next.materials || this.countItem(row.next.materials.itemId) >= row.next.materials.qty;
      row.affordable = enoughGold && enoughMaterials;
    }
    return rows;
  }

  /** Raise one building by a stage, paying gold and whatever it asks for. */
  rebuildVillage(buildingId: string): boolean {
    if (this.dead) return false;
    const building = getVillageBuilding(buildingId);
    if (!building) return false;
    const level = villageLevel(this.save.village, buildingId);
    if (level >= VILLAGE_MAX_TIER) {
      this.emit({ type: "log", text: `${building.name} is already fully rebuilt.`, tone: "info" });
      return false;
    }
    const tier = building.tiers[level];
    if (!tier) return false;
    if (this.save.gold < tier.gold) {
      this.emit({ type: "log", text: `The next stage of ${building.name} costs ${tier.gold} gold.`, tone: "bad" });
      return false;
    }
    if (tier.materials && this.countItem(tier.materials.itemId) < tier.materials.qty) {
      const material = getItem(tier.materials.itemId);
      this.emit({ type: "log", text: `${building.name} also needs ${tier.materials.qty}x ${material.name}, and you have ${this.countItem(tier.materials.itemId)}.`, tone: "bad" });
      return false;
    }
    this.save.gold -= tier.gold;
    if (tier.materials) this.removeItem(tier.materials.itemId, tier.materials.qty);
    this.save.village = { ...this.save.village, [buildingId]: level + 1 };
    // Health may have just gone up, so nothing is left over its new maximum.
    this.save.hp = Math.min(this.stats.maxHp, this.save.hp);
    writeDiary(this.save, "quest", `Rebuilt ${building.name} to stage ${level + 1}.`);
    this.emit({ type: "log", text: `${building.name} is now stage ${level + 1} of ${VILLAGE_MAX_TIER}: ${tier.benefit}.`, tone: "good" });
    return true;
  }

  // ---------------------------------------------------------------------------
  // Companion gear and skills
  // ---------------------------------------------------------------------------

  /** True when the egg has hatched into a companion that can wear things. */
  get hasCompanion(): boolean {
    return Boolean(this.save.companion?.hatched);
  }

  /** The gear the companion is wearing, with what each piece asks of it. */
  get petGearRow(): { slot: "collar" | "charm"; itemId: string | null; name: string; description: string }[] {
    return (["collar", "charm"] as const).map((slot) => {
      const itemId = this.save.petGear?.[slot] ?? null;
      const def = getPetGear(itemId);
      return {
        slot,
        itemId: def ? itemId : null,
        name: def?.name ?? `No ${slot}`,
        description: def?.description ?? (slot === "collar" ? "An empty collar slot." : "An empty charm slot."),
      };
    });
  }

  /** Everything the companion's worn gear and taught skill give. */
  get petLoadout() {
    return petLoadoutBonus(this.save.petGear, this.save.petSkill);
  }

  /** Put a collar or charm from the bag onto the companion. */
  wearPetGear(itemId: string): boolean {
    const def = getPetGear(itemId);
    if (!def) return false;
    if (!this.hasCompanion) {
      this.emit({ type: "log", text: "Hatch your egg first: only a companion can wear these.", tone: "bad" });
      return false;
    }
    if (this.countItem(itemId) < 1) {
      this.emit({ type: "log", text: `You have no ${def.name}.`, tone: "bad" });
      return false;
    }
    if (this.petLevel < def.requiresPetLevel) {
      this.emit({ type: "log", text: `${def.name} needs a companion of level ${def.requiresPetLevel}.`, tone: "bad" });
      return false;
    }
    this.removeItem(itemId, 1);
    const previous = this.save.petGear?.[def.slot] ?? null;
    if (previous) this.grantReward(previous, 1);
    this.save.petGear = { collar: this.save.petGear?.collar ?? null, charm: this.save.petGear?.charm ?? null };
    this.save.petGear[def.slot] = itemId;
    this.emit({ type: "log", text: `Your companion wears the ${def.name}. ${def.description}`, tone: "good" });
    return true;
  }

  /** Take the collar or charm back off the companion into the bag. */
  removePetGear(slot: PetGearSlot): boolean {
    const itemId = this.save.petGear?.[slot] ?? null;
    if (!itemId) return false;
    if (!this.canAdd(itemId, 1)) {
      this.emit({ type: "log", text: "Your bag is too full to take that off right now.", tone: "bad" });
      return false;
    }
    this.addItem(itemId, 1);
    this.save.petGear = { collar: this.save.petGear?.collar ?? null, charm: this.save.petGear?.charm ?? null };
    this.save.petGear[slot] = null;
    const def = getPetGear(itemId);
    this.emit({ type: "log", text: `Took the ${def?.name ?? "gear"} back off your companion.`, tone: "info" });
    return true;
  }

  /** The passive skills on offer, and which one the companion already knows. */
  get petSkillList(): { id: string; name: string; description: string; available: boolean; learned: boolean }[] {
    return petSkillsAvailable(this.petLevel).map((skill) => ({
      id: skill.id,
      name: skill.name,
      description: skill.description,
      available: this.hasCompanion,
      learned: this.save.petSkill === skill.id,
    }));
  }

  /** Teach the companion one passive skill, replacing whatever it knew. */
  teachPetSkill(skillId: string): boolean {
    const skill = getPetSkill(skillId);
    if (!skill) return false;
    if (!this.hasCompanion) {
      this.emit({ type: "log", text: "Hatch your egg first: there is nobody to teach.", tone: "bad" });
      return false;
    }
    if (this.petLevel < skill.requiresPetLevel) {
      this.emit({ type: "log", text: `${skill.name} needs a companion of level ${skill.requiresPetLevel}.`, tone: "bad" });
      return false;
    }
    this.save.petSkill = skillId;
    this.emit({ type: "log", text: `Your companion learns ${skill.name}. ${skill.description}`, tone: "good" });
    return true;
  }

  // ---------------------------------------------------------------------------
  // Runewords
  // ---------------------------------------------------------------------------

  /** The gems held in the bag, counted by id, so a runeword panel knows what can be spelled. */
  private gemCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const stack of this.save.inventory) {
      if (!stack || !isGem(stack.itemId)) continue;
      counts[stack.itemId] = (counts[stack.itemId] ?? 0) + stack.qty;
    }
    return counts;
  }

  /** Every gem list that could spell a runeword: worn gear straight away, bagged gear as a target. */
  private allGemLists(): string[][] {
    const lists: string[][] = [];
    for (const stack of Object.values(this.save.equipment)) {
      if (stack) lists.push(socketedGems(stack));
    }
    for (const stack of this.save.inventory) {
      if (stack?.instance) lists.push(socketedGems(stack));
    }
    return lists;
  }

  /** The runewords already spelled by gear the hero wears right now. */
  get activeRunewords(): string[] {
    const lists = Object.values(this.save.equipment).filter((stack): stack is ItemStack => Boolean(stack)).map((stack) => socketedGems(stack));
    return [...forgedRunewords(lists)].map((id) => id);
  }

  /** The runeword rows the village or journal panel draws. */
  get runewordRows() {
    return runewordRows(this.gemCounts(), forgedRunewords(this.allGemLists()));
  }

  // ---------------------------------------------------------------------------
  // Hardcore heroes and the memorial wall
  // ---------------------------------------------------------------------------

  /** True when this hero dies for good. */
  get isHardcore(): boolean {
    return Boolean(this.save.hardcore);
  }

  /**
   * The wall entry for a hardcore hero who has just fallen. The save itself is
   * removed by the shell, so this is the only thing that survives.
   */
  memorialEntry(killerId = ""): MemorialEntry {
    // getMonster throws on an unknown id, and a hardcore death must never crash the sim.
    const killer = MONSTERS[killerId];
    return {
      id: this.save.id,
      name: this.save.name,
      classId: this.save.classId,
      level: this.save.level,
      zone: this.zone.name,
      killer: killer?.name ?? "",
      cause: this.deathRecap?.tip ?? "",
      playtime: this.save.playtime,
      at: Date.now(),
      bosses: this.save.defeatedBosses.length,
    };
  }

  /** Reroll one affix on a backpack item. */
  rerollInventoryAffix(slotIndex: number, affixIndex: number): boolean {
    const stack = this.save.inventory[slotIndex];
    return stack ? this.rerollAffixOn(stack, affixIndex) : false;
  }

  /** Reroll one affix on worn gear. */
  rerollEquippedAffix(slot: keyof CharacterSave["equipment"], affixIndex: number): boolean {
    const stack = this.save.equipment[slot];
    return stack ? this.rerollAffixOn(stack, affixIndex) : false;
  }

  private rerollAffixOn(stack: ItemStack, affixIndex: number): boolean {
    const instance = stack.instance;
    if (!instance || affixIndex < 0 || affixIndex >= instance.affixes.length) return false;
    const cost = this.rerollAffixCost(stack);
    if (!cost) return false;
    if (this.save.gold < cost.gold || this.countItem("iron_ore") < cost.ore) {
      this.emit({ type: "log", text: `A reroll costs ${cost.gold} gold and ${cost.ore}x Iron Ore.`, tone: "bad" });
      return false;
    }
    const current = instance.affixes[affixIndex]!;
    const options = AFFIX_IDS.filter((id) => !instance.affixes.includes(id) || id === current);
    const pool = options.length > 1 ? options.filter((id) => id !== current) : AFFIX_IDS.filter((id) => id !== current);
    const next = pool[Math.floor(this.rng.next() * pool.length)] ?? current;
    this.save.gold -= cost.gold;
    this.removeItem("iron_ore", cost.ore);
    instance.affixes[affixIndex] = next;
    this.emit({ type: "log", text: `Borin rerolls the affix into ${next}.`, tone: "good" });
    return true;
  }

  /**
   * Weakness: hitting a creature with the element it cannot stand. The bestiary
   * and the boss card both print it, so the fight is a puzzle with a written answer.
   */
  weaknessFor(monsterId: string): { type: string; note: string; bonus: number } {
    const weak = monsterWeakness(monsterId);
    return { type: weak.type, note: weak.note, bonus: weak.bonus };
  }

  /**
   * Resistance: the element a creature is made of and barely feels. The bestiary and
   * the boss card print it next to the weakness, so a fight has two answers written
   * down instead of one.
   */
  resistanceFor(monsterId: string): { type: string; note: string; cut: number } {
    const resist = monsterResistance(monsterId);
    return { type: resist.type, note: resist.note, cut: Math.max(0, Math.round((1 - resist.factor) * 100)) };
  }

  /** Count a resisted hit, and explain it once so the rule is learned, not guessed. */
  recordResistedHit(_monsterId: string): void {
    this.save.stats.resistedHits += 1;
    if (this.save.stats.resistedHits === 1) {
      this.emit({ type: "log", text: "It shrugged that off. Try another element.", tone: "info" });
    }
  }

  /** Count a weakness hit, and pay the little feedback that teaches the rule. */
  recordWeaknessHit(_monsterId: string): void {
    this.save.stats.weaknessHits += 1;
    if (this.save.stats.weaknessHits === 1) {
      this.emit({ type: "log", text: "A weakness! The right element cuts deeper.", tone: "good" });
    }
  }

  /** True when this element is the answer for that species. */
  isWeakTo(monsterId: string, damageType: string): boolean {
    return isWeaknessHit(monsterId, damageType as Parameters<typeof isWeaknessHit>[1]);
  }

  /** How much a matching element multiplies damage by, for the damage maths. */
  weaknessFactor(monsterId: string, damageType: string): number {
    return weaknessMultiplier(monsterId, damageType as Parameters<typeof weaknessMultiplier>[1]);
  }

  /** What one element is worth against one creature: above 1 weak, below 1 resistant. */
  elementFactor(monsterId: string, damageType: string): number {
    return elementMultiplier(monsterId, damageType as Parameters<typeof elementMultiplier>[1]);
  }

  /** Save the gear the hero is wearing as a named set, ready to put back on later. */
  saveLoadout(name: string): boolean {
    const clean = name.trim().slice(0, 24);
    if (!clean) return false;
    if (this.save.loadouts.length >= 3) {
      this.emit({ type: "log", text: "Three saved sets is the limit. Overwrite one first.", tone: "info" });
      return false;
    }
    this.save.loadouts.push({
      name: clean,
      equipment: cloneSave(this.save).equipment,
      quickSlots: [this.save.quickSlots[0], this.save.quickSlots[1]],
    });
    this.emit({ type: "log", text: `Saved your current gear as "${clean}".`, tone: "good" });
    return true;
  }

  /** Put a saved set back on, if every piece is still in the bag or already worn. */
  wearLoadout(index: number): boolean {
    const loadout = this.save.loadouts[index];
    if (!loadout) return false;
    // Validate the whole set first, so a set that cannot be worn changes nothing
    // instead of half-equipping and then claiming success.
    const plan: number[] = [];
    for (const [slot, stack] of Object.entries(loadout.equipment) as [keyof CharacterSave["equipment"], ItemStack | undefined][]) {
      if (!stack) continue;
      const def = ITEMS[stack.itemId];
      if (!def || !canClassUse(def, this.save.classId)) {
        this.emit({ type: "log", text: `You cannot wear ${def?.name ?? "that piece"} any more.`, tone: "bad" });
        return false;
      }
      if (slot !== def.type) {
        this.emit({ type: "log", text: `${def.name} is saved as ${slot} gear, but it belongs on your ${def.type}.`, tone: "bad" });
        return false;
      }
      if (def.requiresLevel && this.save.level < def.requiresLevel) {
        this.emit({ type: "log", text: `${def.name} needs level ${def.requiresLevel}.`, tone: "bad" });
        return false;
      }
      // A rolled piece is a specific piece: another copy with the same name but
      // different affixes, gems or temper is not the saved piece.
      const uid = stack.instance?.uid;
      const isSavedPiece = (entry: ItemStack | null | undefined) =>
        Boolean(entry && entry.itemId === stack.itemId && (!uid || entry.instance?.uid === uid));
      const worn = this.save.equipment[slot];
      if (isSavedPiece(worn)) continue;
      const bagIndex = this.save.inventory.findIndex(isSavedPiece);
      if (bagIndex < 0) {
        this.emit({ type: "log", text: `The saved ${def.name} is no longer in your bag.`, tone: "bad" });
        return false;
      }
      plan.push(bagIndex);
    }
    for (const bagIndex of plan) {
      if (!this.equip(bagIndex)) {
        const stack = this.save.inventory[bagIndex];
        const name = stack ? ITEMS[stack.itemId]?.name ?? "that piece" : "that piece";
        this.emit({ type: "log", text: `Could not wear ${name}.`, tone: "bad" });
        return false;
      }
    }
    this.save.quickSlots = [loadout.quickSlots[0], loadout.quickSlots[1]];
    this.emit({ type: "log", text: `Wearing "${loadout.name}".`, tone: "good" });
    return true;
  }

  /** Remove a saved set, so another can take its place. */
  deleteLoadout(index: number): boolean {
    if (!this.save.loadouts[index]) return false;
    this.save.loadouts.splice(index, 1);
    return true;
  }

  private respawn(): void {
    respawn(this);
    // A fresh life starts a fresh ledger, so the next death card only shows that life's damage.
    this.hitLedger = [];
    this.biggestHitSource = "";
    this.biggestHitAmount = 0;
    this.lastHitSource = "";
    this.lastHitAmount = 0;
  }

  private respawnMonster(monster: MonsterInstance): void {
    respawnMonster(this, monster);
  }


  private updateHatchling(dt: number): void {
    const companion = this.save.companion;
    if (!companion || !companion.hatched) return;
    this.hatchlingAttackTimer = Math.max(0, this.hatchlingAttackTimer - dt);
    const target = this.nearestMonster(this.save.x, this.save.y, 150, true);
    if (!target || this.hatchlingAttackTimer > 0) return;
    // A species bites at its own pace, from the slow heavy breeds to the quick light ones,
    // and worn gear hurries it along.
    this.hatchlingAttackTimer = this.petBiteInterval;
    this.hatchlingHitting = true;
    // The companion grows with the hero: its level raises its damage, and its species sets what the bite is made of.
    this.hitMonster(target, (4 + this.save.level) * this.petPower * this.petTrait.bite, false, this.petTrait.element, this.petHitStatuses());
    this.hatchlingHitting = false;
  }

  /** The status a taught companion skill leaves on whatever it bites, plus whatever its species carries. */
  private petHitStatuses(): StatusInstance[] {
    const out: StatusInstance[] = [];
    const born = this.petTrait.status;
    if (born) out.push({ kind: born.kind, remaining: born.seconds, value: born.value });
    const skill = getPetSkill(this.save.petSkill);
    if (skill?.status) out.push({ kind: skill.status.kind, remaining: skill.status.seconds, value: skill.status.value });
    return out;
  }

  private updatePets(dt: number): void {
    for (const pet of this.pets) pet.ttl -= dt;
    this.pets = this.pets.filter((p) => p.ttl > 0 && p.hp > 0);
    for (const pet of this.pets) {
      pet.attackTimer = Math.max(0, pet.attackTimer - dt);
      const def = getMonster(pet.kind === "wolf" ? "spirit_wolf" : pet.kind === "skeleton" ? "skeleton_minion" : "familiar");
      const target = this.nearestMonster(pet.x, pet.y, 190, true);
      if (target) {
        const d = length(target.x - pet.x, target.y - pet.y);
        const range = pet.kind === "familiar" ? 130 : def.attackRange;
        if (d > range) {
          const dir = normalize(target.x - pet.x, target.y - pet.y);
          const speed = pet.kind === "familiar" ? 76 : 92;
          this.moveEntity(pet, dir.x * speed * dt, dir.y * speed * dt, 8);
        } else if (pet.attackTimer <= 0) {
          pet.attackTimer = def.attackCooldown;
          const damage = this.rng.between(pet.damage * 0.85, pet.damage * 1.15);
          this.hitMonster(target, damage, false, "physical", []);
        }
      } else if (length(this.save.x - pet.x, this.save.y - pet.y) > 52) {
        const dir = normalize(this.save.x - pet.x, this.save.y - pet.y);
        this.moveEntity(pet, dir.x * 90 * dt, dir.y * 90 * dt, 8);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    // One pass builds the lookup the guided shots ask for, so a zone full of archers
    // pays for its creature list once per frame instead of once per shot per frame.
    this.monsterByUid.clear();
    for (const monster of this.monsters) this.monsterByUid.set(monster.uid, monster);
    const ricochets: ProjectileInstance[] = [];
    for (const projectile of this.projectiles) {
      const startX = projectile.x;
      const startY = projectile.y;
      const travelTime = Math.min(dt, Math.max(0, projectile.ttl));
      // A shot that picked a target bends toward where that creature is now. The turn
      // is capped, so it arcs after a strafing creature instead of snapping onto it,
      // and its remaining flight time still limits how far it can chase.
      if (projectile.targetUid && travelTime > 0) {
        const prey = this.monsterByUid.get(projectile.targetUid);
        if (prey && prey.state !== "dead") {
          const dx = prey.x - projectile.x;
          const dy = prey.y - projectile.y;
          if (length(dx, dy) > 0.001) {
            const current = Math.atan2(projectile.dirY, projectile.dirX);
            const wanted = Math.atan2(dy, dx);
            const delta = Math.atan2(Math.sin(wanted - current), Math.cos(wanted - current));
            const maxTurn = 12 * travelTime;
            const angle = current + Math.max(-maxTurn, Math.min(maxTurn, delta));
            projectile.dirX = Math.cos(angle);
            projectile.dirY = Math.sin(angle);
          }
        }
      }
      projectile.ttl = Math.max(0, projectile.ttl - dt);
      const endX = startX + projectile.dirX * projectile.speed * travelTime;
      const endY = startY + projectile.dirY * projectile.speed * travelTime;
      const steps = Math.max(1, Math.ceil(length(endX - startX, endY - startY) / 4));
      stepLoop: for (let step = 1; step <= steps; step += 1) {
        const progress = step / steps;
        const previousProgress = (step - 1) / steps;
        const x = startX + (endX - startX) * progress;
        const y = startY + (endY - startY) * progress;
        if (this.isBlockedAt(x, y, projectile.radius)) {
          projectile.ttl = 0;
          this.logArrowMiss(projectile);
          break stepLoop;
        }
        for (const monster of this.monsters) {
          if (monster.state === "dead") continue;
          if (projectile.hitTargets?.includes(monster.uid)) continue;
          const def = getMonster(monster.defId);
          const segmentStartX = startX + (endX - startX) * previousProgress;
          const segmentStartY = startY + (endY - startY) * previousProgress;
          if (segmentDistanceSquared(monster.x, monster.y, segmentStartX, segmentStartY, x, y) <= (projectile.radius + def.radius) ** 2) {
            projectile.x = x;
            projectile.y = y;
            this.hitMonster(monster, projectile.damage, projectile.crit > 0, projectile.damageType, projectile.statuses, projectile.armorPiercing);
            if (projectile.healingOnHit) this.healPlayer(projectile.healingOnHit);
            if (projectile.ricochetsRemaining && projectile.ricochetsRemaining > 0) {
              const hitTargets = [...(projectile.hitTargets ?? []), monster.uid];
              const next = this.monsters
                .filter((candidate) =>
                  candidate.state !== "dead"
                  && !hitTargets.includes(candidate.uid)
                  && length(candidate.x - monster.x, candidate.y - monster.y) <= 180
                  && this.hasLineOfSight(monster.x, monster.y, candidate.x, candidate.y))
                .sort((left, right) => length(left.x - monster.x, left.y - monster.y) - length(right.x - monster.x, right.y - monster.y))[0];
              if (next) {
                const direction = normalize(next.x - monster.x, next.y - monster.y);
                ricochets.push({
                  ...projectile,
                  uid: this.nextUid("p"),
                  x: monster.x,
                  y: monster.y,
                  dirX: direction.x,
                  dirY: direction.y,
                  ttl: 180 / projectile.speed,
                  hit: false,
                  missLogged: false,
                  ricochetsRemaining: projectile.ricochetsRemaining - 1,
                  hitTargets,
                  targetUid: next.uid,
                });
              }
            }
            projectile.hit = true;
            projectile.ttl = 0;
            break stepLoop;
          }
        }
      }
      if (projectile.ttl > 0) {
        projectile.x = endX;
        projectile.y = endY;
      }
      if (projectile.ttl <= 0 && !projectile.hit && !projectile.missLogged) {
        this.logArrowMiss(projectile);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.ttl > 0);
    this.projectiles.push(...ricochets);
  }

  private logArrowMiss(projectile: ProjectileInstance): void {
    if (projectile.hit || projectile.missLogged) return;
    projectile.missLogged = true;
    const name = projectile.abilityName ?? "Your arrow";
    this.emit({ type: "log", text: `${name} missed: no enemy was hit.`, tone: "info" });
  }

  /**
   * Drops the floor never reclaims: enhanced gear, and anything currently wished for.
   * A timer on a rare find only ever punishes the player for fighting the pack that dropped it.
   */
  lootKeepsForever(drop: GroundLoot): boolean {
    const def = ITEMS[drop.itemId];
    if (!def) return false;
    if (def.rarity === "rare" || def.rarity === "epic" || def.rarity === "legendary") return true;
    return Boolean(drop.instance && this.isWanted(drop.instance));
  }

  /**
   * Puts a drop on the floor, retiring one older drop once the zone holds too many. Rare gear
   * never fades, so a floor with no ceiling would keep every rare of a long session alive -
   * in memory, in the per-frame scan, and in the save file.
   */
  pushLoot(drop: GroundLoot): void {
    if (this.loot.length >= MAX_LOOT_DROPS) this.retireOneDrop();
    this.loot.push(drop);
  }

  /**
   * Makes room for one more drop. The drops that would have faded on their own go first, oldest
   * first, so a herb drawing its last breath can never push a legendary off the floor. Only when
   * the whole floor is gear that never fades does the oldest of those go instead, because the
   * ceiling still has to hold.
   */
  private retireOneDrop(): void {
    const ordinary = this.loot.findIndex((drop) => !this.lootKeepsForever(drop));
    this.loot.splice(ordinary >= 0 ? ordinary : 0, 1);
  }

  private updateLoot(dt: number): void {
    for (const drop of this.loot) {
      // Gear worth chasing does not rot on the floor. A rare drop carrying rolled stats is
      // not lost to a timer the player never saw, so it waits until the hero walks over it.
      // Only the timer is skipped - the pickup below always runs, or the drop could never be taken.
      const permanent = this.lootKeepsForever(drop);
      if (!permanent) {
        drop.ttl -= dt;
        // Ten seconds out from fading a drop says so once, so nothing good disappears unannounced.
        if (!drop.warned && drop.ttl <= LOOT_WARN_SECONDS && drop.ttl > 0) {
          drop.warned = true;
          const name = ITEMS[drop.itemId]?.name ?? "that drop";
          // Telling a hero standing on the drop to walk over it reads as a bug, so the
          // message names the real reason it is still on the floor.
          const text = drop.bagNote
            ? `${name} fades in a few seconds - free a square in your backpack to take it.`
            : `${name} will fade in a few seconds - walk over it.`;
          this.emit({ type: "log", text, tone: "info" });
        }
      }
      const reach = PICKUP_RANGE + AUTOLOOT_RADIUS;
      if (dist2(this.save.x, this.save.y, drop.x, drop.y) <= reach * reach) {
        // The junk filter pays junk out as ore on the spot, so the bag stops filling with
        // gear that was always going to be sold the moment it was picked up.
        const salvaged = this.autoSalvageJunk ? this.salvageInto(drop.itemId, drop.instance) : null;
        // Only salvage when the ore fits: converting first and asking later destroyed the
        // salvage product outright whenever the bag was full.
        if (salvaged && this.canAdd(salvaged.itemId, salvaged.qty)) {
          this.addItem(salvaged.itemId, salvaged.qty);
          this.emit({ type: "pickup", itemId: salvaged.itemId, qty: salvaged.qty });
          drop.ttl = 0;
          continue;
        }
        const leftover = this.addItem(drop.itemId, drop.qty, drop.instance);
        const collected = drop.qty - leftover;
        if (collected > 0) {
          this.emit({ type: "pickup", itemId: drop.itemId, qty: collected });
          if (leftover === 0) drop.ttl = 0;
          else drop.qty = leftover;
        }
        // Nothing was taken because the bag has no square free. Saying it once is the
        // difference between a drop that will not pick up and a hunt that is waiting on
        // you to make room - the bag-full reward paths already say the same thing.
        if (collected === 0 && !drop.bagNote) {
          drop.bagNote = true;
          const name = ITEMS[drop.itemId]?.name ?? "that drop";
          this.emit({ type: "log", text: `Your bag is full - the ${name} stays at your feet.`, tone: "info" });
        } else if (collected > 0 && leftover === 0) {
          drop.bagNote = false;
        }
      }
    }
    this.loot = this.loot.filter((l) => l.ttl > 0);
  }

  nearestMonster(x: number, y: number, maxRange: number, requireLineOfSight = false): MonsterInstance | null {
    let best: MonsterInstance | null = null;
    let bestD = maxRange * maxRange;
    for (const monster of this.monsters) {
      if (monster.state === "dead") continue;
      // The dummy is never a target for pets or abilities: it is there to be hit on purpose.
      if (monster.invulnerable) continue;
      if (requireLineOfSight && !this.hasLineOfSight(x, y, monster.x, monster.y)) continue;
      const d = dist2(x, y, monster.x, monster.y);
      if (d < bestD) {
        bestD = d;
        best = monster;
      }
    }
    return best;
  }

  hitMonster(monster: MonsterInstance, raw: number, crit: boolean, damageType: DamageType, statuses: StatusInstance[], armorPiercing = false): void {
    combat.hitMonster(this, monster, raw, crit, damageType, statuses, armorPiercing);
  }

  addShield(amount: number, duration: number): void {
    this.shield = Math.min(this.stats.maxHp, this.shield + Math.max(0, amount));
    this.shieldRemaining = Math.max(this.shieldRemaining, duration);
  }

  /** The gold a payout of `amount` would actually bring in, before the purse limit clips it. */
  private goldPayout(amount: number): number {
    const moonBonus = this.bloodMoonEffects.goldBonus;
    return Math.floor(amount * (1 + this.villageEffects.goldPct / 100) * (1 + moonBonus) * (1 + awakeningRank(this.save.awakening).bountyPct / 100));
  }

  /**
   * What a payout of `amount` really brings in once the Workshop, a Blood Moon and the
   * hero's own luck have had their say. A screen that prints a reward reads this, so the
   * number promised and the number paid come from one rule.
   */
  payoutGold(amount: number): number {
    return Number.isFinite(amount) ? this.goldPayout(Math.max(0, amount)) : 0;
  }

  /**
   * The gold a sale actually pays for `qty` of a stack, purse bonuses and all. Every screen
   * that quotes a sale price and the sale itself read this one rule, so the number on the
   * card cannot disagree with the number the till hands over.
   */
  saleGold(stack: ItemStack, qty = 1): number {
    const base = itemSellValue(stack, this.stats.sellBonus) * Math.max(1, qty);
    return base > 0 ? this.goldPayout(base) : 0;
  }

  /** True when paying out `amount` would overflow the purse and clip the gain. Claim paths check this before consuming themselves, so a finished reward waits instead of being spent for a clipped payment. */
  purseWouldClip(amount: number): boolean {
    return this.goldPayout(amount) > MAX_GOLD - this.save.gold;
  }

  /**
   * The gold a stack of descent shards is really worth. The Descent panel and the
   * trade itself both read this, so the price on the button cannot disagree with
   * the purse afterwards.
   */
  shardGold(shards: number): number {
    return Number.isFinite(shards) ? this.goldPayout(Math.max(0, Math.floor(shards)) * 20) : 0;
  }

  gainGold(amount: number): number {
    if (!Number.isFinite(amount)) return 0;
    // The Workshop and the hero's own luck raise what the world pays out.
    // The Blood Moon pays half again on top of that while it is up.
    return this.creditGold(this.goldPayout(amount));
  }

  /**
   * Put gold already worked out into the purse: the one place that clamps to the limit,
   * counts the record, tallies the run and says so. Every payout comes through here, so a
   * price that already had the bonuses applied cannot have them applied a second time.
   */
  private creditGold(paid: number): number {
    if (!Number.isFinite(paid)) return 0;
    const gained = Math.max(0, Math.min(MAX_GOLD - this.save.gold, paid));
    if (gained > 0) {
      this.save.gold += gained;
      this.save.stats.goldEarned += gained;
      if (this.arenaActive || this.descentActive || this.gauntletActive) this.runGold += gained;
      this.emit({ type: "gold", amount: gained });
    }
    return gained;
  }

  /**
   * The experience a payout of `amount` really brings in. The Archive makes every hour
   * spent in the world worth a little more, and the Blood Moon makes a red night worth
   * more than a quiet one. A screen that prints an XP reward reads this, so the number
   * promised and the number paid come from one rule.
   */
  payoutXp(amount: number): number {
    if (!Number.isFinite(amount)) return 0;
    const before = Math.max(0, amount);
    const raised = Math.floor(before * (1 + this.villageEffects.xpPct / 100) * (1 + this.bloodMoonEffects.xpBonus));
    return Number.isFinite(raised) ? Math.max(0, raised) : before;
  }

  /**
   * Put shards into the purse: the one place that clamps to the limit and tallies the
   * run, the way `creditGold` does for gold. Without it a run's recap card reported only
   * whatever a single site remembered to add by hand, so a gauntlet clear that filled the
   * purse with 146 shards showed 50 on its own card.
   */
  private creditShards(paid: number): number {
    if (!Number.isFinite(paid)) return 0;
    const gained = Math.max(0, Math.min(MAX_SHARDS - this.save.descentShards, Math.floor(paid)));
    if (gained > 0) {
      this.save.descentShards += gained;
      if (this.arenaActive || this.descentActive || this.gauntletActive) this.runShards += gained;
    }
    return gained;
  }

  gainXp(amount: number): void {
    if (this.save.level >= LEVEL_CAP && this.save.awakening >= AWAKENING_MAX) return;
    if (amount <= 0) return;
    const raised = this.payoutXp(amount);
    this.save.xp += raised;
    if (this.arenaActive || this.descentActive || this.gauntletActive) this.runXp += raised;
    this.emit({ type: "xp", amount: raised });
    while (this.save.level < LEVEL_CAP) {
      const needed = xpToNext(this.save.level);
      if (this.save.xp < needed) break;
      this.save.xp -= needed;
      const before = this.stats;
      this.save.level += 1;
      const after = this.stats;
      this.save.hp = Math.min(after.maxHp, this.save.hp + (after.maxHp - before.maxHp));
      this.save.resource = Math.min(after.maxResource, this.save.resource + (after.maxResource - before.maxResource));
      this.emit({
        type: "levelup",
        level: this.save.level,
        gains: {
          maxHp: after.maxHp - before.maxHp,
          maxResource: after.maxResource - before.maxResource,
          attack: after.attack - before.attack,
          defense: after.defense - before.defense,
        },
      });
      this.emit({ type: "log", text: `Level up! You are now level ${this.save.level}.`, tone: "good" });
      writeDiary(this.save, "level", `Reached level ${this.save.level}.`);
      for (const ability of this.classDef.abilities) {
        if (ability.unlockLevel === this.save.level) this.emit({ type: "log", text: `New ability unlocked: ${ability.name}.`, tone: "good" });
      }
    }
    if (this.save.level >= LEVEL_CAP) this.awaken();
  }

  /**
   * Spend the experience the hero gained past the cap on Awakening ranks.
   * Without this the bar simply stopped at level 50 and every later kill was
   * wasted, so a finished hero had nothing left to earn.
   */
  private awaken(): void {
    while (this.save.level >= LEVEL_CAP && this.save.awakening < AWAKENING_MAX) {
      const needed = awakeningXpToNext(this.save.awakening, 0);
      if (this.save.xp < needed) break;
      this.save.xp -= needed;
      this.save.awakening += 1;
      this.save.hp = Math.min(this.stats.maxHp, this.save.hp + Math.floor(this.stats.maxHp * 0.05));
      this.emit({ type: "levelup", level: this.save.level });
      this.emit({
        type: "log",
        text: `Awakened to ${awakeningRank(this.save.awakening).name}! Rank ${this.save.awakening} of ${AWAKENING_MAX}.`,
        tone: "good",
      });
      writeDiary(this.save, "level", `Awakened to rank ${this.save.awakening}, ${awakeningRank(this.save.awakening).name}.`);
    }
    this.save.awakeningXp = this.save.xp;
    if (this.save.awakening >= AWAKENING_MAX) this.save.xp = 0;
  }

  private resourceGain(amount: number): void {
    this.save.resource = Math.min(this.stats.maxResource, this.save.resource + amount);
  }

  getAbilities(): AbilityDef[] {
    return [this.classDef.basic, ...unlockedAbilities(this.classDef, this.save.level)];
  }

  abilityCooldown(id: string): number {
    return this.cooldowns[id] ?? 0;
  }

  abilityCooldownDuration(id: string): number {
    const ability = id === "basic"
      ? this.classDef.basic
      : this.classDef.abilities.find((entry) => entry.id === id) ?? ALL_ABILITIES.find((entry) => entry.id === id);
    if (!ability) return 0;
    const abilityCooldown = this.abilityTalentModifiers[id]?.cooldownPercent ?? 0;
    const masteryCut = masteryCooldownCut(rankFor(this.save.abilityUses[id] ?? 0)) / 100;
    return ability.cooldown * (1 - this.modifiers.cooldown / 100) * (1 - abilityCooldown / 100) * (1 - masteryCut);
  }

  /** Every ability of this class with the mastery the hero has earned on it. */
  get mastery(): MasteryState[] {
    return masteryRows(this.classDef, this.save.abilityUses);
  }

  /** The resource an ability costs once mastery is taken off, never below one point. */
  abilityCost(id: string): number {
    // A skill owned by another class still answers with its own figures, so the codex and
    // the search box never print "0 resource" for a skill the hero has not learned yet.
    const ability = id === "basic"
      ? this.classDef.basic
      : this.classDef.abilities.find((entry) => entry.id === id) ?? ALL_ABILITIES.find((entry) => entry.id === id);
    if (!ability) return 0;
    const cut = masteryCostCut(rankFor(this.save.abilityUses[id] ?? 0)) / 100;
    return Math.max(ability.cost > 0 ? 1 : 0, Math.round(ability.cost * (1 - cut)));
  }

  /**
   * Mastery is earned by using a skill, so every cast is counted here and the rank-up is
   * announced the moment it happens. Returns the new rank when the cast pushed it up.
   */
  private recordCast(abilityId: string): number {
    const before = rankFor(this.save.abilityUses[abilityId] ?? 0);
    this.save.abilityUses[abilityId] = (this.save.abilityUses[abilityId] ?? 0) + 1;
    const after = rankFor(this.save.abilityUses[abilityId] ?? 0);
    return after > before ? after : 0;
  }

  /** The element the equipped weapon lends, or null when it is plain iron or steel. */
  get weaponElement(): DamageType | null {
    return weaponElementOf(this.save.equipment.weapon?.itemId) ?? null;
  }

  /**
   * The basic attack as it actually lands.
   *
   * A weapon made of something lends its element to the swing, so the resistance a
   * creature carries finally matters for what you are holding. A plain weapon has
   * no element of its own and leaves the class's element untouched.
   */
  get basicAttack(): AbilityDef {
    const own = this.classDef.basic;
    const weaponElement = this.weaponElement;
    if (!weaponElement) return own;
    return {
      ...own,
      effects: own.effects.map((effect) => (effect.kind === "damage" ? { ...effect, damageType: weaponElement } : effect)),
    };
  }

  castAbility(id: string, aim: Vec2): boolean {
    if (this.dead) return false;
    // A stun already stopped the hero walking and dodging. It now stops the skills too:
    // a knee that holds movement but lets a fireball go is not a stun, it is a pause.
    // Potions still work, so a stunned hero always has one answer.
    if (this.stunned) {
      if (!this.stunRefusalSaid) {
        this.stunRefusalSaid = true;
        this.emit({ type: "log", text: "Stunned \u2014 you cannot act for a moment.", tone: "bad" });
      }
      return false;
    }
    const basic = id === "basic";
    const found = basic ? this.classDef.basic : this.classDef.abilities.find((a) => a.id === id);
    if (!found) return false;
    const ability = basic ? this.basicAttack : found;
    if (!basic && !isAbilityUnlocked(this.classDef, this.save.level, id)) return false;
    if ((this.cooldowns[id] ?? 0) > 0) return false;
    const cost = this.abilityCost(id);
    if (cost > this.save.resource) {
      this.emit({ type: "log", text: `Not enough ${this.resourceLabel.toLowerCase()}.`, tone: "bad" });
      return false;
    }
    const dir = normalize(aim.x - this.save.x, aim.y - this.save.y);
    this.lastAim = dir;
    // Face the aim for every skill, so ranged casts turn the character the same way melee does.
    if (dir.x !== 0 || dir.y !== 0) {
      if (Math.abs(dir.x) > Math.abs(dir.y)) this.facing = dir.x > 0 ? "right" : "left";
      else this.facing = dir.y > 0 ? "down" : "up";
    }
    this.save.resource -= cost;
    this.cooldowns[id] = this.abilityCooldownDuration(id);
    const newRank = this.recordCast(id);
    if (newRank > 0) {
      this.emit({ type: "log", text: `${ability.name} reaches mastery rank ${newRank}: cheaper to cast and quicker to return.`, tone: "good" });
      writeDiary(this.save, "level", `${ability.name} reached mastery rank ${newRank}.`);
    }
    if (basic) this.resourceGain(RESOURCE_GAIN[this.classDef.resource]);
    this.lastCombat = this.elapsed;
    const origin = { x: this.save.x, y: this.save.y };
    const dashDistance = ability.effects.find((effect) => effect.kind === "dash")?.amount;
    const castRadius = ability.effects.find((effect) => effect.radius)?.radius ?? (ability.targeting === "self" ? 72 : 0);
    const castRange = ability.range > 0 ? ability.range : ability.targeting === "point" ? 160 : dashDistance ?? 0;
    const castTarget =
      ability.targeting === "self"
        ? { x: this.save.x, y: this.save.y }
        : {
            x: this.save.x + dir.x * Math.min(castRange, Math.max(0, length(aim.x - this.save.x, aim.y - this.save.y))),
            y: this.save.y + dir.y * Math.min(castRange, Math.max(0, length(aim.x - this.save.x, aim.y - this.save.y))),
          };
    if (ability.targeting === "self") {
      this.castSelf(ability);
    } else if (ability.targeting === "point") {
      const range = ability.range > 0 ? ability.range : 160;
      const distance = Math.min(range, length(aim.x - this.save.x, aim.y - this.save.y));
      const point = { x: this.save.x + dir.x * distance, y: this.save.y + dir.y * distance };
      this.castPoint(ability, point);
    } else if (ability.targeting === "direction") {
      this.castDirection(ability, dir);
    } else {
      this.castMelee(ability, dir);
    }
    const isDash = ability.effects.some((effect) => effect.kind === "dash");
    this.emit({
      type: "cast",
      abilityId: ability.id,
      x: origin.x,
      y: origin.y,
      targetX: isDash ? this.save.x : castTarget.x,
      targetY: isDash ? this.save.y : castTarget.y,
      targeting: ability.targeting,
      radius: castRadius,
      basic,
      color: this.classDef.accent,
      icon: ability.icon,
    });
    return true;
  }

  statusesFromEffects(effects: AbilityEffect[], damageType: DamageType): StatusInstance[] {
    const statuses: StatusInstance[] = [];
    for (const effect of effects) {
      if (effect.kind === "slow") statuses.push({ kind: "slow", remaining: effect.duration ?? 2, value: effect.percent ?? 30 });
      else if (effect.kind === "stun") statuses.push({ kind: "stun", remaining: effect.duration ?? 0.5, value: 0 });
      else if (effect.kind === "mark") statuses.push({ kind: "mark", remaining: effect.duration ?? 5, value: effect.percent ?? 20 });
      else if (effect.kind === "dot") {
        // Poison and nature rot, and everything else burns, so the marker and the tick
        // stay one code path while the element is remembered for weakness and resistance.
        // A dot that names its own element keeps it; otherwise it borrows the element of
        // the damage effect that carries it, found here rather than taken from the caller's
        // fallback. That fallback is "physical" on the lone-dot path, which is how a
        // flame used to scald and then tick as a plain cut.
        const carrier = effects.find((other) => other.kind === "damage" && other.damageType);
        const element = effect.damageType ?? carrier?.damageType ?? damageType;
        const kind = element === "poison" || element === "nature" ? "poison" : "burn";
        statuses.push({ kind, remaining: effect.duration ?? 3, value: (effect.amount ?? 0) * 0.5, element });
      }
    }
    return statuses;
  }

  /** Rolls damage and the critical hit once. The same result drives the damage and the crit indicator. */
  effectDamage(effect: AbilityEffect, abilityId?: string): { damage: number; crit: boolean } {
    const stats = this.stats;
    const raw = (effect.amount ?? 0) + (effect.scaling ?? 0) * stats.attack;
    const crit = this.rng.chance(stats.crit);
    const abilityDamage = abilityId ? this.abilityTalentModifiers[abilityId]?.damagePercent ?? 0 : 0;
    const damage = Math.round(raw * (1 + abilityDamage / 100) * (crit ? 1.8 + this.modifiers.critDamage / 100 : 1) * this.rng.between(0.9, 1.1)) + (crit ? 1 : 0);
    return { damage, crit };
  }

  castDirection(ability: AbilityDef, dir: Vec2): void {
    abilities.castDirection(this, ability, dir);
  }

  castPoint(ability: AbilityDef, point: Vec2): void {
    abilities.castPoint(this, ability, point);
  }

  castSelf(ability: AbilityDef): void {
    abilities.castSelf(this, ability);
  }

  castMelee(ability: AbilityDef, dir: Vec2): void {
    abilities.castMelee(this, ability, dir);
  }

  applyEffects(ability: AbilityDef, targets: MonsterInstance[], center: Vec2): void {
    abilities.applyEffects(this, ability, targets, center);
  }

  dash(distance: number): void {
    abilities.dash(this, distance);
  }

  summon(effect: AbilityEffect): void {
    abilities.summon(this, effect);
  }

  placeTrap(effect: AbilityEffect, center: Vec2): void {
    abilities.placeTrap(this, effect, center);
  }

  healPlayer(amount: number): void {
    if (this.dead) return;
    const stats = this.stats;
    const before = this.save.hp;
    this.save.hp = Math.min(stats.maxHp, this.save.hp + amount);
    const healed = Math.round(this.save.hp - before);
    if (healed > 0) this.emit({ type: "heal", amount: healed, x: this.save.x, y: this.save.y });
  }

  recordKill(monsterId: string): void {
    quests.recordKill(this, monsterId);
    // The bestiary fills in by playing: every id killed gets a tally, and a first kill is a diary line.
    const tally = (this.save.monsterKills[monsterId] ?? 0) + 1;
    this.save.monsterKills[monsterId] = tally;
    if (!this.save.metMonsters.includes(monsterId)) this.save.metMonsters.push(monsterId);
    const def = getMonster(monsterId);
    if (def && tally === 1 && !def.boss) writeDiary(this.save, "kill", `First ${def.name} brought down in ${this.zone.name}.`);
  }

  /** How many times this hero has killed one species, for the bestiary column. */
  killCount(monsterId: string): number {
    return this.save.monsterKills[monsterId] ?? 0;
  }

  /** True once the hero has met this species, whether by killing it or by being seen by it. */
  hasMet(monsterId: string): boolean {
    return this.save.metMonsters.includes(monsterId) || this.killCount(monsterId) > 0;
  }

  /** Remember a monster the hero has come near, so the bestiary fills in before the first kill. */
  noteEncounter(monsterId: string): void {
    if (this.save.metMonsters.includes(monsterId)) return;
    this.save.metMonsters.push(monsterId);
  }

  /** Pin one quest above the others. Passing null clears the pin. */
  pinQuest(questId: string | null): boolean {
    if (questId === null) {
      this.save.pinnedQuest = null;
      return true;
    }
    const state = this.save.quests.find((entry) => entry.id === questId);
    if (!state) return false;
    this.save.pinnedQuest = this.save.pinnedQuest === questId ? null : questId;
    return true;
  }

  /**
   * Wake an elemental reaction: the monster is already carrying an element and a different
   * one just landed. Pays a little extra damage and remembers the combo for the journal.
   * Returns the extra damage as a fraction of the hit (0 when nothing happened).
   */
  wakeReaction(monster: MonsterInstance, incoming: DamageType, hitDamage = 0): number {
    if (this.elapsed - this.lastReactionAt < 0.08) return 0;
    const carried: DamageType[] = [];
    for (const status of monster.statuses) {
      const element = statusElement(status.kind);
      if (element) carried.push(element);
    }
    if (carried.length === 0) return 0;
    const reaction = findReaction(carried, incoming);
    if (!reaction) return 0;
    this.lastReactionAt = this.elapsed;
    // The reaction is announced where it happened, in its own words and its own icon:
    // a second meaning on screen, not just another number under the damage.
    this.emit({ type: "reaction", id: reaction.id, name: reaction.name, text: reaction.text, icon: reaction.icon, x: monster.x, y: monster.y });
    if (!this.save.reactionsSeen.includes(reaction.id)) {
      this.save.reactionsSeen.push(reaction.id);
      writeDiary(this.save, "kill", `Discovered ${reaction.name} in ${this.zone.name}.`);
    }
    // A shatter or a steam burst does not stop at one body. The same reaction carries a
    // step into the monsters packed around the target, at a smaller share, so a crowd
    // fought beside a burning target pays off. The chain is announced separately and
    // never wakes a second reaction of its own, which is what stops it looping.
    const chainRadius = 96;
    const chainShare = 0.55;
    const chained: string[] = [];
    for (const other of [...this.monsters]) {
      if (other === monster || other.state === "dead" || other.invulnerable) continue;
      if (length(other.x - monster.x, other.y - monster.y) > chainRadius) continue;
      // The spill is a share of the blow that woke the reaction, not of the reaction's
      // own fraction: a raw bonus rounds to nothing on an ordinary hit, which left every
      // chain in the game dealing the floor of one point.
      const spill = Math.max(1, Math.round(hitDamage * reaction.bonus * chainShare));
      other.hp -= spill;
      chained.push(other.uid);
      this.emit({ type: "chain", id: reaction.id, name: reaction.name, x: other.x, y: other.y, amount: spill, toUid: other.uid });
      // A body that the spill finishes falls the same way the hit's own target does, so
      // its kill credit, loot and cull cannot go missing just because a chain landed it.
      if (other.hp <= 0) this.killMonster(other);
    }
    if (chained.length > 0) {
      this.emit({
        type: "log",
        text: `${reaction.name} carries into ${chained.length} more ${chained.length === 1 ? "body" : "bodies"}.`,
        tone: "good",
      });
    }
    return reaction.bonus;
  }

  /** Every reaction in the game with whether this hero has found it. */
  get reactionBook(): { id: string; name: string; text: string; icon: string; found: boolean }[] {
    return REACTIONS.map((reaction) => ({
      id: reaction.id,
      name: reaction.name,
      text: reaction.text,
      icon: reaction.icon,
      found: this.save.reactionsSeen.includes(reaction.id),
    }));
  }

  /** Count a kill toward the bounty board, and say so when one is finished. */
  recordBountyKill(monsterId: string): void {
    const open = this.bounties;
    const touched = bountyBoard.addBountyKill(this.save, monsterId, open);
    for (const key of touched) {
      const bounty = open.find((entry) => entry.key === key);
      if (!bounty) continue;
      const done = this.bountyProgress(key);
      if (done >= bounty.need) {
        this.emit({ type: "log", text: `Bounty complete: ${bounty.monsterName}. Collect it from the journal.`, tone: "quest" });
      }
    }
  }

  /** Remember the last hit for the death screen, and keep a ledger of everything that landed. */
  rememberHit(source: string, damage: number, damageType: DamageType = "physical"): void {
    if (damage <= 0) return;
    const amount = Math.round(damage);
    this.lastHitSource = source;
    this.lastHitAmount = amount;
    if (amount > this.biggestHitAmount) {
      this.biggestHitSource = source;
      this.biggestHitAmount = amount;
    }
    this.hitLedger.push({ source, damage: amount, type: damageType });
    if (this.hitLedger.length > 40) this.hitLedger.shift();
  }

  /**
   * What has been hurting the hero lately, grouped by attacker, heaviest first. The death
   * card reads it so a fall shows the whole story instead of only the final blow.
   */
  get damageTaken(): { source: string; damage: number; hits: number; type: DamageType }[] {
    const totals = new Map<string, { source: string; damage: number; hits: number; type: DamageType }>();
    for (const entry of this.hitLedger) {
      const found = totals.get(entry.source);
      if (found) {
        found.damage += entry.damage;
        found.hits += 1;
      } else {
        totals.set(entry.source, { source: entry.source, damage: entry.damage, hits: 1, type: entry.type });
      }
    }
    return [...totals.values()].sort((a, b) => b.damage - a.damage).slice(0, 5);
  }

  /** Total damage taken since the last reset, and how many separate blows that was. */
  get damageTakenTotal(): { total: number; hits: number } {
    let total = 0;
    for (const entry of this.hitLedger) total += entry.damage;
    return { total, hits: this.hitLedger.length };
  }

  /**
   * What killed the hero and what to try next, built when the hero falls. It exists so a
   * death reads as a lesson rather than a four-second wait with nothing to look at.
   */
  get deathRecap(): { source: string; damage: number; biggestDamage: number; biggestSource: string; tip: string; level: number } {
    const source = this.lastHitSource || "the dark";
    const damage = this.lastHitAmount;
    const stats = this.stats;
    // One chain, most specific first. The poison line used to stand on its own, so any of the
    // branches below it overwrote the one thing that told the hero what actually killed them.
    let tip: string;
    if (this.statuses.some((status) => status.kind === "poison")) {
      tip = "Poison finished you. Carry an antidote or kill the venomous ones from range.";
    } else if (this.statuses.some((status) => status.kind === "burn")) {
      tip = "You burned down. Step out of the fire before it stacks.";
    } else if (this.inventoryEmptyOfPotions) {
      tip = "Your bag had no potions left. The village shop sells them cheap.";
    } else if (damage >= stats.maxHp * 0.6) {
      tip = "That was one huge blow. Shrine blessings give you a bigger health pool for fights like this.";
    } else {
      tip = "Dodge through the wind-up, not away from it. Rolling into a swing passes it.";
    }
    return { source, damage, biggestDamage: this.biggestHitAmount, biggestSource: this.biggestHitSource || source, tip, level: this.save.level };
  }

  /** True when there is nothing in the bag that can heal the hero. */
  get inventoryEmptyOfPotions(): boolean {
    return this.consumableCount("heal") === 0;
  }

  /**
   * Say something when a fresh boss first notices the hero: a line of lore and one useful
   * warning, once per boss per visit, so the fight opens with intent.
   */
  announceBosses(): void {
    if (this.dead) return;
    for (const monster of this.monsters) {
      if (monster.state === "dead" || monster.state === "idle") continue;
      const def = getMonster(monster.defId);
      if (!def.boss || this.bossSeen.has(monster.uid)) continue;
      this.bossSeen.add(monster.uid);
      const lore = bossLore(def.id);
      this.emit({ type: "boss-intro", monsterId: def.id, name: def.name, text: lore.text, warning: lore.warning, level: def.level });
    }
  }
  refreshQuestCompletion(state: QuestState): void {
    quests.refreshQuestCompletion(this, state);
  }

  refreshCollectQuests(): void {
    quests.refreshCollectQuests(this);
  }

  addItem(itemId: string, qty: number, instance?: ItemStack["instance"]): number {
    const def = ITEMS[itemId];
    if (!def || qty <= 0) return qty;
    if (instance) {
      const free = this.save.inventory.findIndex((stack) => stack === null);
      if (free === -1) return qty;
      this.save.inventory[free] = { itemId, qty: 1, instance };
      // Only what actually lands in the bag counts as found. Counting the full ask up front
      // let standing on loot with a full bag inflate the record (and its deed) every frame.
      this.save.stats.itemsFound += 1;
      this.refreshCollectQuests();
      return Math.max(0, qty - 1);
    }
    let remaining = qty;
    for (const stack of this.save.inventory) {
      if (!stack || stack.itemId !== itemId || stack.qty >= def.stack) continue;
      const add = Math.min(remaining, def.stack - stack.qty);
      stack.qty += add;
      remaining -= add;
      if (remaining <= 0) break;
    }
    for (let i = 0; i < this.save.inventory.length && remaining > 0; i += 1) {
      if (this.save.inventory[i]) continue;
      const add = Math.min(remaining, def.stack);
      this.save.inventory[i] = { itemId, qty: add };
      remaining -= add;
    }
    const added = qty - remaining;
    if (added > 0) {
      this.save.stats.itemsFound += added;
      this.refreshCollectQuests();
    }
    return remaining;
  }

  canAdd(itemId: string, qty: number): boolean {
    const def = ITEMS[itemId];
    if (!def) return false;
    let space = 0;
    for (const stack of this.save.inventory) {
      if (!stack) space += def.stack;
      else if (stack.itemId === itemId) space += Math.max(0, def.stack - stack.qty);
      if (space >= qty) return true;
    }
    return space >= qty;
  }

  /**
   * Grants a reward item that is paid exactly once - a daily prize, a deed's prize, a swapped
   * collar. Whatever does not fit drops at the hero's feet instead of vanishing, the same mercy
   * monster loot gets: the claim is already recorded by the time most of these run, so a plain
   * addItem would destroy the reward with no way to earn it again.
   */
  private grantReward(itemId: string, qty: number): void {
    const leftover = this.addItem(itemId, qty);
    if (leftover > 0) {
      this.pushLoot({ uid: this.nextUid("l"), itemId, qty: leftover, x: this.save.x, y: this.save.y, ttl: 120 });
      this.emit({ type: "log", text: `Your bag is full - the ${getItem(itemId).name} drops at your feet.`, tone: "info" });
    }
  }

  removeItem(itemId: string, qty: number): boolean {
    if (this.countItem(itemId) < qty) return false;
    let remaining = qty;
    for (let i = this.save.inventory.length - 1; i >= 0 && remaining > 0; i -= 1) {
      const stack = this.save.inventory[i];
      if (!stack || stack.itemId !== itemId) continue;
      const take = Math.min(remaining, stack.qty);
      stack.qty -= take;
      remaining -= take;
      if (stack.qty <= 0) this.save.inventory[i] = null;
    }
    this.refreshCollectQuests();
    return true;
  }

  dodge(dirX = 0, dirY = 0): boolean {
    if (this.dead) return false;
    if (this.stunned) return false;
    if (this.dodgeCooldown > 0) return false;
    const dir = dirX !== 0 || dirY !== 0
      ? normalize(dirX, dirY)
      : normalize(
        this.facing === "left" ? -1 : this.facing === "right" ? 1 : 0,
        this.facing === "up" ? -1 : this.facing === "down" ? 1 : 0,
      );
    this.dodgeDir = dir;
    this.dodgeTimer = DODGE_DURATION;
    this.invulnerable = DODGE_INVULN;
    this.perfectDodgeTimer = PERFECT_DODGE_WINDOW;
    this.dodgeCooldown = DODGE_COOLDOWN;
    const shieldOnDodge = this.modifiers.shieldOnDodge;
    if (shieldOnDodge > 0) this.addShield(shieldOnDodge, 5);
    if (Math.abs(dir.x) > Math.abs(dir.y)) this.facing = dir.x > 0 ? "right" : "left";
    else this.facing = dir.y > 0 ? "down" : "up";
    this.emit({ type: "dodge", x: this.save.x, y: this.save.y });
    return true;
  }

  rewardPerfectDodge(): void {
    this.save.stats.perfectDodges += 1;
    this.save.resource = Math.min(this.stats.maxResource, this.save.resource + 12);
    for (const id of Object.keys(this.cooldowns)) {
      this.cooldowns[id] = Math.max(0, this.cooldowns[id] - 0.6);
    }
    this.emit({ type: "log", text: "Perfect dodge! Restore 12 resource and reduce skill cooldowns.", tone: "good" });
    // The world gets its own event, not just a line in the log, so the moment can land
    // on screen the way it already lands in the numbers.
    this.emit({ type: "perfectDodge", x: this.save.x, y: this.save.y });
  }

  learnTalent(talentId: string): boolean {
    const choice = getTalentChoice(this.save.classId, talentId);
    if (!choice) {
      this.emit({ type: "log", text: "That talent is not available to your class.", tone: "bad" });
      return false;
    }
    if (this.save.level < choice.level) {
      this.emit({ type: "log", text: `${choice.name} requires level ${choice.level}.`, tone: "info" });
      return false;
    }
    const existing = talentTierChosen(this.save.classId, this.save.talents, choice.tier);
    if (existing) {
      this.emit({ type: "log", text: `You already chose ${existing.name} for this tier.`, tone: "info" });
      return false;
    }
    const before = this.stats;
    this.save.talents.push(choice.id);
    const after = this.stats;
    this.save.hp = Math.min(after.maxHp, this.save.hp + Math.max(0, after.maxHp - before.maxHp));
    this.save.resource = Math.min(after.maxResource, this.save.resource + Math.max(0, after.maxResource - before.maxResource));
    this.emit({ type: "log", text: `Learned talent: ${choice.name}.`, tone: "good" });
    return true;
  }

  respecCost(): number {
    if (this.save.talents.length === 0) return 0;
    return 40 + this.save.level * 12;
  }

  respecTalents(): boolean {
    if (this.save.talents.length === 0) {
      this.emit({ type: "log", text: "You have no talents to reset.", tone: "info" });
      return false;
    }
    const cost = this.respecCost();
    if (this.save.gold < cost) {
      this.emit({ type: "log", text: `Respec costs ${cost} gold.`, tone: "bad" });
      return false;
    }
    this.save.gold -= cost;
    this.save.talents = [];
    const stats = this.stats;
    this.save.hp = Math.min(this.save.hp, stats.maxHp);
    this.save.resource = Math.min(this.save.resource, stats.maxResource);
    this.emit({ type: "log", text: `Master Kael resets your talents for ${cost} gold.`, tone: "good" });
    return true;
  }

  isGathered(nodeId: string): boolean {
    return this.gathered.has(nodeId);
  }

  get dodgeCooldownRemaining(): number {
    return this.dodgeCooldown;
  }

  get isInvulnerable(): boolean {
    return this.invulnerable > 0;
  }

  get stunned(): boolean {
    return this.statuses.some((s) => s.kind === "stun");
  }

  bindQuickSlot(index: number, itemId: string | null): boolean {
    if (index !== 0 && index !== 1) return false;
    if (itemId) {
      const def = ITEMS[itemId];
      if (!def) return false;
      if (def.type !== "consumable") {
        this.emit({ type: "log", text: "Only consumables can be bound to the quickbar.", tone: "info" });
        return false;
      }
    }
    this.save.quickSlots[index] = itemId;
    return true;
  }

  useQuickSlot(index: number): boolean {
    if (index !== 0 && index !== 1) return false;
    const itemId = this.save.quickSlots[index];
    if (!itemId) {
      this.emit({ type: "log", text: "That quick slot is empty. Bind a consumable in your inventory.", tone: "info" });
      return false;
    }
    const slot = this.save.inventory.findIndex((stack) => stack?.itemId === itemId);
    if (slot < 0) {
      this.emit({ type: "log", text: `No ${getItem(itemId).name} left in your pack.`, tone: "bad" });
      return false;
    }
    return this.useItem(slot);
  }

  countItem(itemId: string): number {
    return this.save.inventory.reduce((sum, stack) => (stack && stack.itemId === itemId ? sum + stack.qty : sum), 0);
  }

  /** How many free inventory squares are left, so the HUD can warn before a bag is full. */
  freeSlots(): number {
    return this.save.inventory.reduce((free, stack) => (stack === null ? free + 1 : free), 0);
  }

  /** Potions and elixirs on hand, counted by what they do rather than by item id. */
  consumableCount(kind: "heal" | "resource"): number {
    return this.save.inventory.reduce((sum, stack) => {
      if (!stack) return sum;
      const def = ITEMS[stack.itemId];
      if (!def || def.type !== "consumable") return sum;
      if (kind === "heal" && def.heal) return sum + stack.qty;
      if (kind === "resource" && def.restore) return sum + stack.qty;
      return sum;
    }, 0);
  }

  /**
   * Sort the backpack so the bag reads neatly: gear by rarity then name, gear first,
   * then consumables and materials. Empty squares always go last so nothing floats.
   */
  sortInventory(): boolean {
    const stacks = this.save.inventory
      .filter((stack): stack is ItemStack => Boolean(stack))
      .sort((a, b) => this.compareStacks(a, b));
    if (stacks.length === 0) return false;
    const before = this.save.inventory.map((stack) => stack?.itemId ?? "").join(",");
    this.save.inventory = [
      ...stacks,
      ...Array.from({ length: Math.max(0, INVENTORY_SIZE - stacks.length) }, () => null),
    ];
    const after = this.save.inventory.map((stack) => stack?.itemId ?? "").join(",");
    if (before === after) return false;
    this.emit({ type: "log", text: "Backpack sorted.", tone: "info" });
    return true;
  }

  /** How many vault squares the hero has unlocked. */
  get stashCapacity(): number {
    return STASH_CAPACITIES[this.save.stashTier] ?? STASH_CAPACITIES[0];
  }

  /** How many unlocked vault squares hold something. */
  get stashUsed(): number {
    let used = 0;
    for (let i = 0; i < this.stashCapacity; i += 1) {
      if (this.save.stash[i]) used += 1;
    }
    return used;
  }

  /** The price of the next vault expansion, or null when the vault is already as large as it gets. */
  stashUpgradeCost(): { gold: number; nextTier: number } | null {
    if (this.save.stashTier >= STASH_CAPACITIES.length - 1) return null;
    const gold = STASH_UPGRADE_COSTS[this.save.stashTier];
    return gold === undefined ? null : { gold, nextTier: this.save.stashTier + 1 };
  }

  /** Buy the next row of vault space with gold. */
  upgradeStash(): boolean {
    const cost = this.stashUpgradeCost();
    if (!cost) {
      this.emit({ type: "log", text: "Your vault is already at its largest.", tone: "info" });
      return false;
    }
    if (this.save.gold < cost.gold) {
      this.emit({ type: "log", text: `The vault expansion costs ${cost.gold} gold.`, tone: "bad" });
      return false;
    }
    this.save.gold -= cost.gold;
    this.save.stashTier = cost.nextTier;
    this.emit({ type: "log", text: `Mira opens ${STASH_CAPACITIES[cost.nextTier]} vault squares for ${cost.gold} gold.`, tone: "good" });
    return true;
  }

  /** Move one backpack stack into the vault, merging with matching stacks when it can. */
  depositToStash(slotIndex: number): boolean {
    const stack = this.save.inventory[slotIndex];
    if (!stack) return false;
    const before = stack.qty;
    const leftover = this.insertIntoStash(stack.itemId, stack.qty, stack.instance);
    const moved = before - leftover;
    if (moved <= 0) {
      this.emit({ type: "log", text: "The vault has no room for that.", tone: "bad" });
      return false;
    }
    stack.qty -= moved;
    if (stack.qty <= 0) this.save.inventory[slotIndex] = null;
    this.refreshCollectQuests();
    this.emit({ type: "log", text: `Stored ${moved}x ${getItem(stack.itemId).name} in the vault.`, tone: "info" });
    return true;
  }

  /** Move one vault stack back into the backpack. Partial moves leave the rest stored. */
  withdrawFromStash(stashIndex: number): boolean {
    if (stashIndex < 0 || stashIndex >= this.stashCapacity) return false;
    const stack = this.save.stash[stashIndex];
    if (!stack) return false;
    const leftover = this.insertIntoInventory(stack.itemId, stack.qty, stack.instance);
    const moved = stack.qty - leftover;
    if (moved <= 0) {
      this.emit({ type: "log", text: "Your backpack is full.", tone: "bad" });
      return false;
    }
    stack.qty -= moved;
    if (stack.qty <= 0) this.save.stash[stashIndex] = null;
    this.refreshCollectQuests();
    this.emit({ type: "log", text: `Took ${moved}x ${getItem(stack.itemId).name} from the vault.`, tone: "info" });
    return true;
  }

  /** Store every material in the backpack in one trip. Returns how many pieces moved. */
  depositAllMaterials(): number {
    let moved = 0;
    for (let i = 0; i < this.save.inventory.length; i += 1) {
      const stack = this.save.inventory[i];
      if (!stack || getItem(stack.itemId).type !== "material") continue;
      const leftover = this.insertIntoStash(stack.itemId, stack.qty, stack.instance);
      const placed = stack.qty - leftover;
      if (placed <= 0) continue;
      moved += placed;
      stack.qty -= placed;
      if (stack.qty <= 0) this.save.inventory[i] = null;
    }
    if (moved <= 0) {
      this.emit({ type: "log", text: "There are no materials to store, or the vault is full.", tone: "info" });
      return 0;
    }
    this.refreshCollectQuests();
    this.emit({ type: "log", text: `Stored ${moved} materials in the vault.`, tone: "good" });
    return moved;
  }

  /** Store every piece of gear in the backpack in one trip, leaving locked pieces and materials alone. */
  depositAllGear(): number {
    let moved = 0;
    let keptLocked = 0;
    for (let i = 0; i < this.save.inventory.length; i += 1) {
      const stack = this.save.inventory[i];
      if (!stack) continue;
      if (getItem(stack.itemId).type === "material") continue;
      if (stack.locked) {
        keptLocked += 1;
        continue;
      }
      const leftover = this.insertIntoStash(stack.itemId, stack.qty, stack.instance);
      const placed = stack.qty - leftover;
      if (placed <= 0) continue;
      moved += placed;
      stack.qty -= placed;
      if (stack.qty <= 0) this.save.inventory[i] = null;
    }
    if (moved <= 0) {
      this.emit({
        type: "log",
        text: keptLocked > 0 ? "Every piece of gear left is locked." : "There is no gear to store, or the vault has no room.",
        tone: "info",
      });
      return 0;
    }
    this.refreshCollectQuests();
    const kept = keptLocked > 0 ? `, kept ${keptLocked} locked` : "";
    this.emit({ type: "log", text: `Stored ${moved} pieces in the vault${kept}.`, tone: "good" });
    return moved;
  }

  /** Take every stored piece back into the backpack, stopping when the pack runs out of room. */
  withdrawAllFromStash(): number {
    let moved = 0;
    let packFull = false;
    for (let i = 0; i < this.stashCapacity; i += 1) {
      const stack = this.save.stash[i];
      if (!stack) continue;
      const leftover = this.insertIntoInventory(stack.itemId, stack.qty, stack.instance);
      const placed = stack.qty - leftover;
      if (placed <= 0) {
        packFull = true;
        continue;
      }
      moved += placed;
      stack.qty -= placed;
      if (stack.qty <= 0) this.save.stash[i] = null;
    }
    if (moved <= 0) {
      this.emit({ type: "log", text: "The vault is empty, or your backpack has no room.", tone: "info" });
      return 0;
    }
    this.refreshCollectQuests();
    const full = packFull ? " - the pack is now full" : "";
    this.emit({ type: "log", text: `Took ${moved} pieces from the vault${full}.`, tone: "good" });
    return moved;
  }

  /** Sort the unlocked half of the vault the same way the backpack sorts. */
  sortStash(): boolean {
    const capacity = this.stashCapacity;
    const stacks = this.save.stash
      .slice(0, capacity)
      .filter((stack): stack is ItemStack => Boolean(stack));
    if (stacks.length === 0) return false;
    const before = this.save.stash.map((stack) => stack?.itemId ?? "").join(",");
    stacks.sort((a, b) => this.compareStacks(a, b));
    this.save.stash = [
      ...stacks,
      ...Array.from({ length: Math.max(0, STASH_SIZE - stacks.length) }, () => null),
    ];
    const after = this.save.stash.map((stack) => stack?.itemId ?? "").join(",");
    if (before === after) return false;
    this.emit({ type: "log", text: "Vault sorted.", tone: "info" });
    return true;
  }

  /** Put as much of a stack into the vault as fits, returning the part that did not. */
  private insertIntoStash(itemId: string, qty: number, instance?: ItemStack["instance"]): number {
    const def = ITEMS[itemId];
    if (!def || qty <= 0) return qty;
    const capacity = this.stashCapacity;
    if (instance) {
      for (let i = 0; i < capacity; i += 1) {
        if (this.save.stash[i]) continue;
        this.save.stash[i] = { itemId, qty: 1, instance };
        return qty - 1;
      }
      return qty;
    }
    let remaining = qty;
    for (let i = 0; i < capacity && remaining > 0; i += 1) {
      const stack = this.save.stash[i];
      if (!stack || stack.itemId !== itemId || stack.qty >= def.stack) continue;
      const add = Math.min(remaining, def.stack - stack.qty);
      stack.qty += add;
      remaining -= add;
    }
    for (let i = 0; i < capacity && remaining > 0; i += 1) {
      if (this.save.stash[i]) continue;
      const add = Math.min(remaining, def.stack);
      this.save.stash[i] = { itemId, qty: add };
      remaining -= add;
    }
    return remaining;
  }

  /** Put as much of a stack back into the backpack as fits, returning the part that did not. */
  private insertIntoInventory(itemId: string, qty: number, instance?: ItemStack["instance"]): number {
    const def = ITEMS[itemId];
    if (!def || qty <= 0) return qty;
    if (instance) {
      const free = this.save.inventory.findIndex((stack) => stack === null);
      if (free === -1) return qty;
      this.save.inventory[free] = { itemId, qty: 1, instance };
      return qty - 1;
    }
    let remaining = qty;
    for (const stack of this.save.inventory) {
      if (!stack || stack.itemId !== itemId || stack.qty >= def.stack) continue;
      const add = Math.min(remaining, def.stack - stack.qty);
      stack.qty += add;
      remaining -= add;
      if (remaining <= 0) break;
    }
    for (let i = 0; i < this.save.inventory.length && remaining > 0; i += 1) {
      if (this.save.inventory[i]) continue;
      const add = Math.min(remaining, def.stack);
      this.save.inventory[i] = { itemId, qty: add };
      remaining -= add;
    }
    return remaining;
  }

  /** The one sort order shared by the backpack and the vault. */
  private compareStacks(a: ItemStack, b: ItemStack): number {
    const order: Record<string, number> = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    const typeOrder: Record<string, number> = { weapon: 0, armor: 1, helm: 2, boots: 3, trinket: 4, consumable: 5, material: 6 };
    const defA = ITEMS[a.itemId];
    const defB = ITEMS[b.itemId];
    if (!defA || !defB) return 0;
    const typeDiff = (typeOrder[defA.type] ?? 9) - (typeOrder[defB.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    const rarityDiff = (order[defB.rarity] ?? 0) - (order[defA.rarity] ?? 0);
    if (rarityDiff !== 0) return rarityDiff;
    return defA.name.localeCompare(defB.name);
  }

  /** Sell every stack that only the shop wants: materials and spare potions, never equipped gear. */
  sellAllMaterials(): number {
    if (this.save.gold >= MAX_GOLD) {
      this.emit({ type: "log", text: "Your gold is already at its limit. Nothing was sold.", tone: "bad" });
      return 0;
    }
    let gold = 0;
    let sold = 0;
    let skipped = 0;
    const indexes: number[] = [];
    for (let i = 0; i < this.save.inventory.length; i += 1) {
      const stack = this.save.inventory[i];
      if (!stack) continue;
      const def = ITEMS[stack.itemId];
      if (!def || def.type !== "material") continue;
      // Gems and companion gear are not junk: they go into sockets and onto the pet.
      if (isGem(stack.itemId) || getPetGear(stack.itemId)) continue;
      // A locked stack is promised to stay, so the bulk broom steps over it. Only the
      // single-sale path honoured the lock, so this button quietly sold locked ore.
      if (stack.locked) {
        skipped += stack.qty;
        continue;
      }
      gold += this.saleGold(stack, stack.qty);
      sold += stack.qty;
      indexes.push(i);
    }
    if (sold === 0) {
      const kept = skipped > 0 ? ` ${skipped} locked material${skipped === 1 ? " stays" : "s stay"} with you.` : "";
      this.emit({ type: "log", text: `You have no spare materials to sell.${kept}`, tone: "info" });
      return 0;
    }
    if (this.purseWouldClip(gold)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was sold — spend some gold first.", tone: "bad" });
      return 0;
    }
    for (const index of indexes) this.save.inventory[index] = null;
    // A sale pays the price the card quoted, so it goes straight into the purse rather than
    // through gainGold, which would add the purse bonuses this price already carries.
    const gained = this.creditGold(gold);
    const kept = skipped > 0 ? ` ${skipped} locked material${skipped === 1 ? " was" : "s were"} kept.` : "";
    this.emit({ type: "log", text: `Sold ${sold} materials for ${gained} gold.${kept}`, tone: "good" });
    this.refreshCollectQuests();
    return gained;
  }

  /**
   * Sell every piece of gear that is not worn and not worth keeping: anything below
   * rare. A full bag is the real boss of an action RPG, and this is the one-button broom.
   */
  sellAllJunk(): number {
    if (this.save.gold >= MAX_GOLD) {
      this.emit({ type: "log", text: "Your gold is already at its limit. Nothing was sold.", tone: "bad" });
      return 0;
    }
    let gold = 0;
    let sold = 0;
    let skipped = 0;
    const indexes: number[] = [];
    const worn = new Set(Object.values(this.save.equipment).filter((stack): stack is ItemStack => Boolean(stack)));
    for (let i = 0; i < this.save.inventory.length; i += 1) {
      const stack = this.save.inventory[i];
      if (!stack) continue;
      const def = ITEMS[stack.itemId];
      if (!def || def.type === "consumable" || def.type === "material") continue;
      if (def.rarity !== "common" && def.rarity !== "uncommon") continue;
      if (worn.has(stack)) continue;
      if (stack.locked) {
        skipped += stack.qty;
        continue;
      }
      gold += this.saleGold(stack, stack.qty);
      sold += stack.qty;
      indexes.push(i);
    }
    if (sold === 0) {
      const kept = skipped > 0 ? ` ${skipped} locked piece${skipped === 1 ? " stays" : "s stay"} with you.` : "";
      this.emit({ type: "log", text: `No junk gear to sell. Everything left is rare or better.${kept}`, tone: "info" });
      return 0;
    }
    if (this.purseWouldClip(gold)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Nothing was sold — spend some gold first.", tone: "bad" });
      return 0;
    }
    for (const index of indexes) this.save.inventory[index] = null;
    const gained = this.creditGold(gold);
    const kept = skipped > 0 ? ` ${skipped} locked piece${skipped === 1 ? " was" : "s were"} kept.` : "";
    this.emit({ type: "log", text: `Sold ${sold} pieces of junk gear for ${gained} gold.${kept}`, tone: "good" });
    this.refreshCollectQuests();
    return gained;
  }

  /** Drink the first healing potion on hand, best one first. Returns false when there is none. */
  drinkBestPotion(kind: "heal" | "resource" = "heal"): boolean {
    if (this.dead) return false;
    // The risk dial can forbid potions outright, which is the whole point of taking it.
    if (this.descentActive && this.pact.noPotions) {
      this.emit({ type: "log", text: `${this.pact.name} forbids potions. Fight it on foot.`, tone: "bad" });
      return false;
    }
    const slots = this.save.inventory
      .map((stack, index) => ({ stack, index }))
      .filter((entry): entry is { stack: ItemStack; index: number } => Boolean(entry.stack))
      .filter(({ stack }) => {
        const def = ITEMS[stack.itemId];
        return Boolean(def && def.type === "consumable" && (kind === "heal" ? def.heal : def.restore));
      })
      .sort((a, b) => {
        const defA = ITEMS[a.stack.itemId];
        const defB = ITEMS[b.stack.itemId];
        const amountA = (kind === "heal" ? defA?.heal : defA?.restore) ?? 0;
        const amountB = (kind === "heal" ? defB?.heal : defB?.restore) ?? 0;
        return amountB - amountA;
      });
    const best = slots[0];
    if (!best) {
      this.emit({ type: "log", text: kind === "heal" ? "You have no healing potions left." : `You have no ${this.resourceLabel.toLowerCase()} potions left.`, tone: "bad" });
      return false;
    }
    return this.useItem(best.index);
  }

  /** Sips the best healing potion by itself when the hero drops under the chosen line.
   *  Stays quiet when there is nothing to do, so a normal fight never fills the log. */
  private maybeAutoPotion(): void {
    if (this.autoPotionBelow <= 0 || this.dead || this.potionCooldown > 0) return;
    if (this.descentActive && this.pact.noPotions) return;
    if (this.save.hp >= this.stats.maxHp * this.autoPotionBelow) return;
    let bestIndex = -1;
    let bestHeal = 0;
    this.save.inventory.forEach((stack, index) => {
      if (!stack) return;
      const def = ITEMS[stack.itemId];
      if (!def || def.type !== "consumable" || !def.heal) return;
      if (def.heal > bestHeal) {
        bestHeal = def.heal;
        bestIndex = index;
      }
    });
    if (bestIndex < 0) return;
    this.useItem(bestIndex);
  }

  useItem(slotIndex: number): boolean {
    if (this.dead) return false;
    const stack = this.save.inventory[slotIndex];
    if (!stack) return false;
    const def = getItem(stack.itemId);
    if (def.type !== "consumable") return false;
    // The risk dial refuses potions for the whole run. The quick-drink and the
    // automatic sip already honour it, so drinking one from the bag must too -
    // otherwise the handicap that pays double or triple shards costs nothing.
    if (this.descentActive && this.pact.noPotions) {
      this.emit({ type: "log", text: `${this.pact.name} forbids potions. Fight it on foot.`, tone: "bad" });
      return false;
    }
    if (this.potionCooldown > 0) {
      this.emit({ type: "log", text: `Potion cooldown: ${this.potionCooldown.toFixed(1)}s.`, tone: "info" });
      return false;
    }
    if (def.heal && this.save.hp >= this.stats.maxHp) {
      this.emit({ type: "log", text: "Health is already full.", tone: "info" });
      return false;
    }
    if (def.restore && this.save.resource >= this.stats.maxResource) {
      this.emit({ type: "log", text: `${this.resourceLabel} is already full.`, tone: "info" });
      return false;
    }
    this.potionCooldown = POTION_COOLDOWN;
    this.save.stats.potionsUsed += 1;
    // The chapel brews every potion stronger, so a rebuilt village heals more per sip.
    const brew = 1 + this.villageEffects.potionPct / 100;
    if (def.heal) this.healPlayer(Math.floor(def.heal * brew));
    if (def.restore) this.save.resource = Math.min(this.stats.maxResource, this.save.resource + Math.floor(def.restore * brew));
    stack.qty -= 1;
    if (stack.qty <= 0) this.save.inventory[slotIndex] = null;
    this.emit({ type: "pickup", itemId: def.id, qty: 1 });
    return true;
  }

  equip(slotIndex: number): boolean {
    const stack = this.save.inventory[slotIndex];
    if (!stack) return false;
    const def = getItem(stack.itemId);
    if (!isEquippable(def)) return false;
    if (!canClassUse(def, this.save.classId)) {
      this.emit({ type: "log", text: `${this.classDef.name}s cannot use ${def.name}.`, tone: "bad" });
      return false;
    }
    if (def.requiresLevel && this.save.level < def.requiresLevel) {
      this.emit({ type: "log", text: `${def.name} needs level ${def.requiresLevel}.`, tone: "bad" });
      return false;
    }
    const type = def.type;
    if (type === "consumable" || type === "material") return false;
    const current = this.save.equipment[type];
    this.save.equipment[type] = { ...stack, qty: 1 };
    stack.qty -= 1;
    this.save.inventory[slotIndex] = stack.qty <= 0 ? current ?? null : stack;
    const before = this.stats;
    this.save.hp = Math.min(this.save.hp, before.maxHp);
    this.save.resource = Math.min(this.save.resource, before.maxResource);
    this.emit({ type: "log", text: `Equipped ${def.name}.`, tone: "good" });
    return true;
  }

  /**
   * Wear the strongest piece in the bag for every slot at once, so a player who has just
   * cleared a dungeon does not have to compare ten items by hand. Returns how many changed.
   */
  equipBestGear(): number {
    let changed = 0;
    for (const slot of ["weapon", "armor", "helm", "boots", "trinket"] as const) {
      // Compare with what is already worn, so the best piece always ends up on the hero.
      const candidates = this.save.inventory
        .map((stack, index) => ({ stack, index }))
        .filter((entry): entry is { stack: ItemStack; index: number } => Boolean(entry.stack))
        .filter(({ stack }) => {
          const def = ITEMS[stack.itemId];
          return Boolean(def && isEquippable(def) && def.type === slot && canClassUse(def, this.save.classId));
        })
        .filter(({ stack }) => {
          const def = ITEMS[stack.itemId];
          return !def.requiresLevel || this.save.level >= def.requiresLevel;
        });
      if (candidates.length === 0) continue;
      const scoreOf = (stack: ItemStack) => {
        const bonus = itemStats(stack);
        return (bonus.attack ?? 0) * 2 + (bonus.defense ?? 0) * 2 + (bonus.maxHp ?? 0) * 0.3
          + (bonus.maxResource ?? 0) * 0.2 + (bonus.crit ?? 0) * 100 + (bonus.moveSpeed ?? 0) * 0.5;
      };
      const currentPiece = this.save.equipment[slot];
      const best = candidates.sort((a, b) => scoreOf(b.stack) - scoreOf(a.stack))[0];
      if (currentPiece && scoreOf(currentPiece) >= scoreOf(best.stack)) continue;
      if (this.equip(best.index)) changed += 1;
    }
    if (changed === 0) {
      this.emit({ type: "log", text: "You are already wearing your best gear.", tone: "info" });
    } else {
      this.emit({ type: "log", text: `Changed ${changed} piece${changed === 1 ? "" : "s"} of gear.`, tone: "good" });
    }
    return changed;
  }

  /** A plain-words comparison of a bag item against what is worn in the same slot. */
  compareToEquipped(stack: ItemStack): { slot: keyof CharacterSave["equipment"]; lines: string[] } | null {
    const def = ITEMS[stack.itemId];
    if (!def || !isEquippable(def)) return null;
    const slot = def.type as keyof CharacterSave["equipment"];
    const worn = this.save.equipment[slot];
    const next = itemStats(stack);
    const now = worn ? itemStats(worn) : {};
    const labels: Record<string, string> = { attack: "Attack", defense: "Defence", maxHp: "Health", maxResource: "Resource", crit: "Critical", moveSpeed: "Move speed" };
    const lines: string[] = [];
    for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
      const before = (now[key as keyof typeof now] ?? 0) as number;
      const after = (next[key as keyof typeof next] ?? 0) as number;
      const diff = Math.round((after - before) * 10) / 10;
      if (diff === 0) continue;
      lines.push(`${diff > 0 ? "+" : ""}${diff} ${labels[key]}`);
    }
    return { slot, lines };
  }

  /** What a junk drop turns into, or null when the drop is worth keeping. */
  private salvageInto(itemId: string, instance?: ItemStack["instance"]): { itemId: string; qty: number } | null {
    const def = ITEMS[itemId];
    if (!def || def.type === "consumable" || def.type === "material") return null;
    // A rolled item has affixes on it, which is never junk, and gems and pet gear are kept.
    if (instance || isGem(itemId) || getPetGear(itemId)) return null;
    // Only commons and uncommons are junk. Rare and better always goes in the bag, even for
    // another class, because the vault can hand it to the hero who can wear it.
    if (def.rarity !== "common" && def.rarity !== "uncommon") return null;
    return { itemId: "iron_ore", qty: def.rarity === "common" ? 1 : 2 };
  }

  /** Put a run's clock on the board, and say so when it earns a medal or a faster one. */
  private recordMedal(mode: MedalMode, depth: number, seconds: number): boolean {
    if (depth < 1 || !Number.isFinite(seconds) || seconds <= 0) return false;
    const key = medalKey(mode, depth);
    const previous = this.save.medals[key];
    if (previous !== undefined && seconds >= previous) return false;
    const before = previous === undefined ? null : medalFor(mode, depth, previous);
    const after = medalFor(mode, depth, seconds);
    this.save.medals[key] = Math.round(seconds * 10) / 10;
    if (medalRank(after) > medalRank(before) && after) {
      const where = mode === "ring" ? "The Hollow Ring" : mode === "descent" ? "The Descent" : "The Gauntlet";
      this.emit({ type: "log", text: `${MEDAL_LABELS[after]} medal: ${where}, depth ${depth} in ${medalClock(seconds)}.`, tone: "good" });
    }
    return true;
  }

  private liveMedal(mode: MedalMode, depth: number, seconds: number): { mode: MedalMode; label: string; depth: number; seconds: number; clock: string; tier: MedalTier | null; gold: number } {
    const label = MEDAL_MODES.find((entry) => entry.id === mode)?.label ?? mode;
    return {
      mode,
      label,
      depth,
      seconds,
      clock: medalClock(seconds),
      // Nothing cleared yet means nothing to time, so the preview offers no medal at all.
      tier: depth < 1 ? null : medalFor(mode, depth, seconds),
      gold: medalTargets(mode, Math.max(1, depth)).gold,
    };
  }

  /** Every stored medal, plus the clock of any run in progress. */
  get medalStatus(): {
    rows: MedalRow[];
    counts: Record<MedalTier, number>;
    live: { mode: MedalMode; label: string; depth: number; seconds: number; clock: string; tier: MedalTier | null; gold: number }[];
  } {
    const live: { mode: MedalMode; label: string; depth: number; seconds: number; clock: string; tier: MedalTier | null; gold: number }[] = [];
    if (this.arenaActive) live.push(this.liveMedal("ring", this.ringCleared, this.ringClock));
    if (this.descentActive) live.push(this.liveMedal("descent", this.descentCleared, this.descentClock));
    if (this.gauntletActive) live.push(this.liveMedal("gauntlet", this.gauntletIndex, this.gauntletClock));
    return { rows: medalRows(this.save.medals), counts: medalCounts(this.save.medals), live };
  }

  /** Reset the counters a recap card reports, so a run starts from nothing. */
  private resetRunCounters(): void {
    this.runGold = 0;
    this.runXp = 0;
    this.runKills = 0;
    this.runShards = 0;
  }

  /**
   * The card a run leaves behind. It is written to the save, so the player can reopen
   * it after a reload, and it is emitted once so the UI can pop it right away.
   */
  private finishRun(mode: "ring" | "descent" | "gauntlet", depth: number, seconds: number, isNewBest = false): void {
    if (depth < 1) {
      this.resetRunCounters();
      return;
    }
    const tier = medalFor(mode, depth, seconds);
    const record = {
      mode,
      depth,
      seconds: Math.round(seconds * 10) / 10,
      tier,
      gold: this.runGold,
      xp: this.runXp,
      shards: this.runShards,
      kills: this.runKills,
      bestWave: mode === "descent" ? this.save.descentBest : mode === "ring" ? this.save.arenaBest : this.save.gauntletCleared.length,
      boons: [...this.descentBoonIds],
      endedOn: Date.now(),
    };
    this.save.lastRun = record;
    this.emit({
      type: "run-recap",
      mode,
      depth,
      seconds: record.seconds,
      tier,
      gold: record.gold,
      xp: record.xp,
      shards: record.shards,
      kills: record.kills,
      bestWave: record.bestWave,
    });
    if (isNewBest) {
      // A new fastest time is worth its own line in the log, not just a card.
      const where = mode === "ring" ? "the Ring" : mode === "descent" ? "the Descent" : "the gauntlet";
      this.emit({ type: "log", text: `Fastest clear of ${where} at depth ${depth}: ${medalClock(record.seconds)}.`, tone: "good" });
    }
    this.resetRunCounters();
  }

  /**
   * The sky as the journal shows it: what phase the Blood Moon is in, how long is left,
   * and what it changes while it is up.
   */
  get bloodMoon(): BloodMoonState {
    const state = bloodMoonState(this.save.playtime);
    return {
      ...state,
      nextIn: state.nextIn,
    };
  }

  /** Everything the Blood Moon multiplies while it is up, in one place for the journal. */
  get bloodMoonEffects(): typeof BLOOD_MOON_EFFECTS {
    return this.bloodMoon.active ? BLOOD_MOON_EFFECTS : { extraSpawn: 0, goldBonus: 0, xpBonus: 0, dropBonus: 0, descentExtra: 0, dangerBonus: 0 };
  }

  /** A countdown line for the journal, like "Blood Moon in 3m 12s". */
  get bloodMoonLine(): string {
    const state = this.bloodMoon;
    if (state.active) return `Blood Moon: ${bloodMoonClock(state.remaining)} left`;
    return `${state.label}: ${bloodMoonClock(state.nextIn)}`;
  }

  /** The last run's card, or null when nothing has been finished yet. */
  get lastRunCard(): LastRunRecord | null {
    return this.save.lastRun;
  }

  /**
   * A chest that is really a mimic. It only happens out in the world, never to a hunt chest
   * or a village chest, and never twice for the same chest.
   */
  trySpringMimic(chest: ChestSpawn): boolean {
    if (chest.id.startsWith("hunt_")) return false;
    if (this.save.zone === "village") return false;
    if (this.save.openedChests.includes(chest.id)) return false;
    if (!this.rng.chance(0.09)) return false;
    this.save.openedChests.push(chest.id);
    // The mimic takes the chest's place: same square, new owner.
    this.zone.chests = this.zone.chests.filter((entry) => entry.id !== chest.id);
    const mimic = this.makeMonster({ id: "mimic", x: chest.x, y: chest.y }, `mimic_${this.nextUid("k")}`);
    mimic.state = "chase";
    this.monsters.push(mimic);
    this.save.stats.mimicsSprung += 1;
    this.emit({ type: "log", text: "The chest yawns open a row of teeth. It was never a chest.", tone: "bad" });
    return true;
  }

  /**
   * Put Gideon at the market stall. His table only sells rolls, and the gold is the price.
   */
  get gamblerHere(): boolean {
    return this.zone.npcs.some((npc) => npc.id === "gambler");
  }

  /** Where the hero's own sky is: a warning first, then the rising itself. */
  private updateBloodMoon(): void {
    const state = this.bloodMoon;
    const phase = state.phase;
    if (phase === this.bloodMoonPhase) return;
    this.bloodMoonPhase = phase;
    if (phase === "warning") {
      this.emit({ type: "log", text: BLOOD_MOON_WARNING, tone: "bad" });
      this.emit({ type: "blood-moon", phase: "warning", remaining: state.remaining });
      return;
    }
    if (phase === "rising") {
      this.save.bloodMoonSeen = Math.min(99_999, this.save.bloodMoonSeen + 1);
      this.save.stats.bloodMoons += 1;
      this.emit({ type: "log", text: BLOOD_MOON_RISING, tone: "quest" });
      this.emit({ type: "blood-moon", phase: "rising", remaining: state.remaining });
      return;
    }
    this.emit({ type: "log", text: BLOOD_MOON_ENDED, tone: "info" });
  }

  /** Everything Gideon sells, with today's luck already applied. */
  get gambleStatus(): {
    price: number;
    odds: string;
    luck: number;
    blurb: string;
    kinds: { id: GambleKind; label: string; blurb: string }[];
    rolls: number;
    spent: number;
    gold: number;
  } {
    return {
      price: GAMBLE_PRICE,
      odds: gambleOddsLine(),
      luck: Math.round(gambleLuckBonus(this.killStreak) * 100),
      blurb: GAMBLE_BLURB,
      kinds: GAMBLE_KINDS,
      rolls: this.save.stats.gambledItems,
      spent: this.save.stats.gambledGold,
      gold: this.save.gold,
    };
  }

  /** Pay Gideon, roll the dice, and put whatever turns up in the backpack. */
  gamble(kind: GambleKind): boolean {
    if (this.save.gold < GAMBLE_PRICE) {
      this.emit({ type: "log", text: `Gideon wants ${GAMBLE_PRICE} gold up front.`, tone: "bad" });
      return false;
    }
    if (this.freeSlots() <= 0) {
      this.emit({ type: "log", text: "No room for a roll. Free a square in the backpack first.", tone: "bad" });
      return false;
    }
    const itemId = this.rollGambleItem(kind);
    if (!itemId) {
      this.emit({ type: "log", text: "Gideon shrugs: nothing in his crates fits that kind today.", tone: "bad" });
      return false;
    }
    const def = ITEMS[itemId];
    if (!def) return false;
    this.save.gold -= GAMBLE_PRICE;
    this.save.stats.gambledGold += GAMBLE_PRICE;
    const instance = isEquippable(def) ? createItemInstance(itemId, this.rng, 0, this.save.wishlist) : undefined;
    const leftover = this.addItem(itemId, 1, instance);
    if (leftover > 0) {
      this.save.gold += GAMBLE_PRICE;
      this.save.stats.gambledGold -= GAMBLE_PRICE;
      this.emit({ type: "log", text: "No room for a roll after all. Gideon keeps his coin.", tone: "bad" });
      return false;
    }
    this.save.stats.gambledItems += 1;
    this.emit({ type: "pickup", itemId, qty: 1 });
    this.emit({ type: "log", text: `Gideon sets a ${def.name} (${def.rarity}) on the table. ${GAMBLE_PRICE} gold, gone.`, tone: def.rarity === "legendary" || def.rarity === "epic" ? "good" : "info" });
    writeDiary(this.save, "loot", `Gambled ${GAMBLE_PRICE} gold and drew a ${def.name}.`);
    return true;
  }

  /** The roll itself: a rarity by weight, then a wearable item of that rarity for the kind asked. */
  private rollGambleItem(kind: GambleKind): string | undefined {
    const luck = gambleLuckBonus(this.killStreak);
    // Luck shifts weight upward rather than inventing items: the top tier gets heavier.
    const weighted = GAMBLE_ODDS.map((entry) => ({
      rarity: entry.rarity,
      weight: entry.rarity === "legendary" || entry.rarity === "epic" ? entry.weight * (1 + luck * 4) : entry.weight,
    }));
    const total = weighted.reduce((sum, entry) => sum + entry.weight, 0) || 1;
    let roll = this.rng.next() * total;
    let rarity = weighted[weighted.length - 1]!.rarity;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) {
        rarity = entry.rarity;
        break;
      }
    }
    const slot = kind === "weapon" ? "weapon" : kind === "armor" ? this.rng.pick(["armor", "helm", "boots"] as const) : "trinket";
    const pool = ITEM_LIST
      .filter((def) => isEquippable(def) && def.type === slot && def.rarity === rarity && canClassUse(def, this.save.classId) && !isKeepsake(def))
      .map((def) => def.id);
    if (pool.length === 0) {
      // A rarity with nothing for this class falls back to anything wearable of that slot.
      const fallback = ITEM_LIST
        .filter((def) => isEquippable(def) && def.type === slot && canClassUse(def, this.save.classId) && !isKeepsake(def))
        .map((def) => def.id);
      return fallback.length > 0 ? this.rng.pick(fallback) : undefined;
    }
    return this.rng.pick(pool);
  }

  /** Every villager with a gift list: their hearts, their present and their keepsake. */
  get friendRows(): FriendRow[] {
    return friendRows(Object.values(NPCS), this.save.relationships, this.save.keepsakeClaims, (id) => this.countItem(id));
  }

  /** Hand a villager the thing they actually want. Two points of standing per gift. */
  giveFriendGift(npcId: string): boolean {
    const gift = FRIEND_GIFTS[npcId];
    const npc = NPCS[npcId];
    if (!gift || !npc) return false;
    // At full standing a gift buys nothing, so it is refused rather than eaten:
    // the panel's button only knows whether the gift is held, not whether it helps.
    if ((this.save.relationships[npcId] ?? 0) >= 10) {
      this.emit({ type: "log", text: `${npc.name} already trusts you completely. A gift would go to waste.`, tone: "info" });
      return false;
    }
    if (this.countItem(gift.itemId) < gift.qty) {
      const name = ITEMS[gift.itemId]?.name ?? gift.itemId;
      this.emit({ type: "log", text: `${npc.name} wants ${gift.qty}x ${name}, and you have ${this.countItem(gift.itemId)}.`, tone: "bad" });
      return false;
    }
    this.removeItem(gift.itemId, gift.qty);
    const before = this.save.relationships[npcId] ?? 0;
    const after = Math.min(10, before + 2);
    this.save.relationships[npcId] = after;
    this.emit({ type: "log", text: gift.thanks, tone: "good" });
    if (heartLevel(after) > heartLevel(before)) {
      this.emit({ type: "log", text: `${npc.name} is now ${heartLevel(after)} hearts with you. A keepsake waits at ${KEEPSAKE_HEARTS}.`, tone: "quest" });
    }
    return true;
  }

  /** Collect a villager's keepsake once three hearts are reached. It pays exactly once. */
  claimKeepsake(npcId: string): boolean {
    const itemId = FRIEND_KEEPSAKES[npcId];
    const npc = NPCS[npcId];
    if (!itemId || !npc) return false;
    if (this.save.keepsakeClaims.includes(itemId)) return false;
    if (heartLevel(this.save.relationships[npcId]) < KEEPSAKE_HEARTS) {
      this.emit({ type: "log", text: `${npc.name} is not close enough yet: ${KEEPSAKE_HEARTS} hearts are needed.`, tone: "info" });
      return false;
    }
    if (this.addItem(itemId, 1) > 0) {
      this.emit({ type: "log", text: "No room for a keepsake. Free a square in the backpack first.", tone: "bad" });
      return false;
    }
    this.save.keepsakeClaims.push(itemId);
    this.emit({ type: "log", text: KEEPSAKE_WORDS[npcId] ?? `${npc.name} hands you something they have kept a long time.`, tone: "quest" });
    return true;
  }

  /** Gems that can be fused right now, three of a kind into one better stone. */
  get gemFuseRows(): { gemId: string; name: string; qty: number; target: string | null; targetName: string }[] {
    return ALL_GEM_ITEM_IDS.filter((gemId) => this.countItem(gemId) >= 3).map((gemId) => {
      const target = gemFuseTarget(gemId);
      return {
        gemId,
        name: getGem(gemId)?.name ?? gemId,
        qty: this.countItem(gemId),
        target,
        targetName: target ? getGem(target)?.name ?? target : "",
      };
    });
  }

  /** Three of one gem make the next tier up. Returns the stone three of them became. */
  fuseGems(gemId: string): string | null {
    const target = gemFuseTarget(gemId);
    if (!target) {
      this.emit({ type: "log", text: "That stone is already flawless. It cannot climb any higher.", tone: "info" });
      return null;
    }
    const have = this.countItem(gemId);
    if (have < 3) {
      this.emit({ type: "log", text: `Three ${getGem(gemId)?.name ?? gemId}s make one better stone. You have ${have}.`, tone: "info" });
      return null;
    }
    // A locked stone is one the hero set aside, so fusing must not spend it as fuel.
    const free = this.countUnlockedItem(gemId);
    if (free < 3) {
      const kept = have - free;
      this.emit({ type: "log", text: `Three unlocked ${getGem(gemId)?.name ?? gemId}s are needed. ${kept} are locked.`, tone: "bad" });
      return null;
    }
    this.removeUnlockedItem(gemId, 3);
    if (this.addItem(target, 1) > 0) {
      // The bag is full, so the three stones go back exactly where they came from.
      this.addItem(gemId, 3);
      this.emit({ type: "log", text: "No room for the better stone. Free a square in the backpack first.", tone: "bad" });
      return null;
    }
    this.save.stats.gemsFused += 1;
    this.emit({ type: "log", text: `Three ${getGem(gemId)?.name ?? gemId}s became one ${getGem(target)?.name ?? target}.`, tone: "good" });
    return target;
  }

  /** How many of an item sit in the bag on stacks the hero has not locked. */
  countUnlockedItem(itemId: string): number {
    return this.save.inventory.reduce(
      (sum, stack) => (stack && stack.itemId === itemId && !stack.locked ? sum + stack.qty : sum),
      0,
    );
  }

  /**
   * Take an item only from stacks that are not locked, leaving every kept piece alone.
   * The plain `removeItem` takes whatever it finds, which is fine for spending materials
   * but wrong wherever a lock is a promise.
   */
  removeUnlockedItem(itemId: string, qty: number): boolean {
    if (this.countUnlockedItem(itemId) < qty) return false;
    let remaining = qty;
    for (let i = this.save.inventory.length - 1; i >= 0 && remaining > 0; i -= 1) {
      const stack = this.save.inventory[i];
      if (!stack || stack.itemId !== itemId || stack.locked) continue;
      const take = Math.min(remaining, stack.qty);
      stack.qty -= take;
      remaining -= take;
      if (stack.qty <= 0) this.save.inventory[i] = null;
    }
    this.refreshCollectQuests();
    return true;
  }

  unequip(slot: keyof CharacterSave["equipment"]): boolean {
    const current = this.save.equipment[slot];
    if (!current) return false;
    const free = this.save.inventory.findIndex((s) => s === null);
    if (free === -1) {
      this.emit({ type: "log", text: "Your inventory is full.", tone: "bad" });
      return false;
    }
    this.save.inventory[free] = current;
    delete this.save.equipment[slot];
    const stats = this.stats;
    this.save.hp = Math.min(this.save.hp, stats.maxHp);
    this.save.resource = Math.min(this.save.resource, stats.maxResource);
    this.emit({ type: "log", text: `Unequipped ${getItem(current.itemId).name}.`, tone: "info" });
    return true;
  }

  /**
   * What the village bought from you recently, so a misclick on a legendary is not final.
   * Kept in memory only: it is a short undo, not a second bank.
   */
  private soldBack: { stack: ItemStack; paid: number; at: number }[] = [];

  /** How long a sale can be undone, in seconds. */
  readonly buybackWindow = 300;

  /** The sales still undoable, newest first. */
  get buybackList(): { stack: ItemStack; paid: number; at: number; secondsLeft: number }[] {
    this.trimBuyback();
    return this.soldBack
      .map((entry) => ({ ...entry, secondsLeft: Math.max(0, Math.ceil(this.buybackWindow - (this.elapsed - entry.at))) }))
      .reverse();
  }

  /**
   * What buying `amount` of a sale's `total` units back costs. The whole stack costs exactly
   * the gold the sale paid, and each part is priced from that same total, so a sale and its
   * undo are always worth the same and no rounding can mint or burn gold.
   */
  buybackCost(paid: number, total: number, amount: number): number {
    if (!Number.isFinite(paid) || total < 1) return 0;
    const give = Math.max(1, Math.min(amount, total));
    return Math.max(1, Math.round((paid * give) / total));
  }

  /** Forget sales past the window, and never keep more than eight of them. */
  private trimBuyback(): void {
    this.soldBack = this.soldBack.filter((entry) => this.elapsed - entry.at < this.buybackWindow);
    if (this.soldBack.length > 8) this.soldBack.splice(0, this.soldBack.length - 8);
  }

  sell(slotIndex: number, qty = 1): boolean {
    const stack = this.save.inventory[slotIndex];
    if (!stack || !Number.isInteger(qty) || qty < 1) return false;
    if (stack.locked) {
      this.emit({ type: "log", text: "That item is locked. Unlock it before selling.", tone: "bad" });
      return false;
    }
    if (this.save.gold >= MAX_GOLD) {
      this.emit({ type: "log", text: "Your gold is already at its limit.", tone: "bad" });
      return false;
    }
    const amount = Math.max(1, Math.min(qty, stack.qty));
    const def = getItem(stack.itemId);
    const gold = this.saleGold(stack, amount);
    // A purse near its limit would clip the payment and destroy the item for a
    // fraction of its price, so refuse the sale outright instead.
    if (this.purseWouldClip(gold)) {
      this.emit({ type: "log", text: "Your purse cannot hold that much gold. Spend some first — nothing was sold.", tone: "bad" });
      return false;
    }
    // Remember exactly what was sold, with its rolled stats, before anything is removed.
    const sold: ItemStack = {
      itemId: stack.itemId,
      qty: amount,
      ...(stack.instance ? { instance: { ...stack.instance, affixes: [...stack.instance.affixes], ...(stack.instance.gems ? { gems: [...stack.instance.gems] } : {}) } } : {}),
    };
    stack.qty -= amount;
    if (stack.qty <= 0) this.save.inventory[slotIndex] = null;
    const gained = this.creditGold(gold);
    if (gained > 0) {
      this.trimBuyback();
      // Keep the exact gold paid rather than a rounded per-unit average: buy-back has to
      // cost what the sale gave, or a stack sold and bought back would mint gold.
      this.soldBack.push({ stack: sold, paid: gained, at: this.elapsed });
    }
    this.emit({ type: "log", text: `Sold ${amount}x ${def.name} for ${gained} gold.`, tone: "good" });
    this.refreshCollectQuests();
    return true;
  }

  /**
   * Buy a sale back at the price it went for. The window is short and the pack has to
   * have room, so this undoes a misclick rather than becoming a second inventory.
   */
  buyBack(index: number, qty?: number): boolean {
    this.trimBuyback();
    const newestFirst = [...this.soldBack].reverse();
    const entry = newestFirst[index];
    if (!entry) {
      this.emit({ type: "log", text: "That sale is no longer undoable.", tone: "bad" });
      return false;
    }
    const realIndex = this.soldBack.length - 1 - index;
    const amount = Math.max(1, Math.min(qty ?? entry.stack.qty, entry.stack.qty));
    const cost = this.buybackCost(entry.paid, entry.stack.qty, amount);
    const def = getItem(entry.stack.itemId);
    if (this.save.gold < cost) {
      this.emit({ type: "log", text: `You need ${cost} gold to buy ${def.name} back.`, tone: "bad" });
      return false;
    }
    if (entry.stack.instance) {
      if (!this.save.inventory.some((slot) => slot === null)) {
        this.emit({ type: "log", text: "Free a square before buying that back.", tone: "bad" });
        return false;
      }
      this.addItem(entry.stack.itemId, 1, entry.stack.instance);
      this.save.gold -= cost;
      entry.paid = Math.max(0, entry.paid - cost);
      this.soldBack.splice(realIndex, 1);
    } else {
      if (!this.canAdd(entry.stack.itemId, amount)) {
        this.emit({ type: "log", text: "Your pack is full.", tone: "bad" });
        return false;
      }
      this.addItem(entry.stack.itemId, amount);
      this.save.gold -= cost;
      entry.paid = Math.max(0, entry.paid - cost);
      entry.stack.qty -= amount;
      if (entry.stack.qty <= 0) this.soldBack.splice(realIndex, 1);
    }
    this.emit({ type: "log", text: `Bought back ${amount}x ${def.name} for ${cost} gold.`, tone: "good" });
    return true;
  }

  /**
   * Buy every sale still inside the window back in one go.
   *
   * Each sale is read from its own row, and a sale the purse cannot cover is stepped
   * over rather than stopping the rest - a cheap herb still comes home when the ore is
   * out of reach. Buying an entry removes it from the list, which shifts every later
   * index down by one, so the walk restarts from the newest sale after each success.
   */
  buyBackAll(): number {
    this.trimBuyback();
    let items = 0;
    let offset = 0;
    while (offset < this.soldBack.length) {
      // The row this attempt will try: `buyBack` counts from the newest sale.
      const entry = this.soldBack[this.soldBack.length - 1 - offset];
      const qty = entry ? (entry.stack.instance ? 1 : entry.stack.qty) : 0;
      if (!this.buyBack(offset)) {
        offset += 1;
        continue;
      }
      items += qty;
      offset = 0;
    }
    return items;
  }

  buy(shopId: string, itemId: string, qty = 1): boolean {
    const shop = SHOPS[shopId];
    if (!shop || !shop.itemIds.includes(itemId) || !Number.isInteger(qty) || qty < 1) return false;
    const def = getItem(itemId);
    if (!canClassUse(def, this.save.classId)) {
      this.emit({ type: "log", text: `${this.classDef.name}s cannot use ${def.name}.`, tone: "bad" });
      return false;
    }
    const amount = Math.max(1, Math.min(qty, def.stack));
    const cost = shopPriceFor(def.buy, amount, this.shopDiscountPercent);
    if (!def.buy) return false;
    if (def.requiresLevel && this.save.level < def.requiresLevel) {
      this.emit({ type: "log", text: `${def.name} needs level ${def.requiresLevel}.`, tone: "bad" });
      return false;
    }
    if (this.save.gold < cost) {
      this.emit({ type: "log", text: "Not enough gold.", tone: "bad" });
      return false;
    }
    if (!this.canAdd(itemId, amount)) {
      this.emit({ type: "log", text: "Your inventory is full.", tone: "bad" });
      return false;
    }
    this.save.gold -= cost;
    this.addItem(itemId, amount);
    this.emit({ type: "log", text: `Bought ${amount}x ${def.name} for ${cost} gold.`, tone: "good" });
    return true;
  }

  /**
   * Walk the hero to another zone they have already unlocked. Fast travel is a small kindness
   * for a long walk back, never a shortcut past content: only zones already visited count.
   */
  fastTravel(zoneId: ZoneId): boolean {
    if (this.dead) return false;
    if (!this.save.waypoints.includes(zoneId)) {
      this.emit({ type: "log", text: "You have not been there yet.", tone: "bad" });
      return false;
    }
    if (this.save.zone === zoneId) {
      this.emit({ type: "log", text: "You are already here.", tone: "info" });
      return false;
    }
    const target = ZONES[zoneId];
    if (!target) return false;
    // A boss fight cannot be skipped by fast travel either - the same hold recall uses.
    if (this.bossNearby) {
      this.emit({ type: "log", text: "Something will not let you leave. Deal with it first.", tone: "bad" });
      return false;
    }
    if (this.runActive) {
      this.emit({ type: "log", text: "Finish or leave the run first.", tone: "bad" });
      return false;
    }
    this.save.zone = zoneId;
    this.save.x = target.spawn.x;
    this.save.y = target.spawn.y;
    this.dodgeTimer = 0;
    this.loadZone();
    this.emit({ type: "zone", zone: zoneId });
    this.emit({ type: "log", text: `Travelled to ${target.name}.`, tone: "good" });
    return true;
  }

  /** Unlock a zone for fast travel the first time it is reached. */
  unlockWaypoint(zoneId: ZoneId): boolean {
    if (this.save.waypoints.includes(zoneId)) return false;
    this.save.waypoints.push(zoneId);
    return true;
  }

  upgradeCost(slot: keyof CharacterSave["equipment"]): { gold: number; ore: number; next: number } | null {
    const stack = this.save.equipment[slot];
    if (!stack) return null;
    const def = getItem(stack.itemId);
    const next = (stack.instance?.upgrade ?? 0) + 1;
    if (next > MAX_UPGRADE) return null;
    return {
      gold: Math.round(25 + next * 45 + (def.buy ?? 20) * 0.15),
      ore: 2 + next * 2,
      next,
    };
  }

  upgradeEquipped(slot: keyof CharacterSave["equipment"]): boolean {
    const stack = this.save.equipment[slot];
    if (!stack) return false;
    const cost = this.upgradeCost(slot);
    if (!cost) {
      this.emit({ type: "log", text: "That item is already masterwork quality.", tone: "info" });
      return false;
    }
    if (this.save.gold < cost.gold || this.countItem("iron_ore") < cost.ore) {
      this.emit({ type: "log", text: `Upgrading requires ${cost.gold} gold and ${cost.ore}x Iron Ore.`, tone: "bad" });
      return false;
    }
    this.save.gold -= cost.gold;
    this.removeItem("iron_ore", cost.ore);
    if (!stack.instance) {
      stack.instance = {
        uid: `i_${Date.now().toString(36)}_${Math.floor(this.rng.next() * 1e9).toString(36)}`,
        affixes: [],
        upgrade: 0,
      };
    }
    stack.instance.upgrade += 1;
    this.emit({ type: "log", text: `${getItem(stack.itemId).name} upgraded to +${stack.instance.upgrade}.`, tone: "good" });
    return true;
  }

  craft(recipeId: string): boolean {
    const recipe = getRecipe(recipeId);
    if (!recipe) return false;
    if (this.save.gold < recipe.gold) {
      this.emit({ type: "log", text: `Crafting requires ${recipe.gold} gold.`, tone: "bad" });
      return false;
    }
    for (const material of recipe.materials) {
      if (this.countItem(material.itemId) < material.qty) {
        this.emit({ type: "log", text: `You need ${material.qty}x ${getItem(material.itemId).name}.`, tone: "bad" });
        return false;
      }
    }
    const result = getItem(recipe.resultItemId);
    if (!canClassUse(result, this.save.classId)) {
      this.emit({ type: "log", text: `${this.classDef.name}s cannot use ${result.name}.`, tone: "bad" });
      return false;
    }
    if (result.requiresLevel && this.save.level < result.requiresLevel) {
      this.emit({ type: "log", text: `${result.name} needs level ${result.requiresLevel}.`, tone: "bad" });
      return false;
    }
    for (const material of recipe.materials) this.removeItem(material.itemId, material.qty);
    if (!this.canAdd(recipe.resultItemId, 1)) {
      for (const material of recipe.materials) this.addItem(material.itemId, material.qty);
      this.emit({ type: "log", text: "Your inventory is full.", tone: "bad" });
      return false;
    }
    this.save.gold -= recipe.gold;
    const instance = createItemInstance(recipe.resultItemId, this.rng, 1, this.save.wishlist);
    this.addItem(recipe.resultItemId, 1, instance);
    this.emit({ type: "log", text: `Borin crafts ${recipe.name}${instance ? " with an affix" : ""}.`, tone: "good" });
    return true;
  }

  healCost(): number {
    const missing = Math.max(0, this.stats.maxHp - this.save.hp);
    if (missing <= 0) return 0;
    const base = Math.max(HEAL_MIN_COST, Math.ceil(missing * HEAL_COST_PER_HP));
    // A healer who trusts you charges less.
    return Math.max(HEAL_MIN_COST, Math.ceil(base * (1 - this.healDiscountPercent / 100)));
  }

  healAtNpc(): boolean {
    const cost = this.healCost();
    if (cost <= 0) {
      this.emit({ type: "log", text: "You are already at full health.", tone: "info" });
      return false;
    }
    if (this.save.gold < cost) {
      this.emit({ type: "log", text: `You need ${cost} gold for healing.`, tone: "bad" });
      return false;
    }
    const healed = this.stats.maxHp - this.save.hp;
    this.save.gold -= cost;
    this.save.hp = this.stats.maxHp;
    this.emit({ type: "heal", amount: healed, x: this.save.x, y: this.save.y });
    this.emit({ type: "log", text: `Elara restores you for ${cost} gold.`, tone: "good" });
    return true;
  }

  getNpcQuestStates(npcId: string): { questId: string; name: string; level: number; state: QuestState | null; available: boolean; canTurnIn: boolean; description: string; repeatable: boolean; requires: string[] }[] {
    return quests.getNpcQuestStates(this, npcId);
  }

  /**
   * What every NPC's quest marker depends on. The scene reads this every frame to decide
   * whether the markers are worth rescanning, so it stays a cheap string.
   */
  get questMarkSignature(): string {
    return quests.questMarkSignature(this);
  }

  questUnlocked(quest: QuestDef): boolean {
    return quests.questUnlocked(this, quest);
  }

  acceptQuest(questId: string): boolean {
    return quests.acceptQuest(this, questId);
  }

  turnInQuest(questId: string): boolean {
    return quests.turnInQuest(this, questId);
  }

  turnInReadyQuests(npcId: string): number {
    return quests.turnInReadyQuests(this, npcId);
  }

  /** Hatch the saved egg companion once. Returns false if there is no unhatched egg. */
  hatchCompanion(): boolean {
    const companion = this.save.companion;
    if (!companion || companion.hatched) return false;
    companion.hatched = true;
    // Growth starts at hatching: experience gathered while it was still an egg
    // (possible in saves from before that check existed) does not carry over.
    this.save.petXp = 0;
    this.emit({ type: "log", text: "Your egg hatched! A small hatchling now follows you.", tone: "good" });
    this.emit({ type: "log", text: "It fights beside you and grows stronger with every monster you defeat.", tone: "info" });
    return true;
  }

  pickQuestReward(questId: string, index: number): boolean {
    return quests.pickQuestReward(this, questId, index);
  }

  /** Pick a dialogue choice with an NPC. Changes that NPC's standing and gives a small reward. */
  pickNpcChoice(npcId: string, choice: "kind" | "rude"): boolean {
    if (!NPCS[npcId] || (choice !== "kind" && choice !== "rude")) return false;
    const relationships = this.save.relationships;
    const current = relationships[npcId] ?? 0;
    if (choice === "kind") {
      relationships[npcId] = Math.min(10, current + 1);
      if (!this.save.npcKindRewards.includes(npcId)) {
        if (this.purseWouldClip(5)) {
          // A full purse would burn this one-time thanks for no gold at all.
          // Keep it: the next kind word, purse lighter, collects it.
          this.emit({ type: "log", text: "They appreciate your kindness.", tone: "good" });
        } else {
          this.save.npcKindRewards.push(npcId);
          const gained = this.gainGold(5);
          this.emit({ type: "log", text: gained > 0 ? "They appreciate your kindness. +5 gold." : "They appreciate your kindness.", tone: "good" });
        }
      } else {
        this.emit({ type: "log", text: "They appreciate your kind words.", tone: "good" });
      }
    } else {
      relationships[npcId] = Math.max(-10, current - 1);
      this.emit({ type: "log", text: "They remember that. Their trust drops a little.", tone: "bad" });
    }
    return true;
  }

  findInteractable(): InteractResult | null {
    if (this.dead) return null;
    let best: InteractResult | null = null;
    let bestD = INTERACT_RANGE * INTERACT_RANGE;
    const consider = (x: number, y: number, result: InteractResult) => {
      const d = dist2(this.save.x, this.save.y, x, y);
      if (d <= bestD) {
        bestD = d;
        best = result;
      }
    };
    for (const npc of this.zone.npcs) {
      const def = NPCS[npc.id];
      if (!def) continue;
      consider(npc.x, npc.y, { kind: "npc", id: npc.id, label: def.name });
    }
    for (const portal of this.zone.portals) {
      const cx = portal.x + portal.w / 2;
      const cy = portal.y + portal.h / 2;
      const inside = this.save.x >= portal.x && this.save.x <= portal.x + portal.w && this.save.y >= portal.y && this.save.y <= portal.y + portal.h;
      if (inside || dist2(this.save.x, this.save.y, cx, cy) <= INTERACT_RANGE * INTERACT_RANGE) {
        consider(cx, cy, { kind: "portal", id: portal.id, label: portal.label });
      }
    }
    for (const chest of this.zone.chests) {
      if (this.save.openedChests.includes(chest.id)) continue;
      consider(chest.x, chest.y, { kind: "chest", id: chest.id, label: "Open chest" });
    }
    for (const node of this.zone.gatherNodes) {
      if (this.gathered.has(node.id)) continue;
      if ((this.save.gatherCooldowns[`${this.zone.id}:${node.id}`] ?? 0) > this.save.playtime) continue;
      const def = ITEMS[node.itemId];
      consider(node.x, node.y, { kind: "gather", id: node.id, label: `Gather ${def?.name ?? "herb"}` });
    }
    return best;
  }

  interact(): InteractResult | null {
    const target = this.findInteractable();
    if (!target) return null;
    if (target.kind === "portal") {
      const portal = this.zone.portals.find((p) => p.id === target.id);
      if (portal) travel(this, portal);
    } else if (target.kind === "chest") {
      openChest(this, target.id);
    } else if (target.kind === "gather") {
      gatherNode(this, target.id);
    } else {
      this.emit({ type: "interact", kind: "npc", id: target.id });
    }
    return target;
  }

  npcById(id: string): NpcSpawn | undefined {
    return this.zone.npcs.find((n) => n.id === id);
  }

  portalById(id: string): PortalDef | undefined {
    return this.zone.portals.find((p) => p.id === id);
  }

  chestById(id: string): ChestSpawn | undefined {
    return this.zone.chests.find((c) => c.id === id);
  }

  gatherById(id: string): GatherSpawn | undefined {
    return this.zone.gatherNodes.find((g) => g.id === id);
  }

  snapshot(): CharacterSave {
    this.clampSave();
    this.syncLongBuffsToSave();
    this.save.updatedAt = Date.now();
    this.save.zone = this.zone.id;
    // Remember every zone's floor, not only this one's: gear left in the forest is
    // still there after a trip to the village and a reload. Zones the hero has not
    // revisited this sitting keep their saved floor, so nothing is silently cleared.
    const floors: Record<string, GroundLoot[]> = {};
    for (const [key, value] of Object.entries(this.save.lootByZone ?? {})) floors[key] = value;
    for (const [zoneId, state] of this.zoneStates) {
      if (state.loot.length > 0) floors[zoneId] = state.loot;
      else delete floors[zoneId];
    }
    if (this.loot.length > 0) floors[this.zone.id] = this.loot;
    else delete floors[this.zone.id];
    this.save.lootByZone = JSON.parse(JSON.stringify(floors)) as CharacterSave["lootByZone"];
    return cloneSave(this.save);
  }
}
