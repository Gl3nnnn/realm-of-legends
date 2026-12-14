// The photo roll: the last few shots taken in photo mode, kept on this device so a
// picture is not lost the moment it leaves for the downloads folder.
//
// Shots live in their own small storage key instead of the hero's save: a save file is
// rewritten every thirty seconds and would carry a megabyte of pictures with it.

export interface GalleryShot {
  /** Stable id, used by the panel's buttons. */
  id: string;
  /** Small JPEG of the composed picture, as a data URL. */
  thumb: string;
  /** Where it was taken. */
  zone: string;
  /** Hero it belongs to, so the grid can be filtered later if needed. */
  name: string;
  className: string;
  level: number;
  /** When it was taken, in milliseconds. */
  at: number;
}

const STORAGE_KEY = "realm.photos";
const MAX_SHOTS = 12;
const THUMB_WIDTH = 360;
const THUMB_QUALITY = 0.62;

/** Read the roll, newest first. A corrupt entry is dropped rather than shown as a hole. */
export function loadShots(): GalleryShot[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isShot).slice(0, MAX_SHOTS);
  } catch {
    return [];
  }
}

function isShot(value: unknown): value is GalleryShot {
  if (!value || typeof value !== "object") return false;
  const shot = value as Partial<GalleryShot>;
  return typeof shot.id === "string"
    && typeof shot.thumb === "string"
    && shot.thumb.startsWith("data:image/")
    && typeof shot.zone === "string"
    && typeof shot.at === "number";
}

/** Shrink the composed picture to a thumbnail small enough to keep a dozen of. */
export function makeThumb(picture: HTMLCanvasElement): string {
  const scale = Math.min(1, THUMB_WIDTH / Math.max(1, picture.width));
  const width = Math.max(1, Math.round(picture.width * scale));
  const height = Math.max(1, Math.round(picture.height * scale));
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d");
  if (!ctx) return picture.toDataURL("image/jpeg", THUMB_QUALITY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, 0, 0, width, height);
  return small.toDataURL("image/jpeg", THUMB_QUALITY);
}

/**
 * Keep a shot and return the new roll. Storage can be full, and a picture is never worth
 * breaking the game over, so a failed write still reports the picture as taken.
 */
export function addShot(shot: Omit<GalleryShot, "id">): GalleryShot[] {
  const entry: GalleryShot = { ...shot, id: `shot-${shot.at}-${Math.random().toString(36).slice(2, 7)}` };
  const next = [entry, ...loadShots()].slice(0, MAX_SHOTS);
  persist(next);
  return next;
}

/** Drop one shot by id and return what is left. */
export function removeShot(id: string): GalleryShot[] {
  const next = loadShots().filter((shot) => shot.id !== id);
  persist(next);
  return next;
}

/** Forget every shot. */
export function clearShots(): GalleryShot[] {
  persist([]);
  return [];
}

function persist(shots: GalleryShot[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shots));
    return;
  } catch {
    // Full storage: drop the oldest shots one at a time until the write fits, so the
    // newest picture is the one that survives.
  }
  for (let keep = shots.length - 1; keep >= 0; keep -= 1) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(shots.slice(0, keep)));
      return;
    } catch {
      continue;
    }
  }
}

/** Hand a stored shot to the player again: the share sheet on a phone, a download elsewhere. */
export async function deliverShot(shot: GalleryShot, filename: string): Promise<string> {
  const blob = await fetch(shot.thumb).then((response) => response.blob()).catch(() => null);
  if (!blob) throw new Error("That picture is no longer on this device.");

  const file = typeof File === "function" ? new File([blob], filename, { type: blob.type || "image/jpeg" }) : null;
  if (file && typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Realm of Legends" });
      return "Shot shared.";
    } catch (error) {
      if ((error as DOMException | undefined)?.name === "AbortError") return "Shot ready.";
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "Shot saved to your downloads.";
}

/** A date a player can read, from the millisecond stamp. */
export function shotWhen(shot: GalleryShot): string {
  const when = new Date(shot.at);
  if (Number.isNaN(when.getTime())) return "";
  return when.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
