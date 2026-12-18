import {
  DESCENT_SEED_MAX,
  DODGE_COOLDOWN,
  MAX_CHARACTERS,
  MONSTERS,
  parseDescentSeed,
  NPCS,
  QUESTS,
  SHOPS,
  ZONES,
  createCharacter,
  getClass,
  getItem,
  getTalentTree,
  firstPortalToward,
  zoneStrength,
  gatherNodesForItem,
  zoneOfMonsterId,
  zoneOfNpcId,
  talentTierChosen,
  migrateSave,
  nextStep,
  DEFAULT_TITLE,
  STATUS_DISPLAY,
  ELEMENT_NAMES,
  portraitFrame,
  xpToNext,
  weatherEffectChips,
  weatherSecondsLeft,
  type CharacterSave,
  type ClassId,
  type GameSession,
  type MemorialEntry,
  type SimEvent,
  type WeatherState,
  type ZoneId,
} from "@realm/core";
import type { MusicTheme, Sfx } from "../audio/sfx";
import { downloadJson, readJsonFile, type BrokenSave, type SaveRepository } from "../persistence/db";
import { planCloseSave } from "../persistence/closeSave";
import { claimHero, claimedHeroIds, handOverHero, heroClaimBlock, releaseAllHeroes, releaseHero, saveClaimRule } from "../persistence/heroClaim";
import { addMemorialEntry, readMemorial } from "../persistence/memorial";
import { STORAGE_ADVICE, classifyStorageError, storageSummary } from "../persistence/storageMessages";
import { downloadShareCard } from "./shareCard";
import { composePhoto, deliverPhoto } from "./photo";
import { addShot, clearShots, deliverShot, loadShots, makeThumb, removeShot, shotWhen } from "./photoGallery";
import { classColor, classPortrait, charIconHtml, esc, formatNumber, questObjectiveText, bountyLabel } from "./helpers";
import { buffBarModel } from "./buffBar";
import { LATEST_UPDATE, hasUnreadUpdates, markUpdatesSeen, unreadUpdateCount, updateBoardHtml } from "./changelog";
import { damageColor, primaryDamageType } from "../game/vfx";
import { t } from "./text";
import { medalClock } from "../../../core/src/data/medals";
import { STORY_CHAPTERS, newHeroIntro, type IntroPage } from "../../../core/src/data/story";
import {
  abilityBarHtml,
  abilityCardsHtml,
  characterSelectHtml,
  createPanelHtml,
  inventoryPanelHtml,
  npcPanelHtml,
  quickbarHtml,
  questsPanelHtml,
  findSectionHtml,
  codexSectionHtml,
  bestiarySectionHtml,
  diarySectionHtml,
  settingsPanelHtml,
  controlsPanelHtml,
  shopPanelHtml,
  stashPanelHtml,
  gamblePanelHtml,
  talentsPanelHtml,
  pausePanelHtml,
  photosPanelHtml,
  mapPanelHtml,
  villageSection,
  companionSection,
  runewordSection,
  memorialSection,
  type InventoryFilter,
  type InventorySort,
} from "./screens";
import { setLanguage } from "./text";
import {
  DEFAULT_KEYBINDS,
  DEFAULT_PAD_BINDS,
  KEYBIND_LABELS,
  PAD_LABELS,
  TUTORIAL_STORAGE_KEY,
  applyPreferences,
  isReservedKeybind,
  keyNameFromEvent,
  loadPreferences,
  updatePreferences,
  resetPreferences,
  type GamePreferences,
  type KeybindAction,
  type PadAction,
} from "./preferences";

type PanelState =
  | { kind: "inventory" }
  | { kind: "quests" }
  | { kind: "talents" }
  | { kind: "settings" }
  | { kind: "controls" }
  | { kind: "npc"; id: string }
  | { kind: "shop"; id: string }
  | { kind: "stash" }
  | { kind: "village" }
  | { kind: "companion" }
  | { kind: "runewords" }
  | { kind: "memorial" }
  | { kind: "gamble"; id: string }
  | { kind: "map" }
  | { kind: "photos" }
  | { kind: "pause" };

interface UIOptions {
  repo: SaveRepository;
  sfx: Sfx;
  onPlay: (save: CharacterSave) => void | Promise<void>;
  onExitToMenu: () => void;
  /** One frame of the world, for photo mode. */
  onSnapshot: () => Promise<CanvasImageSource>;
}

const IMPORTS_MAX_BYTES = 2 * 1024 * 1024;
const AUTOSAVE_MS = 30_000;

/** How a temporary buff reads on the HUD: what it touches, and the word a player knows it by. */
const BUFF_STATS: Record<string, { label: string; icon: string }> = {
  attack: { label: "attack", icon: "\u2694" },
  defense: { label: "defence", icon: "\u26E8" },
  moveSpeed: { label: "speed", icon: "\u27A4" },
  maxHp: { label: "health", icon: "\u2764" },
};

// One person standing in a conversation: their picture, their name, and the colour of their name plate.
interface StorySceneActor {
  sprite: string;
  label: string;
  color: string;
}

// A story told as a scene. `active` names who is talking, or "none" when a narrator speaks.
interface StoryScene {
  left: StorySceneActor;
  right: StorySceneActor;
  active: "left" | "right" | "none";
  // Where this page sits in the opening, drawn as dots under the words.
  progress?: { index: number; total: number };
  // When set, a Skip button ends the whole opening at once.
  onSkip?: () => void;
}

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing UI element #${id}`);
  return el as T;
}

export class UIManager {
  private readonly repo: SaveRepository;
  private readonly sfx: Sfx;
  private readonly onPlay: UIOptions["onPlay"];
  private readonly onExitToMenu: () => void;
  private readonly onSnapshot: UIOptions["onSnapshot"];
  /** True while the picture is being taken: the HUD is hidden and input is paused. */
  private photoMode = false;

  private session: GameSession | null = null;
  private panel: PanelState | null = null;
  private saves: CharacterSave[] = [];
  /** Heroes whose save could not be read. Kept visible so they are never lost in silence. */
  private brokenSaves: BrokenSave[] = [];
  private selectedClass: ClassId = "warrior";
  private hardcoreChoice = false;
  /** The hardcore hero who just died, if it happened this session. */
  private hardcoreEnded: MemorialEntry | null = null;
  /** True once this tab has found another tab holding its hero and stood its saving down. */
  private savesYielded = false;
  /** True once the hardcore death card has been filled in. */
  private hardcoreShown = false;
  private classRoleFilter = "all";
  private classSearch = "";
  private bestiarySearch = "";
  private codexSearch = "";
  private findSearch = "";
  /** Which diary kind the hero's page is narrowed to. "all" shows everything. */
  private diaryFilter = "all";
  /** True once the pause screen has asked before leaving the run. */
  private confirmExit = false;

  /** How many of a line the shop buys at once, so a stack is not a click-fest. */
  private shopQty = 1;
  /** How many of a square the pack sells at once, the mirror of the buy amount. */
  private sellQty = 1;
  private stashFilter: InventoryFilter = "all";
  /** A name search over the vault shelf, matching the backpack's own field. */
  private stashSearch = "";
  /** A name search over the backpack grid, so sixty pieces are a few letters away. */
  private inventorySearch = "";
  /** Set once the chain reaches the ultimate threshold, so the cue plays only once. */
  private comboChimed = false;
  private selectedSlot: number | null = null;
  private selectedEquip: string | null = null;
  private inventoryFilter: InventoryFilter = "all";
  private inventorySort: InventorySort = "default";
  private rebinding: KeybindAction | null = null;
  private padListening: PadAction | null = null;
  private touchMove = { x: 0, y: 0 };
  private touchPointer: number | null = null;
  private touchAim = { x: 0, y: 0, active: false };
  private touchAimPointer: number | null = null;
  private touchAimFired = false;
  public keybindVersion = 0;
  private preferences: GamePreferences = loadPreferences();

  private abilitySignature = "";
  private quickbarSignature = "";
  private questSignature = "";
  private buffSignature = "";
  private statusSignature = "";
  private weatherSignature = "";
  private elementSignature = "";
  private weatherKind: string | null = null;
  private bountySignature = "";
  private talentSignature = "";
  private dodgeSignature = "";
  private recallSignature = "";
  private deathSignature = "";
  private bossIntroTimer = 0;
  private lowHealthShown = false;
  private compassSignature = "";
  private minimapZone: string | null = null;
  private minimapBase: HTMLCanvasElement | null = null;
  private lastHud = 0;
  private lastMinimap = 0;
  private lastHitSound = 0;
  private lastCoinSound = 0;
  private lastXpPulse = 0;
  private lastPickupSound = 0;
  private persistTimer: number | null = null;
  private panelOpener: HTMLElement | null = null;
  // A panel leaving the screen keeps its box for one short beat so it can fade instead
  // of vanishing. This holds the timer that finishes the job, and the kind last drawn
  // so re-rendering the same panel does not replay the entrance.
  private panelAnim: number | null = null;
  private panelShownKind: string | null = null;
  /** The ask waiting for a yes/no answer (erase a hero, or begin a new cycle), and the button that asked. */
  private confirmAsk: { kind: "delete" | "ng-plus"; save: CharacterSave; opener: HTMLElement | null } | null = null;
  private minimapCollapsed = false;
  private storyBox: HTMLElement | null = null;
  /** True while the new-hero intro pages are up, so the game waits for them. */
  private introActive = false;
  // Enter or Space also turns a page, the way other games let you read on.
  private storyKeyHandler: ((event: KeyboardEvent) => void) | null = null;
  private storyTimer: number | null = null;
  private updateBoardOpener: HTMLElement | null = null;

  private readonly dom = {
    boot: must("boot-screen"),
    charSelect: must("char-select"),
    updateBoard: must("update-board"),
    updateList: must("update-list"),
    updateLatest: must("update-latest"),
    updateNote: must("update-note"),
    updateContinue: must<HTMLButtonElement>("update-continue"),
    updateBadge: must("update-badge"),
    hudUpdate: must("hud-update-board"),
    saveList: must("save-list"),
    createPanel: must("create-panel"),
    saveCount: must("save-count"),
    hud: must("hud"),
    overlay: must("overlay"),
    toasts: must("toasts"),
    abilityBar: must("ability-bar"),
    abilityShelf: must("ability-card-shelf"),
    quickbar: must("quickbar"),
    prompt: must("interact-prompt"),
    log: must("combat-log"),
    questTracker: must("quest-tracker"),
    compass: must("quest-compass"),
    tutorial: must("tutorial"),
    buffBar: must("buff-bar"),
    statusChips: must("status-chips"),
    dangerVignette: must("danger-vignette"),
    bossBar: must("boss-bar"),
    bossName: must("boss-name"),
    bossHp: must("boss-hp"),
    bossFill: must("boss-fill"),
    death: must("death-overlay"),
    deathTimer: must("death-timer"),
    minimap: must<HTMLCanvasElement>("minimap"),
    portrait: must("hud-portrait"),
    name: must("hud-name"),
    level: must("hud-level"),
    heroTitle: must("hud-title"),
    classLabel: must("hud-class"),
    elementChip: must("hud-element"),
    hpFill: must("hp-fill"),
    hpText: must("hp-text"),
    resFill: must("res-fill"),
    resText: must("res-text"),
    xpFill: must("xp-fill"),
    xpText: must("xp-text"),
    zone: must("hud-zone"),
    safe: must("hud-safe"),
    cycle: must("hud-cycle"),
    gold: must("hud-gold"),
    hudSave: must("hud-save"),
    dayPart: must("hud-daypart"),
    weatherTag: must("hud-weather"),
    streakChip: must("streak-chip"),
    comboChip: must("combo-chip"),
    arenaChip: must("arena-chip"),
    descentChip: must("descent-chip"),
    dummyChip: must("dummy-chip"),
    bountyChip: must("bounty-chip"),
    petChip: must("pet-chip"),
    talentChip: must("talent-chip"),
    dodgeChip: must("dodge-chip"),
    recallChip: must("recall-chip"),
    fpsChip: must("fps-chip"),
    deathRecap: must("death-recap"),
    bossIntro: must("boss-intro"),
    bossIntroKicker: must("boss-intro-kicker"),
    bossIntroName: must("boss-intro-name"),
    bossIntroText: must("boss-intro-text"),
    bossIntroWarning: must("boss-intro-warning"),
    touchControls: must("touch-controls"),
    touchStick: must("touch-stick"),
    touchKnob: must("touch-knob"),
    importFile: must<HTMLInputElement>("import-file"),
    confirm: must("confirm-layer"),
    confirmTitle: must("confirm-title"),
    confirmName: must("confirm-name"),
    confirmMeta: must("confirm-meta"),
    confirmPortrait: must("confirm-portrait"),
    confirmDesc: must("confirm-desc"),
    confirmGone: must("confirm-gone"),
    confirmKept: must("confirm-kept"),
    confirmNote: must("confirm-note"),
    confirmKeep: must<HTMLButtonElement>("confirm-keep"),
    confirmDelete: must<HTMLButtonElement>("confirm-delete"),
  };

  constructor(options: UIOptions) {
    this.repo = options.repo;
    this.sfx = options.sfx;
    this.onPlay = options.onPlay;
    this.onExitToMenu = options.onExitToMenu;
    this.onSnapshot = options.onSnapshot;
    applyPreferences(this.preferences);
    setLanguage(this.preferences.language);
    this.updateMinimapLabel();
    this.bindEvents();
    this.updateBoardBadge();
    this.updateFpsVisibility();
    this.startFpsLoop();

    window.setInterval(() => {
      if (this.session && !this.session.dead) void this.persist();
    }, AUTOSAVE_MS);
  }

  /** Boot hand-off: a new patch is read on the update board over the hero list. */
  async startup(): Promise<void> {
    await this.showCharacterSelect();
    if (hasUnreadUpdates()) this.showUpdateBoard();
  }

  /** The update board, either on launch, from the hero list, or from inside the game. */
  private showUpdateBoard(): void {
    this.updateBoardOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.dom.updateList.innerHTML = updateBoardHtml();
    this.dom.updateLatest.textContent = `v${LATEST_UPDATE.version}`;
    const unread = unreadUpdateCount();
    this.dom.updateNote.textContent = unread > 0
      ? `${unread} new update${unread === 1 ? "" : "s"} since your last visit.`
      : "You are all caught up. Older notes are kept below.";
    this.dom.updateBoard.classList.remove("hidden");
    this.dom.updateBoard.setAttribute("aria-hidden", "false");
    this.refreshTouchVisibility();
    this.sfx.ui();
    requestAnimationFrame(() => this.dom.updateContinue.focus());
  }

  private closeUpdateBoard(): void {
    if (this.dom.updateBoard.classList.contains("hidden")) return;
    this.dom.updateBoard.classList.add("hidden");
    this.dom.updateBoard.setAttribute("aria-hidden", "true");
    markUpdatesSeen();
    this.updateBoardBadge();
    this.refreshTouchVisibility();
    const opener = this.updateBoardOpener;
    this.updateBoardOpener = null;
    if (opener?.isConnected && !opener.closest(".hidden")) opener.focus();
  }

  private updateBoardBadge(): void {
    const unread = unreadUpdateCount();
    this.dom.updateBadge.classList.toggle("hidden", unread === 0);
    this.dom.updateBadge.textContent = unread > 9 ? "9+" : String(unread);
  }

  get modalOpen(): boolean {
    return this.panel !== null
      || this.confirmAsk !== null
      || this.introActive
      || !this.dom.updateBoard.classList.contains("hidden")
      || !this.dom.tutorial.classList.contains("hidden");
  }

  /** True while the ask-again modal is up, so gamepad menus wait their turn. */
  get confirmOpen(): boolean {
    return this.confirmAsk !== null;
  }

  get touchVector(): { x: number; y: number } {
    return this.touchMove;
  }

  /** Aim direction from the touch aim stick, and whether it was just released (fire). */
  get touchAimState(): { x: number; y: number; active: boolean } {
    return this.touchAim;
  }

  /** True once after the aim stick is released with a real drag. Reading it clears it. */
  takeTouchAimFire(): boolean {
    const fired = this.touchAimFired;
    this.touchAimFired = false;
    return fired;
  }

  /** A card per unreadable hero, so it can be rescued or cleared instead of vanishing. */
  private brokenSavesHtml(): string {
    if (this.brokenSaves.length === 0) return "";
    const rows = this.brokenSaves
      .map(
        (entry) => `<div class="broken-save" data-id="${esc(entry.id)}">
          <div class="broken-save-text">
            <strong>${esc(entry.name || "Unnamed hero")}</strong>
            <span class="small muted">${esc(entry.reason)}</span>
          </div>
          <div class="broken-save-actions">
            <button class="btn small" data-action="rescue-save" data-id="${esc(entry.id)}">Download it</button>
            <button class="btn small danger" data-action="delete-save" data-id="${esc(entry.id)}">Delete</button>
          </div>
        </div>`,
      )
      .join("");
    return `<div class="broken-saves">
      <div class="small-title">Heroes that could not be opened</div>
      <p class="small muted">Their data is still on this device. Download the file to keep it, or delete it to clear the slot.</p>
      ${rows}
    </div>`;
  }

  private async renderSelect(): Promise<void> {
    try {
      const { saves, broken } = await this.repo.listWithProblems();
      this.saves = saves;
      this.brokenSaves = broken;
    } catch (err) {
      const advice = STORAGE_ADVICE[classifyStorageError(err)];
      this.dom.saveList.innerHTML = `<div class="empty-state storage-advice"><strong>${esc(advice.title)}</strong><ul>${advice.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ul></div>`;
      this.setSaveStatus(t("heroesFailed"), "bad");
      return;
    }
    this.setSaveStatus(t("heroesLoaded"), "good");
    this.dom.saveList.innerHTML = characterSelectHtml(this.saves, claimedHeroIds(this.saves)) + this.brokenSavesHtml();
    this.dom.saveCount.textContent = `${this.saves.length}/${MAX_CHARACTERS} heroes`;
  }

  async showCharacterSelect(): Promise<void> {
    // Hand the hero back before the run is forgotten, so another tab may open it at once.
    if (this.session) releaseHero(this.session.save.id);
    this.session = null;
    this.sfx.stopMusic();
    this.clearStoryBox();
    this.introActive = false;
    this.closeConfirm(false);
    this.closePanel(false);
    this.dom.hud.classList.add("hidden");
    this.fadeBoot();
    this.dom.charSelect.classList.remove("hidden");
    this.dom.death.classList.add("hidden");
    this.dom.tutorial.classList.add("hidden");
    this.dom.compass.classList.add("hidden");
    this.dom.touchControls.classList.add("hidden");
    this.dom.log.innerHTML = "";
    await this.renderSelect();
    this.updateBoardBadge();
  }

  // The loading screen dissolves instead of blinking out of existence.
  private fadeBoot(): void {
    const boot = this.dom.boot;
    if (boot.classList.contains("hidden")) return;
    boot.classList.add("boot-out");
    window.setTimeout(() => {
      boot.classList.remove("boot-out");
      boot.classList.add("hidden");
    }, 300);
  }

  // A short wash of the game's own dark tone as the world takes over.
  private flashEnter(): void {
    const layer = document.getElementById("screen-fade");
    if (!layer) return;
    layer.classList.remove("enter");
    // Restart the animation even when two entrances land back to back.
    void layer.offsetWidth;
    layer.classList.add("enter");
    window.setTimeout(() => layer.classList.remove("enter"), 420);
  }

  attachSession(session: GameSession): void {
    this.session = session;
    this.applyAutoPotion();
    this.panel = null;
    this.closeConfirm(false);
    this.dom.overlay.classList.add("hidden");
    this.dom.overlay.setAttribute("aria-hidden", "true");
    this.dom.overlay.innerHTML = "";
    this.dom.charSelect.classList.add("hidden");
    this.dom.boot.classList.add("hidden");
    this.flashEnter();
    this.dom.hud.classList.remove("hidden");
    this.selectedSlot = null;
    this.selectedEquip = null;
    this.inventoryFilter = "all";
    this.inventorySort = "default";
    this.abilitySignature = "";
    this.quickbarSignature = "";
    this.questSignature = "";
    this.compassSignature = "";
    this.buffSignature = "";
    this.minimapZone = null;
    this.logLines = [];
    this.dom.log.replaceChildren();
    this.showTutorialIfNeeded();
    this.refreshTouchVisibility();
    const opener = this.panelOpener;
    this.panelOpener = null;
    if (opener?.isConnected) opener.focus();

    const def = session.classInfo;
    this.dom.portrait.style.borderColor = classColor(def.id);
    const frame = portraitFrame(def.sprite);
    this.dom.portrait.style.backgroundImage = `url('${import.meta.env.BASE_URL}assets/portraits.png')`;
    // Percentage placement keeps the right face when the HUD shrinks the frame.
    this.dom.portrait.style.backgroundSize = "500% 500%";
    this.dom.portrait.style.backgroundPosition = `${frame.col * 25}% ${frame.row * 25}%`;
    this.dom.name.textContent = session.save.name;
    this.dom.classLabel.textContent = `${def.name} · ${def.role}`;
    const resourceBar = this.dom.resFill.parentElement;
    if (resourceBar) {
      resourceBar.classList.remove("rage", "energy");
      if (def.resource === "rage") resourceBar.classList.add("rage");
      if (def.resource === "energy") resourceBar.classList.add("energy");
    }
    this.rebuildAbilityBar();
    this.pushLog(`Entered ${session.zone.name}.`, "info");
    this.updateHud(true);
    this.schedulePersist();
  }

