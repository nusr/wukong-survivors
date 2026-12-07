import { test, expect } from "./util";
import { CHARACTERS_DATA } from "../src/constant/characters";
import { WEAPONS, ELIXIRS } from "../src/constant/rewards";
import { ENEMIES_DATA } from "../src/constant/enemies";

// The wiki lists every entry of these constants
const CHARACTER_COUNT = Object.keys(CHARACTERS_DATA).length;
const WEAPON_COUNT = Object.keys(WEAPONS).length;
const ELIXIR_COUNT = Object.keys(ELIXIRS).length;
const ENEMY_COUNT = Object.keys(ENEMIES_DATA).length;

test("wiki page loads correctly", async ({ page }) => {
  // Navigate to wiki page
  await page.click('[data-testid="wiki-button"]');

  // Check that the page title is present
  await expect(page.locator('[data-testid="page-title"]')).toBeVisible();

  // Check that all wiki sections are present
  await expect(page.locator('[data-testid="wiki-maps-section"]')).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-characters-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-weapons-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-elixirs-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-enemies-section"]'),
  ).toBeVisible();

  // Check that each section has a summary/title
  await expect(
    page.locator('[data-testid="wiki-maps-section"] summary'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-characters-section"] summary'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-weapons-section"] summary'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-elixirs-section"] summary'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-enemies-section"] summary'),
  ).toBeVisible();

  // Check that the back button is present
  await expect(
    page.locator('[data-testid="back-to-home-button"]'),
  ).toBeVisible();
});

test("can see all wiki sections", async ({ page }) => {
  await page.click('[data-testid="wiki-button"]');

  // Check that all sections are present
  await expect(page.locator('[data-testid="wiki-maps-section"]')).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-characters-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-weapons-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-elixirs-section"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="wiki-enemies-section"]'),
  ).toBeVisible();
});

test("can view content in wiki sections", async ({ page }) => {
  await page.click('[data-testid="wiki-button"]');

  // Expand maps section and check content exists
  await page.locator('[data-testid="wiki-maps-section"]').click();
  await expect(page.locator('[data-testid^="wiki-item-maps-"]')).toHaveCount(6); // Updated count of maps

  // Expand characters section and check content exists
  await page.locator('[data-testid="wiki-characters-section"]').click();
  await expect(
    page.locator('[data-testid^="wiki-item-characters-"]'),
  ).toHaveCount(CHARACTER_COUNT);

  // Expand weapons section and check content exists
  await page.locator('[data-testid="wiki-weapons-section"]').click();
  await expect(page.locator('[data-testid^="wiki-item-weapons-"]')).toHaveCount(
    WEAPON_COUNT,
  );

  // Expand elixirs section and check content exists
  await page.locator('[data-testid="wiki-elixirs-section"]').click();
  await expect(page.locator('[data-testid^="wiki-item-elixirs-"]')).toHaveCount(
    ELIXIR_COUNT,
  );

  // Expand enemies section and check content exists
  await page.locator('[data-testid="wiki-enemies-section"]').click();
  await expect(page.locator('[data-testid^="wiki-item-enemies-"]')).toHaveCount(
    ENEMY_COUNT,
  );
});

test("can go back to home from wiki", async ({ page }) => {
  await page.click('[data-testid="wiki-button"]');

  // Click back button using JavaScript to avoid GitHub link intercepting click
  await page.$eval('[data-testid="back-to-home-button"]', (element) => {
    (element as HTMLElement).click();
  });
  // Check that we are back on home page
  await expect(page.locator('[data-testid="start-button"]')).toBeVisible();
});
