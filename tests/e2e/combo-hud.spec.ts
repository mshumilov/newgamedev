import { expect, test } from "@playwright/test";
import { advanceSimulationFrames, waitStartMenuReady } from "./helpers.js";

/**
 * NEWAAAAA-65: при серии ≥2 отбоёв HUD показывает ненулевую мету («Серия: N»).
 */
test.describe("HUD серии отбоёв", () => {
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

  test("после нескольких отбоёв отображается «Серия:»", async ({ page }) => {
    await page.goto("/");
    await waitStartMenuReady(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.locator("#start-menu")).toBeHidden();
    await page.keyboard.press("Space");
    await expect(page.getByText(/^Очки: 0$/)).toBeVisible();

    await advanceSimulationFrames(page, 4000);
    await expect(page.getByText(/· Серия: [2-9]/)).toBeVisible({
      timeout: 15_000,
    });
  });
});
