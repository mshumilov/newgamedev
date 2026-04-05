import { expect, test, type Page } from "@playwright/test";
import {
  advanceSimulationFrames,
  LOCAL_SAVE_STORAGE_KEY,
  waitForLocalSaveWithMinScore,
  waitStartMenuReady,
} from "./helpers.js";

/**
 * Расширенный критический путь (NEWAAAAA-59).
 *
 * В текущем UI нет паузы и нет кнопки «в меню» из игры: рестарт — после
 * фазы «over» по Space; «выход в меню» моделируем полной перезагрузкой
 * страницы (как граница сессии), затем «Продолжить» проверяет консистентность слота.
 */

async function startNewGameFromMenu(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.locator("#start-menu")).toBeHidden();
  await expect(page.locator("canvas")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByText(/^Очки: 0$/)).toBeVisible();
}

async function waitForRoundOverHud(page: Page): Promise<void> {
  await expect(page.getByText(/Конец раунда:/)).toBeVisible({ timeout: 15_000 });
}

test.describe("критический путь сессии (меню → игра → рестарт → меню через reload)", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      if (sessionStorage.getItem("e2e-persist-init") === "1") {
        return;
      }
      sessionStorage.setItem("e2e-persist-init", "1");
      localStorage.clear();
    });
    await context.addInitScript(() => {
      Math.random = () => 0.5;
    });
  });

  test("новая игра → проигрыш → рестарт → очки → reload → продолжить (слот совпадает)", async ({
    page,
  }) => {
    await page.goto("/");
    await waitStartMenuReady(page);
    await startNewGameFromMenu(page);

    // Уводим платформу влево, чтобы мимо неё прошёл мяч (детерминированный random в init).
    await page.keyboard.down("ArrowLeft");
    await waitForRoundOverHud(page);
    await page.keyboard.up("ArrowLeft");

    await page.keyboard.press("Space");
    await expect(page.getByText(/^Очки: 0$/)).toBeVisible();

    await advanceSimulationFrames(page, 400);
    await expect(page.getByText(/^Очки: [1-9]/)).toBeVisible({ timeout: 5_000 });
    await waitForLocalSaveWithMinScore(page, 1);

    const beforeReload = await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) {
        return null;
      }
      try {
        return JSON.parse(raw) as { score: number; phase: string; v: number };
      } catch {
        return null;
      }
    }, LOCAL_SAVE_STORAGE_KEY);
    expect(beforeReload).toBeTruthy();
    expect(beforeReload!.phase).toBe("playing");
    expect(beforeReload!.score).toBeGreaterThanOrEqual(1);

    await page.reload();
    await waitStartMenuReady(page);

    const btnContinue = page.getByRole("button", { name: "Продолжить" });
    await expect(btnContinue).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(btnContinue).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.locator("#start-menu")).toBeHidden();
    await expect(
      page.getByText(
        new RegExp(`^Очки: ${beforeReload!.score}( · Серия: \\d+)?$`),
      ),
    ).toBeVisible();

    const afterContinue = await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) {
        return null;
      }
      try {
        return JSON.parse(raw) as { score: number; phase: string };
      } catch {
        return null;
      }
    }, LOCAL_SAVE_STORAGE_KEY);
    expect(afterContinue?.score).toBe(beforeReload!.score);
  });
});
