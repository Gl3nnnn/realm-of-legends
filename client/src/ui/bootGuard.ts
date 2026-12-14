/**
 * The last line of defence for a device that cannot start the game.
 *
 * Everything else lives inside the game engine: if the engine itself never comes
 * up (no WebGL, a refused canvas, a broken asset), the loading screen simply sits
 * at 0% forever and the player is told nothing. This module has no engine imports
 * on purpose, so it can still run and explain what happened.
 */

const DB_NAME = "realm-of-legends";
const BOOT_TIMEOUT_MS = 25_000;

let ready = false;
let timeoutId: number | null = null;
let panel: HTMLElement | null = null;

/** Called as early as possible, so a bundle that never runs is caught by the page. */
export function markBootStarted(): void {
  (window as unknown as Record<string, unknown>).__realmStarted = true;
}

/** The world is up: stop watching for a bad start and let real errors go to the console. */
export function markBootReady(): void {
  ready = true;
  (window as unknown as Record<string, unknown>).__realmReady = true;
  if (timeoutId !== null) window.clearTimeout(timeoutId);
  timeoutId = null;
}

/**
 * A warning is not a verdict. A missing decoration asset can raise an error while
 * the game still starts perfectly well, so a real boot takes the screen back down.
 */
export function recoverBoot(): void {
  if (!panel) return;
  panel.remove();
  panel = null;
  document.getElementById("boot-screen")?.classList.remove("hidden", "boot-out");
}

/** True when this browser cannot give the game a WebGL canvas at all. */
export function webglProblem(): string | null {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return "This browser cannot draw 3D graphics, which the game needs to run.";
    return null;
  } catch {
    return "This browser blocked the game's graphics canvas from starting.";
  }
}

export function installBootGuard(): void {
  window.addEventListener("error", (event) => {
    if (ready) return;
    const source = (event.filename ?? "").split("/").pop() ?? "";
    const where = source ? ` while loading ${source}` : "";
    showBootFailure(`Something in the game's files broke${where}.`, event.message);
  });

  window.addEventListener("unhandledrejection", (event) => {
    if (ready) return;
    const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? "");
    showBootFailure("The game stopped part-way through starting.", reason);
  });

  const gl = webglProblem();
  if (gl) showBootFailure(gl);

  if (!ready && !panel) {
    timeoutId = window.setTimeout(() => {
      if (ready) return;
      showBootFailure(
        "The game did not finish loading in 25 seconds.",
        "It may have stalled, or a file may have failed to download.",
      );
    }, BOOT_TIMEOUT_MS);
  }
}

interface FailureCopy {
  headline: string;
  detail: string;
}

function buildPanel(copy: FailureCopy, advice: string[], technical: string): HTMLElement {
  const shell = document.createElement("section");
  shell.className = "boot-fail";

  const title = document.createElement("h1");
  title.textContent = copy.headline;

  const detail = document.createElement("p");
  detail.className = "boot-fail-detail";
  detail.textContent = copy.detail;

  const list = document.createElement("ul");
  list.className = "boot-fail-steps";
  for (const line of advice) {
    const item = document.createElement("li");
    item.textContent = line;
    list.append(item);
  }

  const actions = document.createElement("div");
  actions.className = "boot-fail-actions";

  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "btn";
  retry.textContent = "Try again";
  retry.addEventListener("click", () => window.location.reload());

  const rescue = document.createElement("button");
  rescue.type = "button";
  rescue.className = "btn ghost";
  rescue.textContent = "Save my heroes to a file";
  const rescueNote = document.createElement("span");
  rescueNote.className = "boot-fail-note";
  rescue.addEventListener("click", () => {
    rescue.disabled = true;
    rescueNote.textContent = "Reading this device's saves...";
    void exportSavesToFile().then(
      (count) => {
        rescueNote.textContent = count === 0
          ? "No heroes are stored on this device yet."
          : `${count} hero${count === 1 ? "" : "es"} written to a file. Keep it safe.`;
        if (count > 0) rescue.disabled = true;
        else rescue.disabled = false;
      },
      () => {
        rescue.disabled = false;
        rescueNote.textContent = "This browser would not let the saves be read.";
      },
    );
  });

  actions.append(retry, rescue);

  const tech = document.createElement("details");
  tech.className = "boot-fail-tech";
  const summary = document.createElement("summary");
  summary.textContent = "What the game saw";
  const code = document.createElement("pre");
  code.textContent = technical || "No further detail was reported.";
  tech.append(summary, code);

  const keep = document.createElement("p");
  keep.className = "boot-fail-keep";
  keep.textContent =
    "Your heroes and gold are stored on this device, not in the game. Nothing is lost by closing this page, and they will be waiting when the game does start.";

  shell.append(title, detail, list, actions, rescueNote, tech, keep);
  return shell;
}

/** Show the failure screen, unless one is already up. */
export function showBootFailure(headline: string, detail = ""): void {
  if (ready || panel) return;
  markBootStarted();
  if (timeoutId !== null) window.clearTimeout(timeoutId);

  const advice = [
    "Reload the page once. A single failed download is the usual cause.",
    "If you are on a phone or an older laptop, close other tabs to free memory.",
    "In your browser settings, turn on hardware acceleration, then reload.",
    "If it still will not start, open the game in a different browser.",
  ];

  panel = buildPanel({ headline: `Realm of Legends could not start`, detail: headline }, advice, detail);
  panel.classList.add("visible");

  const boot = document.getElementById("boot-screen");
  if (boot) boot.classList.add("hidden");
  for (const id of ["screen-fade", "toasts"]) {
    document.getElementById(id)?.classList.add("hidden");
  }

  document.body.append(panel);
  panel.querySelector<HTMLButtonElement>(".btn")?.focus();
}

/** Read the save store straight from the browser and hand it over as a file. */
export async function exportSavesToFile(): Promise<number> {
  const rows = await readCharacterStore();
  if (rows.length === 0) return 0;

  const payload = {
    format: "realm-of-legends-rescue",
    exportedAt: new Date().toISOString(),
    saves: rows,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `realm-of-legends-rescue-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return rows.length;
}

function readCharacterStore(): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onerror = () => reject(request.error ?? new Error("Could not open the save store."));
    request.onupgradeneeded = () => {
      // Nothing is stored yet, so there is nothing to rescue.
      request.transaction?.abort();
      resolve([]);
    };
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("characters")) {
        db.close();
        resolve([]);
        return;
      }
      const tx = db.transaction("characters", "readonly");
      const all = tx.objectStore("characters").getAll();
      all.onsuccess = () => {
        db.close();
        resolve(all.result as unknown[]);
      };
      all.onerror = () => {
        db.close();
        reject(all.error ?? new Error("Could not read the saves."));
      };
    };
  });
}

/** True when the guard has already taken over the screen. */
export function bootFailed(): boolean {
  return panel !== null;
}
