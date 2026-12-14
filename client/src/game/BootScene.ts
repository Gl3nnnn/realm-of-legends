import Phaser from "phaser";

// One line of advice while the realm loads, so the wait teaches something.
const BOOT_TIPS = [
  "Hold a skill key to see its reach before you commit.",
  "Dodge early and you slip through a blow that would have landed.",
  "Fire then ice on the same monster cracks it apart.",
  "The training dummy in the village shows damage per second.",
  "Two heroes on one seed walk the very same Descent.",
  "Monsters shove against walls. Slam them into stone.",
  "Every class casts in its own two colours.",
  "Press P to clear the screen and take a photo of the fight.",
  "A creature shrugs off its own element. Read the bestiary before you swing.",
  "Sold something by mistake? The shop sells it back for five minutes.",
  "The Work board in the journal lists jobs you have not found yet.",
  "One box under Find anything searches gear, monsters, skills and jobs at once.",
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super("boot");
  }

  preload(): void {
    this.load.setBaseURL(import.meta.env.BASE_URL);
    const progress = document.getElementById("boot-progress");
    const track = document.getElementById("boot-progress-track");
    const steps = Array.from(document.querySelectorAll<HTMLElement>("#boot-steps li"));
    const messages = ["Waking the realm…", "Loading the lands…", "Summoning heroes…", "Almost ready…"];
    const markStep = (index: number): void => {
      steps.forEach((step, position) => {
        step.classList.toggle("done", position < index);
        step.classList.toggle("active", position === index);
      });
    };
    markStep(0);
    this.load.on("progress", (value: number) => {
      const pct = Math.round(value * 100);
      const stepIndex = Math.min(messages.length - 1, Math.floor(value * messages.length));
      if (progress) progress.textContent = `${messages[stepIndex]} ${pct}%`;
      if (track) track.style.width = `${pct}%`;
      markStep(stepIndex);
    });
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      console.error("Failed to load asset", file.key);
      if (progress) progress.textContent = "Load failed";
      this.game.events.emit("boot-error");
    });
    this.load.spritesheet("tileset", "assets/tilesets/eldoria.png", { frameWidth: 16, frameHeight: 16 });
    for (const zone of ["forest", "dungeon", "marsh", "frost", "throne"]) {
      this.load.spritesheet(`tileset-${zone}`, `assets/tilesets/${zone}.png`, { frameWidth: 16, frameHeight: 16 });
    }
    this.load.spritesheet("characters", "assets/characters.png", { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("monsters", "assets/monsters.png", { frameWidth: 32, frameHeight: 32 });
    this.load.image("portraits", "assets/portraits.png");
    this.load.spritesheet("items", "assets/items.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("abilities", "assets/abilities.png", { frameWidth: 16, frameHeight: 16 });
    this.load.tilemapTiledJSON("map-village", "assets/maps/village.json");
    this.load.tilemapTiledJSON("map-forest", "assets/maps/forest.json");
    this.load.tilemapTiledJSON("map-dungeon", "assets/maps/dungeon.json");
    this.load.tilemapTiledJSON("map-marsh", "assets/maps/marsh.json");
    this.load.tilemapTiledJSON("map-frost", "assets/maps/frost.json");
    this.load.tilemapTiledJSON("map-throne", "assets/maps/throne.json");
  }

  async create(): Promise<void> {
    try {
      await document.fonts.ready;
    } catch {
      /* fonts are optional */
    }
    // Hold the loading screen briefly so the bar and percentage can be seen.
    const progress = document.getElementById("boot-progress");
    const steps = Array.from(document.querySelectorAll<HTMLElement>("#boot-steps li"));
    steps.forEach((step) => {
      step.classList.remove("active");
      step.classList.add("done");
    });
    const tip = document.getElementById("boot-tip");
    if (tip) tip.textContent = BOOT_TIPS[Math.floor(Math.random() * BOOT_TIPS.length)];
    if (progress) progress.textContent = "Ready! 100%";
    await new Promise((resolve) => setTimeout(resolve, 2400));
    this.game.events.emit("boot-ready");
  }
}
