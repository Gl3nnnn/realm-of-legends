import { CLAIM_HEARTBEAT_MS, claimBlock, claimWriteRule, makeClaimToken, newClaim, renewClaim } from "@realm/core";
import type { CharacterSave, HeroClaim } from "@realm/core";

/**
 * The browser side of "one hero, one tab": where the claim is kept, and the
 * heartbeat that keeps it honest.
 *
 * localStorage rather than IndexedDB on purpose. A second tab has to see the
 * claim the instant it opens, and localStorage reads synchronously, which means
 * the hero list can say "still open in another tab" without a spinner.
 */

const KEY_PREFIX = "realm-claim-";

/**
 * This tab's identity.
 *
 * Kept in sessionStorage on purpose: that store survives a reload of this tab but is
 * not shared with other tabs. A token minted fresh on every page load would make a
 * reload look like a second tab and lock the player out of the hero they were just
 * playing. A store that never expires would make a new tab inherit an old identity.
 */
const TOKEN_KEY = "realm-tab-token";

let memoryToken: string | null = null;

function ownToken(): string {
  if (memoryToken) return memoryToken;
  try {
    const stored = window.sessionStorage.getItem(TOKEN_KEY);
    if (stored) {
      memoryToken = stored;
      return stored;
    }
  } catch {
    // Storage blocked: fall back to a token for this page load only.
  }
  const fresh = makeClaimToken();
  try {
    window.sessionStorage.setItem(TOKEN_KEY, fresh);
  } catch {
    // Nothing to do; the claim works for this page load and goes stale after it.
  }
  memoryToken = fresh;
  return fresh;
}

function key(id: string): string {
  return `${KEY_PREFIX}${id}`;
}

function readRaw(id: string): HeroClaim | null {
  try {
    const raw = window.localStorage.getItem(key(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HeroClaim>;
    if (typeof parsed?.token !== "string" || typeof parsed?.at !== "string") return null;
    return {
      token: parsed.token,
      at: parsed.at,
      openedAt: typeof parsed.openedAt === "string" ? parsed.openedAt : undefined,
    };
  } catch {
    // A browser with storage blocked, or a half-written record. Neither is
    // evidence that somebody is playing, so it never locks a hero out.
    return null;
  }
}

function writeRaw(id: string, claim: HeroClaim): void {
  try {
    window.localStorage.setItem(key(id), JSON.stringify(claim));
  } catch {
    // Storage full or blocked. The claim is a courtesy, not a guarantee; a
    // failure here must never stop the player from playing.
  }
}

const heartbeat = new Map<string, number>();

function stopHeartbeat(id: string): void {
  const timer = heartbeat.get(id);
  if (timer !== undefined) window.clearInterval(timer);
  heartbeat.delete(id);
}

function startHeartbeat(id: string, token: string): void {
  stopHeartbeat(id);
  const timer = window.setInterval(() => {
    const current = readRaw(id);
    if (!current || current.token !== token) {
      // Somebody else took the hero. Stop renewing rather than fight over it.
      stopHeartbeat(id);
      return;
    }
    writeRaw(id, renewClaim(current, Date.now()));
  }, CLAIM_HEARTBEAT_MS);
  heartbeat.set(id, timer);
}

/**
 * Why a hero cannot be opened right now, or null when it can.
 *
 * `live` means another tab is playing it and renewing its claim; `stale` means
 * a tab claimed it and never came back — a browser closed mid-fight, most
 * likely. Both are refusals, but they are worded differently to the player
 * because only one of them is worth waiting for.
 */
export function heroClaimBlock(save: CharacterSave): { kind: "live" | "stale"; heroName: string } | null {
  const claim = readRaw(save.id);
  const block = claimBlock(claim, save, Date.now(), ownToken());
  if (!block) return null;
  return { kind: block.kind, heroName: block.heroName };
}

/** Takes the hero for this tab, replacing any stale claim. */
export function claimHero(save: CharacterSave): void {
  const existing = readRaw(save.id);
  const mine = existing && existing.token === ownToken() ? renewClaim(existing, Date.now()) : newClaim(ownToken(), Date.now());
  writeRaw(save.id, mine);
  startHeartbeat(save.id, mine.token);
}

/** Hands the hero back, so another tab may open it at once. */
export function releaseHero(id: string): void {
  stopHeartbeat(id);
  const current = readRaw(id);
  // Only release a claim this tab actually owns; another tab's claim is not ours to drop.
  if (current && current.token !== ownToken()) return;
  try {
    window.localStorage.removeItem(key(id));
  } catch {
    // Nothing to do: a claim left behind goes stale on its own.
  }
}

/** Called on unload, so a clean close frees the hero straight away. */
export function releaseAllHeroes(): void {
  for (const id of [...heartbeat.keys()]) releaseHero(id);
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const name = window.localStorage.key(i);
      if (!name || !name.startsWith(KEY_PREFIX)) continue;
      const id = name.slice(KEY_PREFIX.length);
      const current = readRaw(id);
      if (current?.token === ownToken()) window.localStorage.removeItem(name);
    }
  } catch {
    // Same as above: a leftover claim ages out by itself.
  }
}

/** The ids of the heroes another tab is holding right now, for the roster's warning badge. */
export function claimedHeroIds(saves: readonly CharacterSave[]): string[] {
  return saves.filter((save) => heroClaimBlock(save)).map((save) => save.id);
}

/**
 * What this tab should do with a hero just before writing it down.
 *
 * A background tab has its timers throttled, so it can miss enough heartbeats to look
 * abandoned; another tab then rightly takes the hero. Rather than let the first tab
 * write its stale copy over that evening, every save asks this first.
 */
export function saveClaimRule(save: CharacterSave): "own" | "take" | "yield" {
  return claimWriteRule(readRaw(save.id), save, Date.now(), ownToken());
}

/**
 * Gives the hero up on the player's word alone.
 *
 * The refusal in the hero list will not fade on its own while another tab is still
 * renewing its claim - a background tab keeps doing that. This is the escape hatch:
 * the claim becomes free, so the next tab may take it. The other tab notices within a
 * heartbeat and stops saving instead of overwriting, so nothing is lost silently.
 */
export function handOverHero(id: string): void {
  stopHeartbeat(id);
  try {
    window.localStorage.removeItem(key(id));
  } catch {
    // Nothing to do: the claim ages out on its own.
  }
}
