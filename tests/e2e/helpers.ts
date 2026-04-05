import { expect, type Page } from "@playwright/test";

/** Совпадает с `STORAGE_KEY` в `src/persistence/localGamePersistence.ts`. */
export const LOCAL_SAVE_STORAGE_KEY = "onboarding-browser-game-save-v1";

export async function waitStartMenuReady(page: Page): Promise<void> {
  const menu = page.locator("#start-menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-busy", "false");
}

/**
 * Прогоняет N кадров игровой симуляции через dev-хук `window.__testAdvanceSimulation`
 * (см. `src/game.ts`, только `import.meta.env.DEV`).
 */
export async function advanceSimulationFrames(
  page: Page,
  frameCount: number,
): Promise<void> {
  await page.evaluate((n) => {
    const adv = (
      window as unknown as { __testAdvanceSimulation?: (frames: number) => void }
    ).__testAdvanceSimulation;
    if (typeof adv !== "function") {
      throw new Error("__testAdvanceSimulation недоступен (нужен vite dev)");
    }
    adv(n);
  }, frameCount);
}

/** `persistNow()` в игре асинхронный — перед reload ждём запись в localStorage. */
export async function waitForLocalSaveWithMinScore(
  page: Page,
  minScore: number,
): Promise<void> {
  await expect
    .poll(async () => {
      const raw = await page.evaluate(
        (key) => localStorage.getItem(key),
        LOCAL_SAVE_STORAGE_KEY,
      );
      if (!raw) {
        return null;
      }
      try {
        const p = JSON.parse(raw) as { score?: number };
        return typeof p.score === "number" && p.score >= minScore ? p.score : null;
      } catch {
        return null;
      }
    })
    .not.toBeNull();
}
