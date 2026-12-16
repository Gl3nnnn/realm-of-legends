import { defineConfig } from "@playwright/test";

const channel = process.env.PLAYWRIGHT_CHANNEL as "chrome" | "msedge" | "chromium" | undefined;

export default defineConfig({
  testDir: "./e2e",
  // Each test drives a real game through real frames, and one of them plays the story far
  // enough to open every panel. A shared machine ran the heaviest of them to 96 seconds, so
  // two minutes no longer leaves any room: the run failed once on a click that needed 1.6
  // minutes of waiting, then passed alone in 53 seconds. A timeout is the ceiling for a hang,
  // not for a slow but healthy test.
  timeout: 180_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  // Two browsers at once made the slow story tests hit their time limit here, so run them one at a time.
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:4174",
    headless: true,
    channel,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --port 4174",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
