import Phaser from "phaser";
import {
  BOSS_KILL_SLOWMO_SCALE,
  BOSS_KILL_SLOWMO_SECONDS,
  HIT_FREEZE_CRIT_SECONDS,
  HIT_FREEZE_SECONDS,
  LOOT_WARN_SECONDS,
  MONSTERS,
  NPCS,
  RARITY_COLORS,
  charFrame,
  getItem,
  itemIcon,
  monsterFrame,
  zoneStrength,
  type Rarity,
  type Direction,
  type GameSession,
  type MonsterInstance,
  type SimEvent,
} from "@realm/core";
import type { UIManager } from "../ui/UIManager";
import { loadPreferences, type GamePreferences, type KeybindAction } from "../ui/preferences";
import { damageColor, classTint, primaryDamageType, abilityVoice, projectileStyle, resolveAbilityVfx, type VfxDescriptor } from "./vfx";
import { isDown, justDown, readGamepad, rumblePad, syncKeybinds, type GamepadState } from "./input";
import { shouldForgetMonster } from "./monsterGone";
import {
  renderFloorEffects as renderFloorEffectsFx,
  castMotion as castMotionFx,
  floatText as floatTextFx,
  glowBurst,
  softGlow,
} from "./effects";
import {
  bubbleShellFx,
  chargeFx,
  coneSkillFx,
  impactFx,
  lightningFx,
  pillarFx,
  sigilFx,
  ultimateFx,
} from "./skillFx";
import { bloomFx, debrisFx, groundWaveFx, streakFx, zoomPunch } from "./skillVisuals";
import { elementCastFx } from "./elementLayer";
import { InspectCard } from "./inspectCard";
import { guardFrame } from "./frameGuard";
import { bladeBandFx, coreFlashFx, lightPoolFx, rimGlowFx, shockwaveFx } from "./fxKit";
import { comboHeatAlpha, comboHeatColor, flinchOffset, perfectDodgeFx, reactionColor, reactionFx, whiffFx } from "./hitFeel";
import {
  arcaneBlastShape,
  drainShape,
  explosionShape,
  fireballShape,
  iceShardShape,
  quakeShape,
  roarShape,
  rootsShape,
  smiteShape,
  smashShape,
  spearShape,
  spinShape,
  stoneRingShape,
  tideShape,
  venomShape,
} from "./skillShapes";
import { PET_SPECIES } from "@realm/core";

/** How long a skill pressed too early waits for its cooldown before it is forgotten. */
const CAST_BUFFER_MS = 220;
/** A dodge this soon after a swing folds the rest of the chain away. */
const SWING_CANCEL_MS = 420;
/** How long a shoved body takes to spring back after a hit. */
const FLINCH_MS = 170;

const DAMAGE_TEXT_COLORS: Record<string, string> = {
  physical: "#fff0cc",
  fire: "#ff9a4a",
  ice: "#7fd4ff",
  arcane: "#c99aff",
  holy: "#ffe89a",
  shadow: "#b07ae8",
  nature: "#8ef0a0",
  poison: "#a6e87a",
};

// Monsters that share one sprite row get their own tint, so look-alikes read apart on the map.
const MONSTER_TINTS: Record<string, number> = {
  skeleton_minion: 0xd8c8a8,
  spirit_wolf: 0x9fd8ff,
  // The dummy is straw and grey rags, so it never reads as a live enemy.
  training_dummy: 0xb9a377,
  // The purse imp wears a purse: gold-tinted so it is spotted across a room.
  loot_imp: 0xffd76a,
  bog_lurker: 0x7fb07a,
  mire_wisp: 0xb0ffd0,
  venom_spider: 0xa0e050,
  frost_wraith: 0xc8f0ff,
  ice_revenant: 0x9ad0ff,
  frost_revenant: 0xb8e8ff,
  hollow_acolyte: 0xc0a0d8,
  hollow_king: 0x8a70b0,
};

interface WorldData {
  session: GameSession;
  ui: UIManager;
}

interface KeyMap {
  UP: Phaser.Input.Keyboard.Key;
  DOWN: Phaser.Input.Keyboard.Key;
  LEFT: Phaser.Input.Keyboard.Key;
  RIGHT: Phaser.Input.Keyboard.Key;
  ONE: Phaser.Input.Keyboard.Key;
  TWO: Phaser.Input.Keyboard.Key;
  THREE: Phaser.Input.Keyboard.Key;
  FOUR: Phaser.Input.Keyboard.Key;
  FIVE: Phaser.Input.Keyboard.Key;
}

export class WorldScene extends Phaser.Scene {
  session!: GameSession;
  ui!: UIManager;
  keys!: KeyMap;
  boundKeys: Partial<Record<KeybindAction, Phaser.Input.Keyboard.Key>> = {};
  keybindVersion = -1;
  padPrev: boolean[] = [];
  private touchHandler: ((event: Event) => void) | null = null;
  floatPool: Phaser.GameObjects.Text[] = [];
  burstPool: Phaser.GameObjects.Arc[] = [];
  player!: Phaser.GameObjects.Sprite;
  private eggFollower?: Phaser.GameObjects.Container;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private gearIcons!: Phaser.GameObjects.Sprite[];
  private npcSprites: { id: string; sprite: Phaser.GameObjects.Sprite; marker: Phaser.GameObjects.Text; baseY: number; lastMark: string }[] = [];
  private buffGlow!: Phaser.GameObjects.Image;
  floorFx!: Phaser.GameObjects.Graphics;
  rangeFx!: Phaser.GameObjects.Graphics;
  private comboGlow!: Phaser.GameObjects.Image;
  // A quiet ring of the hero's own class colour under his feet, so each of the
  // twenty-five classes reads as itself the moment it walks on screen.
  private classAura!: Phaser.GameObjects.Image;
  interactionFx!: Phaser.GameObjects.Graphics;
  barFx!: Phaser.GameObjects.Graphics;
  monsterSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private monsterOutlines = new Map<string, Phaser.GameObjects.Sprite>();
  private monsterShadows = new Map<string, Phaser.GameObjects.Ellipse>();
  private monsterGlows = new Map<string, Phaser.GameObjects.Image>();
  private petSprites = new Map<string, Phaser.GameObjects.Sprite>();
  /** The last boss phase the shell has seen, per monster, so a change can be announced once. */
  private bossPhaseSeen = new Map<string, number>();
  /** Screen-space pointer to a boss that is hunting the hero from off the view. */
  private bossMarker?: Phaser.GameObjects.Container;
  /** Hovering a monster names it, and tells you what an elite affix does. */
  private inspectCard?: InspectCard;
  private lootSprites = new Map<string, { icon: Phaser.GameObjects.Sprite; glow: Phaser.GameObjects.Arc; beam?: Phaser.GameObjects.Rectangle }>();
  private chestSprites = new Map<string, Phaser.GameObjects.Image>();
  private chestLabels = new Map<string, Phaser.GameObjects.Text>();
  private gatherSprites = new Map<string, Phaser.GameObjects.Container>();
  private decorLayer?: Phaser.Tilemaps.TilemapLayer;
  private tallTileSprites = new Map<string, Phaser.GameObjects.Image>();
  /** Haze and drifting shadows that sit behind the tiles, so the map has depth. */
  private backdropPieces: Phaser.GameObjects.GameObject[] = [];
  private ambientDots: Phaser.GameObjects.Arc[] = [];
  private weatherSpecks: Phaser.GameObjects.Rectangle[] = [];
  private weatherKind = "";
  private stormTimer?: Phaser.Time.TimerEvent;
  private daylightShade?: Phaser.GameObjects.Rectangle;
  private weatherVeil?: Phaser.GameObjects.Rectangle;
  private daylightKey = "";
  private aim = { x: 0, y: 0 };
  private manualAimAt = 0;
  private lastRumbleAt = 0;
  private hitPauseLeft = 0;
  /** Which swing of the basic attack chain comes next: left, right, then the finisher. */
  private swingIndex = 0;
  /** A skill pressed a beat too early is kept this long, then fired the moment it returns. */
  private bufferedCast: { id: string; until: number } | null = null;
  /** A cast sitting in its wind-up, kept so a dodge in that beat can finish it early. */
  private pendingDeliver: (() => void) | null = null;
  private pendingTimer: Phaser.Time.TimerEvent | null = null;
  /** The shove a monster is still riding out, so a hit moves the body and not only the tint. */
  private flinches = new Map<string, { dx: number; dy: number; power: number; start: number }>();
  /**
   * Reused every frame instead of allocating fresh collections. A zone can hold thirty
   * bodies and the loop runs sixty times a second, so a new Set, a new Map and a new
   * array per frame were handing the garbage collector tens of thousands of objects a
   * minute for no reason - these are cleared and refilled instead.
   */
  private frameMonsters = new Map<string, MonsterInstance>();
  private frameActive = new Set<string>();
  private frameKinds: string[] = [];
  /** Seconds left of the slow crawl after a boss falls. */
  private slowmoLeft = 0;
  /** The beat a swing can still be cancelled in, so a dodge folds the follow-through away. */
  private swingLockUntil = 0;
  /** When the last basic swing landed, so a dodge inside that beat can cancel the chain. */
  private lastSwingAt = -1e9;
  /** The quest state the NPC markers were last drawn from, so a still frame skips the scan. */
  private questMarkKey = "";
  /** Room already broken open in this zone, so the rubble is not painted twice. */
  private secretRoomKey = "";
  private pointerMoved = false;
  private zoneId = "";

  constructor() {
    super("world");
  }

  init(data: WorldData): void {
    if (!data?.session || !data?.ui) {
      this.scene.stop();
      return;
    }
    this.session = data.session;
    this.ui = data.ui;
    this.zoneId = data.session.zone.id;
    this.monsterSprites.clear();
    this.monsterOutlines.clear();
    this.monsterShadows.clear();
    this.monsterGlows.clear();
    this.npcSprites = [];
    this.statusMarkers.clear();
    this.eggFollower = undefined;
    this.petSprites.clear();
    this.lootSprites.clear();
    this.chestSprites.clear();
    this.chestLabels.clear();
    this.gatherSprites.clear();
    // The old zone's backdrop is destroyed with the scene, so only the list is cleared.
    this.backdropPieces = [];
    this.ambientDots = [];
    this.weatherSpecks = [];
    this.weatherKind = "";
    this.daylightShade = undefined;
    this.weatherVeil = undefined;
    this.daylightKey = "";
    this.pointerMoved = false;
    this.manualAimAt = -10_000;
    this.floatPool = [];
    this.burstPool = [];
    this.padPrev = [];
    this.keybindVersion = -1;
    // Bodies from the old zone are gone, so their shoves go with them.
    this.flinches.clear();
    this.bufferedCast = null;
    this.pendingDeliver = null;
    this.pendingTimer = null;
    this.swingIndex = 0;
    this.secretRoomKey = "";
  }

  create(): void {
    const session = this.session;
    const bg = session.zone.ambience === "dungeon" || session.zone.ambience === "throne"
      ? "#0d0a12"
      : session.zone.ambience === "forest" || session.zone.ambience === "marsh"
        ? "#111a13"
        : session.zone.ambience === "frost"
          ? "#15263a"
          : "#141a17";
    this.cameras.main.setBackgroundColor(bg);
    const preferences = loadPreferences();
    this.buildMap();
    this.createBackdrop();
    this.createPortals();
    this.createChests();
    this.createGatherNodes();
    this.createNpcs();
    this.createPlayer();
    this.createAmbience();
    this.createWeather();
    this.createDaylight();
    this.floorFx = this.add.graphics().setDepth(4);
    this.rangeFx = this.add.graphics().setDepth(9500);
    this.interactionFx = this.add.graphics().setDepth(5);
    this.barFx = this.add.graphics().setDepth(9000);
    // The glow that warms under the hero as the hit chain climbs. Under the sprite, so
    // it never covers the character, only the floor around his feet.
    this.comboGlow = softGlow(this, session.save.x, session.save.y + 10, session.auraColor, 70, 0, session.save.y - 2).setScale(1, 0.55);

    for (const monster of session.monsters) this.spawnMonster(monster);
    for (const pet of session.pets) this.spawnPet(pet.uid, pet.kind);

    this.cameras.main.setBounds(0, 0, session.zone.width * session.zone.tileWidth, session.zone.height * session.zone.tileHeight);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.applyCameraZoom(preferences.cameraZoom);
    this.cameras.main.roundPixels = true;
    // A resized window changes how much world fits on screen, so the zoom has to
    // be re-checked or a wide view can expose a blank strip past the map edge.
    const onResize = () => this.applyCameraZoom(loadPreferences().cameraZoom);
    this.scale.on("resize", onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", onResize));
    if (!preferences.reducedMotion) {
      this.cameras.main.fadeIn(260, 10, 8, 14);
      // The camera settles out of a loose frame as the fade clears, so an arrival
      // reads as the hero stepping in rather than a hard cut.
      const settle = this.cameras.main.zoom * 1.06;
      this.cameras.main.zoom = settle;
      this.tweens.add({
        targets: this.cameras.main,
        zoom: this.cameras.main.zoom / 1.06,
        duration: 520,
        ease: "Cubic.easeOut",
      });
    }
    this.createZoneBanner(preferences.reducedMotion);
    const vignette = this.add.graphics().setScrollFactor(0).setDepth(9500);
    const vw = this.scale.width;
    const vh = this.scale.height;
    vignette.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.45, 0.45, 0, 0);
    vignette.fillRect(0, 0, vw, vh * 0.25);
    vignette.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.45, 0.45);
    vignette.fillRect(0, vh * 0.75, vw, vh * 0.25);

