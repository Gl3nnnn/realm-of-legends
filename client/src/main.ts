import Phaser from "phaser";
import { GameSession } from "@realm/core";
import { registerSW } from "virtual:pwa-register";
import "./styles/main.css";
import { Sfx } from "./audio/sfx";
import { createGameConfig } from "./game/config";
import { SaveRepository } from "./persistence/db";
import { UIManager } from "./ui/UIManager";
import { installBootGuard, markBootReady, markBootStarted, recoverBoot, showBootFailure } from "./ui/bootGuard";

// The page-level guard needs a way back in before the bundle finishes loading.
(window as unknown as Record<string, unknown>).__realmBootFail = showBootFailure;
markBootStarted();
installBootGuard();

const repo = new SaveRepository();
const sfx = new Sfx();

let game: Phaser.Game;
try {
  game = new Phaser.Game(createGameConfig("game"));
} catch (err) {
  // No canvas at all: nothing else can run, so say why instead of hanging.
  showBootFailure("The game's graphics could not be created on this device.", err instanceof Error ? err.message : String(err));
  throw err;
}

const ui = new UIManager({
  repo,
  sfx,
  onPlay: async (save) => {
    const session = new GameSession(save);
    if (game.scene.isActive("world")) game.scene.stop("world");
    game.scene.start("world", { session, ui });
    ui.attachSession(session);
  },
  onSnapshot: () =>
    new Promise<CanvasImageSource>((resolve, reject) => {
      const guard = setTimeout(() => reject(new Error("No frame came back.")), 2000);
      game.renderer.snapshot((image) => {
        clearTimeout(guard);
        if (image) resolve(image as unknown as CanvasImageSource);
        else reject(new Error("No frame came back."));
      }, "image/png");
    }),
  onExitToMenu: () => {
    if (game.scene.isActive("world")) game.scene.stop("world");
  },
});

game.events.once("boot-ready", () => {
  game.scene.stop("boot");
  markBootReady();
  recoverBoot();
  void ui.startup();
});

game.events.once("boot-error", (detail?: string) => {
  showBootFailure("The game's files did not all download.", detail ?? "");
});

if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onNeedReload: () => ui.toast("A game update is ready. Refresh when convenient to apply it.", "info"),
  });
}