  private showTutorialIfNeeded(): void {
    // The first-steps box waits until the opening story is over, so the two never stack.
    if (this.introActive) {
      this.dom.tutorial.classList.add("hidden");
      return;
    }
    let seen = false;
    try {
      seen = localStorage.getItem(TUTORIAL_STORAGE_KEY) === "seen";
    } catch {
      seen = true;
    }
    this.dom.tutorial.classList.toggle("hidden", seen);
  }

  private dismissTutorial(): void {
    this.dom.tutorial.classList.add("hidden");
    this.refreshTouchVisibility();
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, "seen");
    } catch {
      return;
    }
  }

  /** Start toggles Settings, or closes whatever panel is already open. */
  openMenu(): void {
    if (this.confirmAsk) {
      this.closeConfirm();
      return;
    }
    this.dismissTutorial();
    if (this.panel) {
      this.closePanel();
      return;
    }
    if (!this.dom.updateBoard.classList.contains("hidden")) {
      this.closeUpdateBoard();
      return;
    }
    this.openPanel("pause");
  }

  /** B closes the current panel or confirm, the same way Escape does on a keyboard. */
  closeMenu(): void {
    if (this.confirmAsk) {
      this.closeConfirm();
      return;
    }
    if (this.panel) {
      this.closePanel();
      return;
    }
    if (!this.dom.updateBoard.classList.contains("hidden")) {
      this.closeUpdateBoard();
      return;
    }
    if (!this.dom.tutorial.classList.contains("hidden")) this.dismissTutorial();
  }

  private bindEvents(): void {
    must("btn-update-board").addEventListener("click", () => this.showUpdateBoard());
    this.dom.hudUpdate.addEventListener("click", () => this.showUpdateBoard());
    this.dom.updateContinue.addEventListener("click", () => this.closeUpdateBoard());
    must("tutorial-close").addEventListener("click", () => this.dismissTutorial());
    this.dom.quickbar.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-quickslot]");
      if (!target || !this.session) return;
      const index = Number(target.dataset.quickslot);
      if (!Number.isInteger(index)) return;
      this.useQuickSlotOrBest(index);
      this.updateHud(true);
      this.handleEvents(this.session.drainEvents());
    });
    this.dom.dummyChip.addEventListener("click", () => {
      const session = this.session;
      if (!session || !session.resetDummy()) return;
      this.handleEvents(session.drainEvents());
      this.updateHud(true);
    });
    this.dom.talentChip.addEventListener("click", () => {
      if (!this.session) return;
      this.openPanel("talents");
    });
    this.dom.questTracker.addEventListener("click", (event) => {
      if (!(event.target as HTMLElement).closest("[data-quest-fold]")) return;
      this.preferences = updatePreferences({ questTrackerCollapsed: !this.preferences.questTrackerCollapsed });
      this.applyQuestFold();
    });

    this.dom.charSelect.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action='open-memorial']");
      if (!target) return;
      this.openPanel("memorial");
    });
    this.dom.saveList.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
      if (!target) return;
      void this.onSelectAction(target.dataset.action ?? "", target.dataset.id ?? "", target.dataset.class as ClassId | undefined);
    });

    this.dom.createPanel.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
      if (!target) return;
      const action = target.dataset.action ?? "";
      if (action === "select-class" && target.dataset.class) {
        this.selectedClass = target.dataset.class as ClassId;
        this.updateClassSelection();
        this.sfx.ui();
      } else if (action === "class-role-filter") {
        this.classRoleFilter = target.dataset.value ?? "all";
        this.updateClassListing();
        this.sfx.ui();
      } else if (action === "cancel-create") {
        this.dom.createPanel.classList.add("hidden");
        this.dom.saveList.classList.remove("hidden");
        this.sfx.ui();
      } else if (action === "create-character") {
        void this.createHero();
      }
    });

    must("btn-import-save").addEventListener("click", () => this.dom.importFile.click());
    must("minimap-toggle").addEventListener("click", () => this.toggleMinimap());
    // Tapping the small map itself opens the full one: big enough to plan a route on.
    // It is focusable, so Enter and Space have to do the same as a tap.
    this.dom.minimap.addEventListener("click", () => this.openPanel("map"));
    this.dom.minimap.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      this.openPanel("map");
    });
    this.dom.minimap.style.cursor = "pointer";
    this.dom.confirmKeep.addEventListener("click", () => this.closeConfirm());
    this.dom.confirmDelete.addEventListener("click", () => void this.acceptConfirm());
    // Clicking the dim backdrop behind the box cancels, like Escape does.
    this.dom.confirm.addEventListener("click", (event) => {
      if (event.target === this.dom.confirm) this.closeConfirm();
    });
    // A hardcore hero never respawns, so the death card carries its own way out.
    this.dom.death.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action='hardcore-done']");
      if (target) void this.showCharacterSelect();
    });
    this.dom.updateBoard.addEventListener("click", (event) => {
      if (event.target === this.dom.updateBoard) this.closeUpdateBoard();
    });

    this.dom.createPanel.addEventListener("input", (event) => {
      const target = event.target as HTMLInputElement;
      if (!target.matches("[data-class-search]")) return;
      this.classSearch = target.value;
      this.updateClassListing();
    });
    this.dom.importFile.addEventListener("change", () => {
      const file = this.dom.importFile.files?.[0];
      this.dom.importFile.value = "";
      if (file) void this.importFile(file);
    });

    this.dom.abilityBar.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-cast]");
      const cast = target?.dataset.cast;
      if (!cast) return;
      this.sfx.ui();
      window.dispatchEvent(new CustomEvent("realm:cast", { detail: cast }));
    });

    // A skill shows its card on hover, on keyboard focus and on a finger held down,
    // so the same description is readable with a mouse, a keyboard or a thumb.
    const showCard = (event: Event) => {
      const slot = (event.target as HTMLElement).closest<HTMLElement>("[data-card]");
      this.showAbilityCard(slot?.dataset.card ?? null);
    };
    const hideCard = (event: Event) => {
      const next = (event as MouseEvent).relatedTarget as HTMLElement | null;
      const stillInside = next?.closest<HTMLElement>("[data-card]");
      if (stillInside) return;
      this.showAbilityCard(null);
    };
    this.dom.abilityBar.addEventListener("mouseover", showCard);
    this.dom.abilityBar.addEventListener("mouseout", hideCard);
    this.dom.abilityBar.addEventListener("focusin", showCard);
    this.dom.abilityBar.addEventListener("focusout", hideCard);
    // A tap on a slot also opens the card, which is the only way to read one on a phone.
    this.dom.abilityBar.addEventListener("pointerdown", showCard);
    this.dom.abilityBar.addEventListener("pointerleave", () => this.showAbilityCard(null));

    for (const button of Array.from(document.querySelectorAll<HTMLElement>("[data-panel]"))) {
      button.addEventListener("click", () => this.openPanel(button.dataset.panel as PanelState["kind"]));
    }

    this.dom.overlay.addEventListener("click", (event) => {
      if (event.target === this.dom.overlay) {
        this.closePanel();
        return;
      }
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
      if (!target) {
        const equip = (event.target as HTMLElement).closest<HTMLElement>("[data-equip]");
        if (equip && this.panel?.kind === "inventory") {
          this.selectedEquip = equip.dataset.equip ?? null;
          this.selectedSlot = null;
          this.renderPanel();
          return;
        }
        const slot = (event.target as HTMLElement).closest<HTMLElement>("[data-slot]");
        if (slot && this.panel?.kind === "inventory") {
          this.selectedSlot = Number(slot.dataset.slot);
          if (Number.isNaN(this.selectedSlot)) this.selectedSlot = null;
          this.selectedEquip = null;
          this.renderPanel();
        }
        return;
      }
      void this.onPanelAction(target.dataset.action ?? "", target);
    });

    this.dom.overlay.addEventListener("input", (event) => {
      const input = event.target as HTMLInputElement;
      if (input.id === "volume-range") this.sfx.setVolume(Number(input.value) / 100);
      if (input.id === "music-range") this.sfx.setMusicVolume(Number(input.value) / 100);
      if (input.id === "settings-search") this.filterSettings(input.value);
      if (input.matches("[data-inv-search]")) {
        this.inventorySearch = input.value;
        this.redrawPanelKeepingFocus("[data-inv-search]");
      }
      if (input.matches("[data-stash-search]")) {
        this.stashSearch = input.value;
        this.redrawPanelKeepingFocus("[data-stash-search]");
      }
      if (input.matches("[data-find-search]")) {
        this.findSearch = input.value;
        const section = this.dom.overlay.querySelector("#journal-find");
        if (section && this.session) {
          const caret = input.selectionStart ?? input.value.length;
          section.outerHTML = findSectionHtml(this.session, this.findSearch);
          const again = this.dom.overlay.querySelector<HTMLInputElement>("[data-find-search]");
          if (again) {
            again.focus();
            again.setSelectionRange(caret, caret);
          }
        }
      } else if (input.matches("[data-codex-search]")) {
        this.codexSearch = input.value;
        const section = this.dom.overlay.querySelector("#journal-codex");
        if (section && this.session) {
          section.outerHTML = codexSectionHtml(this.session, this.codexSearch);
          const again = this.dom.overlay.querySelector<HTMLInputElement>("[data-codex-search]");
          again?.focus();
          again?.setSelectionRange(again.value.length, again.value.length);
        }
      } else if (input.matches("[data-bestiary-search]")) {
        this.bestiarySearch = input.value;
        const section = this.dom.overlay.querySelector("#journal-bestiary");
        if (section && this.session) {
          // Redraw only the list, so the field keeps focus and the caret stays put.
          const caret = input.selectionStart ?? input.value.length;
          section.outerHTML = bestiarySectionHtml(this.session, this.bestiarySearch);
          const again = this.dom.overlay.querySelector<HTMLInputElement>("[data-bestiary-search]");
          if (again) {
            again.focus();
            again.setSelectionRange(caret, caret);
          }
        }
      }
    });
    this.dom.overlay.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      if (input.id === "mute-toggle") this.sfx.setMuted(input.checked);
      if (input.id === "ui-scale") {
        const scale = Number(input.value) === 1.5 ? 1.5 : Number(input.value) === 1.25 ? 1.25 : 1;
        this.preferences = updatePreferences({ uiScale: scale });
      }
      if (input.id === "contrast-toggle") this.preferences = updatePreferences({ highContrast: input.checked });
      if (input.id === "text-size-select") {
        const size = Number(input.value) === 1.15 ? 1.15 : Number(input.value) === 1.3 ? 1.3 : 1;
        this.preferences = updatePreferences({ textSize: size });
      }
      if (input.id === "color-blind-select") {
        const mode = input.value === "protan" || input.value === "deutan" ? input.value : "normal";
        this.preferences = updatePreferences({ colorBlind: mode });
      }
      if (input.id === "motion-toggle") this.preferences = updatePreferences({ reducedMotion: input.checked });
      if (input.id === "damage-toggle") this.preferences = updatePreferences({ showDamage: input.checked });
      if (input.id === "shake-toggle") this.preferences = updatePreferences({ screenShake: input.checked });
      if (input.id === "touch-toggle") {
        this.preferences = updatePreferences({ touchControls: input.checked });
        this.refreshTouchVisibility();
      }
      if (input.id === "autoaim-toggle") this.preferences = updatePreferences({ autoAim: input.checked });
      if (input.id === "haptics-toggle") this.preferences = updatePreferences({ haptics: input.checked });
      if (input.id === "performance-toggle") this.preferences = updatePreferences({ performanceMode: input.checked });
      if (input.id === "fps-toggle") {
        this.preferences = updatePreferences({ showFps: input.checked });
        this.updateFpsVisibility();
      }
      if (input.id === "flash-toggle") this.preferences = updatePreferences({ reduceFlash: input.checked });
      if (input.id === "autopotion-toggle") {
        this.preferences = updatePreferences({ autoPotion: input.checked });
        this.applyAutoPotion();
      }
      if (input.id === "zoom-select") {
        const zoom = Number(input.value) === 1.5 ? 1.5 : Number(input.value) === 2.5 ? 2.5 : 2;
        this.preferences = updatePreferences({ cameraZoom: zoom });
      }
      if (input.id === "brightness-select") {
        const brightness = Number(input.value) === 1.2 ? 1.2 : Number(input.value) === 1.4 ? 1.4 : 1;
        this.preferences = updatePreferences({ brightness });
      }
      if (input.id === "effect-select") {
        const strength = Number(input.value) === 0.5 ? 0.5 : Number(input.value) === 1.5 ? 1.5 : 1;
        this.preferences = updatePreferences({ effectIntensity: strength });
      }
      if (input.id === "language-select") {
        const language = input.value === "tl" ? "tl" : "en";
        this.preferences = updatePreferences({ language });
        setLanguage(language);
        this.updateMinimapLabel();
        this.renderPanel();
      }
      if (input.id === "difficulty-select" && this.session) {
        this.session.setDifficulty(input.value as "story" | "normal" | "nightmare");
        void this.persist();
        this.renderPanel();
      }
      if (input.id === "settings-import" && input.files?.[0]) {
        const file = input.files[0];
        input.value = "";
        void this.importFile(file);
      }
    });

    window.addEventListener("keydown", (event) => this.onKeyDown(event));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        void this.persist();
        return;
      }
      // Back in front: a tab whose saving stood down may take the hero again, and a
      // hero it lost must be re-claimed before anything is written.
      this.reclaimOnReturn();
    });
    window.addEventListener("beforeunload", () => {
      // Fast path to the same gate every other save passes: a tab that stood its saving
      // down must not write its stale copy over another tab's evening on the way out.
      this.saveOnClose();
      // A closed tab should not make its hero look busy: hand every claim back.
      releaseAllHeroes();
    });
    window.addEventListener("pointerdown", () => this.sfx.resume(), { once: true });
    window.addEventListener("keydown", () => this.sfx.resume(), { once: true });
    this.setupTouchControls();
  }

  private setupTouchControls(): void {
    const stick = this.dom.touchStick;
    const knob = this.dom.touchKnob;
    const move = (event: PointerEvent) => {
      const rect = stick.getBoundingClientRect();
      const radius = rect.width / 2;
      let dx = event.clientX - (rect.left + radius);
      let dy = event.clientY - (rect.top + radius);
      const distance = Math.hypot(dx, dy);
      if (distance > radius * 0.8) {
        dx = (dx / distance) * radius * 0.8;
        dy = (dy / distance) * radius * 0.8;
      }
      this.touchMove = { x: dx / (radius * 0.8), y: dy / (radius * 0.8) };
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const release = () => {
      this.touchPointer = null;
      this.touchMove = { x: 0, y: 0 };
      knob.style.transform = "translate(0, 0)";
    };
    stick.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.touchPointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      move(event);
    });
    stick.addEventListener("pointermove", (event) => {
      if (this.touchPointer !== event.pointerId) return;
      event.preventDefault();
      move(event);
    });
    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);

    // Aim stick (right side): drag to point, release to fire that way.
    // A small drag does not fire, so a light touch still auto-aims at the nearest target.
    const aimPad = document.getElementById("touch-aim") as HTMLElement | null;
    const aimKnob = document.getElementById("touch-aim-knob") as HTMLElement | null;
    if (aimPad && aimKnob) {
      const AIM_DEAD_ZONE = 0.35;
      const aimMove = (event: PointerEvent) => {
        const rect = aimPad.getBoundingClientRect();
        const radius = rect.width / 2;
        let dx = event.clientX - (rect.left + radius);
        let dy = event.clientY - (rect.top + radius);
        const distance = Math.hypot(dx, dy);
        const clamp = radius * 0.8;
        if (distance > clamp) {
          dx = (dx / distance) * clamp;
          dy = (dy / distance) * clamp;
        }
        const x = dx / clamp;
        const y = dy / clamp;
        this.touchAim = { x, y, active: Math.hypot(x, y) > AIM_DEAD_ZONE };
        aimKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        aimPad.classList.toggle("active", this.touchAim.active);
      };
      const aimRelease = () => {
        if (this.touchAim.active) this.touchAimFired = true;
        this.touchAimPointer = null;
        this.touchAim = { x: 0, y: 0, active: false };
        aimKnob.style.transform = "translate(0, 0)";
        aimPad.classList.remove("active");
      };
      aimPad.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.touchAimPointer = event.pointerId;
        aimPad.setPointerCapture(event.pointerId);
        aimMove(event);
      });
      aimPad.addEventListener("pointermove", (event) => {
        if (this.touchAimPointer !== event.pointerId) return;
        event.preventDefault();
        aimMove(event);
      });
      aimPad.addEventListener("pointerup", aimRelease);
      aimPad.addEventListener("pointercancel", () => {
        this.touchAim = { x: 0, y: 0, active: false };
        this.touchAimPointer = null;
        aimKnob.style.transform = "translate(0, 0)";
        aimPad.classList.remove("active");
      });
    }

    for (const button of this.dom.touchControls.querySelectorAll<HTMLElement>("[data-touch]")) {
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        const action = button.dataset.touch ?? "";
        window.dispatchEvent(new CustomEvent("realm-touch-action", { detail: action }));
      });
    }
    this.refreshTouchVisibility();
  }

  private refreshTouchVisibility(): void {
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    const show = Boolean(this.session) && !this.modalOpen && this.dom.tutorial.classList.contains("hidden") && (coarse || this.preferences.touchControls);
    this.dom.touchControls.classList.toggle("hidden", !show);
    this.refreshTouchLabels();
  }

  private refreshTouchLabels(): void {
    const quickButtons = [
      ["quick1", this.preferences.keybinds.quick1, 0],
      ["quick2", this.preferences.keybinds.quick2, 1],
    ] as const;
    for (const [action, key, index] of quickButtons) {
      const button = this.dom.touchControls.querySelector<HTMLElement>(`[data-touch="${action}"]`);
      if (!button) continue;
      const itemId = this.session?.save.quickSlots[index];
      const count = itemId && this.session ? this.session.countItem(itemId) : null;
      button.innerHTML = count === null ? esc(key) : `${esc(key)}<span class="touch-count">${count}</span>`;
      button.setAttribute("aria-label", count === null ? `Quick slot ${index + 1}: ${key}` : `Quick slot ${index + 1}: ${key}, ${count} left`);
    }
    const interact = this.dom.touchControls.querySelector<HTMLElement>('[data-touch="interact"]');
    if (interact) interact.textContent = this.preferences.keybinds.interact;
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.repeat) return;
    // The confirm box sits on top of everything, so it takes the keys first.
    if (this.confirmAsk) {
      if (event.key === "Escape") {
        event.preventDefault();
        this.closeConfirm();
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const onDelete = document.activeElement === this.dom.confirmDelete;
        (onDelete ? this.dom.confirmKeep : this.dom.confirmDelete).focus();
        return;
      }
      return;
    }
    if (!this.dom.updateBoard.classList.contains("hidden")) {
      if (event.key === "Escape") {
        event.preventDefault();
        this.closeUpdateBoard();
        return;
      }
      if (event.key === "Tab") {
        const focusable = Array.from(this.dom.updateBoard.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])',
        )).filter((element) => element.offsetParent !== null);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !this.dom.updateBoard.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !this.dom.updateBoard.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (this.panel && event.key === "Tab") {
      const focusable = Array.from(this.dom.overlay.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !this.dom.overlay.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !this.dom.overlay.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (this.rebinding) {
      event.preventDefault();
      if (event.key === "Escape") {
        this.rebinding = null;
        this.renderPanel();
        return;
      }
      const key = keyNameFromEvent(event);
      if (!key || isReservedKeybind(key)) {
        this.toast(t("keyInvalid"), "bad");
        return;
      }
      const action = this.rebinding;
      const keybinds = { ...this.preferences.keybinds, [action]: key };
      const duplicate = (Object.entries(keybinds) as [KeybindAction, string][]).find(([other, value]) => other !== action && value === key);
      if (duplicate) {
        this.toast(t("keyTaken", { key, action: KEYBIND_LABELS[duplicate[0]] }), "bad");
        return;
      }
      this.preferences = updatePreferences({ keybinds });
      this.keybindVersion += 1;
      this.rebinding = null;
      this.renderPanel();
      this.toast(t("keyBound", { action: KEYBIND_LABELS[action], key }), "good");
      return;
    }
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") {
      if (event.key === "Escape") (event.target as HTMLElement).blur();
      return;
    }
    if (!this.dom.charSelect.classList.contains("hidden")) {
      if (event.key === "Escape" && !this.dom.createPanel.classList.contains("hidden")) {
        this.dom.createPanel.classList.add("hidden");
        this.dom.saveList.classList.remove("hidden");
      }
      return;
    }
    if (!this.session) return;
    // The new-hero intro owns the screen until its last page is closed.
    if (this.introActive) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (this.photoMode) {
        this.leavePhotoMode();
        return;
      }
      if (!this.dom.tutorial.classList.contains("hidden")) this.dismissTutorial();
      else if (this.panel) this.closePanel();
      else if (!this.session.dead) this.openPanel("pause");
      return;
    }
    if (!this.dom.tutorial.classList.contains("hidden")) return;
    if (this.panel) return;
    if (event.key === "i" || event.key === "I") {
      event.preventDefault();
      this.openPanel("inventory");
    } else if (event.key === "q" || event.key === "Q") {
      event.preventDefault();
      this.openPanel("quests");
    } else if (event.key === "t" || event.key === "T") {
      event.preventDefault();
      this.openPanel("talents");
    } else if (event.key === "v" || event.key === "V") {
      event.preventDefault();
      this.openPanel("village");
    } else if (event.key === "c" || event.key === "C") {
      event.preventDefault();
      this.openPanel("companion");
    } else if (event.key === "u" || event.key === "U") {
      event.preventDefault();
      this.showUpdateBoard();
    } else if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      this.toggleMinimap();
    } else if (event.key === "h" || event.key === "H") {
      event.preventDefault();
      this.recallHome();
    } else if (event.key === "p" || event.key === "P") {
      event.preventDefault();
      this.togglePhotoMode();
    } else if (event.key === "?" ) {
      event.preventDefault();
      this.openControlsSheet();
    } else if (keyNameFromEvent(event) === this.preferences.keybinds.quick1 || keyNameFromEvent(event) === this.preferences.keybinds.quick2) {
      event.preventDefault();
      this.useQuickSlotOrBest(keyNameFromEvent(event) === this.preferences.keybinds.quick1 ? 0 : 1);
      this.updateHud(true);
      this.handleEvents(this.session.drainEvents());
    }
  }

  /**
   * Photo mode: the HUD steps out of the way so the world can be seen whole, and the
   * next press takes the picture. Escape brings the HUD back without taking one.
   */
  private togglePhotoMode(): void {
    const session = this.session;
    if (!session || session.dead || this.panel) return;
    this.photoMode = !this.photoMode;
    document.documentElement.dataset.photo = this.photoMode ? "on" : "off";
    if (!this.photoMode) {
      void this.capturePhoto(session);
      return;
    }
    this.toast("Photo mode. Press P again to take the shot.", "info");
  }

  private leavePhotoMode(): void {
    if (!this.photoMode) return;
    this.photoMode = false;
    document.documentElement.dataset.photo = "off";
  }

  /** Take the clean frame, print the hero on it and hand it over. */
  private async capturePhoto(session: GameSession): Promise<void> {
    const card = {
      name: session.save.name,
      className: session.classInfo.name,
      level: session.save.level,
      zone: session.zone.name,
      title: session.save.title === DEFAULT_TITLE ? "" : session.save.title,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `realm-${session.save.name}-${stamp}.png`.replace(/[^a-z0-9._-]/gi, "-").toLowerCase();
    try {
      const frame = await this.onSnapshot();
      const picture = composePhoto(frame, card);
      try {
        addShot({
          thumb: makeThumb(picture),
          zone: card.zone,
          name: card.name,
          className: card.className,
          level: card.level,
          at: Date.now(),
        });
      } catch {
        // A locked-down browser can refuse a second canvas; the download below still works.
      }
      this.toast(await deliverPhoto(picture, filename), "good");
    } catch {
      this.toast("The picture could not be taken. Try again.", "bad");
    }
  }

  /**
   * Ask to go home. The hero walks back to the village shrine, dropping nothing. Blocked
   * during a boss fight, so it is never a way out of the fight you started.
   */
  private recallHome(): void {
    const session = this.session;
    if (!session || this.panel || session.dead) return;
    const moved = session.recallHome();
    this.updateHud(true);
    this.handleEvents(session.drainEvents());
    if (moved) void this.persist();
  }

  /** A one-page sheet of every control, so nobody has to guess what a key does. */
  private openControlsSheet(): void {
    if (this.panel) return;
    this.openPanel("controls");
  }

  /** The world asks the shell for sounds, so one place owns what a fight sounds like. */
  playCastSound(element: string, voice?: "strike" | "shot" | "burst" | "ward" | "summon" | "wisp"): void {
    this.sfx.cast(element, voice);
  }

  playMiss(): void {
    this.sfx.miss();
  }

  playReaction(): void {
    this.sfx.reaction();
  }

  playSlam(): void {
    this.sfx.slam();
  }

  playPerfect(): void {
    this.sfx.perfect();
  }

  /**
   * The skill button kicks when its skill is cast: the bar answers every press, so the
   * player feels the key land even when the eye is on the fight.
   */
  barPunch(abilityId: string): void {
    const button = this.dom.abilityBar.querySelector<HTMLElement>(`[data-cast="${abilityId}"]`);
    if (!button) return;
    button.classList.remove("punch");
    // Reading the offset forces the class to be seen again on a quick second cast.
    void button.offsetWidth;
    button.classList.add("punch");
    window.setTimeout(() => button.classList.remove("punch"), 220);
  }

  /**
   * Use the potion bound to a quick slot. When that slot is empty or the bottle is gone,
   * drink the best matching potion in the bag instead, so a fight is never lost to bookkeeping.
   */
  useQuickSlotOrBest(index: number): void {
    const session = this.session;
    if (!session) return;
    if (session.save.quickSlots[index]) {
      if (session.useQuickSlot(index)) return;
    }
    session.drinkBestPotion(index === 0 ? "heal" : "resource");
  }

  private async onSelectAction(action: string, id: string, classId?: ClassId): Promise<void> {
    if (action === "new-character") {
      this.selectedClass = "warrior";
      this.renderCreate("");
      this.dom.createPanel.classList.remove("hidden");
      this.dom.saveList.classList.add("hidden");
      this.sfx.ui();
      return;
    }
    if (action === "select-class" && classId) {
      this.selectedClass = classId;
      this.renderCreate("");
      return;
    }
    if (action === "rescue-save" && id) {
      const raw = await this.repo.raw(id);
      if (!raw) {
        this.toast("That hero's data could not be found on this device.", "bad");
        return;
      }
      downloadJson(`realm-broken-${id.slice(0, 8)}.json`, raw);
      this.toast("Downloaded. Keep that file — it is the hero's whole save.", "good");
      return;
    }
    if (action === "take-hero" && id) {
      // A tab left in the background keeps renewing its claim, so waiting never frees the
      // hero. The player's word overrides it; the older tab notices its claim is gone and
      // stops saving rather than writing over this one's evening.
      handOverHero(id);
      this.toast("That hero is free now. Press Play to open it here.", "info");
      await this.renderSelect();
      return;
    }
    if (!id) return;
    const save = this.saves.find((s) => s.id === id) ?? (await this.repo.get(id));
    if (!save) {
      this.toast(t("heroNotFound"), "bad");
      return;
    }
    if (action === "play") {
      this.sfx.ui();
      // One hero, one tab: two tabs playing the same hero silently overwrite each
      // other, so a hero another tab is holding is refused before it is opened.
      const claimed = heroClaimBlock(save);
      if (claimed) {
        this.toast(
          claimed.kind === "live"
            ? `${claimed.heroName} is open in another tab. Close that one first, or press Take it back if that tab is gone.`
            : `${claimed.heroName} was left open in another tab. Give it a few seconds, then try again.`,
          "bad",
        );
        return;
      }
      this.dom.charSelect.classList.add("hidden");
      try {
        await this.onPlay(save);
        claimHero(save);
        this.savesYielded = false;
      } catch {
        this.dom.charSelect.classList.remove("hidden");
        this.toast(t("heroStartFailed"), "bad");
      }
    } else if (action === "export-save") {
      downloadJson(`realm-${save.name.replace(/[^a-z0-9_-]+/gi, "-")}.json`, save);
      this.toast(t("heroExported"), "good");
    } else if (action === "delete-save") {
      this.openDeleteConfirm(save);
    }
  }

  /** Asks before erasing a hero, instead of the browser's plain confirm box. */
  private openDeleteConfirm(save: CharacterSave, opener: HTMLElement | null = null): void {
    this.openConfirm({ kind: "delete", save }, opener);
  }

  /** The same ask-again box, for beginning a new cycle. */
  private openNgPlusConfirm(opener: HTMLElement | null = null): void {
    if (!this.session) return;
    this.openConfirm({ kind: "ng-plus", save: this.session.snapshot() }, opener);
  }

  /** Fills the ask-again box for either question and shows it. */
  private openConfirm(ask: { kind: "delete" | "ng-plus"; save: CharacterSave }, opener: HTMLElement | null): void {
    this.confirmAsk = { ...ask, opener };
    const save = ask.save;
    const ng = ask.kind === "ng-plus";
    const className = getClass(save.classId).name;
    this.dom.confirm.classList.toggle("ng-plus", ng);
    this.dom.confirmTitle.textContent = ng ? t("ngPlusTitle") : t("deleteHeroTitle");
    this.dom.confirmName.textContent = save.name;
    this.dom.confirmPortrait.innerHTML = classPortrait(save.classId, 44);
    this.dom.confirmMeta.textContent = ng
      ? t("ngPlusMeta", { level: save.level, className, cycle: save.ngPlus })
      : t("deleteHeroProgress", { level: save.level, className, zone: ZONES[save.zone]?.name ?? save.zone });
    this.dom.confirmDesc.textContent = ng
      ? t("ngPlusBody", { cycle: save.ngPlus + 1 })
      : t("deleteHeroBody", { name: save.name });
    this.dom.confirmGone.textContent = ng ? t("ngPlusResets") : t("deleteHeroGone");
    this.dom.confirmKept.textContent = ng ? t("ngPlusKeeps") : t("deleteHeroExported");
    this.dom.confirmNote.textContent = ng ? t("ngPlusNote") : t("deleteHeroNote");
    this.dom.confirmKeep.textContent = ng ? t("ngPlusKeep") : t("deleteHeroKeep");
    this.dom.confirmDelete.textContent = ng
      ? t("ngPlusConfirm", { cycle: save.ngPlus + 1 })
      : t("deleteHeroConfirm");
    // Red is only for the ask that erases something.
    this.dom.confirmDelete.classList.toggle("danger", !ng);
    this.dom.confirm.classList.remove("hidden");
    this.dom.confirm.setAttribute("aria-hidden", "false");
    this.refreshTouchVisibility();
    this.sfx.ui();
    // Focus the safe choice, so a held Enter cannot erase a hero or start a cycle.
    requestAnimationFrame(() => this.dom.confirmKeep.focus());
  }

  /** Puts the ask-again box away. Focus returns to the button that opened it. */
  private closeConfirm(refocus = true): void {
    const opener = this.confirmAsk?.opener ?? null;
    this.confirmAsk = null;
    this.dom.confirm.classList.add("hidden");
    this.dom.confirm.setAttribute("aria-hidden", "true");
    this.refreshTouchVisibility();
    if (refocus && opener?.isConnected && !opener.closest(".hidden")) opener.focus();
  }

  /** Runs only on a "yes": either erases the save file, or starts the new cycle. */
  private async acceptConfirm(): Promise<void> {
    const ask = this.confirmAsk;
    if (!ask) return;
    if (ask.kind === "ng-plus") {
      this.closeConfirm(false);
      await this.beginNewGamePlus();
      return;
    }
    const save = ask.save;
    const wasPlaying = this.session?.save.id === save.id;
    this.dom.confirmDelete.disabled = true;
    this.dom.confirmKeep.disabled = true;
    try {
      await this.repo.delete(save.id);
    } catch (err) {
      this.toast(storageSummary(classifyStorageError(err)), "bad");
      this.dom.confirmDelete.disabled = false;
      this.dom.confirmKeep.disabled = false;
      this.closeConfirm();
      return;
    }
    this.dom.confirmDelete.disabled = false;
    this.dom.confirmKeep.disabled = false;
    this.closeConfirm(false);
    this.toast(t("saveDeleted", { name: save.name }), "info");
    if (wasPlaying) {
      this.closePanel(false);
      this.onExitToMenu();
      await this.showCharacterSelect();
      // Land on the hero list again, so the keyboard is not stranded on nothing.
      const next = this.dom.saveList.querySelector<HTMLElement>("[data-action='play']")
        ?? this.dom.saveList.querySelector<HTMLElement>("[data-action='new-character']");
      next?.focus();
      return;
    }
    await this.renderSelect();
    // Stay on the hero list, with focus somewhere sensible.
    const deleteButtons = this.dom.saveList.querySelectorAll<HTMLElement>("[data-action='delete-save']");
    const last = deleteButtons[deleteButtons.length - 1];
    (last ?? this.dom.saveList.querySelector<HTMLElement>("[data-action='new-character']"))?.focus();
  }

  /** Starts the next cycle and saves at once, so the reset is not left half-applied. */
  private async beginNewGamePlus(): Promise<void> {
    const session = this.session;
    if (!session || !session.startNewGamePlus()) return;
    await this.persist();
    this.closePanel();
    this.toast(t("ngPlusBegins", { cycle: session.save.ngPlus }), "good");
  }

  /** Update only the selected card and the preview, so the grid does not re-run its entrance animation. */
  private updateClassSelection(): void {
    const cards = this.dom.createPanel.querySelectorAll<HTMLElement>(".class-card");
    cards.forEach((card) => {
      const selected = card.dataset.class === this.selectedClass;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    const fresh = document.createElement("div");
    fresh.innerHTML = createPanelHtml(this.selectedClass, this.classRoleFilter, this.classSearch);
    const freshPreview = fresh.querySelector<HTMLElement>(".class-preview");
    const preview = this.dom.createPanel.querySelector<HTMLElement>(".class-preview");
    if (freshPreview && preview) preview.replaceWith(freshPreview);
    const freshTitle = fresh.querySelector<HTMLElement>(".section-title");
    const titles = this.dom.createPanel.querySelectorAll<HTMLElement>(".section-title");
    if (freshTitle && titles[0]) titles[0].replaceWith(freshTitle);
    const freshDescription = fresh.querySelector<HTMLElement>(".class-description");
    const description = this.dom.createPanel.querySelector<HTMLElement>(".class-description");
    if (freshDescription && description) description.replaceWith(freshDescription);
    // The footer names the picked class's weapon, resource and difficulty, so it has to change too.
    const freshFooter = fresh.querySelector<HTMLElement>(".create-footer");
    const footer = this.dom.createPanel.querySelector<HTMLElement>(".create-footer");
    if (freshFooter && footer) footer.replaceWith(freshFooter);
  }

  private updateClassListing(): void {
    const fresh = document.createElement("div");
    fresh.innerHTML = createPanelHtml(this.selectedClass, this.classRoleFilter, this.classSearch);
    const freshListing = fresh.querySelector<HTMLElement>(".class-listing");
    const listing = this.dom.createPanel.querySelector<HTMLElement>(".class-listing");
    if (freshListing && listing) listing.replaceWith(freshListing);
    this.dom.createPanel.querySelectorAll<HTMLElement>("[data-action='class-role-filter']").forEach((button) => {
      const selected = button.dataset.value === this.classRoleFilter;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  private toggleMinimap(): void {
    this.minimapCollapsed = !this.minimapCollapsed;
    this.dom.hud.classList.toggle("map-collapsed", this.minimapCollapsed);
    must<HTMLButtonElement>("minimap-toggle").setAttribute("aria-expanded", String(!this.minimapCollapsed));
    this.updateMinimapLabel();
  }

  private updateMinimapLabel(): void {
    const button = must<HTMLButtonElement>("minimap-toggle");
    button.setAttribute("aria-label", t(this.minimapCollapsed ? "minimapShow" : "minimapHide"));
    button.title = t("minimapToggle");
  }

  private renderCreate(name: string): void {
    this.dom.createPanel.innerHTML = createPanelHtml(this.selectedClass, this.classRoleFilter, this.classSearch, this.hardcoreChoice);
    const hardcore = this.dom.createPanel.querySelector<HTMLInputElement>("#char-hardcore");
    if (hardcore) hardcore.addEventListener("change", () => { this.hardcoreChoice = hardcore.checked; });
    const input = this.dom.createPanel.querySelector<HTMLInputElement>("#char-name");
    if (input) {
      input.value = name;
      input.focus();
      input.setSelectionRange(name.length, name.length);
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") void this.createHero();
      });
    }
  }

  private async createHero(): Promise<void> {
    const input = this.dom.createPanel.querySelector<HTMLInputElement>("#char-name");
    const error = this.dom.createPanel.querySelector<HTMLElement>("#create-error");
    const name = input?.value ?? "";
    try {
      const save = createCharacter(name, this.selectedClass, { hardcore: this.hardcoreChoice });
      await this.repo.put(save);
      this.sfx.quest();
      this.dom.charSelect.classList.add("hidden");
      this.introActive = true;
      await this.onPlay(save);
      this.showIntroPages(newHeroIntro(save.classId, save.name));
    } catch (err) {
      this.introActive = false;
      if (error) error.textContent = err instanceof Error ? err.message : "Could not create that hero.";
    }
  }

  private async importFile(file: File): Promise<void> {
    if (file.size > IMPORTS_MAX_BYTES) {
      this.toast(`${STORAGE_ADVICE.importFailed.title} The file is larger than 2 MB.`, "bad");
      return;
    }
    try {
      const data = await readJsonFile(file);
      const raw = Array.isArray(data)
        ? data
        : data && typeof data === "object" && Array.isArray((data as { saves?: unknown[] }).saves)
          ? (data as { saves: unknown[] }).saves
          : [data];
      let imported = 0;
      let failed = 0;
      const existingIds = new Set(await this.repo.ids());
      for (const entry of raw.slice(0, MAX_CHARACTERS)) {
        if (existingIds.size >= MAX_CHARACTERS) break;
        try {
          const save = migrateSave(entry);
          const isNew = !existingIds.has(save.id);
          if (isNew && existingIds.size >= MAX_CHARACTERS) break;
          await this.repo.put(save);
          existingIds.add(save.id);
          imported += 1;
        } catch {
          failed += 1;
        }
      }
      await this.renderSelect();
      if (imported > 0) {
        this.toast(`${t("importedSaves", { imported, saveWord: imported === 1 ? "save" : "saves" })}${failed ? t("importedInvalid", { failed }) : ""}.`, "good");
      } else {
        const advice = STORAGE_ADVICE.importFailed;
        this.toast(`${advice.title} ${advice.steps[0]}`, "bad");
      }
      if (this.panel?.kind === "settings") this.renderPanel();
    } catch (err) {
      const problem = classifyStorageError(err);
      const advice = STORAGE_ADVICE[problem === "unknown" ? "importFailed" : problem];
      this.toast(`${advice.title} ${advice.steps[0]}`, "bad");
    }
  }

  openPanel(kind: PanelState["kind"], id?: string): void {
    if (!this.session && kind !== "settings" && kind !== "controls" && kind !== "memorial") return;
    if (!this.panel) this.panelOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (kind === "npc" && id) this.panel = { kind, id };
    else if (kind === "shop" && id) this.panel = { kind, id };
    else if (kind === "inventory") this.panel = { kind };
    else if (kind === "quests") this.panel = { kind };
    else if (kind === "talents") this.panel = { kind };
    else if (kind === "stash") this.panel = { kind: "stash" };
    else if (kind === "village") this.panel = { kind: "village" };
    else if (kind === "companion") this.panel = { kind: "companion" };
    else if (kind === "runewords") this.panel = { kind: "runewords" };
    else if (kind === "gamble" && id) this.panel = { kind: "gamble", id };
    else if (kind === "memorial") this.panel = { kind: "memorial" };
    else if (kind === "map") this.panel = { kind: "map" };
    else if (kind === "photos") this.panel = { kind: "photos" };
    else if (kind === "pause") this.panel = { kind: "pause" };
    else if (kind === "controls") this.panel = { kind: "controls" };
    else this.panel = { kind: "settings" };
    this.selectedSlot = null;
    this.selectedEquip = null;
    this.confirmExit = false;
    this.renderPanel();
    this.updateCompass();
    this.refreshTouchVisibility();
    this.sfx.ui();
  }

  closePanel(persist = true): void {
    if (!this.panel) return;
    const opener = this.panelOpener;
    this.panel = null;
    this.panelShownKind = null;
    this.panelOpener = null;
    const overlay = this.dom.overlay;
    const panel = overlay.querySelector<HTMLElement>(".panel");
    const still = document.documentElement.dataset.motion === "reduced"
      || document.documentElement.dataset.performance === "on";
    if (this.panelAnim !== null) {
      window.clearTimeout(this.panelAnim);
      this.panelAnim = null;
    }
    const finish = () => {
      this.panelAnim = null;
      overlay.classList.remove("overlay-out");
      panel?.classList.remove("panel-out");
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden", "true");
      overlay.innerHTML = "";
      this.updateHud(true);
      this.refreshTouchVisibility();
      if (opener?.isConnected && !opener.closest(".hidden")) opener.focus();
      if (persist) this.schedulePersist();
    };
    if (still || !panel) {
      finish();
      return;
    }
    overlay.classList.add("overlay-out");
    panel.classList.add("panel-out");
    this.panelAnim = window.setTimeout(finish, 130);
  }

  private renderPanel(): void {
    if (!this.panel) return;
    if (this.panelAnim !== null) {
      window.clearTimeout(this.panelAnim);
      this.panelAnim = null;
      this.dom.overlay.classList.remove("overlay-out");
    }
    const focused = document.activeElement instanceof HTMLElement && this.dom.overlay.contains(document.activeElement)
      ? document.activeElement
      : null;
    const focusSignature = focused?.dataset.action
      ? ["action", focused.dataset.action, focused.dataset.key ?? "", focused.dataset.slot ?? "", focused.dataset.quest ?? ""]
      : null;
    let title = "Panel";
    let body = "";
    let narrow = false;
    try {
      if (this.panel.kind === "inventory" && this.session) {
        title = "Backpack & Equipment";
        body = inventoryPanelHtml(this.session, this.selectedSlot, this.selectedEquip, this.inventoryFilter, this.inventorySort, this.inventorySearch);
      } else if (this.panel.kind === "quests" && this.session) {
        title = "Journal";
        body = questsPanelHtml(this.session, this.bestiarySearch, this.diaryFilter, this.codexSearch, this.findSearch);
        narrow = true;
      } else if (this.panel.kind === "talents" && this.session) {
        title = "Talents";
        body = talentsPanelHtml(this.session);
      } else if (this.panel.kind === "pause" && this.session) {
        title = "Paused";
        body = pausePanelHtml(this.session, this.confirmExit);
        narrow = true;
      } else if (this.panel.kind === "map" && this.session) {
        const zone = this.session.zone;
        title = "Map";
        const heroLevel = this.session.save.level;
        body = mapPanelHtml(
          zone.name,
          {
            rooms: zone.portals.length,
            hostiles: this.session.monsters.filter((m) => m.state !== "dead" && !m.invulnerable).length,
            loot: zone.chests.filter((c) => !this.session!.save.openedChests.includes(c.id) && !c.id.startsWith("hunt_")).length,
            // Every place in the world with the band of creatures it holds, so a door
            // can be read before it is walked through rather than after.
            places: Object.values(ZONES).map((place) => {
              const danger = zoneStrength(place.id, heroLevel, this.session!.difficultyScale);
              return {
                name: place.name,
                level: danger ? `Lv ${danger.min}-${danger.max}` : "safe haven",
                verdict: danger?.verdict ?? "safe" as const,
                note: danger ? danger.note : null,
                here: place.id === zone.id,
                known: this.session!.save.waypoints.includes(place.id) || place.id === zone.id,
              };
            }),
          },
        );
        narrow = false;
      } else if (this.panel.kind === "photos") {
        title = "Photos";
        body = photosPanelHtml(loadShots().map((shot) => ({
          id: shot.id,
          thumb: shot.thumb,
          zone: shot.zone,
          name: shot.name,
          className: shot.className,
          level: shot.level,
          when: shotWhen(shot),
        })));
        narrow = false;
      } else if (this.panel.kind === "settings") {
        title = "Settings";
        body = settingsPanelHtml(this.session, this.sfx.currentVolume, this.sfx.isMuted, this.sfx.currentMusicVolume, this.preferences, this.rebinding, this.padListening);
        narrow = true;
      } else if (this.panel.kind === "npc" && this.session) {
        const npc = NPCS[this.panel.id];
        title = npc?.name ?? "Conversation";
        body = npcPanelHtml(this.session, this.panel.id);
        narrow = true;
      } else if (this.panel.kind === "shop") {
        title = SHOPS[this.panel.id]?.name ?? "Shop";
        body = this.session ? shopPanelHtml(this.session, this.panel.id, this.shopQty, this.sellQty) : "";
      } else if (this.panel.kind === "stash" && this.session) {
        title = "Mira's Vault";
        body = stashPanelHtml(this.session, this.stashFilter, this.stashSearch);
      } else if (this.panel.kind === "village" && this.session) {
        title = "Rebuild Eldoria";
        body = villageSection(this.session);
        narrow = true;
      } else if (this.panel.kind === "companion" && this.session) {
        title = "Companion";
        body = companionSection(this.session);
        narrow = true;
      } else if (this.panel.kind === "runewords" && this.session) {
        title = "Runewords";
        body = runewordSection(this.session);
        narrow = true;
      } else if (this.panel.kind === "memorial") {
        title = "Memorial Wall";
        body = memorialSection(readMemorial());
        narrow = true;
      } else if (this.panel.kind === "gamble" && this.session) {
        title = NPCS[this.panel.id]?.name ?? "Gambler";
        body = gamblePanelHtml(this.session, this.panel.id);
        narrow = true;
      } else if (this.panel.kind === "controls") {
        title = "Controls";
        body = controlsPanelHtml(this.preferences, this.session);
        narrow = true;
      }
    } catch (err) {
      console.warn(`[panel] ${this.panel.kind} could not be built`, err);
      narrow = true;
      body = `<div class="panel-fallback"><div class="qtitle">This page could not be opened</div>
        <div class="small muted">Something went wrong putting it together. Your hero, your gold and your gear are safe. Close this panel and try again, or open another one.</div>
        <button class="btn" data-action="close-panel">Close</button></div>`;
    }
    this.dom.overlay.innerHTML = `<section class="panel ${narrow ? "narrow" : ""}" role="document">
      <header class="panel-head"><h2 id="overlay-title">${esc(title)}</h2><button class="panel-close" data-action="close-panel" aria-label="Close">X</button></header>
      <div class="panel-body">${body}</div>
    </section>`;
    const entered = this.panelShownKind !== this.panel.kind;
    this.panelShownKind = this.panel.kind;
    this.dom.overlay.classList.remove("hidden", "overlay-out");
    this.dom.overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      const panel = this.dom.overlay.querySelector<HTMLElement>(".panel");
      if (!panel) return;
      if (entered) {
        panel.classList.add("panel-in");
        this.dom.overlay.classList.remove("overlay-in");
        void this.dom.overlay.offsetWidth;
        this.dom.overlay.classList.add("overlay-in");
        Array.from(panel.querySelectorAll<HTMLElement>(".panel-body > *")).slice(0, 8).forEach((child, index) => {
          child.style.setProperty("--stagger", String(index));
        });
      } else {
        // Same panel, new contents - a tab or a filter was clicked. A short
        // fade on the rows says the body changed without replaying the entrance.
        panel.classList.add("panel-swap");
        Array.from(panel.querySelectorAll<HTMLElement>(".panel-body > *")).slice(0, 8).forEach((child, index) => {
          child.style.setProperty("--stagger", String(index));
        });
      }
      const focusTarget = focusSignature
        ? Array.from(panel.querySelectorAll<HTMLElement>("[data-action]")).find((element) =>
            element.dataset.action === focusSignature[1]
            && (element.dataset.key ?? "") === focusSignature[2]
            && (element.dataset.slot ?? "") === focusSignature[3]
            && (element.dataset.quest ?? "") === focusSignature[4],
          )
        : null;
      (focusTarget ?? panel.querySelector<HTMLElement>(".panel-close"))?.focus();
      if (this.panel?.kind === "map") {
        this.drawFullMap();
        this.wireFullMap();
      }
    });
  }


  /** The map is a picture until its doors can be used: tapping one walks you to the next ground. */
  private mapDoorHits: { x: number; y: number; zone: ZoneId; name: string }[] = [];

  private wireFullMap(): void {
    const canvas = document.getElementById("fullmap") as HTMLCanvasElement | null;
    const session = this.session;
    if (!canvas || !session) return;
    const doors = this.mapDoorHits;
    const hint = document.getElementById("fullmap-hint");
    const canvasBox = () => canvas.getBoundingClientRect();

    const findDoor = (event: MouseEvent) => {
      const box = canvasBox();
      const mx = ((event.clientX - box.left) / box.width) * canvas.width;
      const my = ((event.clientY - box.top) / box.height) * canvas.height;
      return doors.find((door) => Math.abs(door.x - mx) <= 14 && Math.abs(door.y - my) <= 14) ?? null;
    };

    canvas.style.cursor = "default";
    canvas.addEventListener("mousemove", (event) => {
      const door = findDoor(event);
      canvas.style.cursor = door ? "pointer" : "default";
      if (!hint) return;
      if (!door) {
        hint.textContent = "Tap a gold door to travel there.";
        return;
      }

      const unlocked = session.save.waypoints.includes(door.zone);
      hint.textContent = unlocked ? `Travel to ${door.name}` : `${door.name} - not found yet`;
    });

    canvas.addEventListener("click", (event) => {
      const door = findDoor(event);
      if (!door) return;

      if (!session.save.waypoints.includes(door.zone)) {
        this.toast(`${door.name} is not found yet.`, "bad");
        return;
      }

      const moved = session.fastTravel(door.zone);
      if (!moved) return;

      this.closePanel();
      this.toast(`Travelled to ${door.name}.`, "good");
    });
  }

  /** Draws the whole zone into the map panel: walls, portals, chests, monsters and you. */
  private drawFullMap(): void {
    const session = this.session;
    const canvas = document.getElementById("fullmap") as HTMLCanvasElement | null;
    if (!session || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const zone = session.zone;
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / zone.width;
    const sy = h / zone.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#8c7b5e";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < zone.height; y += 1) {
      for (let x = 0; x < zone.width; x += 1) {
        if (!zone.blocked[y * zone.width + x]) continue;
        ctx.fillStyle = (x + y) % 2 === 0 ? "#1f1a13" : "#27211a";
        ctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
      }
    }
    const px = (x: number) => (x / (zone.width * zone.tileWidth)) * w;
    const py = (y: number) => (y / (zone.height * zone.tileHeight)) * h;
    this.mapDoorHits = [];
    for (const portal of zone.portals) {
      const dx = px(portal.x + portal.w / 2);
      const dy = py(portal.y + portal.h / 2);
      const target = ZONES[portal.targetZone];
      const unlocked = session.save.waypoints.includes(portal.targetZone);

      // A door you can use reads as a lit ring; one you have not found yet stays a plain square.
      if (unlocked) {
        ctx.beginPath();
        ctx.arc(dx, dy, 7, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffe9a8";
        ctx.lineWidth = 2;
        ctx.stroke();
        this.mapDoorHits.push({ x: dx, y: dy, zone: portal.targetZone, name: target?.name ?? "the next ground" });
      }

      ctx.fillStyle = unlocked ? "#ffd76a" : "#7a6a44";
      ctx.fillRect(dx - 4, dy - 4, 8, 8);
    }
    for (const npc of zone.npcs) {
      ctx.fillStyle = "#7fd4ff";
      ctx.fillRect(px(npc.x) - 3, py(npc.y) - 3, 6, 6);
    }
    for (const chest of zone.chests) {
      if (session.save.openedChests.includes(chest.id) || chest.id.startsWith("hunt_")) continue;
      ctx.fillStyle = "#ffd76a";
      ctx.fillRect(px(chest.x) - 3, py(chest.y) - 3, 6, 6);
    }
    for (const monster of session.monsters) {
      if (monster.state === "dead") continue;
      if (monster.invulnerable) {
        ctx.fillStyle = "#b9a377";
        ctx.fillRect(px(monster.x) - 3, py(monster.y) - 3, 6, 6);
        continue;
      }
      const boss = MONSTERS[monster.defId]?.boss;
      ctx.fillStyle = boss ? "#ff6b6b" : "#cf5f5f";
      const size = boss ? 12 : 6;
      ctx.fillRect(px(monster.x) - size / 2, py(monster.y) - size / 2, size, size);
      if (boss) {
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 1;
        ctx.strokeRect(px(monster.x) - size / 2, py(monster.y) - size / 2, size, size);
      }
    }
    // You: a bright ring so the one you are looking for is never lost in the crowd.
    const youX = px(session.save.x);
    const youY = py(session.save.y);
    ctx.beginPath();
    ctx.arc(youX, youY, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#7fd4ff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(youX, youY, 15, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }  private listenForPadButton(): void {
    const action = this.padListening;
    if (!action) return;
    const started = performance.now();
    const poll = () => {
      if (this.padListening !== action) return;
      if (performance.now() - started > 8000) {
        this.padListening = null;
        this.renderPanel();
        this.toast(t("gamepadNoButton"), "bad");
        return;
      }
      const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
      const pad = Array.from(pads).find((entry) => entry && entry.connected);
      const index = pad ? pad.buttons.findIndex((button) => button.pressed) : -1;
      if (index >= 0) {
        if (index === 9) {
          this.padListening = null;
          this.renderPanel();
          this.toast("That button is reserved for the menu.", "bad");
          return;
        }
        const holder = (Object.entries(this.preferences.padBinds) as [PadAction, number][]).find(([other, value]) => other !== action && value === index);
        this.padListening = null;
        if (holder) {
          this.renderPanel();
          this.toast(t("gamepadTaken", { index, action: PAD_LABELS[holder[0]] }), "bad");
          return;
        }
        this.preferences = updatePreferences({ padBinds: { ...this.preferences.padBinds, [action]: index } });
        this.renderPanel();
        this.toast(t("gamepadBound", { action: PAD_LABELS[action], index }), "good");
        return;
      }
      window.requestAnimationFrame(poll);
    };
    window.requestAnimationFrame(poll);
  }

  private async onPanelAction(action: string, target: HTMLElement): Promise<void> {
    if (action === "close-panel") {
      this.closePanel();
      return;
    }
    if (action === "diary-filter") {
      // Redraw only the diary, so the page stays where the reader left it.
      const next = target.dataset.value ?? "all";
      this.diaryFilter = next;
      if (this.session) {
        const section = this.dom.overlay.querySelector("#journal-diary");
        if (section) section.outerHTML = diarySectionHtml(this.session, this.diaryFilter);
      }
      return;
    }
    if (action === "rebind-key") {
      this.rebinding = (target.dataset.key ?? "") as KeybindAction;
      this.renderPanel();
      return;
    }
    if (action === "rebind-pad") {
      this.padListening = (target.dataset.key ?? "") as KeybindAction;
      this.renderPanel();
      this.listenForPadButton();
      return;
    }
    if (action === "reset-pad") {
      this.preferences = updatePreferences({ padBinds: { ...DEFAULT_PAD_BINDS } });
      this.renderPanel();
      this.toast(t("gamepadReset"), "good");
      return;
    }
    if (action === "reset-preferences") {
      if (!window.confirm("Reset every setting, switch, slider and keybind to its default? Your heroes and saves are not touched.")) return;
      this.preferences = resetPreferences();
      this.keybindVersion += 1;
      this.renderPanel();
      this.toast("Settings reset to defaults.", "good");
      return;
    }
    if (action === "reset-keys") {
      this.preferences = updatePreferences({ keybinds: { ...DEFAULT_KEYBINDS } });
      this.keybindVersion += 1;
      this.renderPanel();
      this.toast(t("keybindsReset"), "good");
      return;
    }
    if (action === "open-controls") {
      this.openPanel("controls");
      return;
    }
    if (action === "open-update-board") {
      this.showUpdateBoard();
      return;
    }
    if (action === "reset-tutorial") {
      try {
        localStorage.removeItem(TUTORIAL_STORAGE_KEY);
      } catch {
        return;
      }
      this.dismissTutorial();
      this.closePanel(false);
      this.dom.tutorial.classList.remove("hidden");
      this.refreshTouchVisibility();
      return;
    }
    if (this.panel?.kind === "stash" && action === "stash-filter") {
      this.stashFilter = (target.dataset.value ?? "all") as InventoryFilter;
      this.renderPanel();
      this.sfx.ui();
      return;
    }
    if (this.panel?.kind === "inventory" && (action === "inv-filter" || action === "inv-sort")) {
      const value = target.dataset.value ?? "";
      if (action === "inv-filter") this.inventoryFilter = value as InventoryFilter;
      else this.inventorySort = value as InventorySort;
      this.renderPanel();
      this.sfx.ui();
      return;
    }
    if (action === "export-current") {
      if (this.session) {
        const save = this.session.snapshot();
        downloadJson(`realm-${save.name.replace(/[^a-z0-9_-]+/gi, "-")}.json`, save);
        this.toast(t("heroExported"), "good");
      }
      return;
    }
    if (action === "share-card") {
      if (this.session) {
        downloadShareCard(this.session.snapshot());
        this.toast("Share card saved as a picture. Post it anywhere.", "good");
      }
      return;
    }
    if (action === "export-all") {
      const saves = await this.repo.list();
      downloadJson("realm-of-legends-saves.json", { version: 1, saves });
      this.toast(t("savesExported", { count: saves.length, saveWord: saves.length === 1 ? "save" : "saves" }), "good");
      return;
    }
    if (action === "import-file") {
      const fileInput = this.dom.overlay.querySelector<HTMLInputElement>("#settings-import");
      fileInput?.click();
      return;
    }
    if (action === "resume") {
      this.closePanel();
      return;
    }
    if (action === "cancel-exit") {
      this.confirmExit = false;
      this.renderPanel();
      return;
    }
    if (action === "save-now") {
      await this.persist();
      this.toast(t("progressSaved"), "good");
      return;
    }
    if (action === "open-inventory" || action === "open-quests" || action === "open-talents") {
      this.openPanel(action.replace("open-", "") as PanelState["kind"]);
      return;
    }
    if (action === "open-settings" || action === "open-controls" || action === "open-photos") {
      this.openPanel(action.replace("open-", "") as PanelState["kind"]);
      return;
    }
    if (action === "share-photo" || action === "delete-photo") {
      const id = target.dataset.photo ?? "";
      const shot = loadShots().find((entry) => entry.id === id);
      if (!shot) {
        this.toast("That picture is no longer here.", "bad");
        this.renderPanel();
        return;
      }
      if (action === "delete-photo") {
        removeShot(id);
        this.toast("Shot deleted.", "info");
        this.renderPanel();
        return;
      }
      const stamp = new Date(shot.at).toISOString().slice(0, 10);
      const filename = `realm-${shot.name}-${stamp}.png`.replace(/[^a-z0-9._-]/gi, "-").toLowerCase();
      try {
        this.toast(await deliverShot(shot, filename), "good");
      } catch {
        this.toast("That picture could not be saved again.", "bad");
      }
      return;
    }
    if (action === "clear-photos") {
      clearShots();
      this.toast("All shots cleared.", "info");
      this.renderPanel();
      return;
    }
    if (action === "return-menu") {
      if (!this.confirmExit) {
        this.confirmExit = true;
        this.renderPanel();
        return;
      }
      this.confirmExit = false;
      await this.persist();
      this.closePanel(false);
      this.onExitToMenu();
      await this.showCharacterSelect();
      return;
    }
    if (action === "rename-hero") {
      const current = this.session;
      if (!current) return;
      const entered = window.prompt("New name for this hero (1-16 letters):", current.save.name);
      if (entered === null) return;
      const name = current.renameHero(entered);
      this.renderPanel();
      if (!name) {
        this.toast("A name needs 1 to 16 letters.", "bad");
        return;
      }
      this.toast(`Now known as ${name}.`, "good");
      this.schedulePersist();
      return;
    }
    if (action === "delete-current") {
      const current = this.session;
      if (!current) return;
      this.openDeleteConfirm(current.snapshot(), target);
      return;
    }
    if (!this.session) return;
    if (action === "new-game-plus") {
      this.openNgPlusConfirm(target);
      return;
    }
    const session = this.session;
    const slot = Number(target.dataset.slot ?? -1);
    let changed = false;

    if (this.panel?.kind === "inventory") {
      if (action === "use" && slot >= 0) changed = session.useItem(slot);
      else if (action === "equip" && slot >= 0) changed = session.equip(slot);
      else if (action === "toggle-lock" && slot >= 0) {
        const locked = session.toggleLock(slot);
        if (locked !== null) {
          changed = true;
          this.sfx.ui();
          this.toast(locked ? "Locked. Junk-selling will skip it." : "Unlocked.", "info");
        }
      }
      else if (action === "sell" && slot >= 0) changed = session.sell(slot);
      else if (action === "bind-quick" && slot >= 0) {
        const stack = session.save.inventory[slot];
        const quick = Number(target.dataset.quick);
        if (stack && (quick === 0 || quick === 1)) {
          changed = session.bindQuickSlot(quick, stack.itemId);
          if (changed) this.toast(`${getItem(stack.itemId).name} bound to ${quick === 0 ? "Z" : "X"}.`, "good");
        }
      } else if (action === "unequip" && target.dataset.slot) {
        changed = session.unequip(target.dataset.slot as keyof CharacterSave["equipment"]);
      } else if (action === "quick-sort") {
        changed = session.sortInventory();
        if (changed) this.toast("Backpack tidied.", "good");
        else this.toast("Your backpack is already tidy.", "info");
      } else if (action === "equip-best") {
        const pieces = session.equipBestGear();
        changed = pieces > 0;
        if (changed) this.toast("Changed " + pieces + " piece" + (pieces === 1 ? "" : "s") + " of gear.", "good");
      } else if (action === "reroll-affix" && target.dataset.index !== undefined) {
        const index = Number(target.dataset.index);
        changed = target.dataset.equip
          ? session.rerollEquippedAffix(target.dataset.equip as keyof CharacterSave["equipment"], index)
          : slot >= 0
            ? session.rerollInventoryAffix(slot, index)
            : false;
        if (changed) this.sfx.level();
        else this.toast("A reroll needs gold and Iron Ore.", "bad");
      } else if (action === "toggle-wish" && target.dataset.affix) {
        const on = session.toggleWish(target.dataset.affix);
        changed = true;
        this.sfx.ui();
        this.toast(on ? "Added to your wish list." : "Taken off your wish list.", on ? "good" : "info");
      } else if (action === "socket-gem" && target.dataset.gem) {
        const held = target.dataset.equip
          ? session.save.equipment[target.dataset.equip as keyof CharacterSave["equipment"]]
          : slot >= 0 ? session.save.inventory[slot] : null;
        if (held) {
          changed = session.socketGem(held, target.dataset.gem);
          if (changed) this.sfx.level();
          else this.toast("That gem could not be set.", "bad");
        }
      } else if (action === "unsocket-gem" && target.dataset.slot && target.dataset.index !== undefined) {
        changed = session.unsocketGem(target.dataset.slot as keyof CharacterSave["equipment"], Number(target.dataset.index));
        if (changed) this.sfx.ui();
      }
      if (!changed) this.selectedSlot = null;
      else {
        this.selectedSlot = null;
        this.selectedEquip = null;
        this.sfx.ui();
      }
      this.renderPanel();
    } else if (this.panel?.kind === "shop") {
      if (action === "buy" && target.dataset.item) {
        const qty = Math.max(1, Number(target.dataset.qty) || 1);
        changed = session.buy(this.panel.id, target.dataset.item, qty);
      } else if (action === "shop-qty" && target.dataset.qty) {
        this.shopQty = Math.max(1, Math.min(10, Number(target.dataset.qty) || 1));
        this.sfx.ui();
        changed = false;
        this.renderPanel();
      } else if (action === "sell-qty" && target.dataset.qty) {
        this.sellQty = Math.max(1, Math.min(10, Number(target.dataset.qty) || 1));
        this.sfx.ui();
        changed = false;
        this.renderPanel();
      } else if (action === "sell-slot" && slot >= 0) {
        changed = session.sell(slot, this.sellQty);
      } else if (action === "upgrade-slot" && target.dataset.slot) {
        changed = session.upgradeEquipped(target.dataset.slot as keyof CharacterSave["equipment"]);
      } else if (action === "craft" && target.dataset.recipe) {
        changed = session.craft(target.dataset.recipe);
      } else if (action === "buyback" && target.dataset.index) {
        const index = Number(target.dataset.index);
        if (Number.isInteger(index) && session.buyBack(index)) changed = true;
      } else if (action === "buyback-all") {
        const leftBefore = session.buybackList.length;
        const count = session.buyBackAll();
        const leftAfter = session.buybackList.length;
        const undoable = leftBefore - leftAfter;
        const message = count > 0
          ? `Bought back ${count} ${count === 1 ? "item" : "items"} from ${undoable} sale${undoable === 1 ? "" : "s"}.`
          : "Nothing could be bought back.";
        this.toast(leftAfter > 0 && count > 0 ? `${message} ${leftAfter} sale${leftAfter === 1 ? "" : "s"} still open.` : message, count > 0 ? "good" : "info");
        changed = count > 0;
      } else if (action === "sell-materials") {
        const gained = session.sellAllMaterials();
        changed = gained > 0;
        if (changed) this.toast(`Sold everything spare for ${gained} gold.`, "good");
      } else if (action === "sell-junk") {
        const gained = session.sellAllJunk();
        changed = gained > 0;
        if (changed) this.toast(`Swept the junk gear out for ${gained} gold.`, "good");
        else this.toast("No junk gear in the bag. " + "Everything left is worn or worth keeping.", "info");
      } else if (action === "toggle-junk-filter") {
        session.autoSalvageJunk = !session.autoSalvageJunk;
        changed = true;
        this.toast(session.autoSalvageJunk ? "Junk filter on: commons and uncommons turn into ore as they drop." : "Junk filter off: everything drops into the bag again.", "info");
      } else if (action === "fuse-gem" && target.dataset.gem) {
        const made = session.fuseGems(target.dataset.gem);
        changed = made !== null;
        if (changed) this.toast("Three stones became one better one.", "good");
      }
      if (changed) this.sfx.coin();
      this.renderPanel();
    } else if (this.panel?.kind === "stash") {
      if (action === "stash-deposit" && slot >= 0) {
        changed = session.depositToStash(slot);
      } else if (action === "stash-withdraw" && slot >= 0) {
        changed = session.withdrawFromStash(slot);
      } else if (action === "stash-materials") {
        changed = session.depositAllMaterials() > 0;
      } else if (action === "stash-all") {
        changed = session.depositAllGear() > 0;
      } else if (action === "stash-take-all") {
        changed = session.withdrawAllFromStash() > 0;
      } else if (action === "stash-sort") {
        changed = session.sortStash();
        if (!changed) this.toast("The vault is already tidy.", "info");
      } else if (action === "stash-upgrade") {
        changed = session.upgradeStash();
        if (changed) this.sfx.coin();
      }
      if (changed) this.sfx.ui();
      this.renderPanel();
    } else if (this.panel?.kind === "village") {
      if (action === "rebuild-village" && target.dataset.village) {
        changed = session.rebuildVillage(target.dataset.village);
        if (changed) this.sfx.coin();
      } else if (action === "open-runewords") {
        this.openPanel("runewords");
        return;
      }
      if (changed) this.sfx.ui();
      this.renderPanel();
    } else if (this.panel?.kind === "companion") {
      if (action === "hatch-companion") {
        changed = session.hatchCompanion();
        if (changed) this.sfx.level();
      } else if (action === "wear-pet-gear" && target.dataset.item) {
        changed = session.wearPetGear(target.dataset.item);
      } else if (action === "remove-pet-gear" && target.dataset.slot) {
        changed = session.removePetGear(target.dataset.slot as "collar" | "charm");
      } else if (action === "teach-pet-skill" && target.dataset.skill) {
        changed = session.teachPetSkill(target.dataset.skill);
        if (changed) this.sfx.level();
      }
      if (changed) this.sfx.ui();
      this.renderPanel();
    } else if (this.panel?.kind === "quests") {
      if (action === "claim-bounty" && target.dataset.bounty) {
        changed = session.claimBounty(target.dataset.bounty);
        if (changed) {
          this.sfx.coin();
          this.bountySignature = "";
        }
      } else if (action === "pin-quest" && target.dataset.quest) {
        changed = session.pinQuest(target.dataset.quest);
        if (changed) this.toast(session.save.pinnedQuest ? "Quest pinned to the tracker." : "Pin cleared.", "good");
      } else if (action === "claim-journey") {
        const claimed = session.claimJourney();
        changed = claimed > 0;
        if (changed) {
          this.sfx.coin();
          this.toast(`Journey reward claimed (${claimed}).`, "good");
        }
      } else if (action === "enter-arena") {
        changed = session.enterArena();
        if (changed) {
          this.toast("You step into the Hollow Ring.", "good");
          this.closePanel(false);
        }
      } else if (action === "leave-arena") {
        changed = session.leaveArena();
        if (changed) this.toast("You step out of the ring.", "info");
      } else if (action === "claim-daily") {
        changed = session.claimDaily();
        if (changed) {
          this.sfx.coin();
          this.toast(`Daily streak: ${session.save.dailyStreak} day${session.save.dailyStreak === 1 ? "" : "s"}.`, "good");
        }
      } else if (action === "enter-descent") {
        changed = session.enterDescent();
        if (changed) {
          this.toast("You start down the Endless Descent.", "good");
          this.closePanel(false);
        }
      } else if (action === "enter-descent-shared") {
        const field = this.dom.overlay.querySelector<HTMLInputElement>("[data-descent-seed]");
        const typedDigits = (field?.value ?? "").replace(/[^0-9]/g, "");
        const seed = parseDescentSeed(field?.value);
        const error = this.dom.overlay.querySelector<HTMLElement>("[data-descent-seed-error]");
        if (!seed) {
          // Say why the seed was refused instead of quietly starting a different run.
          const message = typedDigits
            ? `That seed is out of range. Seeds run from 1 to ${DESCENT_SEED_MAX.toLocaleString("en-US")} - paste the exact digits your friend copied.`
            : "Paste a friend's seed first.";
          if (error) {
            error.textContent = message;
            error.hidden = false;
          }
          this.toast(message, "bad");
        } else {
          if (error) error.hidden = true;
          changed = session.enterDescent(seed);
          if (changed) {
            this.toast(`Racing seed ${seed}.`, "good");
            this.closePanel(false);
          }
        }
      } else if (action === "leave-descent") {
        changed = session.leaveDescent();
        if (changed) this.toast("You climb out of the Descent.", "info");
      } else if (action === "choose-boon" && target.dataset.boon) {
        changed = session.chooseDescentBoon(target.dataset.boon);
        if (changed) this.sfx.level();
      } else if (action === "cash-shards") {
        changed = session.cashOutShards();
        if (changed) this.sfx.coin();
      } else if (action === "buy-relic" && target.dataset.relic) {
        changed = session.buyDescentRelic(target.dataset.relic);
        if (changed) this.sfx.level();
      } else if (action === "set-pact" && target.dataset.level) {
        changed = session.setDescentPact(Number(target.dataset.level));
        if (changed) this.toast(`Risk set to ${session.pact.name}.`, "info");
      } else if (action === "enter-gauntlet") {
        changed = session.enterGauntlet();
        if (changed) {
          this.toast("The gauntlet begins. Every name, one after another.", "good");
          this.closePanel(false);
        }
      } else if (action === "leave-gauntlet") {
        changed = session.leaveGauntlet();
        if (changed) this.toast("You leave the gauntlet.", "info");
      } else if (action === "share-seed" && target.dataset.seed) {
        const seed = target.dataset.seed;
        void navigator.clipboard?.writeText(seed).then(
          () => this.toast(`Seed ${seed} copied.`, "good"),
          () => this.toast(`Seed ${seed}`, "info"),
        );
      } else if (action === "save-loadout") {
        const name = window.prompt("Name this gear set", `Set ${session.save.loadouts.length + 1}`);
        if (name !== null) {
          changed = session.saveLoadout(name);
          if (changed) this.toast("Gear set saved.", "good");
        }
      } else if (action === "wear-loadout" && target.dataset.index !== undefined) {
        changed = session.wearLoadout(Number(target.dataset.index));
        if (changed) this.sfx.level();
      } else if (action === "delete-loadout" && target.dataset.index !== undefined) {
        changed = session.deleteLoadout(Number(target.dataset.index));
        if (changed) this.toast("Gear set forgotten.", "info");
      } else if (action === "buy-aura" && target.dataset.aura) {
        changed = session.buyAura(target.dataset.aura);
        if (changed) {
          this.sfx.level();
          this.toast("Aura bought and worn.", "good");
        }
      } else if (action === "wear-aura") {
        changed = session.wearAura(target.dataset.aura || null);
        if (changed) this.toast("Look changed.", "info");
      } else if (action === "fast-travel" && target.dataset.zone) {
        const zone = target.dataset.zone as Parameters<GameSession["fastTravel"]>[0];
        changed = session.fastTravel(zone);
        if (changed) {
          this.toast(`Travelled to ${session.zone.name}.`, "good");
          this.closePanel(false);
        }
      } else if (action === "set-title" && target.dataset.title) {
        changed = session.setTitle(target.dataset.title);
        if (changed) this.toast(`You now go by ${target.dataset.title}.`, "good");
      } else if (action === "claim-achievement" && target.dataset.id) {
        changed = session.claimAchievement(target.dataset.id);
        if (changed) this.sfx.coin();
      } else if (action === "claim-all-achievements") {
        const paid = session.claimAllAchievements();
        changed = paid > 0;
        if (changed) {
          this.sfx.coin();
          this.toast(`Collected ${paid} reward${paid === 1 ? "" : "s"}.`, "good");
        }
      } else if (action === "torment-up" || action === "torment-down") {
        changed = session.setTorment(session.save.torment + (action === "torment-up" ? 1 : -1));
        if (changed) this.toast(session.tormentInfo.name, "good");
      }
      this.renderPanel();
    } else if (this.panel?.kind === "talents") {
      if (action === "learn-talent" && target.dataset.talent) {
        changed = session.learnTalent(target.dataset.talent);
        if (changed) this.sfx.level();
      }
      this.renderPanel();
    } else if (this.panel?.kind === "npc") {
      if (action === "accept-quest" && target.dataset.quest) {
        changed = session.acceptQuest(target.dataset.quest);
        if (changed) this.sfx.quest();
      } else if (action === "turnin-quest" && target.dataset.quest) {
        changed = session.turnInQuest(target.dataset.quest);
        if (changed) this.sfx.level();
      } else if (action === "turnin-all-quests" && target.dataset.npc) {
        const turnedIn = session.turnInReadyQuests(target.dataset.npc);
        if (turnedIn > 0) {
          this.sfx.level();
          this.toast(`Turned in ${turnedIn} quest${turnedIn === 1 ? "" : "s"}.`, "good");
        } else {
          this.toast("Nothing here is ready to turn in.", "info");
        }
        changed = true;
      } else if (action === "pick-reward" && target.dataset.quest && target.dataset.index) {
        changed = session.pickQuestReward(target.dataset.quest, Number(target.dataset.index));
        if (changed) this.sfx.level();
      } else if (action === "npc-choice" && target.dataset.npc && target.dataset.choice) {
        changed = session.pickNpcChoice(target.dataset.npc, target.dataset.choice as "kind" | "rude");
        if (changed) this.sfx.level();
      } else if (action === "friend-gift" && target.dataset.npc) {
        changed = session.giveFriendGift(target.dataset.npc);
        if (changed) this.sfx.level();
      } else if (action === "claim-keepsake" && target.dataset.npc) {
        changed = session.claimKeepsake(target.dataset.npc);
        if (changed) this.sfx.level();
      } else if (action === "heal") {
        changed = session.healAtNpc();
        if (changed) this.sfx.heal();
      } else if (action === "buy-blessing" && target.dataset.blessing) {
        changed = session.buyBlessing(target.dataset.blessing);
        if (changed) {
          this.sfx.heal();
          this.buffSignature = "";
        }
      } else if (action === "respec-talents") {
        changed = session.respecTalents();
        if (changed) this.sfx.level();
      } else if (action === "open-shop" && target.dataset.shop) {
        this.openPanel("shop", target.dataset.shop);
        return;
      } else if (action === "open-gamble" && target.dataset.npc) {
        this.openPanel("gamble", target.dataset.npc);
        return;
      } else if (action === "gamble" && target.dataset.kind) {
        changed = session.gamble(target.dataset.kind as "weapon" | "armor" | "trinket");
        if (changed) this.sfx.level();
      } else if (action === "open-stash") {
        this.openPanel("stash");
        return;
      }
      this.renderPanel();
    }

    this.updateHud(true);
    if (changed) this.schedulePersist();
    this.handleEvents(session.drainEvents());
  }

  private rebuildAbilityBar(): void {
    if (!this.session) return;
    const signature = `${this.session.classInfo.id}:${this.session.save.level}`;
    if (signature === this.abilitySignature) return;
    this.abilitySignature = signature;
    this.dom.abilityBar.innerHTML = abilityBarHtml(this.session);
    // The cards live in the bar's own markup, parked off screen until a slot is hovered or focused,
    // so a phone player can tap-and-hold a skill and read exactly what it does.
    this.dom.abilityShelf.innerHTML = abilityCardsHtml(this.session);
    this.showAbilityCard(null);
    // Paint the bar in the hero's own colour, so the kit reads as one family.
    const tint = this.dom.abilityBar.querySelector<HTMLElement>(".ability-tint");
    this.dom.abilityBar.style.setProperty("--class-tint", tint?.dataset.tint ?? "#e8c07d");
  }

  private abilityCardShown: string | null = null;

  /** Tracks which skills were cooling last frame, so a returning skill can ping once. */
  private wasCooling = new Map<string, boolean>();

  /**
   * Opens one skill's card and closes the rest. Every card is already built beside the
   * bar, so showing one is a pair of class changes - no markup is made on hover.
   */
  private showAbilityCard(abilityId: string | null): void {
    if (this.abilityCardShown === abilityId) return;
    this.abilityCardShown = abilityId;
    for (const card of Array.from(this.dom.abilityShelf.querySelectorAll<HTMLElement>(".ability-card"))) {
      card.classList.toggle("shown", abilityId !== null && card.dataset.cardId === abilityId);
    }
    this.dom.abilityShelf.classList.toggle("open", abilityId !== null);
  }

  private rebuildQuickbar(): void {
    if (!this.session) return;
    const [a, b] = this.session.save.quickSlots;
    const signature = `${a ?? ""}:${a ? this.session.countItem(a) : 0}:${b ?? ""}:${b ? this.session.countItem(b) : 0}:${Math.ceil(this.session.potionCooldown * 10)}:${this.preferences.keybinds.quick1}:${this.preferences.keybinds.quick2}`;
    if (signature === this.quickbarSignature) return;
    this.quickbarSignature = signature;
    this.dom.quickbar.innerHTML = quickbarHtml(this.session, [this.preferences.keybinds.quick1, this.preferences.keybinds.quick2]);
    this.refreshTouchLabels();
  }

  /** The compass target worked out last frame, and the inputs it was worked out from. */
  private compassTarget: { x: number; y: number; label: string; zone?: string; stay?: boolean } | null = null;
  private compassTargetSignature = "";

  private updateCompass(): void {
    const session = this.session;
    if (!session || session.dead || this.panel) {
      this.dom.compass.classList.add("hidden");
      this.compassSignature = "";
      this.compassTargetSignature = "";
      return;
    }
    const save = session.save;
    // Picking a target walks the quest list and the world, so the answer is remembered
    // between frames and only worked out again when something it depends on changed:
    // the zone, any quest's progress, or a gather cooldown coming back up.
    const questSignature = save.quests
      .map((state) => `${state.id}:${state.completed ? 1 : 0}:${state.completions}:${state.progress.join(",")}:${state.exploredZones?.join(",") ?? ""}`)
      .join("|");
    const targetSignature = `${session.zone.id}::${questSignature}::${Math.floor(save.playtime)}`;
    const target = targetSignature === this.compassTargetSignature
      ? this.compassTarget
      : this.pickCompassTarget(session);
    this.compassTargetSignature = targetSignature;
    this.compassTarget = target;

    if (!target) {
      this.dom.compass.classList.add("hidden");
      this.compassSignature = "";
      return;
    }

    const dx = target.x - save.x;
    const dy = target.y - save.y;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const dirs = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
    const direction = dirs[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
    const signature = `${target.label}:${Math.round(distance / 4)}:${direction}:${target.stay ?? false}`;
    if (signature === this.compassSignature) return;
    this.compassSignature = signature;
    this.dom.compass.innerHTML = `<span class="compass-arrow" style="transform:rotate(${angle}rad)">➤</span>
      <span class="compass-copy"><b>${esc(target.label)}</b><span>${target.stay ? "Objective progress advances while you remain here." : `${direction} · ${Math.max(1, Math.round(distance / 10))}m${target.zone ? ` · ${esc(target.zone)}` : ""}`}</span></span>`;
    this.dom.compass.classList.remove("hidden");
  }

  /**
   * Works out what the compass should point at: the next quest that can be finished,
   * read in the hero's own quest order. Only called when an input to the answer changed.
   */
  private pickCompassTarget(session: GameSession): { x: number; y: number; label: string; zone?: string; stay?: boolean } | null {
    const save = session.save;
    let target: { x: number; y: number; label: string; zone?: string; stay?: boolean } | null = null;
    const portalToward = (zoneId: string) => {
      const portal = firstPortalToward(session.zone.id, zoneId as ZoneId);
      if (!portal) return null;
      return {
        x: portal.x + portal.w / 2,
        y: portal.y + portal.h / 2,
        label: `Travel to ${ZONES[portal.targetZone]?.name ?? portal.targetZone}`,
        zone: ZONES[portal.targetZone]?.name,
      };
    };
    const npcTarget = (npcId: string, label: string) => {
      const zoneEntry = zoneOfNpcId(npcId);
      const npc = zoneEntry?.npcs.find((entry) => entry.id === npcId);
      if (!zoneEntry || !npc) return null;
      if (zoneEntry.id === session.zone.id) return { x: npc.x, y: npc.y, label };
      return portalToward(zoneEntry.id);
    };

    for (const state of save.quests) {
      const quest = QUESTS[state.id];
      if (!quest) continue;
      const ready = state.completed && (quest.repeatable || state.completions === 0);
      if (ready) {
        target = npcTarget(quest.giverNpc, `Turn in ${quest.name}`);
        if (target) break;
        continue;
      }
      for (let index = 0; index < quest.objectives.length; index += 1) {
        const objective = quest.objectives[index];
        const count = objective.kind === "explore"
          ? objective.zones.length
          : "count" in objective
            ? objective.count
            : 1;
        if ((state.progress[index] ?? 0) >= count) continue;
        if (objective.kind === "kill" || objective.kind === "boss") {
          const objectiveZone = zoneOfMonsterId(objective.monsterId);
          if (objectiveZone && objectiveZone.id !== session.zone.id) {
            target = portalToward(objectiveZone.id);
          } else if (objectiveZone) {
            const alive = session.monsters
              .filter((monster) => monster.defId === objective.monsterId && monster.state !== "dead")
              .sort((left, right) => Math.hypot(left.x - save.x, left.y - save.y) - Math.hypot(right.x - save.x, right.y - save.y));
            const spawn = alive[0] ?? session.zone.monsterSpawns.find((entry) => entry.id === objective.monsterId);
            if (spawn) {
              target = { x: spawn.x, y: spawn.y, label: MONSTERS[objective.monsterId]?.name ?? objective.monsterId };
            }
          }
          if (target) break;
        } else if (objective.kind === "collect") {
          const availableNodes = gatherNodesForItem(objective.itemId)
            .filter(({ zone, node }) =>
              (zone.id !== session.zone.id || !session.isGathered(node.id))
              && (save.gatherCooldowns[`${zone.id}:${node.id}`] ?? 0) <= save.playtime)
            .sort((left, right) => {
              const leftDistance = left.zone.id === session.zone.id ? Math.hypot(left.node.x - save.x, left.node.y - save.y) : Number.POSITIVE_INFINITY;
              const rightDistance = right.zone.id === session.zone.id ? Math.hypot(right.node.x - save.x, right.node.y - save.y) : Number.POSITIVE_INFINITY;
              return leftDistance - rightDistance;
            });
          const closest = availableNodes[0];
          if (closest?.zone.id === session.zone.id) {
            target = { x: closest.node.x, y: closest.node.y, label: getItem(objective.itemId).name };
            break;
          } else if (closest) {
            target = portalToward(closest.zone.id);
            if (target) break;
          }
        } else if (objective.kind === "visit") {
          if (objective.zone !== session.zone.id) {
            target = portalToward(objective.zone);
            if (target) break;
          }
        } else if (objective.kind === "explore") {
          const nextZone = objective.zones.find((zoneId) => !state.exploredZones?.includes(zoneId));
          if (nextZone) {
            target = nextZone === session.zone.id
              ? { x: save.x, y: save.y, label: `Explore ${session.zone.name}`, stay: true }
              : portalToward(nextZone);
            if (target) break;
          }
        } else if (objective.kind === "survive") {
          target = objective.zone === session.zone.id
            ? { x: save.x, y: save.y, label: `Stay in ${session.zone.name}`, stay: true }
            : portalToward(objective.zone);
          if (target) break;
        }
      }
      if (target) break;
    }

    return target;
  }

  update(dt?: number): void {
    if (!this.session) return;
    const now = performance.now();
    if (now - this.lastHud > 80) {
      this.lastHud = now;
      this.updateHud();
    }
    if (now - this.lastMinimap > 170) {
      this.lastMinimap = now;
      if (!this.minimapCollapsed) this.drawMinimap();
    }
    if (dt !== undefined && this.session.dead && !this.session.isHardcore) {
      this.dom.deathTimer.textContent = String(Math.max(0, Math.ceil(this.session.respawnTimer)));
    }
  }

  updateHud(_force = false): void {
    const session = this.session;
    if (!session) return;
    const save = session.save;
    const stats = session.stats;
    const hpPct = Math.max(0, Math.min(100, (save.hp / stats.maxHp) * 100));
    this.updateMusicTension();
    const resPct = Math.max(0, Math.min(100, (save.resource / stats.maxResource) * 100));
    const awakening = session.awakeningInfo;
    const next = awakening.atCap ? awakening.xpCost : xpToNext(save.level);
    const xpPct = next <= 0 ? 100 : Math.max(0, Math.min(100, (save.xp / next) * 100));
    this.dom.hpFill.style.width = `${hpPct}%`;
    this.dom.hpText.textContent = `${Math.ceil(save.hp)} / ${stats.maxHp}`;
    this.dom.resFill.style.width = `${resPct}%`;
    this.dom.resText.textContent = `${Math.floor(save.resource)} / ${stats.maxResource}`;
    this.dom.xpFill.style.width = `${xpPct}%`;
    this.dom.xpText.textContent = next <= 0
      ? (awakening.atCap ? "Awakening complete" : "Max level")
      : awakening.atCap
        ? `${formatNumber(save.xp)} / ${formatNumber(next)} XP - Awakening ${awakening.rank + 1}`
        : `${formatNumber(save.xp)} / ${formatNumber(next)} XP`;
    this.dom.name.textContent = save.name;
    this.dom.level.textContent = `Lv ${save.level}`;
    this.dom.heroTitle.textContent = save.title === DEFAULT_TITLE ? "" : save.title;
    const phase = session.dayPhase;
    this.dom.dayPart.textContent = `${phase.icon} ${phase.label}`;
    this.dom.dayPart.dataset.phase = phase.key;
    const weather = session.weather;
    const secondsLeft = weatherSecondsLeft(session.save.playtime);
    const weatherSignature = `${weather.kind}:${weather.label}:${secondsLeft}`;
    if (weatherSignature !== this.weatherSignature) {
      this.weatherSignature = weatherSignature;
      this.dom.weatherTag.textContent = `${weather.icon} ${weather.label} ${UIManager.clockish(secondsLeft)}`;
      this.dom.weatherTag.title = UIManager.weatherTooltip(weather);
      this.dom.weatherTag.dataset.weather = weather.kind;
    }
    if (this.weatherKind && this.weatherKind !== weather.kind) {
      this.toast(`The sky turns: ${weather.label}. ${weatherEffectChips(weather.effects).join(", ") || "Nothing changes."}`, "info");
    }
    this.weatherKind = weather.kind;
    this.updateElementChip();
    this.updateStreakChip();
    this.updateComboChip();
    this.updateArenaChip();
    this.updateDummyChip();
    this.updateDescentChip();
    this.updateBountyChip();
    this.updateTalentChip();
    this.updateDodgeChip();
    this.updateRecallChip();
    this.updatePetChip();
    this.updateFpsVisibility();
    this.dom.zone.textContent = session.zone.name;
    this.dom.safe.textContent = session.zone.safe ? "Safe" : "Hostile";
    this.dom.safe.classList.toggle("danger", !session.zone.safe);
    const cycleLabel = `${save.difficulty[0].toUpperCase()}${save.difficulty.slice(1)}${save.ngPlus > 0 ? ` · NG+${save.ngPlus}` : ""}`;
    this.dom.cycle.textContent = cycleLabel;
    this.dom.cycle.classList.remove("hidden");
    this.dom.gold.textContent = `${formatNumber(save.gold)} g`;
    this.rebuildAbilityBar();

    for (const ability of session.classInfo.abilities.slice(0, 5)) {
      const unlocked = save.level >= ability.unlockLevel;
      const button = this.dom.abilityBar.querySelector<HTMLElement>(`[data-cast="${ability.id}"]`);
      if (!button) continue;
      button.classList.toggle("no-resource", unlocked && save.resource < session.abilityCost(ability.id));

      // The momentum chain reaching twenty is what the ultimate is for: the button
      // brightens while the chain can carry it, so the gold shine means something.
      if (ability.signature === true) button.classList.toggle("charged", session.ultimateCharged);
      const overlay = button.querySelector<HTMLElement>(`[data-cd="${ability.id}"]`);
      // The number in the middle of the sweep, so a long cooldown can be read at a
      // glance instead of guessed from how much of the square is shaded.
      const counter = button.querySelector<HTMLElement>(`[data-cdt="${ability.id}"]`);
      if (overlay) {
        const remaining = session.abilityCooldown(ability.id);
        // A skill coming back gets one soft tick, so the ear learns to stop watching the bar.
        const wasCooling = this.wasCooling.get(ability.id) ?? false;
        if (wasCooling && remaining <= 0) this.sfx.ready();
        this.wasCooling.set(ability.id, remaining > 0);
        const cooldownDuration = session.abilityCooldownDuration(ability.id);
        const pct = cooldownDuration > 0 ? Math.min(100, (remaining / cooldownDuration) * 100) : 0;
        overlay.style.height = `${pct}%`;
        // A radial sweep that empties as the skill comes back, so the wait reads as a
        // clock face instead of a bar slowly sliding down the button.
        const sweep = button.querySelector<HTMLElement>(`[data-cdsweep="${ability.id}"]`);
        if (sweep) {
          button.classList.toggle("cooling", remaining > 0);
          // The last quarter of the wait warms the rim, so a skill about to return
          // announces itself before you press it.
          button.classList.toggle("warming", remaining > 0 && pct <= 25);
          sweep.style.setProperty("--cd-deg", `${Math.round(pct * 3.6)}deg`);
        }
        if (counter) {
          const seconds = remaining > 0 ? (remaining >= 1 ? Math.ceil(remaining) : Number(remaining.toFixed(1))) : 0;
          counter.textContent = seconds > 0 ? String(seconds) : "";
        }
      }
    }

    this.rebuildQuickbar();
    this.updateQuestTracker();
    this.updateCompass();
    this.updateBuffs();
    this.updateStatuses();
    this.updateDangerVignette(hpPct);
    this.updateBoss();
    this.updatePrompt();
    this.dom.death.classList.toggle("hidden", !session.dead);
    if (session.dead && this.hardcoreEnded) this.showHardcoreEnd();
  }

  /**
   * A small chip that follows the bounty board: how many jobs are waiting, and how the
   * one closest to finishing is going. Hidden when the board is empty or all paid.
   */
  private updateBountyChip(): void {
    const session = this.session;
    if (!session) return;
    const bounties = session.bounties;
    const ready = session.readyBountyCount;
    const open = bounties.filter((bounty) => session.bountyProgress(bounty.key) < bounty.need);
    if (bounties.length === 0) {
      this.dom.bountyChip.classList.add("hidden");
      this.bountySignature = "";
      return;
    }
    const signature = `${ready}:${open.map((bounty) => `${bounty.key}=${session.bountyProgress(bounty.key)}`).join(",")}`;
    if (signature === this.bountySignature) return;
    this.bountySignature = signature;
    this.dom.bountyChip.classList.remove("hidden");
    if (ready > 0) {
      this.dom.bountyChip.innerHTML = `<span class="chip-icon">📜</span> ${ready} bounty${ready === 1 ? "" : "ies"} ready to collect`;
      this.dom.bountyChip.classList.add("ready");
      return;
    }
    this.dom.bountyChip.classList.remove("ready");
    const next = open[0];
    if (!next) {
      this.dom.bountyChip.classList.add("hidden");
      return;
    }
    const done = session.bountyProgress(next.key);
    this.dom.bountyChip.innerHTML = `<span class="chip-icon">📜</span> Bounty: ${esc(bountyLabel(next.monsterName))} ${done}/${next.need}`;
  }

  /** Hands the auto-potion preference to the run, which owns the healing rule. */
  private applyAutoPotion(): void {
    if (!this.session) return;
    this.session.autoPotionBelow = this.preferences.autoPotion ? 0.35 : 0;
  }

  /** The frame-rate readout only shows while the preference is on and a hero is in play. */
  private updateFpsVisibility(): void {
    const show = this.preferences.showFps && Boolean(this.session) && !this.session?.dead;
    this.dom.fpsChip.classList.toggle("hidden", !show);
  }

  /** Counts real frames between refreshes, so the number reflects the device, not a guess. */
  private startFpsLoop(): void {
    let frames = 0;
    let since = performance.now();
    let worst = 0;

    const count = (): void => {
      frames += 1;
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);

    window.setInterval(() => {
      if (this.dom.fpsChip.classList.contains("hidden")) {
        frames = 0;
        since = performance.now();
        worst = 0;
        return;
      }

      const now = performance.now();
      const elapsed = now - since;
      if (elapsed <= 0) return;

      const fps = Math.round((frames * 1000) / elapsed);
      worst = Math.max(worst, fps);
      frames = 0;
      since = now;

      const tone = fps >= 50 ? "good" : fps >= 30 ? "warn" : "bad";
      this.dom.fpsChip.classList.remove("good", "warn", "bad");
      this.dom.fpsChip.classList.add(tone);
      this.dom.fpsChip.textContent = `${fps} fps`;
      this.dom.fpsChip.title = `${fps} frames per second (peak ${worst})`;
    }, 500);
  }

  /**
   * The open talent tier, waiting to be picked. A talent gets one toast when it opens
   * and then goes quiet, so this chip keeps the choice in front of the player until it
   * is made. Clicking it opens the talent page directly.
   */
  private updateTalentChip(): void {
    const session = this.session;
    if (!session) return;
    const save = session.save;
    const tree = getTalentTree(save.classId);
    const open = tree.tiers.filter((tier) => save.level >= tier.level && !talentTierChosen(save.classId, save.talents, tier.choices[0]?.tier ?? 0));
    const next = open[0];
    const signature = next ? `${next.level}:${open.length}` : "";
    if (signature === this.talentSignature) return;
    this.talentSignature = signature;
    if (!next) {
      this.dom.talentChip.classList.add("hidden");
      return;
    }
    this.dom.talentChip.classList.remove("hidden");
    const more = open.length > 1 ? ` (+${open.length - 1} more)` : "";
    this.dom.talentChip.innerHTML = `<span class="chip-icon">\u25C6</span> Talent ready: tier ${next.level}${more} \u2014 pick one`;
  }

  /**
   * Dodge readiness: the one defensive move in the game had a 1.2 second cooldown
   * and no readout at all, so a refused dodge looked like a dropped keypress.
   */
  private updateDodgeChip(): void {
    const session = this.session;
    if (!session) return;
    const left = session.dodgeCooldownRemaining;
    const total = DODGE_COOLDOWN > 0 ? DODGE_COOLDOWN : 1;
    const blurred = session.isInvulnerable;
    const shown = Math.max(0, Math.round(left * 10) / 10);
    const signature = `${shown}:${blurred ? 1 : 0}`;
    if (signature === this.dodgeSignature) return;
    this.dodgeSignature = signature;
    const ready = left <= 0;
    const chip = this.dom.dodgeChip;
    chip.classList.toggle("ready", ready);
    chip.classList.toggle("cooling", !ready);
    chip.classList.toggle("blurred", blurred);
    chip.style.setProperty("--fill", `${Math.min(100, Math.round((1 - left / total) * 100))}%`);
    chip.title = ready
      ? "Shift to dodge - you move through danger for a moment"
      : `Dodge recharging - ${shown.toFixed(1)}s`;
    chip.innerHTML = `<span class="dodge-fill" aria-hidden="true"></span>`
      + `<span class="dodge-mark" aria-hidden="true">&#8679;</span>`
      + `<span class="dodge-text">${ready ? "Dodge" : `${shown.toFixed(1)}s`}</span>`;
  }

  /**
   * Say whether the way home is open. Recall sits on H with a short cooldown after each use and is
   * refused near a living boss, and nothing on screen used to say either thing.
   */
  private updateRecallChip(): void {
    const session = this.session;
    if (!session) return;
    const block = session.recallBlock;
    const cooling = Math.max(0, Math.round(session.recallCooldownRemaining * 10) / 10);
    const signature = `${block}:${cooling}`;
    if (signature === this.recallSignature) return;
    this.recallSignature = signature;
    const chip = this.dom.recallChip;
    const ready = block === "ready";
    chip.classList.toggle("ready", ready);
    chip.classList.toggle("blocked", block === "boss" || block === "run");
    chip.classList.toggle("cooling", block === "cooldown");
    chip.classList.toggle("athand", block === "home");
    chip.title = ready
      ? "H to go home - the village shrine, dropping nothing"
      : block === "boss"
        ? "Something will not let you leave. Deal with it first."
        : block === "run"
          ? "Finish or leave the run first."
          : block === "cooldown"
          ? `You cannot gather yourself yet - ${cooling.toFixed(1)}s`
          : block === "home"
            ? "You are already home"
            : "Not while you are down. Rise first.";
    const label = ready
      ? "Home"
      : block === "cooldown"
        ? `${cooling.toFixed(1)}s`
        : block === "boss"
          ? "Blocked"
          : block === "run"
            ? "In a run"
            : block === "home"
            ? "Here"
            : "Down";
    chip.innerHTML = `<span class="recall-mark" aria-hidden="true">&#8962;</span>`
      + `<span class="recall-text">${label}</span>`;
  }

  /** Show the boss card for a moment when a new boss notices the hero. */
  private showBossIntro(name: string, text: string, warning: string, level: number, monsterId = ""): void {
    this.dom.bossIntroKicker.textContent = `Level ${level} · A great enemy`;
    this.dom.bossIntroName.textContent = name;
    this.dom.bossIntroText.textContent = text;
    // The weakness goes on the card, because it is the one thing that wins the fight.
    const weak = monsterId ? this.session?.weaknessFor(monsterId) : null;
    const resist = monsterId ? this.session?.resistanceFor(monsterId) : null;
    const weakLine = weak && weak.bonus > 0 ? ` Weak to ${weak.type}.` : "";
    const resistLine = resist && resist.cut > 0 ? ` Shrugs off ${resist.type}.` : "";
    this.dom.bossIntroWarning.textContent = `${warning}${weakLine}${resistLine}`;
    this.dom.bossIntro.classList.remove("hidden");
    this.dom.bossIntro.classList.remove("leaving");
    window.clearTimeout(this.bossIntroTimer);
    this.bossIntroTimer = window.setTimeout(() => {
      this.dom.bossIntro.classList.add("leaving");
      window.setTimeout(() => {
        this.dom.bossIntro.classList.add("hidden");
        this.dom.bossIntro.classList.remove("leaving");
      }, 420);
    }, 4200);
  }

  /** A hardcore death has no respawn, so the death card gets a different last line. */
  private showHardcoreEnd(): void {
    const session = this.session;
    if (!session) return;
    // The card is redrawn every frame while the hero is down, so this is written once.
    if (this.hardcoreShown) return;
    this.hardcoreShown = true;
    this.dom.deathTimer.textContent = "";
    this.dom.deathRecap.innerHTML = `${this.dom.deathRecap.innerHTML}
      <p class="death-tip" style="color:#ff9fa0"><strong>Hardcore.</strong> This hero is gone for good. Their name is on the memorial wall, and the roster is back on the character screen.</p>
      <button class="btn" data-action="hardcore-done">Back to heroes</button>`;
  }

  /** Fill the death card with what killed the hero and one thing to try next time. */
  private updateDeathRecap(): void {
    const session = this.session;
    if (!session) return;
    const recap = session.deathRecap;
    const taken = session.damageTaken;
    const total = session.damageTakenTotal;
    const signature = `${recap.source}:${recap.damage}:${recap.biggestDamage}:${recap.tip}:${total.total}:${total.hits}`;
    if (signature === this.deathSignature) return;
    this.deathSignature = signature;
    this.dom.deathRecap.innerHTML = `
      <div class="death-stat"><span class="death-label">Killed by</span><span class="death-value">${esc(recap.source)}</span></div>
      <div class="death-stat"><span class="death-label">Biggest hit</span><span class="death-value">${formatNumber(recap.biggestDamage)}${recap.biggestSource && recap.biggestSource !== recap.source ? ` from ${esc(recap.biggestSource)}` : ""}</span></div>
      <p class="death-tip">${esc(recap.tip)}</p>
      ${taken.length ? `<div class="death-ledger"><span class="death-label">What wore you down · ${formatNumber(total.total)} from ${total.hits} blow${total.hits === 1 ? "" : "s"}</span><ul class="death-source-list">${taken.map((entry) => `<li class="death-source" data-element="${entry.type}"><span class="death-source-name">${esc(entry.source)}</span><span class="death-source-hits">${entry.hits} hit${entry.hits === 1 ? "" : "s"}</span><span class="death-source-value">${formatNumber(entry.damage)}</span></li>`).join("")}</ul></div>` : ""}`;
  }

  /**
   * Redraw the open panel and put the caret back in its field: a search box that loses
   * focus on every keystroke cannot be typed into twice.
   */
  private redrawPanelKeepingFocus(selector: string): void {
    const before = this.dom.overlay.querySelector<HTMLInputElement>(selector);
    const caret = before?.selectionStart ?? before?.value.length ?? 0;
    this.renderPanel();
    const after = this.dom.overlay.querySelector<HTMLInputElement>(selector);
    if (!after) return;
    after.focus();
    after.setSelectionRange(caret, caret);
  }

  /** Narrow the settings list to the rows whose words match what was typed. */
  private filterSettings(query: string): void {
    const groups = Array.from(this.dom.overlay.querySelectorAll<HTMLElement>(".settings-grid > .settings-group"));
    const note = this.dom.overlay.querySelector<HTMLElement>("#settings-search-note");
    const needle = query.trim().toLowerCase();
    const stale = this.dom.overlay.querySelector(".settings-no-match");
    if (stale) stale.remove();
    if (!needle) {
      for (const group of groups) {
        group.classList.remove("settings-filtered");
        for (const row of Array.from(group.querySelectorAll<HTMLElement>(".setting-line"))) {
          row.classList.remove("settings-filtered");
        }
      }
      if (note) note.textContent = "";
      return;
    }
    let shown = 0;
    for (const group of groups) {
      let anyRow = false;
      for (const row of Array.from(group.querySelectorAll<HTMLElement>(".setting-line"))) {
        const hit = row.textContent?.toLowerCase().includes(needle) ?? false;
        row.classList.toggle("settings-filtered", !hit);
        if (hit) {
          anyRow = true;
          shown += 1;
        }
      }
      group.classList.toggle("settings-filtered", !anyRow);
    }
    if (note) note.textContent = shown === 1 ? "1 setting" : `${shown} settings`;
    if (shown === 0) {
      const grid = this.dom.overlay.querySelector(".settings-grid");
      if (grid) {
        const message = document.createElement("p");
        message.className = "settings-no-match";
        message.textContent = `Nothing matches "${query.trim()}".`;
        grid.appendChild(message);
      }
    }
  }

  /** Show the effects sitting on the hero as small chips, so a poison or a stun is never a mystery. */
  private updateStatuses(): void {
    if (!this.session) return;
    const statuses = this.session.statuses;
    const signature = statuses.map((status) => `${status.kind}:${Math.ceil(status.remaining)}`).join("|");
    if (signature === this.statusSignature) return;
    this.statusSignature = signature;
    this.dom.statusChips.innerHTML = statuses
      .map((status) => {
        const display = STATUS_DISPLAY[status.kind];
        return `<span class="status-chip" style="--status-color:${display.color}" title="${esc(display.label)}: ${esc(display.hint)}">
          <span class="status-icon" aria-hidden="true">${display.icon}</span>
          <span>${esc(display.label)}</span>
          <span class="status-time">${Math.ceil(status.remaining)}s</span>
        </span>`;
      })
      .join("");
  }

  /** A red edge around the screen once health is low, so the danger is felt before the bar is read. */
  private updateDangerVignette(hpPct: number): void {
    if (!this.session) return;
    const low = !this.session.dead && hpPct <= 30;
    if (low === this.lowHealthShown) return;
    this.lowHealthShown = low;
    this.dom.dangerVignette.classList.toggle("hidden", !low);
    this.dom.dangerVignette.classList.toggle("critical", hpPct <= 15);
  }

  private updateQuestTracker(): void {
    if (!this.session) return;
    const active = this.session.save.quests
      .filter((state) => QUESTS[state.id] && (!state.completed || (QUESTS[state.id].repeatable && state.completions >= 0)))
      .filter((state) => !(state.completed && !QUESTS[state.id].repeatable && state.completions > 0))
      // A pinned quest always sits at the top of the tracker, whatever the rest are doing.
      .sort((a, b) => (b.id === this.session!.save.pinnedQuest ? 1 : 0) - (a.id === this.session!.save.pinnedQuest ? 1 : 0))
      .slice(0, 5);
    const storyIndex = this.session.save.storyChapter + 1;
    const nextStory = storyIndex < STORY_CHAPTERS.length ? STORY_CHAPTERS[storyIndex] : null;
    const storyKey = nextStory ? `story:${storyIndex}` : "story:done";
    const step = nextStep(this.session.save);
    const stepSignature = step ? `${step.title}:${step.zone}:${step.level}` : "none";
    const signature = `${storyKey}|${stepSignature}|` + active.map((state) => `${state.id}:${state.progress.join(",")}:${state.completed}:${state.completions}`).join("|") + `|pin:${this.session.save.pinnedQuest ?? ""}`;
    if (signature === this.questSignature) return;
    this.questSignature = signature;
    const storyBossId = nextStory?.bossId ?? "";
    const storyBossName = storyBossId ? (MONSTERS[storyBossId]?.name ?? storyBossId) : "";
    const storyBossPhrase = /^the\s/i.test(storyBossName) ? storyBossName : `the ${storyBossName}`;
    const storyBossZone = storyBossId ? Object.values(ZONES).find((zone) => zone.monsterSpawns.some((spawn) => spawn.id === storyBossId)) : undefined;
    const storyWhere = storyBossZone ? ` in ${esc(storyBossZone.name)}` : "";
    const storyLine = nextStory
      ? `<div class="quest-chip"><div class="qname">Story: ${esc(nextStory.title)}</div><div>Defeat ${esc(storyBossPhrase)}${storyWhere} to continue the story.</div></div>`
      : "";
    const stepCard = step
      ? `<div class="next-step">
          <div class="next-step-label">Do this next</div>
          <div class="next-step-title">${esc(step.title)}</div>
          <div class="next-step-detail">${esc(step.detail)}</div>
          <div class="next-step-where">${esc(step.zoneName)}${this.session.save.level < step.level - 1 ? ` · aimed at level ${step.level}` : ""}</div>
        </div>`
      : "";
    const warnings = this.hudWarnings();
    const warningCard = warnings.length
      ? `<div class="hud-warning">${warnings.map((line) => `<div>${esc(line)}</div>`).join("")}</div>`
      : "";
    const body = stepCard + warningCard + storyLine + active
      .map((state) => {
        const quest = QUESTS[state.id];
        const lines = quest.objectives
          .map((objective, i) =>
            questObjectiveText(
              objective,
              state.progress[i] ?? 0,
              (id) => MONSTERS[id]?.name ?? id,
              (id) => getItem(id).name,
            ),
          )
          .map((line) => `<div>${esc(line)}</div>`)
          .join("");
        const ready = state.completed && (quest.repeatable || state.completions === 0);
        return `<div class="quest-chip"><div class="qname">${esc(quest.name)}</div>${lines}${ready ? `<div class="qready">Ready to turn in</div>` : ""}</div>`;
      })
      .join("");
    // The fold button only exists when there is something to fold, so an empty tracker
    // never leaves a lone chevron floating on the screen.
    const fold = body
      ? `<button class="quest-fold" data-quest-fold type="button" aria-expanded="${this.preferences.questTrackerCollapsed ? "false" : "true"}" aria-controls="quest-tracker" aria-label="${this.preferences.questTrackerCollapsed ? "Show quest tracker" : "Hide quest tracker"}"><span class="quest-fold-mark">${this.preferences.questTrackerCollapsed ? "\u25BE" : "\u25B4"}</span>${this.preferences.questTrackerCollapsed ? "Quests" : ""}</button>`
      : "";
    this.dom.questTracker.innerHTML = fold + body;
    this.applyQuestFold();
  }

  /** Fold the tracker to a single chip so it stops covering the view, and keep it folded. */
  private applyQuestFold(): void {
    const collapsed = this.preferences.questTrackerCollapsed;
    this.dom.questTracker.classList.toggle("collapsed", collapsed);
  }

  /**
   * Short warnings about the state of the hero, written the way a friend would say them:
   * mention it before it becomes a problem, and never more than two at a time.
   */
  private hudWarnings(): string[] {
    const session = this.session;
    if (!session || session.dead) return [];
    const save = session.save;
    const stats = session.stats;
    const warnings: string[] = [];
    const hpPct = stats.maxHp > 0 ? save.hp / stats.maxHp : 1;
    if (hpPct <= 0.35 && session.consumableCount("heal") === 0) {
      warnings.push("No healing potions left. Visit Elara in the village.");
    } else if (hpPct <= 0.2) {
      warnings.push("Health is low. Drink a potion or fall back.");
    }
    const free = session.freeSlots();
    if (free === 0) warnings.push("Backpack is full. Sell something before you loot.");
    else if (free <= 2) warnings.push(`Only ${free} empty backpack squares left.`);
    return warnings.slice(0, 2);
  }

  private updateBuffs(): void {
    if (!this.session) return;
    const buffs = this.session.buffs;
    const model = buffBarModel(buffs, 6);
    const signature = model.shown
      .map((buff) => `${buff.name}:${buff.stat}:${Math.round(buff.percent)}:${Math.ceil(buff.remaining)}`)
      .join("|") + `|+${model.hidden}`;
    if (signature === this.buffSignature) return;
    this.buffSignature = signature;
    const more = model.hidden > 0
      ? `<span class="buff-chip buff-chip-more" title="${model.hidden} more buff${model.hidden === 1 ? "" : "s"} running">` +
        `<i class="buff-icon">\u2726</i>` +
        `<b class="buff-amount">+${model.hidden}</b>` +
        `<span class="buff-name">more</span>` +
        `</span>`
      : "";
    this.dom.buffBar.innerHTML = model.shown
      .map((buff) => {
        const stat = BUFF_STATS[buff.stat] ?? { label: buff.stat, icon: "\u2726" };
        const rounded = Math.round(buff.percent);
        const amount = `${rounded > 0 ? "+" : ""}${rounded}%`;
        const seconds = Math.max(1, Math.ceil(buff.remaining));
        return (
          `<span class="buff-chip buff-chip-${buff.stat}" title="${esc(buff.name)}: ${amount} ${stat.label} for ${seconds}s">` +
          `<i class="buff-icon">${stat.icon}</i>` +
          `<b class="buff-amount">${amount}</b>` +
          `<span class="buff-name">${esc(buff.name)}</span>` +
          `<span class="buff-time">${seconds}s</span>` +
          `</span>`
        );
      })
      .join("") + more;
  }

  /**
   * The soundtrack follows the fight: a living boss lifts it, and blood under half lifts
   * it further, so the music tightens before the player has to read the health bar.
   */
  private updateMusicTension(): void {
    const session = this.session;
    if (!session) return;
    const maxHp = session.stats.maxHp;
    const hpRatio = maxHp > 0 ? Math.max(0, Math.min(1, session.save.hp / maxHp)) : 1;
    const bossAlive = session.monsters.some((monster) => Boolean(MONSTERS[monster.defId]?.boss) && monster.state !== "dead");
    const hurt = Math.max(0, Math.min(1, (0.5 - hpRatio) / 0.5));
    this.sfx.setMusicTension(Math.min(1, hurt * 0.8 + (bossAlive ? 0.45 : 0)));
  }

  private updateBoss(): void {
    if (!this.session) return;
    const boss = this.session.monsters.find((monster) => {
      const def = MONSTERS[monster.defId];
      return def?.boss && monster.state !== "dead" && (monster.hp < (monster.maxHp ?? def.maxHp) || monster.state === "chase" || monster.state === "attack");
    });
    if (!boss) {
      this.dom.bossBar.classList.add("hidden");
      this.sfx.playMusic(this.session.zone.ambience as MusicTheme);
      return;
    }
    this.sfx.playMusic("boss");
    const def = MONSTERS[boss.defId];
    const maxHp = boss.maxHp ?? def.maxHp;
    this.dom.bossName.textContent = `${def.name}${boss.phase ? ` · Phase ${boss.phase + 1}` : ""}`;
    this.dom.bossHp.textContent = `${formatNumber(boss.hp)} / ${formatNumber(maxHp)}`;
    this.dom.bossBar.dataset.phase = String(boss.phase ?? 0);
    this.dom.bossFill.style.width = `${Math.max(0, (boss.hp / maxHp) * 100)}%`;
    this.dom.bossBar.classList.remove("hidden");
  }

  private updatePrompt(): void {
    if (!this.session || this.session.dead || this.panel) {
      this.dom.prompt.classList.add("hidden");
      return;
    }
    const target = this.session.findInteractable();
    if (!target) {
      this.dom.prompt.classList.add("hidden");
      return;
    }
    this.dom.prompt.textContent = `${this.preferences.keybinds.interact} · ${target.label}`;
    this.dom.prompt.classList.remove("hidden");
  }

  /** A short countdown for the weather tag: 2:40, then 45s under a minute. */
  private static clockish(seconds: number): string {
    const whole = Math.max(0, Math.round(seconds));
    if (whole < 60) return `${whole}s`;
    const mins = Math.floor(whole / 60);
    const rest = whole % 60;
    return `${mins}:${String(rest).padStart(2, "0")}`;
  }

  /** The weather tag's hover text: the flavour line plus the real percentages. */
  private static weatherTooltip(weather: WeatherState): string {
    const chips = weatherEffectChips(weather.effects);
    const effects = chips.length ? ` (${chips.join(", ")})` : "";
    return `${weather.detail}${effects}`;
  }

  /**
   * What the basic attack actually hits with, in words as well as colour.
   *
   * The skill icons only ever showed an element as a colour, so a hero who swapped
   * to a flame blade had no way to tell their swing had changed, and no way at all
   * to read it if they could not tell the colours apart.
   */
  private updateElementChip(): void {
    const session = this.session;
    if (!session) return;
    const swing = primaryDamageType(session.basicAttack);
    const weaponName = session.save.equipment.weapon?.itemId;
    const fromWeapon = Boolean(session.weaponElement);
    const source = weaponName ? getItem(weaponName).name : "your weapon";
    const label = ELEMENT_NAMES[swing];
    const signature = `${swing}:${fromWeapon ? source : "class"}`;
    if (signature === this.elementSignature) return;
    this.elementSignature = signature;
    this.dom.elementChip.textContent = `${label} · ${fromWeapon ? "weapon" : "class"}`;
    this.dom.elementChip.style.color = damageColor(swing);
    this.dom.elementChip.title = fromWeapon
      ? `${source} lends ${label.toLowerCase()} to every basic attack. Skills still cast with their own element.`
      : `Your class hits with ${label.toLowerCase()}. A weapon made of something would lend its own element.`;
  }

  /** The clean-kill streak, shown only once it is worth mentioning. */
  private updateStreakChip(): void {
    const session = this.session;
    if (!session) return;
    const streak = session.killStreak;
    const show = streak >= 3 && !session.dead;
    this.dom.streakChip.classList.toggle("hidden", !show);
    if (!show) return;
    const text = `🔥 ${streak} kills without a hit`;
    if (this.dom.streakChip.textContent !== text) this.dom.streakChip.textContent = text;
    this.dom.streakChip.classList.toggle("hot", streak >= 10);
  }

  /** The hit chain, shown once it is long enough to be worth protecting. */
  private updateComboChip(): void {
    const session = this.session;
    if (!session) return;
    const combo = session.combo;
    const show = combo >= 5 && !session.dead;
    this.dom.comboChip.classList.toggle("hidden", !show);
    // One chime the moment the chain reaches the ultimate threshold, so it is noticed.
    if (session.ultimateCharged && !this.comboChimed) {
      this.comboChimed = true;
      this.sfx.level();
    } else if (!session.ultimateCharged) {
      this.comboChimed = false;
    }
    if (!show) return;
    const left = Math.max(0, session.comboTimer);
    const text = `${combo} hit chain \u00b7 ${left.toFixed(1)}s${session.ultimateCharged ? " \u26A1 ready" : ""}`;
    if (this.dom.comboChip.textContent !== text) this.dom.comboChip.textContent = text;
    this.dom.comboChip.style.setProperty("--combo-left", String(Math.min(1, left / 4)));
    this.dom.comboChip.classList.toggle("hot", combo >= 20);
    this.dom.comboChip.classList.toggle("expiring", left <= 1);
  }

  /** The Hollow Ring standing, while a run is live. */
  private updateArenaChip(): void {
    const session = this.session;
    if (!session) return;
    const arena = session.arenaStatus;
    const gauntlet = session.gauntletStatus;
    if (gauntlet.active && !session.dead) {
      this.dom.arenaChip.classList.remove("hidden");
      const text = `Gauntlet - round ${gauntlet.round + 1} of ${gauntlet.total} - ${gauntlet.next}`;
      if (this.dom.arenaChip.textContent !== text) this.dom.arenaChip.textContent = text;
      return;
    }
    this.dom.arenaChip.classList.toggle("hidden", !arena.active || session.dead);
    if (!arena.active) return;
    const text = `Ring - wave ${arena.wave} - ${arena.alive} left`;
    if (this.dom.arenaChip.textContent !== text) this.dom.arenaChip.textContent = text;
  }

  /** The Endless Descent depth, while a run is live. */
  private updateDescentChip(): void {
    const session = this.session;
    if (!session) return;
    const descent = session.descentStatus;
    const show = descent.active && !session.dead;
    this.dom.descentChip.classList.toggle("hidden", !show);
    if (!show) return;
    const pact = descent.pact.level > 0 ? ` [${descent.pact.name}]` : "";
    const text = descent.pending.length > 0
      ? `Descent - wave ${descent.wave} cleared - choose a boon (Q)${pact}`
      : `Descent - wave ${descent.wave} - ${descent.alive} left${pact}`;
    if (this.dom.descentChip.textContent !== text) this.dom.descentChip.textContent = text;
  }

  /** The dummy's meter, so a new relic or talent can be measured instead of guessed at. */
  private updateDummyChip(): void {
    const session = this.session;
    if (!session) return;
    const dummy = session.dummyStatus;
    const near = session.monsters.some((monster) => monster.invulnerable && Math.hypot(monster.x - session.save.x, monster.y - session.save.y) < 170);
    const show = near && !session.dead;
    this.dom.dummyChip.classList.toggle("hidden", !show);
    if (!show) return;
    const text = dummy.hits > 0
      ? `Dummy - ${Math.round(dummy.dps)}/s over ${dummy.seconds.toFixed(1)}s - ${dummy.hits} hits - ${Math.round(dummy.damage)} damage - ${dummy.combo} combo - best ${Math.round(dummy.bestHit)}${dummy.lastDps > 0 ? ` - last ${Math.round(dummy.lastDps)}/s` : ""}`
      : dummy.lastDps > 0
        ? `Dummy - last run ${Math.round(dummy.lastDps)}/s over ${dummy.lastSeconds.toFixed(1)}s - hit it to beat it`
        : `Dummy - personal best combo ${dummy.bestCombo}`;
    if (this.dom.dummyChip.textContent !== text) this.dom.dummyChip.textContent = text;
  }

  /** The companion's level and how close it is to the next one. */
  private updatePetChip(): void {
    const session = this.session;
    if (!session) return;
    const hatched = Boolean(session.save.companion?.hatched);
    this.dom.petChip.classList.toggle("hidden", !hatched || session.dead);
    if (!hatched) return;
    const need = session.petXpToNext;
    const pct = need <= 0 ? 100 : Math.round(((140 - need) / 140) * 100);
    const text = `🐣 ${session.save.companion?.name ?? "Hatchling"} · ${session.petStage.name} · Lv ${session.petLevel}${need > 0 ? ` · ${pct}%` : " · max"}`;
    if (this.dom.petChip.textContent !== text) this.dom.petChip.textContent = text;
  }

  private drawMinimap(): void {
    const session = this.session;
    if (!session) return;
    const canvas = this.dom.minimap;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const zone = session.zone;
    const w = canvas.width;
    const h = canvas.height;
    if (this.minimapZone !== zone.id || !this.minimapBase) {
      this.minimapZone = zone.id;
      const base = document.createElement("canvas");
      base.width = w;
      base.height = h;
      const bctx = base.getContext("2d");
      if (!bctx) return;
      bctx.fillStyle = "#8c7b5e";
      bctx.fillRect(0, 0, w, h);
      const sx = w / zone.width;
      const sy = h / zone.height;
      for (let y = 0; y < zone.height; y += 1) {
        for (let x = 0; x < zone.width; x += 1) {
          if (!zone.blocked[y * zone.width + x]) continue;
          bctx.fillStyle = (x + y) % 2 === 0 ? "#1f1a13" : "#27211a";
          bctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
        }
      }
      this.minimapBase = base;
    }
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.minimapBase, 0, 0);
    const px = (x: number) => (x / (zone.width * zone.tileWidth)) * w;
    const py = (y: number) => (y / (zone.height * zone.tileHeight)) * h;
    for (const portal of zone.portals) {
      ctx.fillStyle = "#e8c05a";
      ctx.fillRect(px(portal.x + portal.w / 2) - 2, py(portal.y + portal.h / 2) - 2, 4, 4);
    }
    for (const npc of zone.npcs) {
      ctx.fillStyle = "#7fd4ff";
      ctx.fillRect(px(npc.x) - 2.5, py(npc.y) - 2.5, 5, 5);
    }
    for (const chest of zone.chests) {
      if (session.save.openedChests.includes(chest.id)) continue;
      // A treasure hunt is meant to be found by walking to it, so it stays off the map.
      if (chest.id.startsWith("hunt_")) continue;
      ctx.fillStyle = "#ffd76a";
      ctx.fillRect(px(chest.x) - 2, py(chest.y) - 2, 4, 4);
    }
    for (const monster of session.monsters) {
      if (monster.state === "dead") continue;
      // The training dummy is furniture, not danger: a grey dot, not a hostile one.
      if (monster.invulnerable) {
        ctx.fillStyle = "#b9a377";
        ctx.fillRect(px(monster.x) - 2, py(monster.y) - 2, 4, 4);
        continue;
      }
      const boss = MONSTERS[monster.defId]?.boss;
      ctx.fillStyle = boss ? "#ff6b6b" : "#cf5f5f";
      const size = boss ? 8 : 4;
      ctx.fillRect(px(monster.x) - size / 2, py(monster.y) - size / 2, size, size);
      if (boss) {
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 1;
        ctx.strokeRect(px(monster.x) - size / 2, py(monster.y) - size / 2, size, size);
      }
    }
    for (const node of zone.gatherNodes) {
      if (session.isGathered(node.id)) continue;
      ctx.fillStyle = "#8fe07a";
      ctx.fillRect(px(node.x) - 1.5, py(node.y) - 1.5, 3, 3);
    }
    // The companion gets its own colour so it is never mistaken for an enemy.
    if (session.save.companion?.hatched) {
      const petX = px(session.save.x + 14);
      const petY = py(session.save.y + 10);
      ctx.fillStyle = "#6ff0c8";
      ctx.beginPath();
      ctx.arc(petX, petY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const youX = px(session.save.x);
    const youY = py(session.save.y);
    // The zone a pinned quest or the next step lives in gets a ring, so the map answers "where to go".
    const goalZone = nextStep(session.save)?.zone ?? null;
    if (goalZone && goalZone !== zone.id) {
      const portal = zone.portals.find((entry) => entry.targetZone === goalZone);
      if (portal) {
        const gx = px(portal.x + portal.w / 2);
        const gy = py(portal.y + portal.h / 2);
        ctx.strokeStyle = "#ffd76a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "rgba(255, 244, 207, 0.9)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(youX, youY, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fff4cf";
    ctx.beginPath();
    ctx.arc(youX, youY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.stroke();
    const zoneName = zone.name;
    ctx.font = "bold 9px Georgia, serif";
    const labelWidth = ctx.measureText(zoneName).width + 14;
    ctx.fillStyle = "rgba(20, 15, 10, 0.78)";
    ctx.fillRect(6, 6, labelWidth, 15);
    ctx.strokeStyle = "#b89a5a";
    ctx.lineWidth = 1;
    ctx.strokeRect(6.5, 6.5, labelWidth - 1, 14);
    ctx.fillStyle = "#f3e3b0";
    ctx.textBaseline = "middle";
    ctx.fillText(zoneName, 13, 13.5);
  }

  private clearStoryBox(): void {
    if (this.storyTimer !== null) {
      window.clearInterval(this.storyTimer);
      this.storyTimer = null;
    }
    if (this.storyKeyHandler) {
      window.removeEventListener("keydown", this.storyKeyHandler);
      this.storyKeyHandler = null;
    }
    this.storyBox?.remove();
    this.storyBox = null;
  }

  /** Shows the opening pages one after another, once for a brand-new hero. */
  private showIntroPages(pages: IntroPage[], index = 0): void {
    const page = pages[index];
    if (!page) {
      // The opening is over, so a story from the game is allowed to appear again.
      this.endIntro();
      return;
    }
    this.introActive = true;
    // Both speakers stand on the card the whole way through, and the one talking lights up.
    const save = this.session?.save;
    const heroSprite = save ? getClass(save.classId).sprite : "warrior";
    const scene: StoryScene = {
      left: { sprite: "trainer", label: "Master Kael", color: "#9c86c9" },
      right: {
        sprite: heroSprite,
        label: (save?.name ?? "You").trim() || "You",
        color: save ? classColor(save.classId) : "#e8c05a"
      },
      active: page.speaker === "kael" ? "left" : page.speaker === "hero" ? "right" : "none",
      progress: { index: index + 1, total: pages.length },
      onSkip: () => this.endIntro()
    };
    this.showStoryBox(page.title, page.text, page.closing, -1, () => {
      // A click on Continue that closed the box also ends the opening, even if nothing follows.
      this.introActive = false;
      this.refreshTouchVisibility();
      this.showIntroPages(pages, index + 1);
    }, scene);
  }

  /** Ends the opening story: removes its card and lets the first-steps box and game stories return. */
  private endIntro(): void {
    this.clearStoryBox();
    this.introActive = false;
    this.showTutorialIfNeeded();
    this.refreshTouchVisibility();
  }

  showStoryBox(
    title: string,
    text: string,
    closing: string,
    bossIndex: number,
    onClose?: () => void,
    scene?: StoryScene
  ): void {
    this.clearStoryBox();
    const box = document.createElement("div");
    this.storyBox = box;
    box.className = "story-box";
    if (scene) {
      // Two speakers facing each other, like a conversation rather than a page of text.
      const actor = (side: "left" | "right", who: StorySceneActor) => {
        const speaking = scene.active === side;
        const silent = scene.active === "none" || !speaking;
        return `<div class="story-actor${speaking ? " speaking" : ""}${silent ? " silent" : ""}" style="color:${esc(
          who.color
        )}"><span class="story-actor-plate">${esc(who.label)}</span><span class="story-actor-frame">${charIconHtml(
          who.sprite,
          104
        )}</span></div>`;
      };
      const progress = scene.progress;
      const dots = progress
        ? `<div class="story-box-dots" aria-hidden="true">${Array.from(
            { length: progress.total },
            (_, i) => `<span class="story-dot${i + 1 === progress.index ? " on" : ""}"></span>`
          ).join("")}</div>`
        : "";
      box.innerHTML = `<div class="story-box-card dialogue"><div class="story-box-stage">${actor(
        "left",
        scene.left
      )}<div class="story-box-mid"><span class="story-box-mid-line"></span><span class="story-box-vs">◆</span><span class="story-box-mid-line"></span></div>${actor(
        "right",
        scene.right
      )}</div><div class="story-box-body"><h3 class="story-box-name"></h3><p class="story-box-text"></p><p class="story-box-closing"></p><div class="story-box-foot">${dots}<div class="story-box-actions">${scene.onSkip ? `<button type="button" class="story-skip">${esc(t("btnSkip"))}</button>` : ""}<button type="button" class="story-continue">${esc(
        t("btnContinue")
      )}</button></div></div></div></div>`;
      const speaking = scene.active === "left" ? scene.left : scene.active === "right" ? scene.right : null;
      (box.querySelector(".story-box-name") as HTMLElement).style.color = speaking ? speaking.color : "#e8c05a";
    } else {
      box.innerHTML = `<div class="story-box-card"><div class="story-box-portrait"></div><h3></h3><p class="story-box-text"></p><p class="story-box-closing"></p><button type="button" class="story-continue">${esc(t("btnContinue"))}</button></div>`;
      const portrait = box.querySelector(".story-box-portrait") as HTMLElement;
      if (bossIndex >= 0 && bossIndex < 4) {
        portrait.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/boss-portraits.png)`;
        portrait.style.backgroundPosition = `${-bossIndex * 100}% 0`;
        portrait.style.backgroundSize = "400% 100%";
      } else {
        portrait.style.display = "none";
      }
    }
    (box.querySelector("h3") as HTMLElement).textContent = title;
    const body = box.querySelector(".story-box-text") as HTMLElement;
    const closingLine = box.querySelector(".story-box-closing") as HTMLElement;
    const button = box.querySelector(".story-continue") as HTMLButtonElement;
    button.textContent = t("btnContinue");
    if (!closing) closingLine.style.display = "none";
    document.body.appendChild(box);
    // Fill the words in once to measure them, reserve that height, then clear them again.
    // The card and its Continue button then hold still while the words type in, instead of
    // jumping a little on every letter and slipping away from the pointer.
    body.textContent = text;
    closingLine.textContent = closing;
    body.style.minHeight = `${body.offsetHeight}px`;
    closingLine.style.minHeight = `${closingLine.offsetHeight}px`;
    body.textContent = "";
    closingLine.textContent = "";
    let index = 0;
    let timer: number | null = null;
    const finish = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      this.storyTimer = null;
      body.textContent = text;
      closingLine.textContent = closing;
      button.textContent = t("btnContinue");
    };
    button.addEventListener("click", () => {
      if (timer !== null) finish();
      else {
        box.remove();
        this.storyBox = null;
        // The box is gone, so Enter and Space belong to the game again.
        if (this.storyKeyHandler) {
          window.removeEventListener("keydown", this.storyKeyHandler);
          this.storyKeyHandler = null;
        }
        onClose?.();
      }
    });
    if (scene?.onSkip) {
      const skip = scene.onSkip;
      box.querySelector(".story-skip")?.addEventListener("click", () => skip());
    }
    if (scene) {
      // Reading on with the keyboard, since a conversation is not a form to tab through.
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
        event.preventDefault();
        button.click();
      };
      window.addEventListener("keydown", onKey);
      this.storyKeyHandler = onKey;
    }
    // With reduced motion on, the words are already there: no typing to wait for.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    timer = window.setInterval(() => {
      index += 1;
      body.textContent = text.slice(0, index);
      if (index >= text.length) finish();
    }, 28);
    this.storyTimer = timer;
  }

  handleEvents(events: SimEvent[]): void {
    const session = this.session;
    if (!session) return;
    let shouldPersist = false;
    for (const event of events) {
      switch (event.type) {
        case "log":
          this.pushLog(event.text, event.tone ?? "info");
          break;
        case "story":
          // The opening pages belong to the player, so a boss story must not cut them short.
          if (this.introActive) break;
          this.showStoryBox(event.title, event.text, event.closing, event.bossIndex);
          break;
        case "damage": {
          if (event.target === "player") {
            this.pushLog(`You take ${Math.round(event.amount)} damage.`, "bad");
          } else if (event.crit) {
            this.pushLog(`Critical hit for ${Math.round(event.amount)}.`, "good");
          }
          const now = performance.now();
          if (now - this.lastHitSound > 55) {
            this.lastHitSound = now;
            if (event.source === "hatchling") this.sfx.hatchling();
            else if (event.crit) this.sfx.crit();
            else this.sfx.hit();
          }
          break;
        }
        case "death":
          if (event.who === "player") {
            this.sfx.death();
            this.toast(t("fallen"), "bad");
            this.deathSignature = "";
            this.updateDeathRecap();
          } else if (event.defId && MONSTERS[event.defId]?.boss) {
            this.pushLog(`${MONSTERS[event.defId].name} has been defeated!`, "quest");
            this.sfx.level();
            shouldPersist = true;
          }
          break;
        case "boss-intro":
          this.showBossIntro(event.name, event.text, event.warning, event.level, event.monsterId);
          this.pushLog(`${event.name} notices you.`, "bad");
          break;
        case "levelup":
          this.pushLog(`Level up! You are now level ${event.level}.`, "good");
          this.toast(t("levelUp", { level: event.level }), "good");
          this.announceUnlocks(event.level, event.gains);
          this.sfx.level();
          this.abilitySignature = "";
          shouldPersist = true;
          break;
        case "quest":
          this.toast(event.text, "quest");
          this.pushLog(event.text, "quest");
          this.sfx.quest();
          shouldPersist = true;
          break;
        case "zone":
          this.toast(t("enteredZone", { zone: session.zone.name }), "info");
          this.sfx.portal();
          this.minimapZone = null;
          shouldPersist = true;
          break;
        case "treasure":
          // A treasure hunt is a coin on the floor and a line in the log: no map marker, by design.
          this.sfx.quest();
          break;
        case "gold": {
          const now = performance.now();
          if (now - this.lastCoinSound > 120) {
            this.lastCoinSound = now;
            this.sfx.coin();
          }
          break;
        }
        case "xp": {
          // Gold tings and the XP bar used to creep in silence: every kill paid XP into
          // an event nobody read. Restart the bar's glow so a gain is felt, throttled
          // like the coin so a pack going down does not flicker it non-stop.
          const now = performance.now();
          if (now - this.lastXpPulse > 150) {
            this.lastXpPulse = now;
            const fill = this.dom.xpFill;
            fill.classList.remove("xp-pulse");
            void fill.offsetWidth;
            fill.classList.add("xp-pulse");
          }
          break;
        }
        case "pickup": {
          const now = performance.now();
          if (now - this.lastPickupSound > 90) {
            this.lastPickupSound = now;
            this.sfx.pickup();
          }
          if (event.qty > 0) this.pushLog(`Picked up ${event.qty}x ${getItem(event.itemId).name}.`, "info");
          break;
        }
        case "loot": {
          const item = getItem(event.itemId);
          const rank = UIManager.rarityRank.indexOf(item.rarity);
          // Every drop gets a line, but only rare and better is worth interrupting you for.
          this.pushLog(`Found ${event.qty > 1 ? `${event.qty}x ` : ""}${item.name}.`, rank >= 2 ? "good" : "info");
          if (rank >= 2) this.toast(`${item.rarity.toUpperCase()} — ${item.name}`, "good");
          break;
        }
        case "reaction":
          this.pushLog(`${event.name}! ${event.text}`, "good");
          break;
        case "miss":
          break;
        case "heal":
          this.sfx.heal();
          break;
        case "cast":
          // The sound is played where the skill is drawn, so each element gets its own
          // voice. Nothing is played here, or every cast would fire twice.
          break;
        case "respawn":
          this.toast(t("elaraRestores"), "good");
          this.sfx.heal();
          shouldPersist = true;
          break;
        case "achievement": {
          const title = event.title ? " - title unlocked: " + event.title : "";
          this.toast("🏆 " + event.name + title, "good");
          this.pushLog("Achievement earned: " + event.name + (event.title ? " (" + event.title + ")" : "") + ".", "good");
          this.sfx.level();
          shouldPersist = true;
          break;
        }
        case "pet-stage": {
          this.toast(`Your companion grew into a ${event.name}!`, "good");
          this.pushLog(`Companion stage ${event.stage}: ${event.name}.`, "good");
          this.sfx.level();
          shouldPersist = true;
          break;
        }
        case "run-recap":
          // A finished run gets its card straight away; the Journal keeps it after that.
          this.toast(event.tier ? `${event.tier.toUpperCase()} medal · depth ${event.depth} · ${medalClock(event.seconds)}` : `Run ended at depth ${event.depth} · ${medalClock(event.seconds)}`, event.tier ? "good" : "info");
          this.pushLog(event.tier ? `Run card: ${event.tier} medal, depth ${event.depth}, ${medalClock(event.seconds)}.` : `Run card: depth ${event.depth}, ${medalClock(event.seconds)}, no medal.`, event.tier ? "good" : "info");
          if (event.tier) this.sfx.level();
          shouldPersist = true;
          break;
        case "blood-moon":
          if (event.phase === "warning") {
            this.toast("A red haze gathers. The Blood Moon is coming.", "bad");
          } else {
            this.toast("The Blood Moon rises. Thicker packs, fatter purses.", "quest");
            this.sfx.quest();
          }
          shouldPersist = true;
          break;
        case "interact":
          if (event.kind === "npc") {
            this.openPanel("npc", event.id);
          } else if (event.kind === "chest") {
            this.sfx.coin();
          }
          break;
        case "save":
          shouldPersist = true;
          break;
        case "error":
          this.toast(event.message, "bad");
          break;
        case "hardcore-end": {
          // The wall keeps the name; the save itself is gone, as a death in hardcore means.
          addMemorialEntry(event.entry);
          this.hardcoreEnded = event.entry;
          this.hardcoreShown = false;
          void this.repo.delete(event.entry.id).catch(() => undefined);
          this.sfx.death();
          this.toast(`${event.entry.name} has fallen for good. Their name joins the memorial wall.`, "bad");
          break;
        }
        default:
          break;
      }
    }
    this.updateHud(true);
    if (shouldPersist) this.schedulePersist();
  }

  private logLines: { text: string; tone: string; count: number }[] = [];

  /** Rarity ranking, so a drop can be compared without importing the screen table. */
  private static readonly rarityRank: readonly string[] = ["common", "uncommon", "rare", "epic", "legendary"];

  /**
   * On a level-up, say what the player actually gained: a new skill, a new talent tier, or both.
   * Otherwise a level-up is just a number and the new button goes unnoticed.
   */
  private announceUnlocks(
    level: number,
    gains?: { maxHp: number; maxResource: number; attack: number; defense: number },
  ): void {
    const session = this.session;
    if (!session) return;
    if (gains) {
      const parts: string[] = [];
      if (gains.maxHp) parts.push(`${gains.maxHp} health`);
      if (gains.attack) parts.push(`${gains.attack} attack`);
      if (gains.defense) parts.push(`${gains.defense} defence`);
      if (gains.maxResource) parts.push(`${gains.maxResource} resource`);
      if (parts.length) this.pushLog(`Level ${level} gave you ${parts.join(", ")}.`, "good");
    }
    const skills = session.classInfo.abilities.filter((ability) => ability.unlockLevel === level);
    for (const skill of skills) {
      this.toast(`New skill: ${skill.name}. Press ${session.classInfo.abilities.indexOf(skill) + 1}.`, "good");
      this.pushLog(`New skill unlocked: ${skill.name} - ${skill.description}`, "good");
    }
    const tree = getTalentTree(session.save.classId);
    const tier = tree.tiers.find((entry) => entry.choices[0]?.level === level);
    if (tier) {
      this.toast("A new talent is ready. Press T to choose one.", "quest");
      this.pushLog("A new talent tier is available. Open Talents with T.", "good");
    }
    if (level % 10 === 0) {
      this.pushLog(`Level ${level}. Master Kael will have something to say about that.`, "info");
    }
    const nextSkill = session.classInfo.abilities
      .filter((ability) => ability.unlockLevel > level)
      .sort((a, b) => a.unlockLevel - b.unlockLevel)[0];
    if (nextSkill) {
      this.pushLog(`Next skill: ${nextSkill.name} at level ${nextSkill.unlockLevel}.`, "info");
    } else {
      const nextTier = tree.tiers.filter((entry) => (entry.choices[0]?.level ?? 0) > level).sort((a, b) => (a.choices[0]?.level ?? 0) - (b.choices[0]?.level ?? 0))[0];
      const at = nextTier?.choices[0]?.level;
      if (at) this.pushLog(`Next talent tier at level ${at}.`, "info");
    }
  }

  pushLog(text: string, tone = "info"): void {
    const last = this.logLines[this.logLines.length - 1];
    // A line repeating the one above becomes a counter instead of filling the log,
    // and the whole list is never rebuilt, so a selection survives the next hit.
    if (last && last.text === text) {
      last.count += 1;
      this.markLogRepeat(last.count);
    } else {
      this.logLines.push({ text, tone, count: 1 });
      while (this.logLines.length > 30) this.logLines.shift();
      this.appendLogLine(text, tone);
      while (this.dom.log.children.length > 30) this.dom.log.firstElementChild?.remove();
    }
    this.dom.log.scrollTop = this.dom.log.scrollHeight;
  }

  private appendLogLine(text: string, tone: string): void {
    const node = document.createElement("div");
    node.className = `log-line ${esc(tone)}`;
    node.textContent = text;
    this.dom.log.appendChild(node);
  }

  private markLogRepeat(count: number): void {
    const node = this.dom.log.lastElementChild;
    if (!node) return;
    let times = node.querySelector(".log-times");
    if (!times) {
      times = document.createElement("span");
      times.className = "log-times";
      node.appendChild(times);
    }
    times.textContent = ` \u00d7${count}`;
  }

  toast(text: string, tone: "info" | "good" | "bad" | "quest" = "info"): void {
    const node = document.createElement("div");
    node.className = `toast ${tone}`;
    node.textContent = text;
    this.dom.toasts.appendChild(node);
    while (this.dom.toasts.children.length > 4) this.dom.toasts.firstElementChild?.remove();
    window.setTimeout(() => node.remove(), 3600);
  }

  requestSave(): void {
    this.schedulePersist();
  }

  private schedulePersist(): void {
    if (this.persistTimer !== null) window.clearTimeout(this.persistTimer);
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null;
      void this.persist();
    }, 700);
  }

  /**
   * Brings a tab back into play after it spent time in the background.
   *
   * A background tab has its heartbeat throttled, so it can be pushed out of the hero
   * it was playing. Coming back to the front is the honest moment to find out: if the
   * hero is free the claim is taken again and saving resumes, and if another tab still
   * holds it the player is told once rather than discovering it at the next autosave.
   */
  private reclaimOnReturn(): void {
    const session = this.session;
    if (!session || session.dead) return;
    if (!this.savesYielded) return;
    if (saveClaimRule(session.snapshot()) === "yield") return;
    claimHero(session.save);
    this.savesYielded = false;
    this.toast("The other tab let this hero go, so this tab is saving again.", "good");
    void this.persist();
  }

  /**
   * The last write a tab ever makes, so it asks the same question the autosave does.
   *
   * Kept separate and free of `async`/`await` on purpose: this runs while the page is
   * being torn down, when awaiting anything is a promise that may never resolve. The
   * claim is read synchronously from localStorage, which is the whole reason the claim
   * lives there rather than in IndexedDB.
   */
  private saveOnClose(): void {
    const session = this.session;
    if (!session || session.dead) return;
    const plan = planCloseSave(saveClaimRule(session.snapshot()));
    if (!plan.write) {
      if (plan.notice) this.setHudSave("Not saved", "bad");
      return;
    }
    void this.repo.put(session.snapshot()).catch(() => undefined);
  }

  async persist(): Promise<void> {
    if (!this.session || this.session.dead) return;
    // Another tab may have taken this hero while this one was in the background. Writing
    // now would put a stale copy over the evening that tab has been playing, so the claim
    // is checked first and the save stands down instead of overwriting.
    if (saveClaimRule(this.session.snapshot()) === "yield") {
      this.stopYieldedSaves();
      return;
    }
    this.setSaveStatus("Saving...", "info");
    this.setHudSave("Saving…", "saving");
    try {
      await this.repo.put(this.session.snapshot());
      this.setSaveStatus(`Saved at ${new Date().toLocaleTimeString()}`, "good");
      this.setHudSave(`Saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`, "good");
    } catch (err) {
      const problem = classifyStorageError(err);
      this.setSaveStatus("Not saved. Your last save is still on this device.", "bad");
      this.setHudSave("Not saved", "bad");
      this.toast(storageSummary(problem), "bad");
    }
  }

  // A quiet line in the zone card, so a player in the middle of a fight still sees progress land.
  private hudSaveTimer: number | null = null;

  /**
   * Stands the saving down for the rest of this session, once, and says why.
   *
   * Repeated autosaves must not stack toasts, so a flag marks the decision as taken.
   * Playing on is still allowed: the hero on screen stays live, it just cannot be
   * written down again while another tab holds the save.
   */
  private stopYieldedSaves(): void {
    if (this.savesYielded) return;
    this.savesYielded = true;
    this.toast("This hero is open in another tab now, so this tab stopped saving. Your play here is not being written down.", "bad");
    this.setSaveStatus("Not saved: this hero is open in another tab.", "bad");
    this.setHudSave("Not saved", "bad");
  }

  private setHudSave(text: string, tone: "saving" | "good" | "bad"): void {
    const node = this.dom.hudSave;
    if (!node) return;
    if (this.hudSaveTimer !== null) window.clearTimeout(this.hudSaveTimer);
    node.textContent = text;
    node.className = `hud-save show ${tone === "good" ? "" : tone}`.trim();
    if (tone === "good") {
      this.hudSaveTimer = window.setTimeout(() => {
        node.classList.remove("show");
      }, 2600);
    }
  }

  // Shows the current save state in the footer. Screen readers hear it too.
  private setSaveStatus(text: string, tone: "info" | "good" | "bad"): void {
    const node = document.getElementById("save-status");
    if (!node) return;
    node.textContent = text;
    node.className = `save-status ${tone}`;
  }
}