    if (session.zone.ambience === "dungeon" || session.zone.ambience === "throne") {
      const shade = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x06040a, 0.2);
      shade.setOrigin(0, 0).setScrollFactor(0).setDepth(9500);
      const onResize = () => shade.setSize(this.scale.width, this.scale.height);
      this.scale.on("resize", onResize);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", onResize));
    }
    this.keys = this.input.keyboard!.addKeys("UP,DOWN,LEFT,RIGHT,ONE,TWO,THREE,FOUR,FIVE") as KeyMap;
    this.input.keyboard!.addCapture(["UP", "DOWN", "LEFT", "RIGHT", "SPACE", "SHIFT"]);
    this.syncKeybinds(true);
    this.touchHandler = (event: Event) => this.onTouchAction((event as CustomEvent<string>).detail);
    window.addEventListener("realm-touch-action", this.touchHandler);
    this.events.once("shutdown", () => {
      if (this.touchHandler) window.removeEventListener("realm-touch-action", this.touchHandler);
      this.touchHandler = null;
    });
    this.aim = { x: session.save.x + 80, y: session.save.y + 40 };

    // Camera zoom lives on the scene, not in CSS, so it follows the settings sheet live.
    const onPreferences = (event: Event) => {
      const next = (event as CustomEvent<GamePreferences>).detail;
      if (next?.cameraZoom) this.applyCameraZoom(next.cameraZoom);
      if (next && typeof next.performanceMode === "boolean") {
        for (const dot of this.ambientDots) dot.setVisible(!next.performanceMode);
      }
    };
    window.addEventListener("realm:preferences", onPreferences);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("realm:preferences", onPreferences);
    });

    // Switching tabs or minimising the window stops the world instead of leaving it
    // running: no hero dying behind a chat window, no day clock racing past while
    // the player is away. Coming back resumes exactly where the run was.
    const onVisibility = () => {
      if (document.hidden) this.scene.pause();
      else this.scene.resume();
    };
    document.addEventListener("visibilitychange", onVisibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener("visibilitychange", onVisibility);
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      this.pointerMoved = true;
      this.manualAimAt = this.time.now;
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.aim = { x: point.x, y: point.y };
    });
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown() || this.ui.modalOpen) return;
      this.manualAimAt = this.time.now;
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.aim = { x: point.x, y: point.y };
      this.pointerMoved = true;
      this.cast("basic");
    });

    const onUiCast = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (id && !this.ui.modalOpen) this.cast(id);
    };
    window.addEventListener("realm:cast", onUiCast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("realm:cast", onUiCast);
    });

    this.syncEntities();
    this.ui.update(0);
  }

  /**
   * Zoom the camera but never so far out that the world stops covering the canvas.
   * Phaser clamps the camera to the map bounds; when the wanted view is wider than
   * the zone it leaves the extra space to the right of the map, which reads as a
   * black strip. Fitting the zone to the viewport keeps the map edge to edge.
   */
  private applyCameraZoom(preferredZoom: number): void {
    const zone = this.session.zone;
    const worldWidth = zone.width * zone.tileWidth;
    const worldHeight = zone.height * zone.tileHeight;
    const fitZoom = Math.max(this.scale.width / worldWidth, this.scale.height / worldHeight);
    // Round up a hair so pixel rounding cannot leave a one-pixel seam at the edge.
    const floorZoom = Math.ceil(fitZoom * 100) / 100;
    this.cameras.main.setZoom(Math.max(preferredZoom, floorZoom));
  }

  private buildMap(): void {
    const zone = this.session.zone;
    this.tallTileSprites.clear();
    const map = this.make.tilemap({ key: `map-${zone.id}` });
    const palette = zone.id === "village" ? "eldoria" : zone.id;
    const tilesetKey = zone.id === "village" ? "tileset" : `tileset-${zone.id}`;
    const tileset = map.addTilesetImage(palette, tilesetKey, 16, 16, 0, 0);
    if (!tileset) throw new Error("Tileset could not be loaded.");
    const ground = map.createLayer("ground", tileset, 0, 0);
    const decor = map.createLayer("decor", tileset, 0, 0);
    if (!ground || !decor) throw new Error("Map layers are missing.");
    this.decorLayer = decor;
    ground.setDepth(-10);
    decor.setDepth(-5);

    for (const chest of zone.chests) {
      const tx = Math.floor(chest.x / zone.tileWidth);
      const ty = Math.floor(chest.y / zone.tileHeight);
      decor.removeTileAt(tx, ty);
    }
    if (zone.id === "dungeon" && this.session.save.defeatedBosses.includes("bone_warden")) {
      for (let y = 21; y < 24; y += 1) decor.removeTileAt(37, y);
    }

    // Automatic tall-tile split: a decor tile with another decor tile directly
    // above it is part of a tall object (tree, wall, house). Those tiles move to
    // a y-sorted layer so characters can walk behind them; flat decor stays put.
    const tallTiles: { x: number; y: number }[] = [];
    decor.forEachTile((tile) => {
      if (tile.index < 0) return;
      const above = decor.getTileAt(tile.x, tile.y - 1);
      if (above && above.index >= 0) tallTiles.push({ x: tile.x, y: tile.y });
    });
    for (const t of tallTiles) {
      const tile = decor.getTileAt(t.x, t.y);
      if (!tile) continue;
      const frame = tile.index;
      decor.removeTileAt(t.x, t.y);
      const sprite = this.add
        .image((t.x + 0.5) * zone.tileWidth, (t.y + 1) * zone.tileHeight, tilesetKey, frame)
        .setOrigin(0.5, 1)
        .setDepth((t.y + 1) * zone.tileHeight);
      this.tallTileSprites.set(`${t.x},${t.y}`, sprite);
    }

    // Torch glows: a soft warm light on every torch tile, drawn above the ground
    // but behind characters so it never hides them.
    const torchTile = 28;
    decor.forEachTile((tile) => {
      if (tile.index !== torchTile) return;
      const glow = this.add
        .circle((tile.x + 0.5) * zone.tileWidth, (tile.y + 0.5) * zone.tileHeight, 22, 0xffb347, 0.16)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-6);
      this.calmTween({
        targets: glow,
        alpha: { from: 0.16, to: 0.28 },
        duration: 900 + ((tile.x * 37 + tile.y * 13) % 300),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  /**
   * The name of the place, laid over the view for the first moments of an arrival.
   * Built from the zone itself, so every map — including the Descent's floors — gets
   * one without anything being written by hand.
   */
  private createZoneBanner(reducedMotion: boolean): void {
    const zone = this.session.zone;
    const tones: Record<string, { accent: string; label: string }> = {
      village: { accent: "#e8c05a", label: "SAFE GROUND" },
      forest: { accent: "#8fdc8a", label: "WILD WOOD" },
      marsh: { accent: "#9fe8b0", label: "MIRE" },
      dungeon: { accent: "#c0a6ee", label: "ANCIENT DEPTHS" },
      frost: { accent: "#9ad4ff", label: "FROZEN REACH" },
      throne: { accent: "#f28f6a", label: "THE LAST SEAT" },
    };
    const tone = tones[zone.ambience] ?? tones.village;
    const accentNum = this.hexColor(tone.accent);
    const cx = this.scale.width / 2;
    const cy = this.scale.height * 0.26;
    const banner = this.add.container(cx, cy).setScrollFactor(0).setDepth(9600);
    const rule = this.add.graphics();
    rule.lineStyle(2, accentNum, 0.75);
    rule.lineBetween(-130, 0, -14, 0);
    rule.lineBetween(14, 0, 130, 0);
    rule.fillStyle(accentNum, 0.9);
    rule.fillCircle(-10, 0, 2.5);
    rule.fillCircle(10, 0, 2.5);
    const name = this.add
      .text(0, -18, zone.name.toUpperCase(), {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: "13px",
        color: tone.accent,
        stroke: "#000000",
        strokeThickness: 5,
        align: "center",
      })
      .setOrigin(0.5, 1);
    const kind = this.add
      .text(0, 8, tone.label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: "6px",
        color: "#e8e2d2",
        stroke: "#000000",
        strokeThickness: 3,
        align: "center",
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.85);
    banner.add([rule, name, kind]);

    // A door gives no warning of its own, so a zone far above the hero says so on
    // arrival rather than letting the first blow teach it.
    const danger = zoneStrength(zone.id, this.session.save.level, this.session.difficultyScale);
    const warning = danger && danger.verdict !== "safe" && danger.verdict !== "fair"
      ? this.add
        .text(0, 26, danger.verdict === "deadly" ? "ABOVE YOU - TURN BACK" : "ABOVE YOUR LEVEL", {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: "7px",
          color: danger.verdict === "deadly" ? "#ff8a8a" : "#e8b45c",
          stroke: "#000000",
          strokeThickness: 4,
          align: "center",
        })
        .setOrigin(0.5, 0)
      : null;
    if (warning) banner.add(warning);
    banner.setAlpha(0);
    banner.y = reducedMotion ? cy : cy - 10;
    const showMs = reducedMotion ? 160 : 340;
    const holdMs = 1500;
    const hideMs = reducedMotion ? 200 : 420;
    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: cy,
      duration: showMs,
      ease: "Cubic.easeOut",
      onComplete: () => {
        this.tweens.add({
          targets: banner,
          alpha: 0,
          y: reducedMotion ? cy : cy - 8,
          delay: holdMs,
          duration: hideMs,
          ease: "Sine.easeIn",
          onComplete: () => banner.destroy(),
        });
      },
    });
    // A resize mid-banner must not leave it off-centre on the new width.
    const onResize = () => banner.setX(this.scale.width / 2);
    this.scale.on("resize", onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", onResize);
      banner.destroy();
    });
  }

  private createPortals(): void {
    const highContrast = loadPreferences().highContrast;
    for (const portal of this.session.zone.portals) this.createPortal(portal, highContrast);
  }

  private createPortal(portal: (typeof this.session.zone.portals)[number], highContrast = loadPreferences().highContrast): void {
    const cx = portal.x + portal.w / 2;
    const cy = portal.y + portal.h / 2;
    const reducedMotion = loadPreferences().reducedMotion;
    // A shaft of light rising from the pad, so a door reads from across the map
    // instead of only when the hero is standing on it.
    if (!highContrast) {
      const shaft = this.add
        .rectangle(cx, cy - portal.h * 0.9, portal.w * 0.8, portal.h * 1.8, 0x9a7ae0, 0.12)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(1);
      shaft.setOrigin(0.5, 1);
      this.backdropPieces.push(shaft);
      if (!reducedMotion) {
        this.calmTween({ targets: shaft, alpha: { from: 0.12, to: 0.03 }, duration: 2200, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        this.calmTween({ targets: shaft, scaleX: { from: 1, to: 1.08 }, duration: 2600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
    }
    const pad = this.add.rectangle(cx, cy, portal.w, portal.h, 0x7a5ac0, 0.2).setDepth(2).setAlpha(0.35);
    pad.setStrokeStyle(highContrast ? 3 : 2, highContrast ? 0xffffff : 0xe8c05a, 0.9);
    this.calmTween({ targets: pad, alpha: { from: 0.35, to: 0.9 }, duration: 1200, yoyo: true, repeat: -1 });
    this.add
      .text(cx, portal.y - 6, portal.label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: "6px",
        color: highContrast ? "#ffffff" : "#e8c05a",
        stroke: "#000000",
        strokeThickness: 3,
        align: "center",
      })
      .setOrigin(0.5, 1)
      .setDepth(9200);
  }

  private createChests(): void {
    for (const chest of this.session.zone.chests) {
      if (this.session.save.openedChests.includes(chest.id)) continue;
      this.addChestSprite(chest.id, chest.x, chest.y);
    }
  }

  private addChestSprite(id: string, x: number, y: number): void {
    const interactKey = loadPreferences().keybinds.interact;
    const image = this.add.image(x, y, "tileset", 25).setDepth(y);
    this.chestSprites.set(id, image);
    const label = this.add
      .text(x, y - 14, interactKey, {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#ffd76a",
        backgroundColor: "#14111b",
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5, 1)
      .setDepth(y + 1);
    this.chestLabels.set(id, label);
  }

  /** Chests can appear mid-run (a treasure hunt), so the floor is checked once a frame. */
  private syncChests(): void {
    for (const chest of this.session.zone.chests) {
      if (this.chestSprites.has(chest.id)) continue;
      if (this.session.save.openedChests.includes(chest.id)) continue;
      this.addChestSprite(chest.id, chest.x, chest.y);
    }
  }

  private createGatherNodes(): void {
    for (const node of this.session.zone.gatherNodes) {
      if (this.session.isGathered(node.id)) continue;
      this.createGatherNode(node);
    }
  }

  private createGatherNode(node: (typeof this.session.zone.gatherNodes)[number]): void {
    const def = getItem(node.itemId);
    const glow = softGlow(this, 0, 4, 0x8ef0a0, 28, 0.1, node.y);
    const icon = this.add.sprite(0, 0, "items", itemIcon(def.icon)).setScale(1);
    const container = this.add.container(node.x, node.y, [glow, icon]).setDepth(node.y);
    this.calmTween({ targets: icon, y: -2, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.calmTween({ targets: glow, alpha: { from: 0.1, to: 0.3 }, duration: 900, yoyo: true, repeat: -1 });
    this.gatherSprites.set(node.id, container);
  }

  private syncGatherSprites(): void {
    for (const node of this.session.zone.gatherNodes) {
      const sprite = this.gatherSprites.get(node.id);
      if (this.session.isGathered(node.id)) {
        sprite?.destroy();
        this.gatherSprites.delete(node.id);
      } else if (!sprite) {
        this.createGatherNode(node);
      }
    }
  }

  private createNpcs(): void {
    for (const spawn of this.session.zone.npcs) {
      const def = NPCS[spawn.id];
      if (!def) continue;
      this.add.ellipse(spawn.x, spawn.y + 12, 20, 7, 0x000000, 0.28).setDepth(spawn.y - 1);
      const sprite = this.add
        .sprite(spawn.x, spawn.y, "characters", charFrame(def.sprite, "down", 0))
        .setDepth(spawn.y);
      this.calmTween({ targets: sprite, scaleY: { from: 1, to: 1.015 }, duration: 1700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      // Idle life: a gentle bob with a staggered start, so NPCs do not move in step.
      this.calmTween({
        targets: sprite,
        y: { from: spawn.y, to: spawn.y - 2 },
        duration: 1300 + (spawn.x % 5) * 120,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
        delay: (spawn.x % 7) * 150,
      });
      // Quest marker above the NPC: "!" when a quest is free, "?" when one is ready to turn in.
      const marker = this.add
        .text(spawn.x, spawn.y - 34, "", {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: "10px",
          color: "#ffd76a",
          stroke: "#000000",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(9200)
        .setVisible(false);
      this.calmTween({ targets: marker, y: { from: spawn.y - 34, to: spawn.y - 38 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.npcSprites.push({ id: spawn.id, sprite, marker, baseY: spawn.y, lastMark: "" });
      this.add
        .text(spawn.x, spawn.y - 20, def.name, {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: "6px",
          color: def.color,
          stroke: "#000000",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(9200);
    }
  }

  // Shows the right quest marker above each NPC, and hops an NPC when a quest is ready to turn in.
  private updateNpcQuestMarks(): void {
    // The markers can only change when the level or a quest record does, and this runs on
    // every frame. Checking one cheap signature first keeps the quest scan off the hot path.
    const signature = this.session.questMarkSignature;
    if (signature === this.questMarkKey) return;
    this.questMarkKey = signature;
    for (const entry of this.npcSprites) {
      const quests = this.session.getNpcQuestStates(entry.id);
      const canTurnIn = quests.some((q) => q.canTurnIn);
      const available = quests.some((q) => q.available);
      const mark = canTurnIn ? "?" : available ? "!" : "";
      if (mark !== entry.lastMark) {
        entry.lastMark = mark;
        entry.marker.setText(mark).setVisible(mark !== "");
        if (canTurnIn) {
          // A short hop when the quest is ready, so the player notices.
          this.calmTween({ targets: entry.sprite, y: { from: entry.baseY, to: entry.baseY - 6 }, duration: 180, yoyo: true, repeat: 2, ease: "Quad.easeOut" });
        }
      }
    }
  }

  private createPlayer(): void {
    const save = this.session.save;
    const sprite = this.session.classInfo.sprite;
    this.playerShadow = this.add.ellipse(save.x, save.y + 12, 20, 7, 0x000000, 0.32).setDepth(save.y - 1);
    this.buffGlow = softGlow(this, save.x, save.y + 12, 0xffd76a, 48, 0.28, save.y - 1).setScale(0.85, 0.3).setVisible(false);
    this.classAura = softGlow(
      this,
      save.x,
      save.y + 12,
      this.hexColor(classTint(this.session.save.classId, "#e8c07d")),
      40,
      0.22,
      save.y - 3,
    ).setScale(0.9, 0.34);
    this.player = this.add
      .sprite(save.x, save.y, "characters", charFrame(sprite, "down", 0))
      .setDepth(save.y)
      .setOrigin(0.5, 0.6);
    // Worn gear icons: weapon, armor, helm, boots. They sit on the hero's body (see updateGearIcon).
    this.gearIcons = [0, 1, 2, 3].map((i) =>
      this.add.sprite(save.x, save.y, "items", 0).setVisible(false).setDepth(save.y + 1).setData("slot", i),
    );
  }

  private updateGearIcon(): void {
    const save = this.session.save;
    const slots = [save.equipment.weapon, save.equipment.armor, save.equipment.helm, save.equipment.boots];
    // Worn gear sits on the hero's body and moves with him. Offsets are from his position, in game pixels.
    const wornAt: ({ x: number; y: number } | null)[] = [null, { x: 0, y: -2 }, { x: 0, y: -13 }, { x: 0, y: 6 }];
    slots.forEach((item, i) => {
      const icon = this.gearIcons[i];
      const spot = wornAt[i];
      // The weapon icon stays hidden, so no icon floats over the hero.
      if (!item || !spot || this.session.dead) {
        icon.setVisible(false);
        return;
      }
      const def = getItem(item.itemId);
      icon
        .setFrame(itemIcon(def.icon))
        .setPosition(save.x + spot.x, save.y + spot.y)
        .setDepth(save.y + 1)
        .setVisible(true);
    });
  }

  private statusMarkers = new Map<string, Phaser.GameObjects.Text>();

  private updateStatusMarkers(uid: string, x: number, y: number, kinds: string[]): void {
    const glyphs: Record<string, string> = { poison: "☠", burn: "🔥", slow: "❄", stun: "★", elite: "◆" };
    const shown = kinds.filter((kind) => glyphs[kind]);
    const existing = this.statusMarkers.get(uid);
    if (shown.length === 0) {
      existing?.destroy();
      this.statusMarkers.delete(uid);
      return;
    }
    const text = shown.map((kind) => glyphs[kind]).join(" ");
    let marker = existing;
    if (!marker) {
      marker = this.add.text(x, y - 30, text, { fontSize: "12px" }).setOrigin(0.5, 1);
      this.statusMarkers.set(uid, marker);
    }
    marker.setText(text).setPosition(x, y - 30).setDepth(y + 1);
  }

  /**
   * A purse imp is running for the edge with a purse the hero has already earned.
   * The chase lasts three seconds and only a hit restarts it, so the countdown is
   * drawn over its head - without it the imp simply vanished mid-fight.
   */
  private updateFleeMarker(uid: string, x: number, y: number, seconds: number): void {
    const left = Math.max(0, seconds);
    const text = `ESCAPING ${left.toFixed(1)}s`;
    let marker = this.statusMarkers.get(uid);
    if (!marker) {
      marker = this.add.text(x, y - 32, text, {
        fontSize: "11px",
        color: left <= 1 ? "#ff8e7a" : "#ffd76a",
        stroke: "#1a1210",
        strokeThickness: 3,
      }).setOrigin(0.5, 1);
      this.statusMarkers.set(uid, marker);
    }
    marker
      .setText(text)
      .setColor(left <= 1 ? "#ff8e7a" : "#ffd76a")
      .setPosition(x, y - 32)
      .setDepth(y + 1)
      // It shrinks as the last second runs out, so the corner of the eye catches it.
      .setScale(left <= 1 ? 0.94 + Math.sin(this.time.now / 70) * 0.06 : 1);
  }

  /**
   * A monster leaving the world: its body sinks, fades and rolls over instead of blinking
   * out, and a soft puff of dust settles where it stood. Bosses get a bigger, longer version
   * so the fight's last moment reads as one.
   */
  private deathKnell(x: number, y: number, color: number, boss: boolean): void {
    for (const [uid, sprite] of this.monsterSprites) {
      if (!sprite.visible) continue;
      if (Math.abs(sprite.x - x) > 2 || Math.abs(sprite.y - y) > 2) continue;
      this.monsterSprites.delete(uid);
      const outline = this.monsterOutlines.get(uid);
      const shadow = this.monsterShadows.get(uid);
      const glow = this.monsterGlows.get(uid);
      this.monsterOutlines.delete(uid);
      this.monsterShadows.delete(uid);
      this.monsterGlows.delete(uid);
      const fall = boss ? 720 : 420;
      const calm = loadPreferences();
      if (calm.reducedMotion || calm.performanceMode) {
        sprite.destroy();
        outline?.destroy();
        glow?.destroy();
        shadow?.destroy();
      } else {
        this.calmTween({
          targets: sprite,
          alpha: { from: 1, to: 0 },
          scaleY: sprite.scaleY * 0.62,
          y: sprite.y + (boss ? 10 : 6),
          angle: boss ? 0 : Phaser.Math.Between(-16, 16),
          duration: fall,
          ease: "Quad.easeIn",
          onComplete: () => sprite.destroy(),
        });
        for (const part of [outline, glow]) {
          if (!part) continue;
          part.setVisible(false);
          this.calmTween({ targets: part, alpha: 0, duration: fall, onComplete: () => part.destroy() });
        }
        if (shadow) {
          this.calmTween({ targets: shadow, alpha: 0, scaleX: shadow.scaleX * 0.5, duration: fall, onComplete: () => shadow.destroy() });
        }
      }
      break;
    }
    glowBurst(this, x, y, color, boss ? 120 : 64, boss ? 0.5 : 0.3, boss ? 620 : 380);
    if (!loadPreferences().reducedMotion) {
      for (let i = 0; i < (boss ? 12 : 5); i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const reach = 10 + Math.random() * (boss ? 40 : 20);
        const mote = this.add.circle(x, y + 4, boss ? 3 : 2, color, 0.5).setDepth(y + 2);
        this.calmTween({
          targets: mote,
          x: x + Math.cos(angle) * reach,
          y: y + 4 - Math.random() * (boss ? 26 : 14),
          alpha: 0,
          duration: boss ? 620 : 420,
          ease: "Sine.easeOut",
          onComplete: () => mote.destroy(),
        });
      }
    }
  }

  /**
   * A boss crossing into a new phase is the beat the whole fight is built around. The sim
   * already changes its shape and speed; this gives the change a body: a hard shake, a red
   * flash on the floor, a burst of the new colour and one line of text over the boss.
   */
  private checkBossPhase(uid: string, phase: number, x: number, y: number, name: string): void {
    const seen = this.bossPhaseSeen.get(uid);
    if (seen === undefined) {
      this.bossPhaseSeen.set(uid, phase);
      return;
    }
    if (phase <= seen) return;
    this.bossPhaseSeen.set(uid, phase);
    const color = phase >= 2 ? 0xff5a4a : 0xffb347;
    this.floatText(x, y - 34, phase >= 2 ? "FINAL PHASE" : "PHASE TWO", phase >= 2 ? "#ff7a6a" : "#ffd27a", 11);
    this.floatText(x, y - 16, name, "#ffe9c2", 9);
    glowBurst(this, x, y, color, 150, 0.6, 700);
    const wave = this.add.circle(x, y, 18, color, 0.25).setDepth(y + 1).setStrokeStyle(3, color, 0.9);
    this.calmTween({
      targets: wave,
      radius: 140,
      alpha: 0,
      duration: 520,
      ease: "Sine.easeOut",
      onComplete: () => wave.destroy(),
    });
    const preferences = loadPreferences();
    if (preferences.reducedMotion) return;
    this.cameras.main.shake(phase >= 2 ? 320 : 200, phase >= 2 ? 0.009 : 0.005);
    if (!preferences.reduceFlash) this.cameras.main.flash(180, 120, 40, 30);
    this.rumble(2);
  }

  /** Starts a small decorative tween (idle bobs, glows, quest hops). Under Reduce motion it is skipped, so the scene stays calm. */
  private calmTween(config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    const preferences = loadPreferences();
    if (preferences.reducedMotion || preferences.performanceMode) return;
    this.tweens.add(config);
  }

  /**
   * The hero heats up as the hit chain climbs: a gold glow at ten hits, hot orange at
   * fifty. Same numbers the chain already pays out on, so the look always tells the truth.
   */
  private updateComboHeat(): void {
    if (!this.comboGlow) return;
    const combo = this.session.dead ? 0 : this.session.combo;
    const save = this.session.save;
    this.comboGlow.setPosition(save.x, save.y + 10).setDepth(save.y - 2);
    const alpha = comboHeatAlpha(combo);
    if (alpha <= 0) {
      this.comboGlow.setVisible(false);
      return;
    }
    this.comboGlow.setVisible(true).setTint(comboHeatColor(combo));
    // The hotter the chain, the wider the glow and the more its rim shows, so a long
    // combo is visible at a glance instead of only as a slight colour change.
    const heat = Math.min(1, combo / 50);
    this.comboGlow.setScale(1 + heat * 0.35, (0.55 + heat * 0.2) * (1 + heat * 0.1));
    if (heat > 0.15 && !loadPreferences().reducedMotion) {
      rimGlowFx(this, save.x, save.y + 10, comboHeatColor(combo), 16 + heat * 14, 0.22 + heat * 0.3, 340, save.y - 1);
    }
    // It breathes with the chain, faster the hotter it gets, so a long run reads as alive.
    const pulse = loadPreferences().reducedMotion ? 0 : 0.5 + 0.5 * Math.sin(this.session.animationTime * (3 + Math.min(6, combo / 12)));
    this.comboGlow.setAlpha(alpha * (0.85 + pulse * 0.3));
  }

  private updateBuffGlow(active: boolean): void {
    const save = this.session.save;
    this.buffGlow.setPosition(save.x, save.y + 12).setDepth(save.y - 1);
    if (!active) {
      this.buffGlow.setVisible(false);
      return;
    }
    this.buffGlow.setVisible(true);
    if (loadPreferences().reducedMotion) {
      this.buffGlow.setAlpha(0.28);
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.session.animationTime * 4);
    this.buffGlow.setAlpha(0.18 + pulse * 0.2);
  }

  private spawnMonster(monster: MonsterInstance): void {
    const def = MONSTERS[monster.defId];
    if (!def) return;
    const sprite = this.add
      .sprite(monster.x, monster.y, "monsters", monsterFrame(def.sprite, 0))
      .setDepth(monster.y)
      .setOrigin(0.5, 0.6);
    if (def.boss) sprite.setScale(1.55);
    else if (monster.elite) sprite.setScale(1.2);
    // Bosses and elites get a coloured glow behind them so they read as special.
    if (def.boss || monster.elite) {
      const glowColor = def.boss ? 0xffb347 : 0x9b6bff;
      const glow = softGlow(this, monster.x, monster.y, glowColor, def.boss ? 96 : 60, def.boss ? 0.35 : 0.25, monster.y - 2);
      this.monsterGlows.set(monster.uid, glow);
      this.calmTween({
        targets: glow,
        alpha: { from: def.boss ? 0.35 : 0.25, to: def.boss ? 0.12 : 0.08 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
    this.monsterShadows.set(
      monster.uid,
      this.add
        .ellipse(monster.x, monster.y + 10, 18, 6, 0x000000, 0.3)
        .setDepth(monster.y - 1),
    );
    // Dark outline behind the sprite so monsters stand out from the ground.
    const outline = this.add
      .sprite(monster.x, monster.y, "monsters", monsterFrame(def.sprite, 0))
      .setOrigin(0.5, 0.6)
      .setTint(0x05060a)
      .setAlpha(0.85)
      .setScale(sprite.scaleX * 1.12, sprite.scaleY * 1.12)
      .setDepth(monster.y - 0.5);
    this.monsterOutlines.set(monster.uid, outline);
    this.monsterSprites.set(monster.uid, sprite);
  }

  private spawnPet(uid: string, kind: "skeleton" | "wolf" | "familiar"): void {
    if (this.petSprites.has(uid)) return;
    const sprite = kind === "skeleton" ? "skeleton" : kind === "wolf" ? "wolf" : "familiar";
    const image = this.add.sprite(0, 0, "monsters", monsterFrame(sprite, 0)).setDepth(500).setScale(0.9);
    this.petSprites.set(uid, image);
  }

  private cast(id: string): void {
    if (this.session.dead || this.ui.modalOpen) return;
    const abilities = [this.session.classInfo.basic, ...this.session.classInfo.abilities];
    const ability = abilities.find((entry) => entry.id === id);
    if (!ability) return;
    // The basic attack is a three-swing chain - left, then right, then a wider finisher -
    // so a held attack reads as a combo instead of the same arc on repeat.
    const swing = id === "basic" ? this.swingIndex : 0;
    if (this.session.castAbility(id, this.aim)) {
      if (id === "basic") {
        this.swingIndex = (this.swingIndex + 1) % 3;
        this.lastSwingAt = this.time.now;
      }
      this.ui.barPunch(id);
      const events = this.session.drainEvents();
      this.handleSimEvents(events, swing);
    }
  }

  private castSlot(index: number): void {
    const ability = this.session.classInfo.abilities[index];
    if (!ability) return;
    // A press that lands during a cooldown is remembered for a moment and fires the
    // instant the skill comes back, instead of being swallowed silently.
    if (this.session.abilityCooldown(ability.id) > 0) {
      this.bufferedCast = { id: ability.id, until: this.time.now + CAST_BUFFER_MS };
      return;
    }
    this.cast(ability.id);
  }

  /**
   * Pick the monster closest to where the hero is already facing, but never one
   * far off to the side. The aim snaps only when no stick, touch or pointer input
   * is steering it, so manual aim always wins.
   */
  private assistedAim(base: { x: number; y: number }): { x: number; y: number } {
    const save = this.session.save;
    const dirX = base.x - save.x;
    const dirY = base.y - save.y;
    const length = Math.hypot(dirX, dirY) || 1;
    const aimX = dirX / length;
    const aimY = dirY / length;
    const range = this.session.classInfo.basic.range + 60;
    let best: MonsterInstance | null = null;
    let bestScore = Infinity;
    for (const monster of this.session.monsters) {
      if (monster.state === "dead") continue;
      const dx = monster.x - save.x;
      const dy = monster.y - save.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1 || distance > range) continue;
      const dot = Math.max(-1, Math.min(1, (dx * aimX + dy * aimY) / distance));
      const angle = Math.acos(dot);
      if (angle > 0.95) continue;
      const score = angle * 200 + distance;
      if (score < bestScore) {
        bestScore = score;
        best = monster;
      }
    }
    return best ? { x: best.x, y: best.y } : base;
  }

  private syncKeybinds(force = false): void {
    syncKeybinds(this, force);
  }

  private isDown(action: KeybindAction): boolean {
    return isDown(this, action);
  }

  private justDown(action: KeybindAction): boolean {
    return justDown(this, action);
  }

  private readGamepad(): GamepadState {
    return readGamepad(this);
  }

  private onTouchAction(action: string): void {
    if (this.ui.modalOpen || this.session.dead) return;
    if (action === "attack") {
      this.cast("basic");
    } else if (action === "dodge") {
      const move = this.ui.touchVector;
      this.session.dodge(move.x, move.y);
      this.handleSimEvents(this.session.drainEvents());
    } else if (action === "interact") {
      this.interact();
    } else if (action === "quick1" || action === "quick2") {
      this.usePotion(action === "quick1" ? 0 : 1);
    }
  }

  private usePotion(index: number): void {
    this.ui.useQuickSlotOrBest(index);
    this.handleSimEvents(this.session.drainEvents());
    this.ui.requestSave();
  }

  private interact(): void {
    const target = this.session.interact();
    const interactEvents = this.session.drainEvents();
    this.handleSimEvents(interactEvents);
    if (!target && this.session.save.companion && !this.session.save.companion.hatched) {
      this.session.hatchCompanion();
      this.handleSimEvents(this.session.drainEvents());
      this.ui.requestSave();
      return;
    }
    if (target?.kind === "chest") {
      this.removeChest(target.id);
      this.ui.requestSave();
    }
    if (target?.kind === "gather") {
      if (this.session.isGathered(target.id)) {
        this.gatherSprites.get(target.id)?.destroy();
        this.gatherSprites.delete(target.id);
      }
      this.ui.requestSave();
    }
  }

  /**
   * Depth behind the tiles: a colour wash over the whole map plus slow clouds that
   * drift at a different speed to the camera. The ground layer covers every tile,
   * so the layers sit *over* the ground (-10) yet under decor (-5) and the torch
   * glows (-6), which reads as air between the floor and the things standing on it.
   */
  private createBackdrop(): void {
    const zone = this.session.zone;
    const width = zone.width * zone.tileWidth;
    const height = zone.height * zone.tileHeight;
    const preferences = loadPreferences();
    // High contrast mode trades atmosphere for clarity, so the wash is left out.
    if (!preferences.highContrast) {
      const palette: Record<string, { top: number; bottom: number; cloud: number }> = {
        village: { top: 0x2b2a1c, bottom: 0x14120c, cloud: 0x2a2418 },
        forest: { top: 0x16281a, bottom: 0x0a120c, cloud: 0x10200f },
        marsh: { top: 0x1a2418, bottom: 0x0c120b, cloud: 0x16220f },
        dungeon: { top: 0x1a1424, bottom: 0x0a0710, cloud: 0x201630 },
        frost: { top: 0x24384e, bottom: 0x0e1a26, cloud: 0x2a4058 },
        throne: { top: 0x2a1614, bottom: 0x120809, cloud: 0x361a16 },
      };
      const tone = palette[zone.ambience] ?? palette.village;
      const wash = this.add.graphics().setDepth(-9.5);
      wash.fillGradientStyle(tone.top, tone.top, tone.bottom, tone.bottom, 0.32, 0.32, 0.1, 0.1);
      wash.fillRect(0, 0, width, height);
      this.backdropPieces.push(wash);

      // Slow cloud shadows: their scroll factor is under 1, so they slide past the
      // hero instead of travelling with him. That is what makes the map feel deep.
      const clouds = preferences.performanceMode ? 3 : 6;
      for (let i = 0; i < clouds; i += 1) {
        const rx = 90 + Math.random() * 140;
        const ry = 40 + Math.random() * 60;
        const cloud = this.add
          .ellipse(Math.random() * width, Math.random() * height, rx * 2, ry * 2, tone.cloud, 0.16)
          .setScrollFactor(0.86)
          .setDepth(-9);
        this.backdropPieces.push(cloud);
        this.calmTween({
          targets: cloud,
          x: cloud.x + (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 160),
          y: cloud.y + (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 70),
          alpha: { from: 0.16, to: 0.09 },
          duration: 9000 + Math.random() * 9000,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
    }

    // Ground mist: a soft band of light drifting near the floor, one per zone tone.
    const mistColors: Record<string, number> = {
      village: 0xffe6a8,
      forest: 0xa8e8a0,
      marsh: 0x9fe8b0,
      dungeon: 0xc9b8e8,
      frost: 0xd8f0ff,
      throne: 0xffb070,
    };
    const mist = mistColors[zone.ambience] ?? mistColors.village;
    const bandCount = preferences.performanceMode ? 2 : 4;
    for (let i = 0; i < bandCount; i += 1) {
      const band = this.add
        .ellipse(
          Math.random() * width,
          Math.random() * height,
          260 + Math.random() * 220,
          70 + Math.random() * 50,
          mist,
          preferences.reducedMotion ? 0.05 : 0.07,
        )
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-8);
      this.backdropPieces.push(band);
      this.calmTween({
        targets: band,
        x: band.x + (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 120),
        alpha: { from: 0.07, to: 0.03 },
        duration: 7000 + Math.random() * 6000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  private createAmbience(): void {
    const preferences = loadPreferences();
    if (preferences.reducedMotion) return;
    const ambience = this.session.zone.ambience;
    const config = {
      village: { color: 0xe8d8a0, count: 5, radius: 1.2, drift: 10, alpha: 0.1 },
      forest: { color: 0xa8e8a0, count: 8, radius: 1.4, drift: 14, alpha: 0.11 },
      marsh: { color: 0x9fe8a0, count: 10, radius: 1.8, drift: 8, alpha: 0.09 },
      dungeon: { color: 0xc9b8e8, count: 7, radius: 1.2, drift: 6, alpha: 0.08 },
      frost: { color: 0xd8f0ff, count: 12, radius: 1.5, drift: 18, alpha: 0.14 },
      throne: { color: 0xffb070, count: 9, radius: 1.4, drift: 12, alpha: 0.12 },
    }[ambience];
    const zone = this.session.zone;
    const count = preferences.performanceMode ? Math.max(2, Math.ceil(config.count * 0.35)) : config.count;
    for (let i = 0; i < count; i += 1) {
      const x = Math.random() * zone.width * zone.tileWidth;
      const y = Math.random() * zone.height * zone.tileHeight;
      const dot = this.add.circle(x, y, config.radius + Math.random(), config.color, config.alpha).setDepth(-2);
      this.ambientDots.push(dot);
      this.tweens.add({
        targets: dot,
        y: y - config.drift - Math.random() * 12,
        alpha: { from: config.alpha, to: 0.02 },
        duration: 2200 + Math.random() * 2600,
        repeat: -1,
        yoyo: true,
        ease: "Sine.easeInOut",
        delay: Math.random() * 1800,
      });
    }
  }

  /**
   * Weather you can see, not just read on the HUD tag: rain streaks, storm rain and
   * lightning, drifting snow, flakes of ash, and gusts for high wind. The specks sit
   * in a strip around the camera which follows the hero, so the sky is always full
   * however far the hero walks, without spawning anything across the whole map.
   */
  private createWeather(): void {
    const preferences = loadPreferences();
    const weather = this.session.weather;
    this.weatherKind = weather.kind;
    const shapes: Record<string, { count: number; color: number; alpha: number; fall: [number, number]; sway: number; long: number }> = {
      clear: { count: 0, color: 0xffffff, alpha: 0, fall: [0, 0], sway: 0, long: 0 },
      rain: { count: 90, color: 0x9ec8f0, alpha: 0.35, fall: [420, 760], sway: 60, long: 10 },
      storm: { count: 140, color: 0xc0d8ff, alpha: 0.42, fall: [560, 900], sway: 110, long: 14 },
      fog: { count: 0, color: 0xffffff, alpha: 0, fall: [0, 0], sway: 0, long: 0 },
      snow: { count: 70, color: 0xffffff, alpha: 0.55, fall: [70, 160], sway: 26, long: 0 },
      ash: { count: 46, color: 0xffbe95, alpha: 0.4, fall: [40, 110], sway: 34, long: 0 },
      wind: { count: 30, color: 0xa8e8c8, alpha: 0.16, fall: [20, 60], sway: 120, long: 8 },
    };
    const shape = shapes[weather.kind] ?? shapes.clear;
    if (preferences.reducedMotion || shape.count === 0) return;
    const count = preferences.performanceMode ? Math.ceil(shape.count * 0.4) : shape.count;
    for (let i = 0; i < count; i += 1) {
      const speck =
        shape.long > 0
          ? this.add
              .rectangle(Math.random() * this.scale.width, Math.random() * this.scale.height, 1, shape.long, shape.color, shape.alpha)
              .setScrollFactor(0)
              .setDepth(9600)
              .setAngle(18)
          : this.add
              .rectangle(Math.random() * this.scale.width, Math.random() * this.scale.height, 2, 2, shape.color, shape.alpha)
              .setScrollFactor(0)
              .setDepth(9600);
      this.weatherSpecks.push(speck);
      // Each speck falls at its own pace, so the curtain never reads as one moving sheet.
      // The tween names its own start and end, because a repeating tween otherwise
      // replays from the speck's first position and only ever rains in one column.
      this.tweens.add({
        targets: speck,
        y: { from: -24, to: this.scale.height + 24 },
        duration: shape.fall[0] + Math.random() * (shape.fall[1] - shape.fall[0]),
        repeat: -1,
        delay: Math.random() * 1200,
        ease: "Linear",
      });
      if (shape.sway > 0) {
        this.tweens.add({
          targets: speck,
          x: speck.x + (Math.random() - 0.5) * shape.sway * 2,
          duration: 2400 + Math.random() * 1800,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
    }
    // A storm is the one sky that hits back visually: a flash of light across the map.
    if (weather.kind === "storm") {
      this.stormTimer = this.time.addEvent({
        delay: 4200 + Math.random() * 3000,
        loop: true,
        callback: () => {
          if (loadPreferences().reducedMotion) return;
          const flash = this.add
            .rectangle(0, 0, this.scale.width, this.scale.height, 0xd8e8ff, 0.16)
            .setOrigin(0, 0)
            .setScrollFactor(0)
            .setDepth(9590);
          this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
        },
      });
    }
  }

  /**
   * Night is a blue veil and dusk and dawn warm it, so a zone looks different at
   * eight in the evening than at noon without repainting any art. Fog, storm and ash
   * lay their own wash on top, so thick weather reads as thick weather.
   */
  private createDaylight(): void {
    if (loadPreferences().highContrast) return;
    this.weatherVeil = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0xc6ccd6, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(8980);
    this.daylightShade = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x081226, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(8990);
    const onResize = () => {
      this.daylightShade?.setSize(this.scale.width, this.scale.height);
      this.weatherVeil?.setSize(this.scale.width, this.scale.height);
    };
    this.scale.on("resize", onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", onResize));
  }

  /** How strong the night veil is and which colour it takes, from the clock and the sky. */
  private syncDaylight(): void {
    const phase = this.session.dayPhase.key;
    const sky = this.session.weather.kind;
    const key = `${phase}:${sky}`;
    if (key === this.daylightKey) return;
    this.daylightKey = key;
    if (!this.daylightShade || !this.weatherVeil) return;
    const palette: Record<string, [number, number]> = {
      dawn: [0x2a1a2e, 0.18],
      day: [0x000000, 0],
      dusk: [0x30161e, 0.24],
      night: [0x081226, 0.44],
    };
    const [color, alpha] = palette[phase] ?? palette.day;
    this.daylightShade.setFillStyle(color, alpha);
    const wash: Record<string, number> = { clear: 0, rain: 0.05, storm: 0.09, fog: 0.14, snow: 0.05, ash: 0.06, wind: 0 };
    const washColor: Record<string, number> = {
      clear: 0xc6ccd6,
      rain: 0x9ec8f0,
      storm: 0x262038,
      fog: 0xc6ccd6,
      snow: 0xd8f0ff,
      ash: 0xffbe95,
      wind: 0xa8e8c8,
    };
    this.weatherVeil.setFillStyle(washColor[sky] ?? 0xc6ccd6, wash[sky] ?? 0);
  }

  /** Weather is re-rolled a few times a second in the sim, so the sky is rebuilt when it really changes. */
  private syncWeather(): void {
    const kind = this.session.weather.kind;
    if (kind === this.weatherKind) return;
    this.weatherKind = kind;
    this.stormTimer?.remove();
    this.stormTimer = undefined;
    for (const speck of this.weatherSpecks) speck.destroy();
    this.weatherSpecks = [];
    this.createWeather();
  }

  /**
   * A boss that is chasing the hero can wander past the edge of the view, and at
   * that point nothing on screen says where it went. This paints a small arrow at
   * the rim of the view pointing at it, with the boss name under it, so the fight
   * never becomes a hunt for an invisible threat.
   */
  private updateBossMarker(preferences: GamePreferences): void {
    if (!this.session) return;

    const boss = this.session.monsters.find((monster) => {
      if (monster.state !== "chase" && monster.state !== "attack") return false;
      return MONSTERS[monster.defId]?.boss === true;
    });

    if (!boss) {
      this.bossMarker?.setVisible(false);
      return;
    }

    const cam = this.cameras.main;
    const screenX = (boss.x - cam.scrollX) * cam.zoom;
    const screenY = (boss.y - cam.scrollY) * cam.zoom;
    const w = this.scale.width;
    const h = this.scale.height;
    const pad = 46;

    if (screenX > -pad && screenX < w + pad && screenY > -pad && screenY < h + pad) {
      this.bossMarker?.setVisible(false);
      return;
    }

    const marker = this.bossMarker ?? this.createBossMarker();
    const cx = w / 2;
    const cy = h / 2;
    const angle = Math.atan2(screenY - cy, screenX - cx);
    const limitX = cx - pad;
    const limitY = cy - pad;
    const scale = Math.min(
      Math.abs(limitX / Math.cos(angle)) || Number.POSITIVE_INFINITY,
      Math.abs(limitY / Math.sin(angle)) || Number.POSITIVE_INFINITY,
    );
    const edgeX = Phaser.Math.Clamp(cx + Math.cos(angle) * scale, pad, w - pad);
    const edgeY = Phaser.Math.Clamp(cy + Math.sin(angle) * scale, pad, h - pad);

    marker.setVisible(true).setPosition(edgeX, edgeY);
    const arrow = marker.getAt(0) as Phaser.GameObjects.Triangle;
    arrow.setRotation(angle);
    const label = marker.getAt(1) as Phaser.GameObjects.Text;
    const bossName = MONSTERS[boss.defId]?.name ?? "BOSS";
    if (label.text !== bossName) label.setText(bossName);
    if (!preferences.reducedMotion) {
      marker.setScale(1 + Math.sin(this.time.now / 190) * 0.08);
    } else {
      marker.setScale(1);
    }
    const alpha = 0.55 + Math.sin(this.time.now / 220) * 0.15;
    arrow.setAlpha(preferences.reducedMotion ? 0.85 : alpha);
  }

  private createBossMarker(): Phaser.GameObjects.Container {
    const arrow = this.add
      .triangle(0, 0, 0, -15, 13, 11, -13, 11, 0xffb347)
      .setStrokeStyle(2, 0x2a1405, 0.9);
    const label = this.add
      .text(0, 20, "BOSS", {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: "7px",
        color: "#ffd8a0",
        stroke: "#000000",
        strokeThickness: 3,
        align: "center",
      })
      .setOrigin(0.5, 0);
    const marker = this.add
      .container(0, 0, [arrow, label])
      .setScrollFactor(0)
      .setDepth(9550)
      .setVisible(false);
    this.bossMarker = marker;
    return marker;
  }

  /** Names whatever living body the pointer rests on, and explains an elite's rule. */
  private updateInspectCard(): void {
    if (!this.session || !this.pointerMoved || this.ui.modalOpen) {
      this.inspectCard?.hide();
      return;
    }
    const pointer = this.input.activePointer;
    const cam = this.cameras.main;
    const world = cam.getWorldPoint(pointer.x, pointer.y);

    let best: { monster: MonsterInstance; dist: number } | undefined;
    for (const monster of this.session.monsters) {
      if (monster.state === "dead") continue;
      const distance = Math.hypot(monster.x - world.x, monster.y - world.y);
      if (distance > 46) continue;
      if (!best || distance < best.dist) best = { monster, dist: distance };
    }
    if (!best) {
      this.inspectCard?.hide();
      return;
    }

    const def = MONSTERS[best.monster.defId];
    if (!def) {
      this.inspectCard?.hide();
      return;
    }
    if (!this.inspectCard) this.inspectCard = new InspectCard(this);
    this.inspectCard.show({
      name: def.name,
      level: def.level,
      hp: best.monster.hp,
      maxHp: best.monster.maxHp ?? def.maxHp,
      elite: best.monster.elite,
      boss: def.boss,
      enraged: best.monster.enraged,
      weakness: this.session.weaknessFor(def.id),
      x: (best.monster.x - cam.worldView.x) * cam.zoom,
      y: (best.monster.y - cam.worldView.y) * cam.zoom,
    });
  }

  update(time: number, delta: number): void {
    // The engine stops calling update the moment it throws, which leaves the run
    // frozen with no explanation. Contain each frame instead of dying inside one.
    guardFrame(() => this.updateFrame(time, delta));
  }

  private updateFrame(time: number, delta: number): void {
    if (!this.session) return;
    // One index of the live bodies, built once and reused for the whole frame: the sync
    // loop, the corpse sweep and the hit flash all look a monster up by uid, and each
    // of them used to build its own copy.
    this.frameMonsters.clear();
    for (const monster of this.session.monsters) this.frameMonsters.set(monster.uid, monster);
    this.syncWeather();
    this.syncDaylight();
    this.syncGatherSprites();
    this.syncKeybinds();
    const preferences = loadPreferences();
    const pad = this.readGamepad();
    if (pad.menu) {
      this.ui.openMenu();
      return;
    }
    if (this.ui.modalOpen) {
      if (pad.cancel) this.ui.closeMenu();
      this.ui.update(0);
      this.updateBossMarker(preferences);
      this.inspectCard?.hide();
      return;
    }
    this.updateBossMarker(preferences);
    this.updateInspectCard();
    if (!this.pointerMoved) {
      const facing = this.facingVector(this.session.facing);
      this.aim = { x: this.session.save.x + facing.x * 120, y: this.session.save.y + facing.y * 120 };
    } else {
      const pointer = this.input.activePointer;
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.aim = { x: point.x, y: point.y };
    }
    if (pad.aimX !== 0 || pad.aimY !== 0) {
      const len = Math.hypot(pad.aimX, pad.aimY) || 1;
      this.aim = { x: this.session.save.x + (pad.aimX / len) * 160, y: this.session.save.y + (pad.aimY / len) * 160 };
    }
    // Touch aim stick: while dragged, aim where it points; on release, fire that way.
    const touchAim = this.ui.touchAimState;
    if (touchAim.active) {
      const len = Math.hypot(touchAim.x, touchAim.y) || 1;
      this.aim = { x: this.session.save.x + (touchAim.x / len) * 160, y: this.session.save.y + (touchAim.y / len) * 160 };
    }
    const touchFire = this.ui.takeTouchAimFire();
    const steeringAim =
      touchAim.active ||
      touchFire ||
      pad.aimX !== 0 ||
      pad.aimY !== 0 ||
      this.input.activePointer.isDown ||
      time - this.manualAimAt < 800;
    if (preferences.autoAim && !steeringAim) {
      const facing = this.facingVector(this.session.facing);
      const base = { x: this.session.save.x + facing.x * 160, y: this.session.save.y + facing.y * 160 };
      this.aim = this.assistedAim(base);
    }
    if (touchFire) {
      this.cast("basic");
    }
    // A skill pressed a beat early fires the moment its cooldown ends, or is dropped.
    if (this.bufferedCast) {
      if (this.time.now > this.bufferedCast.until) this.bufferedCast = null;
      else if (!this.ui.modalOpen && this.session.abilityCooldown(this.bufferedCast.id) <= 0) {
        const id = this.bufferedCast.id;
        this.bufferedCast = null;
        this.cast(id);
      }
    }

    const touch = this.ui.touchVector;
    const left = this.keys.LEFT.isDown || this.isDown("left") || touch.x < -0.25 || pad.moveX < -0.25;
    const right = this.keys.RIGHT.isDown || this.isDown("right") || touch.x > 0.25 || pad.moveX > 0.25;
    const up = this.keys.UP.isDown || this.isDown("up") || touch.y < -0.25 || pad.moveY < -0.25;
    const down = this.keys.DOWN.isDown || this.isDown("down") || touch.y > 0.25 || pad.moveY > 0.25;
    const moveX = Math.max(-1, Math.min(1, (right ? 1 : 0) - (left ? 1 : 0) + (Math.abs(touch.x) > 0.25 ? touch.x : 0) + (Math.abs(pad.moveX) > 0.25 ? pad.moveX : 0)));
    const moveY = Math.max(-1, Math.min(1, (down ? 1 : 0) - (up ? 1 : 0) + (Math.abs(touch.y) > 0.25 ? touch.y : 0) + (Math.abs(pad.moveY) > 0.25 ? pad.moveY : 0)));
    if (this.justDown("dodge") || pad.dodge) {
      const dodged = this.session.dodge(moveX, moveY);
      // A dodge in the wind-up finishes the cast on the spot: the skill was already
      // paid for, so the beat should not make the player feel late.
      if (dodged && this.pendingDeliver) {
        this.pendingTimer?.remove();
        const run = this.pendingDeliver;
        this.pendingDeliver = null;
        this.pendingTimer = null;
        run();
      }
      // Dodging out of a swing cancels the rest of the chain: the hero rolls away
      // instead of finishing a cut into empty air, and the next swing starts clean.
      if (dodged && this.time.now - this.lastSwingAt <= SWING_CANCEL_MS) {
        this.swingIndex = 0;
        this.swingLockUntil = this.time.now + 160;
        this.floatText(this.session.save.x, this.session.save.y - 26, "CANCEL", "#b6e6ff", 10);
      }
      // While the cancel beat runs, a held attack does not restart the chain early.
      if (this.time.now < this.swingLockUntil && (this.isDown("attack") || pad.attack)) {
        this.handleSimEvents(this.session.drainEvents());
        return;
      }
      this.handleSimEvents(this.session.drainEvents());
    }

    // Hit pause: for a moment after a heavy hit, freeze the simulation so the impact lands.
    // A boss falling makes the opposite request: the world crawls, so the kill is felt.
    this.hitPauseLeft = Math.max(0, this.hitPauseLeft - delta / 1000);
    this.slowmoLeft = Math.max(0, this.slowmoLeft - delta / 1000);
    const slowFactor = this.slowmoLeft > 0 ? BOSS_KILL_SLOWMO_SCALE : 1;
    if (this.hitPauseLeft <= 0) {
      const events = this.session.step(Math.min(delta / 1000, 0.05) * slowFactor, {
        moveX,
        moveY,
        aimX: this.aim.x,
        aimY: this.aim.y,
      });
      this.handleSimEvents(events);
    }

    if (!this.session.dead) {
      if (this.isDown("attack") || pad.attack || (this.input.activePointer.isDown && this.pointerMoved)) this.cast("basic");
      if (Phaser.Input.Keyboard.JustDown(this.keys.ONE)) this.castSlot(0);
      if (Phaser.Input.Keyboard.JustDown(this.keys.TWO)) this.castSlot(1);
      if (Phaser.Input.Keyboard.JustDown(this.keys.THREE)) this.castSlot(2);
      if (Phaser.Input.Keyboard.JustDown(this.keys.FOUR)) this.castSlot(3);
      if (Phaser.Input.Keyboard.JustDown(this.keys.FIVE)) this.castSlot(4);
      // A pad casts with its own five skill buttons, in the same 1-5 order as the bar.
      for (let slot = 0; slot < pad.skills.length; slot += 1) {
        if (pad.skills[slot]) this.castSlot(slot);
      }
      if (this.justDown("interact") || pad.interact) this.interact();
      if (pad.quick1) this.usePotion(0);
      if (pad.quick2) this.usePotion(1);
    }

    if (this.session.zone.id !== this.zoneId) {
      this.scene.restart({ session: this.session, ui: this.ui });
      return;
    }

    this.syncEntities();
    this.renderFloorEffects(time);
    this.renderRangePreview();
    this.ui.update(delta / 1000);
  }

  /**
   * The reach of the skill under the pointer, drawn before it is cast. Holding a skill
   * key shows its ring and line of fire, so range stops being something the player has
   * to learn by missing. Nothing is drawn when no skill key is held.
   */
  private renderRangePreview(): void {
    const g = this.rangeFx;
    if (!g) return;
    g.clear();
    const preferences = loadPreferences();
    if (preferences.reducedMotion || this.session.dead || this.ui.modalOpen) return;
    const held = this.heldSkill();
    if (!held) return;
    const save = this.session.save;
    const angle = Math.atan2(this.aim.y - save.y, this.aim.x - save.x);
    const color = this.hexColor(classTint(this.session.save.classId, "#e8c07d"));
    // A ring of squares, so the preview reads as drawn help and not as part of the world.
    const radius = held.range > 0 ? held.range : 40;
    g.lineStyle(2, color, 0.55);
    g.strokeCircle(save.x, save.y, radius);
    if (held.radius > 0) {
      const distance = Math.min(radius, Math.hypot(this.aim.x - save.x, this.aim.y - save.y));
      const px = save.x + Math.cos(angle) * distance;
      const py = save.y + Math.sin(angle) * distance;
      g.lineStyle(1.5, color, 0.4);
      g.strokeCircle(px, py, held.radius);
      g.fillStyle(color, 0.08);
      g.fillCircle(px, py, held.radius);
    }
    g.lineStyle(1, color, 0.35);
    g.lineBetween(save.x, save.y, save.x + Math.cos(angle) * radius, save.y + Math.sin(angle) * radius);
  }

  /** The skill whose key the player is holding down, or null when none is held. */
  private heldSkill(): { range: number; radius: number } | null {
    const checks = [
      [this.keys.ONE, this.session.classInfo.abilities[0]],
      [this.keys.TWO, this.session.classInfo.abilities[1]],
      [this.keys.THREE, this.session.classInfo.abilities[2]],
      [this.keys.FOUR, this.session.classInfo.abilities[3]],
      [this.keys.FIVE, this.session.classInfo.abilities[4]],
    ] as const;
    for (const [key, ability] of checks) {
      if (!key?.isDown || !ability) continue;
      if (this.session.save.level < ability.unlockLevel) continue;
      const radius = ability.effects.find((effect) => effect.radius)?.radius ?? 0;
      return { range: ability.range > 0 ? ability.range : ability.targeting === "self" ? 72 : 40, radius };
    }
    return null;
  }

  private handleSimEvents(events: SimEvent[], swing = 0): void {
    const preferences = loadPreferences();
    for (const event of events) {
      switch (event.type) {
        case "damage":
          if (preferences.showDamage) {
            // A hit on an element the creature is soft against is the best thing you can do,
            // so it gets its own colour and a small mark instead of looking like any other hit.
            const weak = event.target === "monster" && event.uid ? this.isWeaknessHit(event.uid, event.damageType) : false;
            // The core already worked out how much the creature cut this blow; say it out
            // loud, or a resisted hit just looks like a weak swing for no reason.
            const resisted = event.target === "monster" && event.resisted !== undefined;
            const color = event.target === "player" ? "#ff8f8f" : resisted ? "#93a4bd" : weak ? "#d8ffb0" : event.crit ? "#ffd76a" : DAMAGE_TEXT_COLORS[event.damageType] ?? "#fff0cc";
            const mark = `${event.crit ? "!" : ""}${weak ? " ▾" : ""}`;
            const resistNote = resisted && event.resisted !== undefined ? ` cut ${Math.round((1 - event.resisted) * 100)}%` : "";
            this.floatText(event.x, event.y - 12, `-${Math.round(event.amount)}${mark}${resistNote}`, color, event.crit ? 11 : weak ? 10 : 9);
          }
          if (event.target === "player" && preferences.screenShake && !preferences.reducedMotion) {
            this.cameras.main.shake(90, Math.min(0.004, event.amount / 30_000));
          }
          if (event.target === "player" && !preferences.reducedMotion) {
            this.player.setTint(0xff5555);
            this.time.delayedCall(120, () => this.player.clearTint());
          }
          if (event.source === "hatchling" && event.target === "monster") {
            this.burst(event.x, event.y, 0x8ef0a0, 9, 1.4);
            if (!preferences.reducedMotion) {
              const ring = this.add.circle(event.x, event.y, 6).setStrokeStyle(2, 0x8ef0a0, 0.9).setDepth(event.y + 1);
              ring.setFillStyle(0x000000, 0);
              this.tweens.add({ targets: ring, radius: 34, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
            }
          }
          if (!preferences.reducedMotion && (event.crit || event.target === "player")) {
            this.hitPauseLeft = Math.max(this.hitPauseLeft, event.crit ? HIT_FREEZE_CRIT_SECONDS : HIT_FREEZE_SECONDS);
          }
          // A gamepad says the hit landed in the hand, not just on the screen.
          this.rumble(event.crit ? 1 : 0);
          if (event.target === "monster" && event.amount > 0) {
            this.flinchMonster(event.x, event.y, event.amount, event.crit);
          }
          this.flashMonster(event.x, event.y);
          this.burst(event.x, event.y, Phaser.Display.Color.HexStringToColor(damageColor(event.damageType)).color, 4, 0.6);
          // A crit also lights the floor it lands on and sends a wave out from the body,
          // so the biggest numbers have a shape of their own instead of more sparks.
          if (event.crit && event.target === "monster" && !preferences.reducedMotion) {
            const critColor = Phaser.Display.Color.HexStringToColor(damageColor(event.damageType)).color;
            lightPoolFx(this, event.x, event.y, critColor, 30, 340, 0.3);
            shockwaveFx(this, event.x, event.y, critColor, 34, 320, 0, 2);
            coreFlashFx(this, event.x, event.y - 4, 8, 240, event.y + 8);
          }
          break;
        case "miss":
          // A swing that hit nothing still gets a sound and a mark in the air, so the
          // key always answers - silence is what makes a miss feel broken.
          this.ui.playMiss();
          whiffFx(this, event.x, event.y, event.angle, this.hexColor(classTint(this.session.save.classId, "#ffe6a0")));
          break;
        case "reaction":
          // A reaction is its own moment: its colour, its rings, its word above the
          // monster and a sound that only a reaction makes.
          this.floatText(event.x, event.y - 26, `${event.icon} ${event.name}`, "#ffe9a0", 11);
          reactionFx(this, event.x, event.y, reactionColor(event.id));
          this.ui.playReaction();
          break;
        case "chain":
          // The reaction carrying into another body: a smaller echo of the same moment,
          // so a crowd pays off visibly instead of silently losing health.
          this.floatText(event.x, event.y - 22, `${event.name} +${Math.round(event.amount)}`, "#ffd9a0", 9);
          this.burst(event.x, event.y, 0xffd9a0, 4, 0.45);
          break;
        case "multi-kill":
          // Bodies dropping inside one window are counted as a burst, so a good chain gets a
          // shout instead of passing silently between two normal kills.
          this.floatText(event.x, event.y - 34, event.label.toUpperCase(), "#ffd76a", 11 + event.count * 2);
          this.burst(event.x, event.y, 0xffd76a, 5 + event.count * 2, 0.9);
          if (event.count >= 3) {
            this.rumble(1);
            this.ui.playSlam();
          }
          break;
        case "poise-break":
          // The guard came off: the body staggers for a moment, and the window is shown.
          this.floatText(event.x, event.y - 30, "STAGGER", "#a8d4ff", 11);
          this.burst(event.x, event.y, 0x9ecbff, 6, 0.7);
          this.ui.playSlam();
          this.rumble(1);
          break;
        case "wall-slam":
          // A body driven into stone: dust, a thud and the extra number that explains it.
          this.floatText(event.x, event.y - 18, `WALL +${Math.round(event.amount)}`, "#e8d0a0", 10);
          this.burst(event.x, event.y, 0x8a7a5c, 7, 0.8);
          this.ui.playSlam();
          this.rumble(1);
          break;
        case "enrage":
          // Wounded past caution: the body glows hot and the hero is told why the fight
          // just got faster, instead of it looking like a bug in the attack timing.
          this.floatText(event.x, event.y - 30, `${event.name.toUpperCase()} ENRAGED`, "#ff9a5c", 10);
          this.burst(event.x, event.y, 0xff7a3c, 8, 0.8);
          break;
        case "heal":
          if (preferences.showDamage) this.floatText(event.x, event.y - 12, `+${Math.round(event.amount)}`, "#8ef0a0", 9);
          this.healSparkle(event.x, event.y);
          break;
        case "dodge":
          this.floatText(event.x, event.y - 18, "DODGE", "#9ecbff", 8);
          this.burst(event.x, event.y, 0x7fd4ff);
          break;
        case "perfectDodge":
          // The reward for dodging at the last moment gets its own word, its own colour and
          // its own sound, so the timing lesson is felt instead of only counted.
          this.floatText(event.x, event.y - 26, "PERFECT", "#9fe4ff", 12);
          perfectDodgeFx(this, event.x, event.y, this.hexColor(classTint(this.session.save.classId, "#9fe4ff")));
          this.ui.playPerfect();
          break;
        case "immune":
          this.floatText(event.x, event.y - 18, "IMMUNE", "#9ecbff", 8);
          break;
        case "death":
          if (event.who === "monster") {
            this.burst(event.x, event.y, 0xb24a4a);
            if (event.boss) this.deathKnell(event.x, event.y, 0xffc46a, true);
            else this.deathKnell(event.x, event.y, 0xd08a8a, false);
          }
          // A boss kill is the one moment the whole run was for: crawl, rumble, breathe.
          if (event.who === "monster" && event.boss) {
            if (!preferences.reducedMotion) this.slowmoLeft = BOSS_KILL_SLOWMO_SECONDS;
            this.rumble(2);
          }
          break;
        case "cast":
          this.playCastVfx(event, preferences, swing);
          break;
        case "levelup":
          this.floatText(this.session.save.x, this.session.save.y - 24, "LEVEL UP", "#ffe27a", 12);
          this.burst(this.session.save.x, this.session.save.y, 0xe8c05a);
          break;
        case "respawn":
          if (!preferences.reducedMotion && !preferences.reduceFlash) this.cameras.main.flash(260, 232, 192, 90);
          break;
        case "zone":
          this.cameras.main.fadeOut(160, 10, 8, 14);
          break;
        case "passage":
          if (event.zone === this.session.zone.id && this.decorLayer) {
            for (let y = event.y; y < event.y + event.height; y += 1) {
              for (let x = event.x; x < event.x + event.width; x += 1) {
                this.decorLayer.removeTileAt(x, y);
                this.tallTileSprites.get(`${x},${y}`)?.destroy();
                this.tallTileSprites.delete(`${x},${y}`);
              }
            }
            if (event.portal && !this.session.zone.portals.some((portal) => portal.id === event.portal!.id)) {
              this.session.zone.portals.push(event.portal);
            }
            if (event.portal) this.createPortal(event.portal);
          }
          break;
        case "secret-room": {
          // The wall comes down and the hidden room behind it is shown, not just logged.
          const key = `${event.zone}:${Math.round(event.x)}:${Math.round(event.y)}`;
          if (this.secretRoomKey === key) break;
          this.secretRoomKey = key;
          const tx = Math.floor(event.x / this.session.zone.tileWidth);
          const ty = Math.floor(event.y / this.session.zone.tileHeight);
          if (this.decorLayer) this.decorLayer.removeTileAt(tx, ty);
          this.tallTileSprites.get(`${tx},${ty}`)?.destroy();
          this.tallTileSprites.delete(`${tx},${ty}`);
          this.floatText(event.x, event.y - 26, "SECRET ROOM", "#ffd76a", 12);
          this.burst(event.x, event.y, 0xd8c08a, 12, 1.1);
          this.rumble(2);
          this.ui.playSlam();
          break;
        }
        case "zone-event":
          // Something the hero did not start: a cart to chase, or a fight that starts on them.
          if (event.kind === "ambush") {
            this.floatText(event.x, event.y - 30, "AMBUSH!", "#ff8e7a", 13);
            this.rumble(2);
          } else {
            this.floatText(event.x, event.y - 30, "SUPPLY CART", "#ffd76a", 11);
          }
          this.burst(event.x, event.y, event.kind === "ambush" ? 0xff8e7a : 0xffd76a, 8, 0.9);
          break;
        default:
          break;
      }
    }
    this.ui.handleEvents(events);
  }

  private removeChest(id: string): void {
    const sprite = this.chestSprites.get(id);
    if (sprite) {
      this.burst(sprite.x, sprite.y, 0xffd76a);
      sprite.destroy();
      this.chestSprites.delete(id);
    }
    this.chestLabels.get(id)?.destroy();
    this.chestLabels.delete(id);
  }

  private syncEntities(): void {
    this.syncChests();
    this.updateNpcQuestMarks();
    const session = this.session;
    const save = session.save;
    const playerFrame = session.moving ? Math.floor(session.animationTime * 9) % 4 : 0;
    // The simulation never sees this; only the picture moves. An idle breath, plus a
    // small hop on each step, so a hero standing still is not a frozen sticker.
    const motion = loadPreferences().reducedMotion;
    const bob = session.dead || motion ? 0 : session.moving
      ? -Math.abs(Math.sin(session.animationTime * 9)) * 1.6
      : Math.sin(session.animationTime * 2.2) * 0.9;
    this.player.setPosition(save.x, save.y + bob);
    this.player.setFrame(charFrame(session.classInfo.sprite, session.facing, playerFrame));
    this.player.setDepth(save.y);
    this.player.setAlpha(session.dead ? 0.25 : 1);
    if (this.classAura) {
      const auraPulse = motion ? 0 : 0.5 + 0.5 * Math.sin(session.animationTime * 2.4);
      this.classAura
        .setPosition(save.x, save.y + 12)
        .setDepth(save.y - 3)
        .setVisible(!session.dead)
        .setAlpha(0.16 + auraPulse * 0.1)
        .setScale(0.9 + auraPulse * 0.08, 0.34 + auraPulse * 0.04);
    }
    this.updateGearIcon();
    this.playerShadow.setPosition(save.x, save.y + 12).setDepth(save.y - 1).setAlpha(session.dead ? 0.12 : 0.32);
    this.updateBuffGlow(session.buffs.length > 0 && !session.dead);
    this.updateComboHeat();

    const activeMonsters = this.frameActive;
    const byUid = this.frameMonsters;
    activeMonsters.clear();
    const kinds = this.frameKinds;
    for (const monster of session.monsters) {
      let sprite = this.monsterSprites.get(monster.uid);
      if (!sprite) {
        this.spawnMonster(monster);
        sprite = this.monsterSprites.get(monster.uid);
      }
      if (!sprite) continue;
      const def = MONSTERS[monster.defId];
      const dead = monster.state === "dead";
      sprite.setVisible(!dead);
      this.monsterShadows.get(monster.uid)?.setVisible(!dead);
      this.monsterGlows.get(monster.uid)?.setVisible(!dead);
      if (dead) {
        this.updateStatusMarkers(monster.uid, monster.x, monster.y, []);
        this.flinches.delete(monster.uid);
        continue;
      }
      activeMonsters.add(monster.uid);
      // A body still riding out a hit is drawn at the shove, while the simulation keeps
      // the real position: the picture flinches, the fight stays fair.
      const shove = this.flinchOf(monster.uid);
      const drawX = monster.x + shove.x;
      const drawY = monster.y + shove.y;
      sprite.setPosition(drawX, drawY);
      sprite.setDepth(monster.y);
      this.monsterShadows.get(monster.uid)?.setPosition(monster.x, monster.y + 10).setDepth(monster.y - 1);
      this.monsterGlows.get(monster.uid)?.setPosition(drawX, drawY).setDepth(monster.y - 2);
      this.monsterOutlines.get(monster.uid)?.setPosition(drawX, drawY).setDepth(monster.y - 0.5).setFrame(monsterFrame(def?.sprite ?? "slime", Math.floor(this.time.now / 180) + (def?.boss ? 0 : 1))).setFlipX(monster.facing < 0);
      sprite.setFrame(monsterFrame(def?.sprite ?? "slime", Math.floor(this.time.now / 180) + (def?.boss ? 0 : 1)));
      sprite.setFlipX(monster.facing < 0);
      if (monster.statuses.some((status) => status.kind === "poison")) sprite.setTint(0x9fe8a0);
      else if (monster.statuses.some((status) => status.kind === "burn")) sprite.setTint(0xffb070);
      else if (monster.statuses.some((status) => status.kind === "slow")) sprite.setTint(0x9ecbff);
      else if (monster.statuses.some((status) => status.kind === "stun")) sprite.setTint(0xaaaaaa);
      else if (monster.elite === "swift") sprite.setTint(0xffe27a);
      else if (monster.elite === "armored") sprite.setTint(0x9ecbff);
      else if (monster.elite === "venomous") sprite.setTint(0x9fe8a0);
      else if (monster.elite === "volatile") sprite.setTint(0xff9a6a);
      else if (def?.id && MONSTER_TINTS[def.id] !== undefined) sprite.setTint(MONSTER_TINTS[def.id]);
      else sprite.clearTint();
      if (monster.state === "flee" && monster.fleeTimer !== undefined) {
        this.updateFleeMarker(monster.uid, drawX, drawY, monster.fleeTimer);
      } else {
        kinds.length = 0;
        for (const status of monster.statuses) kinds.push(status.kind);
        if (monster.elite) kinds.push("elite");
        this.updateStatusMarkers(monster.uid, monster.x, monster.y, kinds);
      }
      if (def?.boss) this.checkBossPhase(monster.uid, monster.phase ?? 0, monster.x, monster.y, def.name);
    }
    for (const [uid, sprite] of this.monsterSprites) {
      const monster = byUid.get(uid);
      const dead = !activeMonsters.has(uid) && (!monster || monster.state === "dead");
      // A body that fell is already fading on its own tween, so it is left to finish
      // rather than hidden a frame after its death effect began.
      if (dead && !sprite.getData("falling")) {
        if (sprite.alpha <= 0.02 || !sprite.visible) {
          sprite.setVisible(false);
        } else {
          sprite.setVisible(true);
          sprite.setData("falling", true);
        }
        this.updateStatusMarkers(uid, 0, 0, []);
      }
      // A body the simulation has let go of - and whose fall is over - is freed here. A kill the
      // death knell could not match, because the body was flinching when the blow landed, would
      // otherwise keep its sprite and five bookkeeping entries for the rest of the zone visit.
      if (
        shouldForgetMonster({
          present: monster !== undefined,
          active: sprite.active,
          falling: sprite.getData("falling") === true,
          alpha: sprite.alpha,
        })
      ) {
        sprite.destroy();
        this.monsterSprites.delete(uid);
        this.monsterOutlines.get(uid)?.destroy();
        this.monsterShadows.get(uid)?.destroy();
        this.monsterGlows.get(uid)?.destroy();
        this.monsterOutlines.delete(uid);
        this.monsterShadows.delete(uid);
        this.monsterGlows.delete(uid);
        this.flinches.delete(uid);
        this.bossPhaseSeen.delete(uid);
        this.updateStatusMarkers(uid, 0, 0, []);
      }
      this.monsterOutlines.get(uid)?.setVisible(!dead);
      this.monsterShadows.get(uid)?.setVisible(!dead);
      this.monsterGlows.get(uid)?.setVisible(!dead);
    }

    const activePets = new Set<string>();
    for (const pet of session.pets) {
      activePets.add(pet.uid);
      this.spawnPet(pet.uid, pet.kind);
      const sprite = this.petSprites.get(pet.uid);
      if (!sprite) continue;
      sprite.setPosition(pet.x, pet.y);
      sprite.setDepth(pet.y);
      sprite.setFrame(monsterFrame(pet.kind === "skeleton" ? "skeleton" : pet.kind === "wolf" ? "wolf" : "familiar", Math.floor(this.time.now / 160)));
    }
    for (const [uid, sprite] of this.petSprites) {
      if (!activePets.has(uid)) {
        sprite.destroy();
        this.petSprites.delete(uid);
      }
    }

    // The saved egg companion follows the player: a drawn egg, then a hatchling once hatched.
    const companion = this.session.save.companion;
    if (companion && !this.eggFollower) {
      this.eggFollower = this.add.container(0, 0).setDepth(500);
      const shell = this.add.ellipse(0, 0, 18, 23, 0xf5e6b8, 1).setStrokeStyle(2, 0x8a6a2a);
      const spotA = this.add.ellipse(-3, -4, 4, 4, 0xc9a86a, 0.9);
      const spotB = this.add.ellipse(4, 3, 3, 3, 0xc9a86a, 0.9);
      this.eggFollower.add([shell, spotA, spotB]);
      this.eggFollower.setData("kind", "egg");
    }
    if (!companion && this.eggFollower) {
      this.eggFollower.destroy();
      this.eggFollower = undefined;
    }
    if (companion && this.eggFollower) {
      const bob = Math.sin(this.time.now / 300) * 2;
      if (companion.hatched && this.eggFollower.getData("kind") === "egg") {
        // Swap the egg for a small hatchling.
        this.eggFollower.removeAll(true);
        const species = PET_SPECIES.find((s) => s.id === companion.species) ?? PET_SPECIES[0];
        const body = this.add.ellipse(0, 0, 14, 12, species.color, 1).setStrokeStyle(1, 0x000000);
        const eyeL = this.add.circle(-3, -2, 1.4, 0x1a1a1a);
        const eyeR = this.add.circle(3, -2, 1.4, 0x1a1a1a);
        const label = this.add.text(0, -14, species.name, { fontSize: "13px", color: "#ffffff", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5, 1);
        this.eggFollower.add([body, eyeL, eyeR, label]);
        this.eggFollower.setData("kind", "hatchling");
      }
      this.eggFollower.setPosition(save.x - 22, save.y + 4 + bob).setDepth(save.y);
    }

    const activeLoot = new Set<string>();
    for (const drop of session.loot) {
      activeLoot.add(drop.uid);
      // Gear the floor never reclaims should not look temporary: no fade, no dimming.
      const permanent = session.lootKeepsForever(drop);
      let entry = this.lootSprites.get(drop.uid);
      if (!entry) {
        const def = getItem(drop.itemId);
        const rarityColor = Phaser.Display.Color.HexStringToColor(RARITY_COLORS[def.rarity as Rarity]).color;
        // A drop carrying an affix the hero wished for burns gold instead of sitting
        // quietly in its rarity colour, so the wish list is answered on the floor.
        const wanted = session.isWanted(drop.instance);
        const glow = this.add.circle(drop.x, drop.y + 3, wanted ? 10 : 8, wanted ? 0xffd76a : rarityColor, wanted ? 0.16 : 0.1).setDepth(drop.y - 1);
        const icon = this.add.sprite(drop.x, drop.y, "items", itemIcon(def.icon)).setDepth(drop.y);
        // Rare and better gear throws a coloured shaft of light, so a good drop is
        // spotted from the other side of a room instead of walked over by accident.
        let beam: Phaser.GameObjects.Rectangle | undefined;
        if (def.rarity === "rare" || def.rarity === "epic" || def.rarity === "legendary") {
          const tall = def.rarity === "legendary" ? 58 : def.rarity === "epic" ? 42 : 28;
          beam = this.add.rectangle(drop.x, drop.y - tall / 2 + 4, 3, tall, rarityColor, 0.5)
            .setDepth(drop.y - 2)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.calmTween({ targets: beam, alpha: { from: 0.5, to: 0.18 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
          this.calmTween({ targets: glow, scaleX: 1.35, scaleY: 1.35, duration: 900, yoyo: true, repeat: -1 });
        }
        this.calmTween({ targets: icon, y: drop.y - 3, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        this.calmTween({ targets: glow, alpha: { from: 0.1, to: 0.32 }, duration: 700, yoyo: true, repeat: -1 });
        // A wished-for drop draws its own tall gold shaft and a slow halo around it.
        if (wanted && drop.instance) {
          const shaft = this.add.rectangle(drop.x, drop.y - 24, 4, 48, 0xffd76a, 0.55)
            .setDepth(drop.y - 2)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.calmTween({ targets: shaft, alpha: { from: 0.55, to: 0.2 }, duration: 800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
          entry = { icon, glow, beam: shaft };
          this.lootSprites.set(drop.uid, entry);
          continue;
        }
        entry = { icon, glow, beam };
        this.lootSprites.set(drop.uid, entry);
      }
      // A drop on its last few seconds dims and shrinks so the warning is visible, not just
      // written in the log. Permanent drops keep full brightness the whole time.
      if (permanent) {
        if (entry.icon.alpha < 1) entry.icon.setAlpha(1);
        if (entry.icon.scaleX < 1) entry.icon.setScale(1);
      } else if (drop.ttl <= LOOT_WARN_SECONDS) {
        const fade = Math.max(0.25, drop.ttl / LOOT_WARN_SECONDS);
        entry.icon.setAlpha(fade).setScale(0.8 + fade * 0.2);
      }
    }
    for (const [uid, entry] of this.lootSprites) {
      if (!activeLoot.has(uid)) {
        entry.icon.destroy();
        entry.glow.destroy();
        entry.beam?.destroy();
        this.lootSprites.delete(uid);
      }
    }
  }

  private renderFloorEffects(time: number): void {
    renderFloorEffectsFx(this, time);
  }

  /** Short body motion on cast: a lunge for melee classes, a raised-arm pulse for casters. */
  private castMotion(classId: string, y: number, angle: number, preferences: GamePreferences): void {
    castMotionFx(this, classId, y, angle, preferences);
  }

  private floatText(x: number, y: number, text: string, color: string, size: number): void {
    floatTextFx(this, x, y, text, color, size);
  }

  private playCastVfx(event: Extract<SimEvent, { type: "cast" }>, preferences: GamePreferences, swing = 0): void {
    const ability =
      event.abilityId === "basic"
        ? this.session.classInfo.basic
        : this.session.classInfo.abilities.find((entry) => entry.id === event.abilityId);
    if (!ability) return;
    // Every element casts with its own voice, so a fireball and an ice shard stop
    // sounding like the same spell with different colours.
    this.ui.playCastSound(primaryDamageType(ability), abilityVoice(ability, projectileStyle(event.abilityId, this.session.save.classId)));
    const vfx: VfxDescriptor = resolveAbilityVfx(this.session.save.classId, ability, event.color);
    const color = this.hexColor(vfx.color);
    const accent = this.hexColor(vfx.accent);
    const angle = Math.atan2(event.targetY - event.y, event.targetX - event.x);
    if (!preferences.reducedMotion && preferences.screenShake && vfx.shake > 0) {
      this.cameras.main.shake(80, vfx.shake);
    }
    if (this.session.save.classId === "ranger" && event.abilityId === "basic") {
      this.bowDrawFx(event.x, event.y, angle, color, vfx.duration);
    }
    this.castMotion(this.session.save.classId, event.y, angle, preferences);
    // Every skill is also made of an element, and the element is drawn on top of the
    // shape: heat lifts embers, cold snaps shards, holy light falls. This runs before
    // the wind-up beat so the caster is already lit when the skill leaves the hand.
    elementCastFx(
      this,
      event.x,
      event.y,
      event.targetX,
      event.targetY,
      color,
      accent,
      vfx.element,
      ability.basic ? 0.7 : vfx.radius >= 60 ? 1.35 : 1,
      vfx.duration,
    );
    // Every skill now has a wind-up, and an ultimate announces itself with its
    // own sigil, shock rings and a brief flash in the skill's colour.
    const ultimate = ability.signature === true;
    const heavy = ultimate || vfx.radius >= 60;
    // Only real skills gather energy; the auto-attack swings straight away, so the
    // wind-up stays a sign that something bigger is coming.
    if (!ability.basic) chargeFx(this, event.x, event.y - 6, color, accent, ultimate);
    if (ultimate) ultimateFx(this, event.x, event.y, color, accent, vfx.radius, vfx.duration);
    // A heavy skill leans the camera in, which is the one trick that makes a hit
    // feel physical rather than drawn. Small hits skip it so the view stays calm.
    if (heavy) zoomPunch(this, ultimate ? 0.05 : 0.022, ultimate ? 230 : 150);
    // The wind-up plays first and the impact lands a beat later, so the eye reads
    // "gathering, then releasing" instead of one instant blur. The auto-attack still
    // fires with no delay - small hits should never feel laggy.
    if (ability.basic) {
      this.deliverVfx(event, vfx, color, accent, angle, heavy, ability.signature === true, ability.id, swing);
      return;
    }
    // The wind-up is remembered, so a dodge in that beat can finish the cast early
    // instead of leaving the player waiting on a skill they already committed to.
    this.pendingDeliver = () => {
      this.pendingDeliver = null;
      this.pendingTimer = null;
      this.deliverVfx(event, vfx, color, accent, angle, heavy, ability.signature === true, ability.id, swing);
    };
    this.pendingTimer = this.time.delayedCall(ultimate ? 150 : 85, () => {
      const run = this.pendingDeliver;
      this.pendingDeliver = null;
      this.pendingTimer = null;
      if (run) run();
      // An ultimate lands with one frame of colour across the whole screen, which is
      // the cheapest trick a fight scene has for making a blow feel final.
      if (ultimate && !preferences.reducedMotion && !preferences.reduceFlash && preferences.screenShake) {
        const c = Phaser.Display.Color.IntegerToColor(color);
        this.cameras.main.flash(90, c.red, c.green, c.blue);
      }
    });
  }

  /** The landing half of a cast: everything that happens where the skill actually hits. */
  private deliverVfx(
    event: Extract<SimEvent, { type: "cast" }>,
    vfx: VfxDescriptor,
    color: number,
    accent: number,
    angle: number,
    heavy: boolean,
    signature: boolean,
    abilityId: string,
    swing = 0,
  ): void {
    // One argument bundle every shape reads: where the caster stands, where the skill
    // lands, and the two colours the class owns.
    const shapeArgs = {
      scene: this as Phaser.Scene,
      x: event.x,
      y: event.y,
      targetX: event.targetX,
      targetY: event.targetY,
      color,
      accent,
      duration: vfx.duration,
      radius: vfx.radius,
    };
    switch (vfx.style) {
      case "slash": {
        // The basic chain: a cut from each shoulder in turn, then a wide finisher. The
        // shoulder the arc hangs off is what makes the second swing a mirror of the
        // first - negating the aim angle drew the very same arc twice whenever the
        // target sat straight left, right, up or down.
        const chain = abilityId === "basic" ? swing : -1;
        const finisher = chain === 2;
        const shoulder = chain === 1 ? -1 : chain === 0 ? 1 : 0;
        const arcRadius = finisher ? 44 : 34;
        const arcWidth = finisher ? 6 : 4;
        const spread = finisher ? 1.15 : 0.95;
        this.arcFx(event.x, event.y, angle, color, arcRadius, arcWidth, spread, vfx.duration, shoulder);
        if (finisher) {
          streakFx(this, event.targetX, event.targetY, color, 8, 10, 34, event.targetY + 5, vfx.duration);
          this.burst(event.targetX, event.targetY, color, 5, 0.8);
        }
        this.burst(event.targetX, event.targetY, color, 3, 0.6);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1.1 : 0.8, vfx.duration);
        break;
      }
      case "cleave":
        this.arcFx(event.x, event.y, angle, color, 50, 6, 1.35, vfx.duration);
        this.arcFx(event.x, event.y, angle, 0xffffff, 42, 2, 1.1, vfx.duration - 40);
        this.burst(event.targetX, event.targetY, color, 6, 0.9);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1.5 : 1.2, vfx.duration);
        break;
      case "thrust":
        this.thrustFx(event.x, event.y, event.targetX, event.targetY, color, accent, vfx.duration);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1 : 0.7, Math.max(150, vfx.duration * 0.7));
        break;
      case "bash":
        this.ringFx(event.targetX, event.targetY, 20, color, 3, vfx.duration);
        groundWaveFx(this, event.targetX, event.targetY, color, 26, 3, Math.max(300, vfx.duration));
        debrisFx(this, event.targetX, event.targetY, color, accent, 6, 1.1, event.targetY + 4);
        this.arcFx(event.x, event.y, angle, accent, 24, 5, 1.1, vfx.duration);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1.4 : 1, vfx.duration);
        break;
      case "flurry":
        this.flurryFx(event.targetX, event.targetY, color, angle, vfx.duration);
        impactFx(this, event.targetX, event.targetY, color, accent, 1.1, vfx.duration);
        break;
      case "fist":
        this.ringFx(event.targetX, event.targetY, 14, color, 2, vfx.duration);
        this.burst(event.targetX, event.targetY, color, 5, 0.8);
        impactFx(this, event.targetX, event.targetY, color, accent, 0.9, vfx.duration);
        break;
      case "arrow":
        this.arcFx(event.x, event.y, angle, accent, 20, 3, 1.2, 180);
        this.burst(event.x + Math.cos(angle) * 14, event.y + Math.sin(angle) * 14, color, 2, 0.3);
        break;
      case "arrowVolley":
        for (let i = -1; i <= 1; i += 1) {
          this.arcFx(event.x, event.y, angle + i * 0.16, accent, 22, 2, 1.1, 220);
        }
        break;
      case "gun":
      case "gunVolley":
        this.muzzleFx(event.x, event.y, angle, color, vfx.style === "gunVolley" ? 3 : 1);
        break;
      case "bolt":
        this.orbFx(event.x, event.y, color, accent, 10);
        this.burst(event.x + Math.cos(angle) * 16, event.y + Math.sin(angle) * 16, color, 3, 0.35);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1 : 0.65, Math.max(160, vfx.duration * 0.8));
        break;
      case "beam":
        this.beamFx(event.x, event.y, event.targetX, event.targetY, color, vfx.duration);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1.4 : 1, vfx.duration);
        break;
      case "nova":
        this.novaFx(event.x, event.y, vfx.radius, color, accent, vfx.duration);
        sigilFx(this, event.x, event.y, color, accent, Math.max(28, vfx.radius * 0.6), vfx.duration);
        // Two waves leaving the caster's feet, the second a beat behind, plus sparks
        // that fly out further than the ring: a nova should sweep the room.
        groundWaveFx(this, event.x, event.y, color, vfx.radius, 3, Math.max(360, vfx.duration));
        groundWaveFx(this, event.x, event.y, accent, vfx.radius * 0.8, 2, Math.max(320, vfx.duration), 110);
        streakFx(this, event.x, event.y, color, 10, vfx.radius * 0.35, vfx.radius * 1.15, event.y + 6, 340);
        impactFx(this, event.x, event.y, color, accent, 1.2, vfx.duration);
        break;
      case "rune":
      case "trap":
        this.runeFx(event.targetX, event.targetY, vfx.radius, color, accent, vfx.duration);
        sigilFx(this, event.targetX, event.targetY, color, accent, Math.max(22, vfx.radius * 0.8), vfx.duration);
        break;
      case "meteor":
        this.meteorFx(event.targetX, event.targetY, vfx.radius, color, vfx.duration);
        // The ground takes the hit: a wide wave, a bloom of light and flying debris.
        this.time.delayedCall(120, () => {
          groundWaveFx(this, event.targetX, event.targetY, color, vfx.radius, 4, Math.max(420, vfx.duration));
          groundWaveFx(this, event.targetX, event.targetY, accent, vfx.radius * 0.7, 2, Math.max(360, vfx.duration), 130);
          bloomFx(this, event.targetX, event.targetY, color, vfx.radius * 2.4, 0.4, Math.max(320, vfx.duration), event.targetY + 3, 1.9);
          debrisFx(this, event.targetX, event.targetY, color, 0xfff0d0, 12, 1.8, event.targetY + 6, 760);
        });
        break;
      case "rain":
        this.rainFx(event.targetX, event.targetY, vfx.radius, color, vfx.duration);
        groundWaveFx(this, event.targetX, event.targetY, accent, vfx.radius * 0.9, 2, Math.max(380, vfx.duration));
        break;
      case "summon":
        this.summonFx(event.x, event.y, color, accent, vfx.duration);
        sigilFx(this, event.x, event.y, color, accent, 34, vfx.duration, 120);
        pillarFx(this, event.x, event.y, color, accent, 56, vfx.duration);
        break;
      case "dash":
        this.dashFx(event.x, event.y, event.targetX, event.targetY, color, accent, vfx.duration);
        // A bloom and speed lines where the hero actually stopped.
        bloomFx(this, event.targetX, event.targetY, color, 60, 0.3, Math.max(240, vfx.duration), event.targetY + 2, 1.5);
        streakFx(this, event.targetX, event.targetY, accent, 7, 10, 44, event.targetY + 5, 260);
        break;
      case "heal":
        this.healSparkle(event.x, event.y);
        this.ringFx(event.x, event.y, 24, color, 2, vfx.duration);
        pillarFx(this, event.x, event.y, color, accent, heavy ? 72 : 52, vfx.duration);
        sigilFx(this, event.x, event.y, color, accent, 26, vfx.duration, 60);
        break;
      case "shield":
        this.bubbleFx(event.x, event.y, color, accent, vfx.duration);
        bubbleShellFx(this, event.x, event.y, color, accent, heavy ? 38 : 30, vfx.duration);
        break;
      case "buff":
        this.buffFx(event.x, event.y, color, accent, vfx.duration);
        pillarFx(this, event.x, event.y, color, accent, heavy ? 76 : 54, vfx.duration);
        sigilFx(this, event.x, event.y, color, accent, 30, vfx.duration, -60);
        break;
      case "smoke":
        this.smokeFx(event.x, event.y, color, vfx.duration);
        break;
      case "mark":
        this.markFx(event.targetX, event.targetY, color, accent, vfx.duration);
        break;
      case "cone":
        coneSkillFx(
          this,
          event.x,
          event.y,
          angle,
          Math.max(70, Math.hypot(event.targetX - event.x, event.targetY - event.y)),
          0.42,
          color,
          vfx.duration,
        );
        break;
      case "chain":
        this.chainFx(event.x, event.y, event.targetX, event.targetY, color, vfx.duration);
        lightningFx(this, event.x, event.y, event.targetX, event.targetY, color, vfx.duration);
        impactFx(this, event.targetX, event.targetY, color, accent, heavy ? 1.2 : 0.9, vfx.duration);
        break;
      // The skills whose text promised a shape the shared effects could not draw.
      case "fireball":
        fireballShape(shapeArgs);
        break;
      case "iceShard":
        iceShardShape(shapeArgs);
        break;
      case "arcaneBlast":
        arcaneBlastShape(shapeArgs);
        break;
      case "drain":
        drainShape(shapeArgs);
        break;
      case "roots":
        rootsShape(shapeArgs);
        break;
      case "quake":
        quakeShape(shapeArgs);
        break;
      case "smash":
        smashShape(shapeArgs);
        break;
      case "smite":
        smiteShape(shapeArgs);
        break;
      case "venom":
        venomShape(shapeArgs);
        break;
      case "spin":
        spinShape(shapeArgs);
        break;
      case "spear":
        spearShape(shapeArgs);
        break;
      case "explosion":
        explosionShape(shapeArgs);
        break;
      case "roar":
        roarShape(shapeArgs);
        break;
      case "stoneRing":
        stoneRingShape(shapeArgs);
        break;
      case "tide":
        tideShape(shapeArgs);
        break;
      default:
        this.burst(event.x, event.y, color, 5, 0.8);
        break;
    }
    // Extra sparks for ultimates and the six strongest normal skills, in the skill's own colour.
    const sparkSkills = ["dragon_breath", "infernal_strike", "holy_nova", "elemental_burst", "meteor", "ground_slam"];
    if (signature || sparkSkills.includes(abilityId)) {
      this.burst(event.targetX, event.targetY, color, 10, 1.6);
    }
  }

  private bowDrawFx(x: number, y: number, angle: number, color: number, duration: number): void {
    // A bow arc in front of the Ranger that bends back as it is drawn,
    // then a thin arrow that flies out along the aim line.
    const bow = this.add.graphics().setPosition(x, y).setDepth(y + 3);
    bow.rotation = angle;
    bow.lineStyle(3, color, 1);
    bow.beginPath();
    bow.arc(0, 0, 18, -Math.PI / 2.6, Math.PI / 2.6, false);
    bow.strokePath();
    bow.lineStyle(1, 0xffffff, 0.7);
    bow.beginPath();
    bow.moveTo(18 * Math.cos(-Math.PI / 2.6), 18 * Math.sin(-Math.PI / 2.6));
    bow.lineTo(4, 0);
    bow.lineTo(18 * Math.cos(Math.PI / 2.6), 18 * Math.sin(Math.PI / 2.6));
    bow.strokePath();
    this.tweens.add({
      targets: bow,
      alpha: 0,
      duration: Math.max(120, duration * 0.6),
      onComplete: () => bow.destroy(),
    });

    const arrow = this.add.graphics().setPosition(x, y).setDepth(y + 4);
    arrow.rotation = angle;
    arrow.lineStyle(2, color, 1);
    arrow.beginPath();
    arrow.moveTo(0, 0);
    arrow.lineTo(26, 0);
    arrow.strokePath();
    this.tweens.add({
      targets: arrow,
      x: x + Math.cos(angle) * 60,
      y: y + Math.sin(angle) * 60,
      alpha: 0,
      duration: Math.max(160, duration),
      onComplete: () => arrow.destroy(),
    });
  }

  /**
   * A slash arc. `shoulder` -1 or 1 hangs the band off one of the hero's shoulders
   * instead of ringing him evenly, which is how a left cut and a right cut end up as
   * two mirrored shapes rather than one shape drawn twice. Leave it at 0 for a plain
   * symmetric arc (skill slashes, flurries, volleys).
   */
  private arcFx(
    x: number,
    y: number,
    angle: number,
    color: number,
    radius: number,
    width: number,
    spread: number,
    duration: number,
    shoulder = 0,
  ): void {
    const g = this.add.graphics().setPosition(x, y).setDepth(y + 3);
    g.rotation = angle;
    // The band's centre slides a little under four tenths of a radius off the starting
    // shoulder, and the arc leans past the aim line, so the blade reads as trailing in
    // from one side and finishing on the other.
    const off = radius * 0.38 * shoulder;
    const lean = 0.18 * shoulder;
    const from = -spread + lean;
    const to = spread + lean;
    // The bright edge goes at the end the blade arrives at, so the eye follows the cut.
    const edgeFrom = shoulder === 0 ? -spread * 0.8 : shoulder > 0 ? to - spread * 0.8 : from;
    const edgeTo = shoulder === 0 ? spread * 0.8 : shoulder > 0 ? to : from + spread * 0.8;
    // The solid part of the cut: a tapered crescent of blade, tapering from a thin
    // entry to a thick finish, drawn under the bright line.
    bladeBandFx(this, x, y, angle, radius, width, spread, color, duration, shoulder);
    // A pool of light where the blade passes, so a swing lights the ground under it.
    lightPoolFx(this, x, y, color, radius * 0.9, Math.max(180, duration), shoulder === 0 ? 0.16 : 0.22);
    // A wide, faint halo under the slash so it glows instead of looking like wire.
    g.lineStyle(width * 3.2, color, 0.22);
    g.beginPath();
    g.arc(0, off, radius, from, to);
    g.strokePath();
    g.lineStyle(width, color, 0.9);
    g.beginPath();
    g.arc(0, off, radius, from, to);
    g.strokePath();
    g.lineStyle(Math.max(1, width - 2), 0xffffff, 0.75);
    g.beginPath();
    g.arc(0, off, radius - 2, edgeFrom, edgeTo);
    g.strokePath();
    this.tweens.add({
      targets: g,
      alpha: 0,
      scaleX: 1.25,
      scaleY: 1.25,
      // A shoulder cut follows through as it fades; the plain arcs stay put.
      rotation: angle + shoulder * 0.26,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => g.destroy(),
    });
  }

  private lineFx(x1: number, y1: number, x2: number, y2: number, color: number, width: number, alpha: number, duration: number): void {
    const g = this.add.graphics().setDepth(Math.max(y1, y2) + 3);
    // Soft halo first, then the bright line on top.
    g.lineStyle(width * 3, color, alpha * 0.25);
    g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(width, color, alpha);
    g.lineBetween(x1, y1, x2, y2);
    this.tweens.add({ targets: g, alpha: 0, duration, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
  }

  private ringFx(x: number, y: number, radius: number, color: number, width: number, duration: number): void {
    const ring = this.add.circle(x, y, radius, color, 0.12).setDepth(y + 3);
    ring.setStrokeStyle(width * 2.6, color, 0.3);
    // A soft light pool and a flat wave under the ring, so the ring lands on lit floor.
    lightPoolFx(this, x, y, color, radius * 0.85, Math.max(240, duration), 0.22);
    shockwaveFx(this, x, y, color, radius * 1.4, Math.max(260, duration), 0, width);
    this.tweens.add({
      targets: ring,
      scale: 1.45,
      alpha: 0,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });
    // A second, crisp ring a touch behind, so the edge stays sharp while it glows.
    const edge = this.add.circle(x, y, radius, color, 0).setDepth(y + 3);
    edge.setStrokeStyle(width, color, 0.95);
    this.tweens.add({
      targets: edge,
      scale: 1.45,
      alpha: 0,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => edge.destroy(),
    });
  }

  private thrustFx(x: number, y: number, tx: number, ty: number, color: number, accent: number, duration: number): void {
    const angle = Math.atan2(ty - y, tx - x);
    const sx = x + Math.cos(angle) * 10;
    const sy = y + Math.sin(angle) * 10;
    this.lineFx(sx, sy, tx, ty, color, 5, 0.8, duration);
    this.lineFx(sx, sy, tx, ty, 0xffffff, 2, 0.95, duration - 40);
    this.burst(tx, ty, accent, 4, 0.6);
  }

  private flurryFx(x: number, y: number, color: number, angle: number, duration: number): void {
    const slashes = loadPreferences().performanceMode ? 2 : 3;
    for (let i = 0; i < slashes; i += 1) {
      this.time.delayedCall(i * 55, () => {
        this.arcFx(x, y, angle + i * 2.1, color, 20, 3, 1.2, 180);
      });
    }
    this.burst(x, y, color, 5, 0.7);
    this.ringFx(x, y, 18, color, 2, duration);
  }

  private muzzleFx(x: number, y: number, angle: number, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const spread = (i - (count - 1) / 2) * 0.08;
      const a = angle + spread;
      const mx = x + Math.cos(a) * 26;
      const my = y + Math.sin(a) * 26;
      this.lineFx(x, y, mx, my, color, 2, 0.9, 120);
      this.burst(mx, my, color, 3, 0.35);
    }
  }

  private orbFx(x: number, y: number, color: number, accent: number, radius: number): void {
    const orb = this.add.circle(x, y, radius, color, 0.35).setDepth(y + 4);
    orb.setStrokeStyle(2, accent, 0.9);
    this.tweens.add({
      targets: orb,
      scale: 1.7,
      alpha: 0,
      duration: 260,
      ease: "Cubic.easeOut",
      onComplete: () => orb.destroy(),
    });
  }

  private beamFx(x1: number, y1: number, x2: number, y2: number, color: number, duration: number): void {
    this.lineFx(x1, y1, x2, y2, color, 7, 0.25, duration);
    this.lineFx(x1, y1, x2, y2, color, 3, 0.85, duration);
    this.lineFx(x1, y1, x2, y2, 0xffffff, 1, 0.9, duration - 60);
    this.burst(x2, y2, color, 5, 0.7);
  }

  private novaFx(x: number, y: number, radius: number, color: number, accent: number, duration: number): void {
    this.ringFx(x, y, radius, color, 4, duration);
    this.ringFx(x, y, radius * 0.6, accent, 2, duration - 80);
    const flash = this.add.circle(x, y, radius * 0.45, color, 0.22).setDepth(y + 2);
    this.tweens.add({
      targets: flash,
      scale: 2.2,
      alpha: 0,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => flash.destroy(),
    });
    this.burst(x, y, color, 10, 1.4);
  }

  private runeFx(x: number, y: number, radius: number, color: number, accent: number, duration: number): void {
    const g = this.add.graphics().setPosition(x, y).setDepth(y + 2);
    g.lineStyle(2, color, 0.8);
    g.strokeCircle(0, 0, radius);
    g.lineStyle(1, accent, 0.7);
    g.strokeCircle(0, 0, radius * 0.68);
    for (let i = 0; i < 4; i += 1) {
      const a = (Math.PI / 2) * i + Math.PI / 4;
      g.lineBetween(Math.cos(a) * radius * 0.25, Math.sin(a) * radius * 0.25, Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9);
    }
    this.tweens.add({
      targets: g,
      angle: 45,
      alpha: 0,
      scaleX: 1.2,
      scaleY: 1.2,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => g.destroy(),
    });
    this.burst(x, y, color, 4, 0.5);
  }

  private meteorFx(x: number, y: number, radius: number, color: number, duration: number): void {
    this.lineFx(x - 16, y - 120, x, y, color, 8, 0.35, 180);
    this.lineFx(x - 16, y - 120, x, y, 0xffffff, 2, 0.8, 160);
    this.time.delayedCall(120, () => {
      this.ringFx(x, y, radius, color, 5, duration);
      this.burst(x, y, color, 14, 1.6);
    });
  }

  private rainFx(x: number, y: number, radius: number, color: number, duration: number): void {
    this.ringFx(x, y, radius, color, 2, duration);
    const drops = loadPreferences().performanceMode ? 3 : 7;
    for (let i = 0; i < drops; i += 1) {
      const ox = (Math.random() * 2 - 1) * radius * 0.8;
      const oy = (Math.random() * 2 - 1) * radius * 0.6;
      this.time.delayedCall(i * 60, () => {
        this.lineFx(x + ox, y + oy - 26, x + ox, y + oy, color, 2, 0.75, 180);
      });
    }
  }

  private summonFx(x: number, y: number, color: number, accent: number, duration: number): void {
    this.runeFx(x, y, 28, color, accent, duration);
    const sparks = loadPreferences().performanceMode ? 3 : 8;
    for (let i = 0; i < sparks; i += 1) {
      const a = (Math.PI * 2 * i) / sparks;
      const dot = this.add.circle(x + Math.cos(a) * 18, y + Math.sin(a) * 10, 2, color, 0.9).setDepth(y + 4);
      this.tweens.add({
        targets: dot,
        y: y - 28 - Math.random() * 18,
        alpha: 0,
        duration: 420 + i * 30,
        ease: "Cubic.easeOut",
        onComplete: () => dot.destroy(),
      });
    }
  }

  private dashFx(x1: number, y1: number, x2: number, y2: number, color: number, accent: number, duration: number): void {
    this.lineFx(x1, y1, x2, y2, accent, 6, 0.25, duration);
    const ghosts = loadPreferences().performanceMode ? 1 : 3;
    for (let i = 1; i <= ghosts; i += 1) {
      const t = i / (ghosts + 1);
      const ghost = this.add.circle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 7, color, 0.18).setDepth(y1 + 2);
      this.tweens.add({ targets: ghost, alpha: 0, scale: 1.6, duration: 220 + i * 40, onComplete: () => ghost.destroy() });
    }
    this.burst(x2, y2, color, 4, 0.5);
  }

  private healSparkle(x: number, y: number): void {
    const sparks = loadPreferences().performanceMode ? 2 : 6;
    for (let i = 0; i < sparks; i += 1) {
      const dot = this.add.circle(x + (Math.random() * 2 - 1) * 18, y + 6, 1.8, 0x8ef0a0, 0.9).setDepth(y + 5);
      this.tweens.add({
        targets: dot,
        y: y - 26 - Math.random() * 18,
        alpha: 0,
        duration: 480 + Math.random() * 220,
        ease: "Cubic.easeOut",
        onComplete: () => dot.destroy(),
      });
    }
  }

  private bubbleFx(x: number, y: number, color: number, accent: number, duration: number): void {
    // Only the soft inside of the ward: the hard outline is drawn by the shell, so this
    // must not carry a rim of its own or the two edges blur into one dull orb.
    const bubble = this.add.circle(x, y, 26, color, 0.08).setDepth(y + 2);
    bubble.setStrokeStyle(1, accent, 0.22);
    this.tweens.add({
      targets: bubble,
      scale: 1.18,
      alpha: 0,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => bubble.destroy(),
    });
    this.ringFx(x, y, 18, color, 2, duration - 80);
  }

  private buffFx(x: number, y: number, color: number, accent: number, duration: number): void {
    this.ringFx(x, y, 22, color, 3, duration);
    const sparks = loadPreferences().performanceMode ? 2 : 5;
    for (let i = 0; i < sparks; i += 1) {
      const dot = this.add.circle(x + (Math.random() * 2 - 1) * 16, y + 8, 2, accent, 0.9).setDepth(y + 4);
      this.tweens.add({
        targets: dot,
        y: y - 24 - Math.random() * 16,
        alpha: 0,
        duration: 450 + i * 50,
        ease: "Cubic.easeOut",
        onComplete: () => dot.destroy(),
      });
    }
  }

  private smokeFx(x: number, y: number, color: number, duration: number): void {
    const puffs = loadPreferences().performanceMode ? 2 : 5;
    for (let i = 0; i < puffs; i += 1) {
      const puff = this.add.circle(x + (Math.random() * 2 - 1) * 12, y + (Math.random() * 2 - 1) * 8, 6 + Math.random() * 5, color, 0.28).setDepth(y + 3);
      this.tweens.add({
        targets: puff,
        scale: 2.4,
        alpha: 0,
        x: puff.x + (Math.random() * 2 - 1) * 20,
        y: puff.y - 12 - Math.random() * 12,
        duration: duration + i * 40,
        ease: "Cubic.easeOut",
        onComplete: () => puff.destroy(),
      });
    }
  }

  private markFx(x: number, y: number, color: number, accent: number, duration: number): void {
    const g = this.add.graphics().setDepth(y + 3);
    g.lineStyle(2, accent, 0.9);
    g.strokeCircle(x, y, 18);
    g.lineBetween(x - 26, y, x - 8, y);
    g.lineBetween(x + 8, y, x + 26, y);
    g.lineBetween(x, y - 26, x, y - 8);
    g.lineBetween(x, y + 8, x, y + 26);
    g.lineStyle(1, color, 0.8);
    g.strokeCircle(x, y, 10);
    this.tweens.add({
      targets: g,
      angle: 90,
      alpha: 0,
      scaleX: 1.3,
      scaleY: 1.3,
      duration,
      ease: "Cubic.easeOut",
      onComplete: () => g.destroy(),
    });
  }

  private chainFx(x1: number, y1: number, x2: number, y2: number, color: number, duration: number): void {
    const g = this.add.graphics().setDepth(Math.max(y1, y2) + 3);
    g.lineStyle(3, color, 0.8);
    g.beginPath();
    g.moveTo(x1, y1);
    const steps = 4;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const jitter = i === steps ? 0 : (i % 2 === 0 ? 1 : -1) * 12;
      g.lineTo(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t - jitter);
    }
    g.strokePath();
    g.lineStyle(1, 0xffffff, 0.9);
    g.beginPath();
    g.moveTo(x1, y1);
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const jitter = i === steps ? 0 : (i % 2 === 0 ? 1 : -1) * 8;
      g.lineTo(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t - jitter);
    }
    g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
    this.burst(x2, y2, color, 5, 0.7);
  }

  private hexColor(value: string): number {
    return Phaser.Display.Color.HexStringToColor(value).color;
  }

  private burst(x: number, y: number, color: number, count = 7, spread = 1): void {
    const trimmed = loadPreferences().performanceMode;
    // One soft bright flash under the sparks, sized by how big the burst is, and a
    // white point at the centre so a big burst has something to focus on.
    if (!trimmed) glowBurst(this, x, y, color, Math.min(90, 18 + count * 3 * spread), 0.5, 280 + spread * 80, 9280);
    if (!trimmed && spread >= 1.2) coreFlashFx(this, x, y - 2, 6, 260, 9270);
    const shown = trimmed ? Math.max(1, Math.ceil(count / 3)) : count;
    for (let i = 0; i < shown; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dot = this.burstPool.pop() ?? this.add.circle(x, y, 2, color, 0.95).setDepth(9300);
      this.tweens.killTweensOf(dot);
      dot
        .setPosition(x, y)
        .setRadius(2.6 + Math.random() * 2.2)
        .setFillStyle(color, 0.95)
        .setAlpha(1)
        .setVisible(true);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * (12 + Math.random() * 16) * spread,
        y: y + Math.sin(angle) * (10 + Math.random() * 14) * spread,
        alpha: 0,
        duration: 380 + Math.random() * 160,
        ease: "Cubic.easeOut",
        onComplete: () => {
          dot.setVisible(false);
          this.burstPool.push(dot);
        },
      });
    }
  }

  /** Shake the pad or buzz the phone for a landed hit. Kind 1 is a crit, 0 a clean hit, 2 a boss falling. */
  private rumble(kind: 0 | 1 | 2): void {
    const preferences = loadPreferences();
    if (preferences.reducedMotion || !preferences.haptics) return;
    if (kind === 0 && this.time.now - this.lastRumbleAt < 50) return;
    this.lastRumbleAt = this.time.now;
    rumblePad(kind);
    try {
      navigator.vibrate?.(kind === 2 ? [70, 50, 110] : kind === 1 ? 35 : 12);
    } catch {
      // Vibration can be blocked by the browser or the device; the game plays on.
    }
  }

  /** The offset a monster is still riding out, so a hit moves the body and not just the tint. */
  private flinchOf(uid: string): { x: number; y: number } {
    const flinch = this.flinches.get(uid);
    if (!flinch) return { x: 0, y: 0 };
    const progress = (this.time.now - flinch.start) / FLINCH_MS;
    if (progress >= 1) {
      this.flinches.delete(uid);
      return { x: 0, y: 0 };
    }
    return flinchOffset(flinch.dx, flinch.dy, flinch.power, progress);
  }

  /**
   * Whether this landed blow used the element the target cannot stand. The species is
   * looked up by instance uid, because the same creature can appear at several levels.
   */
  private isWeaknessHit(uid: string, damageType: string): boolean {
    const monster = this.session.monsters.find((entry) => entry.uid === uid);
    if (!monster) return false;
    return this.session.isWeakTo(monster.defId, damageType);
  }

  /**
   * A landed blow shoves the body away from the hero, harder on a crit or a big number.
   * Small hits still nudge: a flinch on every hit is what separates a fight from two
   * sprites standing still while numbers appear.
   */
  private flinchMonster(x: number, y: number, amount: number, crit: boolean): void {
    if (loadPreferences().reducedMotion) return;
    let bestUid = "";
    let bestDistance = 24;
    for (const monster of this.session.monsters) {
      if (monster.state === "dead") continue;
      const distance = Math.hypot(monster.x - x, monster.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestUid = monster.uid;
      }
    }
    if (!bestUid) return;
    const save = this.session.save;
    const dx = Math.sign(x - save.x) || 0;
    const dy = Math.abs(x - save.x) < 4 ? Math.sign(y - save.y) || 0 : 0;
    // Bigger numbers shove harder, but never so far that a monster looks teleported.
    const power = Math.min(11, 2.5 + Math.sqrt(amount) * 0.42 + (crit ? 3 : 0));
    this.flinches.set(bestUid, { dx, dy, power, start: this.time.now });
  }

  private flashMonster(x: number, y: number): void {
    let best: Phaser.GameObjects.Sprite | null = null;
    let bestDistance = 22;
    // Matched straight from the live list rather than the frame cache, because a hit can
    // resolve outside the update loop. One pass, no map built, and never a stale body.
    for (const monster of this.session.monsters) {
      const sprite = this.monsterSprites.get(monster.uid);
      if (!sprite) continue;
      const distance = Math.hypot(monster.x - x, monster.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = sprite;
      }
    }
    if (!best) return;
    const target = best as Phaser.GameObjects.Sprite;
    target.setTintFill(0xffffff);
    // A hit kicks the body: a quick scale pop on top of the white flash, so the sprite
    // reacts instead of only changing colour.
    if (!loadPreferences().reducedMotion) {
      this.tweens.killTweensOf(target);
      const baseX = target.scaleX;
      const baseY = target.scaleY;
      target.setScale(baseX * 1.14, baseY * 0.9);
      this.tweens.add({
        targets: target,
        scaleX: baseX,
        scaleY: baseY,
        duration: 130,
        ease: "Back.easeOut",
      });
    }
    this.time.delayedCall(70, () => {
      if (target.active) target.clearTint();
    });
  }

  private facingVector(direction: Direction): { x: number; y: number } {
    if (direction === "left") return { x: -1, y: 0 };
    if (direction === "right") return { x: 1, y: 0 };
    if (direction === "up") return { x: 0, y: -1 };
    return { x: 0, y: 1 };
  }
}
