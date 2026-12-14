/**
 * Keeps one broken frame from freezing the whole run.
 *
 * The game engine calls the scene's update on every frame. If that call throws, the
 * engine stops asking: nothing is drawn, nothing moves, no message is shown, and the
 * player is left staring at a still picture with a working HUD. This wraps the frame
 * so a throw is caught, counted, and once it is clearly permanent the player is told
 * what happened and offered their heroes as a file.
 */

import { exportSavesToFile } from "../ui/bootGuard";

/** How many frames in a row may throw before the run is called stuck. */
const STUCK_AFTER = 5;

let failures = 0;
let reported = new Set<string>();
let panel: HTMLElement | null = null;

/** Run one frame; never let it take the game down with it. */
export function guardFrame(frame: () => void): void {
  if (panel) return;
  try {
    frame();
    failures = 0;
  } catch (error) {
    failures += 1;
    const detail = error instanceof Error ? error.message : String(error);
    // One line per distinct problem: a repeating frame error must not flood the console.
    if (!reported.has(detail)) {
      reported.add(detail);
      console.error("[realm] frame error", error);
    }
    if (failures >= STUCK_AFTER) showStuckFrame(detail);
  }
}

function buildPanel(detail: string): HTMLElement {
  const shell = document.createElement("section");
  shell.className = "boot-fail visible";

  const title = document.createElement("h1");
  title.textContent = "The game hit a problem and stopped";

  const copy = document.createElement("p");
  copy.className = "boot-fail-detail";
  copy.textContent = "Your hero is safe. Reload to carry on from your last save.";

  const list = document.createElement("ul");
  list.className = "boot-fail-steps";
  for (const line of [
    "Reload the page. The run restarts from your last save point.",
    "If it happens again at the same spot, tell me what you were doing.",
    "Save your heroes to a file first if you want a copy.",
  ]) {
    const item = document.createElement("li");
    item.textContent = line;
    list.append(item);
  }

  const actions = document.createElement("div");
  actions.className = "boot-fail-actions";

  const reload = document.createElement("button");
  reload.type = "button";
  reload.className = "btn";
  reload.textContent = "Reload";
  reload.addEventListener("click", () => window.location.reload());

  const rescue = document.createElement("button");
  rescue.type = "button";
  rescue.className = "btn ghost";
  rescue.textContent = "Save my heroes to a file";
  const note = document.createElement("span");
  note.className = "boot-fail-note";
  rescue.addEventListener("click", () => {
    rescue.disabled = true;
    note.textContent = "Reading this device's saves...";
    void exportSavesToFile().then(
      (count) => {
        note.textContent = count === 0
          ? "No heroes are stored on this device yet."
          : `${count} hero${count === 1 ? "" : "es"} written to a file. Keep it safe.`;
      },
      () => {
        rescue.disabled = false;
        note.textContent = "This browser would not let the saves be read.";
      },
    );
  });

  actions.append(reload, rescue);

  const tech = document.createElement("details");
  tech.className = "boot-fail-tech";
  const summary = document.createElement("summary");
  summary.textContent = "What the game saw";
  const code = document.createElement("pre");
  code.textContent = detail || "No further detail was reported.";
  tech.append(summary, code);

  shell.append(title, copy, list, actions, note, tech);
  return shell;
}

/** The run is not coming back on its own: say so instead of showing a frozen picture. */
function showStuckFrame(detail: string): void {
  if (panel) return;
  panel = buildPanel(detail);
  document.body.append(panel);
  window.setTimeout(() => panel?.querySelector<HTMLButtonElement>(".btn")?.focus(), 0);
}
