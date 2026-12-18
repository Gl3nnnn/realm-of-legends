import {
  AFFIXES,
  CLASSES,
  DAMAGE_COLORS,
  ELEMENT_NAMES,
  ITEMS,
  MONSTERS,
  RECIPES,
  recipePartsHint,
  SHOPS,
  ZONES,
  abilityIcon,
  charFrame,
  itemIcon,
  portraitFrame,
  GEAR_SETS,
  getGem,
  getItem,
  itemDisplayName,
  itemSellValue,
  itemStats,
  weaponElementOf,
  type ClassDef,
  type ItemDef,
  type ItemStack,
  type StatBonus,
} from "@realm/core";

const BASE = import.meta.env.BASE_URL;

export function asset(path: string): string {
  return `${BASE}${path.replace(/^\//, "")}`;
}

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sheetStyle(file: string, cols: number, index: number, size: number): string {
  const col = ((index % cols) + cols) % cols;
  const row = Math.floor(index / cols);
  return [
    `width:${size}px`,
    `height:${size}px`,
    `background-image:url('${asset(file)}')`,
    `background-size:${cols * size}px auto`,
    `background-position:-${col * size}px -${row * size}px`,
    "background-repeat:no-repeat",
    "display:inline-block",
    "image-rendering:pixelated",
    "flex:none",
  ].join(";");
}

export function itemIconHtml(icon: string, size = 30): string {
  return `<span class="sprite-icon" style="${sheetStyle("assets/items.png", 8, itemIcon(icon), size)}"></span>`;
}

export function abilityIconHtml(icon: string, size = 40): string {
  return `<span class="sprite-icon" style="${sheetStyle("assets/abilities.png", 8, abilityIcon(icon), size)}"></span>`;
}

export function charIconHtml(sprite: string, size = 40): string {
  return `<span class="sprite-icon" style="${sheetStyle("assets/characters.png", 4, charFrame(sprite, "down", 0), size)}"></span>`;
}

export function portraitHtml(sprite: string, size = 64, extraClass = ""): string {
  const frame = portraitFrame(sprite);
  // Position with percentages so the same markup survives any CSS size override
  // (class cards, the narrow HUD). A 5x5 sheet means each step is a quarter.
  return `<span class="portrait-frame ${extraClass}" style="width:${size}px;height:${size}px;background-image:url('${asset("assets/portraits.png")}');background-size:500% 500%;background-position:${frame.col * 25}% ${frame.row * 25}%"></span>`;
}

export function classPortrait(classId: string, size = 64, extraClass = ""): string {
  return portraitHtml(CLASSES[classId as keyof typeof CLASSES]?.sprite ?? classId, size, extraClass);
}

export function classColor(classId: string): string {
  return CLASSES[classId as keyof typeof CLASSES]?.color ?? "#e8c05a";
}

export function classDef(classId: string): ClassDef | undefined {
  return CLASSES[classId as keyof typeof CLASSES];
}

export function itemDef(itemId: string): ItemDef | undefined {
  return ITEMS[itemId];
}

export function stackName(stack: ItemStack | null): string {
  if (!stack) return "";
  return itemDisplayName(stack);
}

