import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { MAX_CHARACTERS, mergeVaults, migrateSave } from "@realm/core";
import type { CharacterSave, ItemStack } from "@realm/core";

interface RealmDB extends DBSchema {
  characters: {
    key: string;
    value: CharacterSave;
    indexes: { "by-updated": number };
  };
}

const DB_NAME = "realm-of-legends";
const DB_VERSION = 1;

/** A vault copy that no two heroes share, so editing one never edits another. */
function cloneVault(stash: readonly (ItemStack | null)[]): (ItemStack | null)[] {
  return stash.map((stack) => (stack ? { ...stack, instance: stack.instance ? { ...stack.instance, affixes: [...stack.instance.affixes], gems: stack.instance.gems ? [...stack.instance.gems] : undefined } : undefined } : null));
}

function withVault(save: CharacterSave, vault: { stash: (ItemStack | null)[]; stashTier: number }): CharacterSave {
  return { ...save, stash: cloneVault(vault.stash), stashTier: vault.stashTier };
}

export class SaveRepository {
  private dbPromise: Promise<IDBPDatabase<RealmDB>> | null = null;

  private db(): Promise<IDBPDatabase<RealmDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<RealmDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          const store = db.createObjectStore("characters", { keyPath: "id" });
          store.createIndex("by-updated", "updatedAt");
        },
      });
    }
    return this.dbPromise;
  }

  /**
   * Every hero, newest first. A single unreadable save must never hide the rest:
   * one bad record is skipped and reported through `listWithProblems` instead of
   * failing the whole list and leaving the player with no heroes at all.
   */
  async list(): Promise<CharacterSave[]> {
    return (await this.listWithProblems()).saves;
  }

  async listWithProblems(): Promise<{ saves: CharacterSave[]; broken: BrokenSave[] }> {
    const db = await this.db();
    const saves = await db.getAll("characters");
    const good: CharacterSave[] = [];
    const broken: BrokenSave[] = [];
    for (const save of saves) {
      try {
        good.push(migrateSave(save));
      } catch (err) {
        broken.push({ id: String((save as { id?: unknown }).id ?? "?"), name: String((save as { name?: unknown }).name ?? ""), reason: err instanceof Error ? err.message : String(err) });
      }
    }
    // The vault belongs to the player, not to one hero: hand every hero the same vault.
    const vault = mergeVaults(good);
    return { saves: good.map((save) => withVault(save, vault)).sort((a, b) => b.updatedAt - a.updatedAt), broken };
  }

  async get(id: string): Promise<CharacterSave | undefined> {
    const db = await this.db();
    const save = await db.get("characters", id);
    if (!save) return undefined;
    // Only readable heroes feed the shared vault, for the same reason as `list`.
    const readable: CharacterSave[] = [];
    for (const other of await db.getAll("characters")) {
      try {
        readable.push(migrateSave(other));
      } catch {
        // A broken hero cannot own vault contents; skip it rather than fail the load.
      }
    }
    return withVault(migrateSave(save), mergeVaults(readable));
  }

  /** The raw record for one hero, so a broken save can still be downloaded and rescued. */
  async raw(id: string): Promise<unknown> {
    const db = await this.db();
    return db.get("characters", id);
  }

  async count(): Promise<number> {
    const db = await this.db();
    return db.count("characters");
  }

  async ids(): Promise<string[]> {
    const db = await this.db();
    return (await db.getAllKeys("characters")) as string[];
  }

  async put(save: CharacterSave): Promise<void> {
    const db = await this.db();
    const existing = await db.get("characters", save.id);
    if (!existing && (await db.count("characters")) >= MAX_CHARACTERS) {
      throw new Error(`You can only keep ${MAX_CHARACTERS} characters. Delete one first.`);
    }
    // One write, so every hero ends up holding the same vault: what the played
    // hero just stored or took out is what the next hero finds.
    const tx = db.transaction("characters", "readwrite");
    await tx.store.put(save);
    for (const other of await tx.store.getAll()) {
      if (other.id === save.id) continue;
      await tx.store.put(withVault(other, save));
    }
    await tx.done;
  }

  async delete(id: string): Promise<void> {
    const db = await this.db();
    await db.delete("characters", id);
  }

  async clear(): Promise<void> {
    const db = await this.db();
    await db.clear("characters");
  }
}

/** A save that could not be read, kept so the player can see and rescue it. */
export interface BrokenSave {
  id: string;
  name: string;
  reason: string;
}

export function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function readJsonFile(file: File): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result)));
      } catch {
        reject(new Error("That file is not valid JSON."));
      }
    };
    reader.readAsText(file);
  });
}
