import { expect, test, type Page } from "@playwright/test";

/** Совпадает с `STORAGE_KEY` в `src/persistence/localGamePersistence.ts`. */
const SAVE_KEY = "onboarding-browser-game-save-v1";

const validSavePayload = {
  v: 1 as const,
  phase: "ready" as const,
  score: 0,
  paddleX: 200,
  ballX: 200,
  ballY: 24,
  ballVy: 2.2,
};

async function waitStartMenuReady(page: Page): Promise<void> {
  const menu = page.locator("#start-menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-busy", "false");
}

test.describe("стартовое меню — клавиатура", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      localStorage.clear();
    });
  });

  test("без сохранения: Tab ведёт на «Новая игра», Space запускает игру", async ({
    page,
  }) => {
    await page.goto("/");
    await waitStartMenuReady(page);

    const btnContinue = page.getByRole("button", { name: "Продолжить" });
    const btnNew = page.getByRole("button", { name: "Новая игра" });
    await expect(btnContinue).toBeDisabled();

    await page.keyboard.press("Tab");
    await expect(btnNew).toBeFocused();

    await page.keyboard.press("Space");
    await expect(page.locator("#start-menu")).toBeHidden();
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("с сохранением: Tab / Shift+Tab между «Продолжить» и «Новая игра»", async ({
    page,
    context,
  }) => {
    await context.addInitScript(
      (payload: { key: string; data: typeof validSavePayload }) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.data));
      },
      { key: SAVE_KEY, data: validSavePayload },
    );

    await page.goto("/");
    await waitStartMenuReady(page);

    const btnContinue = page.getByRole("button", { name: "Продолжить" });
    const btnNew = page.getByRole("button", { name: "Новая игра" });
    await expect(btnContinue).toBeEnabled();

    await page.keyboard.press("Tab");
    await expect(btnContinue).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(btnNew).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await expect(btnContinue).toBeFocused();
  });

  test("с сохранением: Enter на «Продолжить» открывает игру", async ({
    page,
    context,
  }) => {
    await context.addInitScript(
      (payload: { key: string; data: typeof validSavePayload }) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.data));
      },
      { key: SAVE_KEY, data: validSavePayload },
    );

    await page.goto("/");
    await waitStartMenuReady(page);

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Продолжить" }),
    ).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(page.locator("#start-menu")).toBeHidden();
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("Escape не ломает меню (остаёмся на экране выбора)", async ({ page }) => {
    await page.goto("/");
    await waitStartMenuReady(page);

    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");

    await expect(page.locator("#start-menu")).toBeVisible();
    await expect(page.getByRole("button", { name: "Новая игра" })).toBeFocused();
  });
});