export function formatNumber(value: number): string {
  const v = Math.max(0, Math.round(value));
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}m`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  return String(v);
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * A monster name made safe and short enough for a one-line chip, so a long boss name
 * never pushes the HUD out of shape.
 */
export function bountyLabel(name: string): string {
  return name.length > 22 ? `${name.slice(0, 21)}…` : name;
}

const STAT_LABELS: Record<keyof StatBonus, string> = {
  attack: "Attack",
  defense: "Defense",
  maxHp: "Health",
  maxResource: "Resource",
  crit: "Crit",
  moveSpeed: "Move Speed",
  sellBonus: "Gold from sales",
};

/**
 * Stats measured in percent, and how each one stores that percent. Crit is held as a
 * fraction (0.03 is three percent) while the gold bonus is held as whole percent (30 is
 * thirty). Printing either one as a flat number reads as gold or damage instead of a
 * share, so both are formatted through here.
 */
const PERCENT_STATS: Partial<Record<keyof StatBonus, "fraction" | "whole">> = {
  crit: "fraction",
  sellBonus: "whole",
};

/** One stat, written the way a player reads it: signed, and with a % where it is a share. */
export function statValueLabel(key: keyof StatBonus, value: number, signed = true): string {
  const scale = PERCENT_STATS[key];
  const sign = signed && value > 0 ? "+" : "";
  const size = Math.abs(value);
  if (scale === "fraction") return `${sign}${Math.round(size * 100)}%`;
  if (scale === "whole") return `${sign}${Math.round(size)}%`;
  return `${sign}${Math.round(size)}`;
}

export function statLines(stats?: StatBonus): string[] {
  if (!stats) return [];
  return (Object.entries(stats) as [keyof StatBonus, number][])
    .filter(([, value]) => value !== 0)
    .map(([key, value]) => `${STAT_LABELS[key]} ${statValueLabel(key, value)}`);
}

/**
 * Which places drop a given item, worked out once from the monster tables so
 * an item card can say where to hunt for it.
 */
const dropSourceIndex = new Map<string, { monster: string; zone: string; chance: number }[]>();

function buildDropSourceIndex(): void {
  for (const zone of Object.values(ZONES)) {
    for (const spawn of zone.monsterSpawns) {
      const def = MONSTERS[spawn.id];
      if (!def) continue;

      for (const entry of def.loot) {
        const list = dropSourceIndex.get(entry.itemId) ?? [];
        // Dedupe per monster *and* place, not per place alone: two creatures in the same
        // zone can drop the same item, and matching on the zone let the first one seen
        // keep the name while the second one's chance was written over it.
        const known = list.find((source) => source.zone === zone.name && source.monster === def.name);
        if (known) {
          known.chance = Math.max(known.chance, entry.chance);
        } else {
          list.push({ monster: def.name, zone: zone.name, chance: entry.chance });
        }
        dropSourceIndex.set(entry.itemId, list);
      }
    }
  }
}

function dropSourcesFor(itemId: string): { monster: string; zone: string; chance: number }[] {
  if (dropSourceIndex.size === 0) buildDropSourceIndex();

  return (dropSourceIndex.get(itemId) ?? [])
    .slice()
    .sort((a, b) => b.chance - a.chance)
    .slice(0, 4);
}

/** Which shop sells an item, so a card can point at a counter instead of a corpse. */
const vendorIndex = new Map<string, string>();

function buildVendorIndex(): void {
  for (const shop of Object.values(SHOPS)) {
    for (const itemId of shop.itemIds) {
      if (!vendorIndex.has(itemId)) vendorIndex.set(itemId, shop.name);
    }
  }
}

function vendorFor(itemId: string): string | undefined {
  if (vendorIndex.size === 0) buildVendorIndex();
  return vendorIndex.get(itemId);
}

/**
 * One short line answering "where do I get this" for any item, used by the journal
 * search so a result can point somewhere instead of only naming the thing.
 */
export function itemWhereToFind(itemId: string): string {
  const dropped = dropSourcesFor(itemId);
  const shopName = vendorFor(itemId);
  const recipe = RECIPES.find((entry) => entry.resultItemId === itemId);

  if (shopName) return `Sold at ${shopName}`;
  if (dropped.length > 0) return `Dropped by ${dropped[0]!.monster} in ${dropped[0]!.zone}`;
  if (recipe) return "Made at a forge";

  return "No known source";
}

/**
 * Everything an item card can say about where the item comes from: which monsters
 * drop it, which shop sells it, and what the forge wants for it.
 */
function itemSourceHtml(itemId: string): string {
  const dropped = dropSourcesFor(itemId);
  const shopName = vendorFor(itemId);
  const recipe = RECIPES.find((entry) => entry.resultItemId === itemId);

  if (dropped.length === 0 && !shopName && !recipe) {
    return `<div class="item-source none">No monster drops it, no shop sells it and no forge makes it</div>`;
  }

  const rows = dropped.map(
    (source) =>
      `<span class="item-source-row">${esc(source.monster)} in ${esc(source.zone)} <b>${Math.round(source.chance * 100)}%</b></span>`,
  );

  if (shopName) {
    rows.push(`<span class="item-source-row src-vendor">Sold at ${esc(shopName)} in ${esc(ZONES.village.name)}</span>`);
  }

  if (recipe) {
    const materials = recipe.materials.map((entry) => `${entry.qty} ${getItem(entry.itemId)?.name ?? entry.itemId}`).join(" + ");
    rows.push(`<span class="item-source-row src-craft">Forge recipe: ${esc(materials)} · ${esc(recipePartsHint(recipe))}</span>`);
    const vendors = new Set<string>();
    for (const material of recipe.materials) {
      const soldBy = vendorFor(material.itemId);
      if (soldBy) vendors.add(soldBy);
    }
    for (const soldBy of vendors) {
      rows.push(`<span class="item-source-row src-vendor">Its parts are sold at ${esc(soldBy)}</span>`);
    }
  }

  return `<div class="item-source"><span class="item-source-label">Found from</span>${rows.join("")}</div>`;
}

export function itemDetailHtml(stack: ItemStack | null, compareTo: ItemStack | null = null, brewPct = 0, sellBonus = 0, saleGold?: number): string {
  // The chapel brews every potion stronger, so a card that quotes the plain number would understate every sip.
  const brew = 1 + Math.max(0, brewPct) / 100;
  const brewNote = brewPct > 0 ? ` <span class="muted small">(${Math.round(brewPct)}% from the chapel)</span>` : "";
  if (!stack) return `<div class="item-detail"><p class="muted">Select an item to inspect it.</p></div>`;
  const def = getItem(stack.itemId);
  const stats = itemStats(stack);
  const lines = statLines(stats);
  const compareDef = compareTo ? getItem(compareTo.itemId) : null;
  const compareStats = compareTo ? itemStats(compareTo) : null;
  const diffs = compareDef && compareStats
    ? (Object.keys(STAT_LABELS) as (keyof StatBonus)[])
        .map((key) => ({ key, value: (stats[key] ?? 0) - (compareStats[key] ?? 0) }))
        .filter((entry) => Math.abs(entry.value) > 0.001)
    : [];
  const comparison = diffs.length
    ? `<div class="item-compare"><div class="muted small">Compared with ${esc(itemDisplayName(compareTo!))}</div>${diffs
        .map(({ key, value }) => {
          // The unsigned form prints the size only, because the leading +/- already says the
          // direction - and it still needs the % on a share, or a crit reads as flat damage.
          const shown = statValueLabel(key, value, false);
          return `<div class="${value > 0 ? "better" : "worse"}">${value > 0 ? "+" : "-"}${shown} ${STAT_LABELS[key]}</div>`;
        })
        .join("")}</div>`
    : compareDef
      ? `<div class="item-compare muted small">Same stats as ${esc(itemDisplayName(compareTo!))}</div>`
      : "";
  const set = def.set ? GEAR_SETS[def.set] : null;
  const weaponElement = weaponElementOf(def.id);
  const elementLine = weaponElement
    ? `<div class="item-element" style="color:${DAMAGE_COLORS[weaponElement]}">Strikes with ${esc(ELEMENT_NAMES[weaponElement])}</div>`
    : "";
  const affixes = (stack.instance?.affixes ?? []).map((id) => `Affix: ${AFFIXES[id]?.name ?? id}`).join(" · ");
  // The written description quotes the plain number. When the chapel is brewing stronger, that sentence would
  // contradict the stat line right under it, so it steps aside and the stat line speaks alone.
  const description = brewPct > 0 && (def.heal || def.restore)
    ? def.description.replace(/\s*Restores \d+ (?:health|resource)\.?/i, "").trim()
    : def.description;
  // The sale price comes from the rule the till uses, so a rebuilt Workshop or a haggling
  // keepsake cannot leave the card quoting a smaller number than the sale pays.
  const sellsFor = saleGold ?? itemSellValue(stack, sellBonus);
  return `<div class="item-detail rarity-${def.rarity}">
    <div style="display:flex;gap:12px;align-items:center">
      <div class="item-icon" style="width:48px;height:48px;display:grid;place-items:center">${itemIconHtml(def.icon, 40)}</div>
      <div>
        <h3 class="rarity-${def.rarity}">${esc(itemDisplayName(stack))}</h3>
        <div class="muted small">${esc(def.type)} · <span class="rarity-${def.rarity}">${esc(def.rarity)}</span>${stack.qty > 1 ? ` · x${stack.qty}` : ""}${stack.instance?.upgrade ? ` · +${stack.instance.upgrade}` : ""}</div>
      </div>
    </div>
    ${description ? `<p class="desc">${esc(description)}</p>` : ""}
    ${elementLine}
    ${lines.length ? `<div class="item-stat">${lines.map(esc).join("<br>")}</div>` : ""}
    ${affixes ? `<div class="small muted">${esc(affixes)}</div>` : ""}
    ${stack.instance?.gems?.length ? `<div class="small">Gems: ${stack.instance.gems.map((gemId) => esc(getGem(gemId)?.name ?? gemId)).join(" · ")}</div>` : ""}
    ${set ? `<div class="small" style="color:var(--gold)">Set: ${esc(set.name)}</div>${set.bonuses.map((bonus) => `<div class="small muted">${bonus.pieces} pieces: ${esc(bonus.text)}</div>`).join("")}` : ""}
    ${comparison}
    ${itemSourceHtml(def.id)}
    ${def.heal ? `<div class="item-stat">Restores ${Math.floor(def.heal * brew)} health${brewNote}</div>` : ""}
    ${def.restore ? `<div class="item-stat">Restores ${Math.floor(def.restore * brew)} resource${brewNote}</div>` : ""}
    ${def.buy ? `<div class="muted small">Value: ${def.buy} gold · Sells for ${sellsFor}</div>` : `<div class="muted small">Sells for ${sellsFor}</div>`}
  </div>`;
}

export function questObjectiveText(objective: { kind: string; monsterId?: string; itemId?: string; zone?: string; zones?: string[]; count?: number }, progress: number, monsterName?: (id: string) => string, itemName?: (id: string) => string): string {
  if (objective.kind === "kill") return `${monsterName?.(objective.monsterId ?? "") ?? objective.monsterId}: ${progress}/${objective.count ?? 1}`;
  if (objective.kind === "boss") return `Defeat ${monsterName?.(objective.monsterId ?? "") ?? objective.monsterId} (${progress}/1)`;
  if (objective.kind === "collect") return `Collect ${itemName?.(objective.itemId ?? "") ?? objective.itemId}: ${progress}/${objective.count ?? 1}`;
  if (objective.kind === "visit") return `Visit ${objective.zone} (${progress}/1)`;
  if (objective.kind === "explore") return `Explore new zones: ${progress}/${objective.zones?.length ?? 0}`;
  if (objective.kind === "survive") return `Survive in ${objective.zone}: ${progress}/${objective.count ?? 0} seconds`;
  return "";
}
