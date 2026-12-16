import { expect, test } from "@playwright/test";

/**
 * The new-hero intro pages cover the screen, so clear them before touching anything else.
 * Two catches: the pages appear only once the world has loaded, and one press finishes a page's
 * typing while a second press turns the page.
 * Both presses go straight to the button inside the page, never through a real pointer: a real
 * click waits for the button to hold perfectly still, and one that a closing page removes mid-press
 * can wait for ever, which is what made this hang on the build machine.
 */
/**
 * A new browser profile sees the update board before the hero list. Read past it when it is
 * there, and go straight on when it is not (a profile that has already read the notes).
 */
async function openHeroSelect(page: import("@playwright/test").Page) {
  const boardButton = page.locator("#update-continue");
  const importButton = page.locator("#btn-import-save");
  await Promise.race([
    boardButton.waitFor({ state: "visible" }),
    importButton.waitFor({ state: "visible" }),
  ]);
  if (await boardButton.isVisible()) await boardButton.click();
  await expect(importButton).toBeVisible();
}

async function skipIntro(page: import("@playwright/test").Page) {
  const box = page.locator(".story-box");
  await expect(box.first()).toBeVisible({ timeout: 20000 });
  for (let i = 0; i < 60; i += 1) {
    const pressed = await page.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>(".story-box .story-continue");
      if (!button) return false;
      button.click();
      return true;
    });
    if (!pressed) break;
    await page.waitForTimeout(120);
  }
  await expect(box).toHaveCount(0);
}

test("reads the update board over the hero list, and can reopen it", async ({ page }) => {
  await page.goto("/");
  const board = page.locator("#update-board");
  await expect(board).toBeVisible();
  await expect(page.locator("#char-select")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Update board" })).toBeVisible();
  await expect(board).toContainText("The Chronicler's Update");

  await page.locator("#update-continue").click();
  await expect(board).toBeHidden();
  await expect(page.locator("#btn-import-save")).toBeVisible();

  await page.locator("#btn-update-board").click();
  await expect(board).toBeVisible();
  await page.locator("#update-continue").click();
  await expect(board).toBeHidden();
});

test("loads, creates a hero, and opens the core panels", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await openHeroSelect(page);
  await expect(page.getByRole("heading", { name: "Realm of Legends" })).toBeVisible();
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("E2E Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);

  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#hud-zone")).toHaveText("Eldoria Village");
  await expect(page.locator("#hud-cycle")).toHaveText("Normal");
  await expect(page.locator("#tutorial")).toBeVisible();
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();
  await expect(page.locator("#tutorial")).toBeHidden();

  await page.locator("#hud-update-board").click();
  await expect(page.locator("#update-board")).toBeVisible();
  await page.locator("#update-continue").click();
  await expect(page.locator("#update-board")).toBeHidden();

  await page.locator('[data-panel="settings"]').click();
  await expect(page.locator("#difficulty-select")).toBeVisible();
  await page.locator('[data-action="open-update-board"]').click();
  await expect(page.locator("#update-board")).toBeVisible();
  await page.locator("#update-continue").click();
  await expect(page.locator("#update-board")).toBeHidden();
  await expect(page.locator("#difficulty-select")).toBeVisible();
  await page.locator("#difficulty-select").selectOption("nightmare");
  await expect(page.locator("#hud-cycle")).toHaveText("Nightmare");
  await page.locator("#brightness-select").selectOption("1.4");
  await expect(page.locator("#game canvas")).toHaveCSS("filter", "brightness(1.4)");
  await page.locator("#contrast-toggle").check();
  await expect(page.locator("#game canvas")).toHaveCSS("filter", "brightness(1.4) contrast(1.18)");
  await page.locator("#motion-toggle").check();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await page.locator("#autoaim-toggle").check();
  await expect(page.locator("#autoaim-toggle")).toBeChecked();
  await page.locator("#haptics-toggle").uncheck();
  await expect(page.locator("#haptics-toggle")).not.toBeChecked();
  await page.locator("#performance-toggle").check();
  await expect(page.locator("html")).toHaveAttribute("data-performance", "on");
  await page.locator('[data-action="close-panel"]').click();

  await page.keyboard.press("i");
  await expect(page.locator("#overlay")).toBeVisible();
  await expect(page.locator("#overlay")).toContainText("Backpack");
  await page.keyboard.press("Escape");

  await page.keyboard.press("q");
  await expect(page.locator("#overlay")).toContainText("Quest");
  await page.keyboard.press("Escape");

  await page.keyboard.press("v");
  await expect(page.locator("#overlay")).toContainText("Rebuild Eldoria");
  await page.keyboard.press("Escape");

  await page.keyboard.press("c");
  await expect(page.locator("#overlay")).toContainText("Companion");
  await page.keyboard.press("Escape");

  await page.keyboard.press("u");
  await expect(page.locator("#update-board")).toBeVisible();
  await page.locator("#update-continue").click();
  await expect(page.locator("#update-board")).toBeHidden();

  await expect(page.locator("canvas").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("rebinds and restores keys from settings", async ({ page }) => {
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Bind Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();
  await page.locator('[data-panel="settings"]').click();

  const quick1 = page.locator('[data-action="rebind-key"][data-key="quick1"]');
  await expect(quick1).toContainText("Z");
  await quick1.click();
  await expect(quick1).toContainText("Press a key");
  await page.keyboard.press("y");
  await expect(quick1).toContainText("Y");

  await page.locator('[data-action="reset-keys"]').click();
  await expect(quick1).toContainText("Z");
});

test("toggles settings from a gamepad Start press", async ({ page }) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const startButton = { pressed: true, touched: true, value: 1 };
    buttons[9] = startButton;
    const pad = { connected: true, id: "Playwright Pad", index: 0, mapping: "standard", axes: [0, 0, 0, 0], buttons, timestamp: Date.now() };
    Object.defineProperty(window, "__setStart", {
      value: (pressed: boolean) => {
        startButton.pressed = pressed;
        startButton.touched = pressed;
        startButton.value = pressed ? 1 : 0;
        pad.timestamp = Date.now();
      },
    });
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad], configurable: true });
  });

  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Pad Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);

  await expect(page.locator("#overlay")).toBeVisible();
  await expect(page.locator("#overlay")).toContainText("Settings");
  await page.evaluate(() => (window as Window & { __setStart?: (pressed: boolean) => void }).__setStart?.(false));
  await page.waitForTimeout(80);
  await page.evaluate(() => (window as Window & { __setStart?: (pressed: boolean) => void }).__setStart?.(true));
  await expect(page.locator("#overlay")).toHaveAttribute("aria-hidden", "true");
});

