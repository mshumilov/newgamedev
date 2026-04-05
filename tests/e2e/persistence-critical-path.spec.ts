import { expect, test, type Page } from "@playwright/test";
import {
  advanceSimulationFrames,
  LOCAL_SAVE_STORAGE_KEY,
  waitForLocalSaveWithMinScore,
  waitStartMenuReady,
} from "./helpers.js";

/** Меню → «Новая игра» → сессия в фазе ready → Space запускает раунд (playing). */
async function startNewGameFromMenu(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.locator("#start-menu")).toBeHidden();
  await expect(page.locator("canvas")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByText(/^Очки: 0$/)).toBeVisible();
}

test.describe("критический путь персистентности (localStorage)", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      // addInitScript выполняется на каждой навигации, включая reload — иначе сейв стирается.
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

  test("игра → очко → перезагрузка → продолжить с тем же счётом", async ({
    page,
  }) => {
    await page.goto("/");
    await waitStartMenuReady(page);
    await startNewGameFromMenu(page);
    await advanceSimulationFrames(page, 400);

    await expect(page.getByText(/^Очки: [1-9]/)).toBeVisible({ timeout: 5_000 });
    await waitForLocalSaveWithMinScore(page, 1);

    const raw = await page.evaluate(
      (key) => localStorage.getItem(key),
      LOCAL_SAVE_STORAGE_KEY,
    );
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!) as {
      v: number;
      score: number;
      phase: string;
      hitStreak?: number;
    };
    expect(parsed.v).toBe(2);
    expect(parsed.phase).toBe("playing");
    expect(parsed.score).toBeGreaterThanOrEqual(1);

    await page.reload();
    await waitStartMenuReady(page);

    const btnContinue = page.getByRole("button", { name: "Продолжить" });
    await expect(btnContinue).toBeEnabled();

    await page.keyboard.press("Tab");
    await expect(btnContinue).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.locator("#start-menu")).toBeHidden();
    await expect(page.getByText(/^Очки: [1-9]/)).toBeVisible();
  });
});

test.describe("критический путь персистентности (remote dev stub)", () => {
  test.use({ baseURL: "http://localhost:5174" });
  test.describe.configure({ mode: "serial" });

  test("smoke: GET /health (контур remote, CI)", async ({ request }) => {
    const res = await request.get("/health");
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("game-saves-dev-stub");
  });

  test.beforeEach(async ({ context, request }) => {
    const res = await request.post("/api/auth/dev-session", {
      data: { playerId: "e2e-remote-player" },
    });
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as { token: string };
    const del = await request.delete("/api/game-saves/default", {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    expect([204, 404]).toContain(del.status());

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

  test("игра → очко → перезагрузка → продолжить (SQLite stub)", async ({
    page,
  }) => {
    await page.goto("/");
    await waitStartMenuReady(page);
    await startNewGameFromMenu(page);
    await advanceSimulationFrames(page, 400);

    await expect(page.getByText(/^Очки: [1-9]/)).toBeVisible({ timeout: 5_000 });

    await page.reload();
    await waitStartMenuReady(page);

    const btnContinue = page.getByRole("button", { name: "Продолжить" });
    await expect(btnContinue).toBeEnabled();

    await page.keyboard.press("Tab");
    await expect(btnContinue).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.locator("#start-menu")).toBeHidden();
    await expect(page.getByText(/^Очки: [1-9]/)).toBeVisible();
  });
});
