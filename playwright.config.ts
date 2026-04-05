import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],
  use: {
    // `localhost` — тот же хост, что у Vite по умолчанию (на macOS часто только IPv6).
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
    launchOptions: {
      args: [
        "--disable-renderer-backgrounding",
        "--disable-background-timer-throttling",
      ],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run dev",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        "VITE_GAME_SAVE_MODE=remote VITE_GAME_SAVE_PLAYER_ID=e2e-remote-player npm run dev -- --port 5174 --strictPort",
      url: "http://localhost:5174",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
