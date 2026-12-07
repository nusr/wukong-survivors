import { test, expect } from "./util";
import type { Page } from "@playwright/test";

async function startGame(page: Page) {
  await page.getByTestId("start-button").click();
  await page.click('[data-testid="character-card-destined_one"]');
  await page.click('[data-testid="start-button"]');
  await page.click('[data-testid="map-card-chapter1"]');
  await page.click('[data-testid="start-game-button"]');
  await expect(page.getByTestId("loading-overlay")).toBeHidden();
  await expect(page.locator('[data-testid="game-container"] canvas')).toBeVisible();
}

test("game page loads correctly", async ({ page }) => {
  await startGame(page);
});

test("can end a run and return to the home screen", async ({ page }) => {
  await startGame(page);
  await page.keyboard.press("Escape");
  const canvas = page.locator('[data-testid="game-container"] canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const width = bounds!.width;
  const uiScale = width < 768 ? 1 : width < 1024 ? 1.1 : width < 1920 ? 1.2 : 1.4;
  await canvas.click({
    position: {
      x: width / 2 - Math.round(110 * uiScale),
      y: bounds!.height / 2 + Math.round(120 * uiScale),
    },
  });
  await expect(page.getByTestId("wiki-button")).toBeVisible();
});

test("completes a run and persists chapter and combat statistics", async ({ page }) => {
  test.setTimeout(90000);
  await page.evaluate(() => {
    localStorage.setItem("wu_kong_survivors_setting", JSON.stringify({
      state: { gameTime: 12, enableAutoSelect: true, musicEnabled: false },
      version: 0,
    }));
    localStorage.setItem("wu_kong_survivors_save", JSON.stringify({
      state: { attack: 10, health: 10 },
      version: 0,
    }));
  });
  await page.reload();
  await startGame(page);
  await expect.poll(async () => page.evaluate(() => {
    const saved = localStorage.getItem("wu_kong_survivors_save");
    return saved ? JSON.parse(saved).state.completedChapters : [];
  }), { timeout: 75000 }).toContain("chapter1");
  const save = await page.evaluate(() => JSON.parse(
    localStorage.getItem("wu_kong_survivors_save")!,
  ).state);
  expect(save.totalKills).toBeGreaterThan(0);
  expect(save.bestSurvivalTime).toBeGreaterThanOrEqual(12);
  expect(save.totalGold).toBeGreaterThanOrEqual(500);
});