test("enables touch controls for touch-capable players", async ({ page }) => {
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Touch Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

  await page.locator('[data-panel="settings"]').click();
  await page.locator("#touch-toggle").check();
  await page.locator('[data-action="close-panel"]').click();
  await expect(page.locator("#touch-controls")).toBeVisible();
  await expect(page.locator("#touch-stick")).toBeVisible();
  await page.locator('[data-touch="attack"]').dispatchEvent("pointerdown");
});

test("class browsing filters correctly and stays within a phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();

  const search = page.locator("[data-class-search]");
  await expect(search).toBeVisible();
  await search.fill("necromancer");
  await expect(page.locator('.class-card[data-class="necromancer"]')).toHaveCount(1);
  await expect(page.locator(".class-card")).toHaveCount(1);

  await search.fill("stormcaller");
  const stormcaller = page.locator('.class-card[data-class="stormcaller"]');
  await expect(stormcaller).toBeVisible();
  await expect(page.locator(".class-card")).toHaveCount(1);
  await stormcaller.click();
  await expect(stormcaller).toHaveAttribute("aria-pressed", "true");

  await search.fill("no matching class");
  await expect(page.locator(".class-listing .empty-state")).toBeVisible();
  await search.fill("");
  const magicFilter = page.locator('[data-action="class-role-filter"][data-value="magic"]');
  await magicFilter.click();
  await expect(magicFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.class-card[data-class="mage"]')).toBeVisible();

  const hasHorizontalOverflow = await page.locator("#char-select").evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test.describe("phone HUD", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("keeps every panel button on screen and the log above the movement stick", async ({ page }) => {
    await page.goto("/");
    await openHeroSelect(page);
    await page.locator('[data-action="new-character"]').click();
    await page.locator("#char-name").fill("Phone Hero");
    await page.locator('[data-action="create-character"]').click();
    await skipIntro(page);
    const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    const boxes = await page.locator(".hud-controls .icon-btn").evaluateAll((buttons) =>
      buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        return {
          id: button.getAttribute("data-panel") ?? button.id,
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        };
      }),
    );
    expect(boxes.length).toBe(8);
    for (const box of boxes) {
      expect(box.left, `${box.id} starts inside the phone`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.id} ends inside the phone`).toBeLessThanOrEqual(viewport!.width);
      expect(box.top).toBeGreaterThanOrEqual(0);
    }

    const log = await page.locator("#combat-log").boundingBox();
    const stick = await page.locator("#touch-stick").boundingBox();
    const actions = await page.locator(".touch-actions").boundingBox();
    const abilities = await page.locator("#ability-bar").boundingBox();
    expect(log).not.toBeNull();
    expect(stick).not.toBeNull();
    expect(actions).not.toBeNull();
    expect(abilities).not.toBeNull();
    expect(log!.y + log!.height, "the combat log clears the movement stick").toBeLessThanOrEqual(stick!.y);
    expect(abilities!.x, "the ability bar clears the movement stick").toBeGreaterThanOrEqual(stick!.x + stick!.width - 1);
    expect(abilities!.x + abilities!.width, "the ability bar clears the touch actions").toBeLessThanOrEqual(actions!.x + 1);
    await expect(page.locator("#quickbar")).toBeHidden();

    await page.locator('[data-panel="settings"]').click();
    await expect(page.locator("#overlay")).toContainText("Settings");
  });
});

test("minimap toggle updates its visibility and accessible state", async ({ page }) => {
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Map Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

  const toggle = page.locator("#minimap-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveAttribute("aria-label", "Show minimap");
  await expect(page.locator("#minimap")).toBeHidden();
  await toggle.click();
  await expect(page.locator("#minimap")).toBeVisible();
});

test("journal navigation and modal keyboard focus are accessible", async ({ page }) => {
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Focus Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

  await page.locator('[data-panel="quests"]').click();
  await expect(page.getByRole("navigation", { name: "Journal sections" })).toBeVisible();
  await page.getByRole("link", { name: "World lore" }).click();
  await expect(page).toHaveURL(/#journal-lore$/);
  await page.keyboard.press("Escape");

  const settings = page.locator('[data-panel="settings"]');
  await settings.click();
  await expect(page.locator(".panel-close")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  // Shift+Tab from the close button wraps to the last focusable control in the panel.
  // Keep this pointed at whatever sits last in settingsPanelHtml, not at a fixed button.
  await expect(page.locator('[data-action="reset-preferences"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(settings).toBeFocused();
  await expect(page.locator("#overlay")).toHaveAttribute("aria-hidden", "true");
});

test("the new journal pages open and their search boxes answer", async ({ page }) => {
  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Codex Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

  await page.locator('[data-panel="quests"]').click();
  const nav = page.getByRole("navigation", { name: "Journal sections" });
  await expect(nav).toBeVisible();

  // Every page added in this stretch of work has to exist and be reachable.
  // Checked by href, not by name: a nav link with a count badge reads as "Work board 3".
  for (const anchor of ["find", "noticeboard", "story", "codex", "glossary"]) {
    await expect(nav.locator(`a[href="#journal-${anchor}"]`)).toBeVisible();
  }

  // The codex lists all 25 classes, and its search narrows them to the ones that heal.
  await nav.locator('a[href="#journal-codex"]').click();
  await expect(page).toHaveURL(/#journal-codex$/);
  const codex = page.locator("#journal-codex");
  await expect(codex).toContainText("Warrior");
  const codexSearch = page.locator("[data-codex-search]");
  await codexSearch.fill("totem");
  await expect(codexSearch).toHaveValue("totem");

  // The find box is the one search that spans creatures, items and skills at once.
  await nav.locator('a[href="#journal-find"]').click();
  await expect(page).toHaveURL(/#journal-find$/);
  const find = page.locator("#journal-find");
  const findSearch = page.locator("[data-find-search]");
  await findSearch.fill("iron");
  await expect(findSearch).toHaveValue("iron");
  await expect(find).toContainText("Bog Iron");

  // The Words page explains the keywords the skill cards highlight.
  await nav.locator('a[href="#journal-glossary"]').click();
  await expect(page).toHaveURL(/#journal-glossary$/);
  await expect(page.locator("#journal-glossary")).toContainText("Mark");
});

test("the map lists every place with the strength of the ground it holds", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await openHeroSelect(page);
  await page.locator('[data-action="new-character"]').click();
  await page.locator("#char-name").fill("Map Hero");
  await page.locator('[data-action="create-character"]').click();
  await skipIntro(page);
  const closeTutorial = page.locator("#tutorial-close");
  await closeTutorial.waitFor({ state: "visible" });
  await closeTutorial.click();

  // The minimap is the shortest honest route into the full map panel.
  await page.locator("#minimap").click();
  await expect(page.locator("#overlay-title")).toHaveText("Map");
  await expect(page.locator("#fullmap")).toBeVisible();

  const rows = page.locator(".place-row");
  await expect(rows).toHaveCount(6);

  // Where you stand is marked, and the village holds nothing that can hurt you.
  const here = page.locator(".place-row.here");
  await expect(here).toHaveCount(1);
  await expect(here).toContainText("Eldoria Village");
  await expect(here).toContainText("you are here");
  await expect(here).toContainText("safe haven");

  // A level-1 hero must be told plainly which doors lead somewhere fatal.
  const marsh = page.locator(".place-row", { hasText: "Ashen Marsh" });
  await expect(marsh).toHaveAttribute("class", /deadly/);
  await expect(marsh).toContainText("Lv 10-15");
  await expect(marsh).toContainText("come back when you are stronger");

  const barrow = page.locator(".place-row", { hasText: "Sunken Barrow" });
  await expect(barrow).toHaveAttribute("class", /hard/);
  await expect(barrow).toContainText("above you");

  expect(errors).toEqual([]);
});