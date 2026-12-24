import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/** 流氓十三张 under way, and what 大厅 opens then */
async function tally(page: Page) {
  await page.addInitScript(roster => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
  }, players);
  await page.goto('/');
  await page.goto('/g/rogue-thirteen/play');
  // (the game itself, not its shape while its files are on the way: 大厅 on that goes straight home)
  await page.locator('.game-body').waitFor();
  await page.locator('.game-screen header button').first().click();
}

test('after a game, another is one tap away with the same people', async ({ page }) => {
  await tally(page);
  const next = page.locator('dialog[open] .next-up-dish');
  await expect(next).toHaveText(['谁是卧底', '林波舞', '真心话大冒险']);
  // all of it, and the buttons under it, is on the screen
  const last = (await page.getByRole('button', { name: '继续这局' }).boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await next.first().click();
  await expect(page).toHaveURL(/\/g\/undercover\/play$/);
  await expect(page.locator('.game-screen')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // (once its own file is here and it has started)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('changle.played')!).slice(0, 2))).toEqual(['undercover', 'rogue']);
  await page.goBack();
  await expect(page, 'back goes home, not to the game before').toHaveURL('/');
});

test('none they would like: a paper for the wish jar is a tap away too, and the phone\'s back is the game again', async ({ page }) => {
  await tally(page);
  await page.locator('dialog[open] .next-up-wish').click();
  await expect(page.locator('#wish-text'), 'the paper comes up by itself').toBeVisible();
  await expect(page).toHaveURL('/wish');
  await expect(page.locator('.game-tally-actions')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('#wish-text')).toHaveCount(0);
  await expect(page, 'the jar is under it').toHaveURL('/wish');
  await page.goBack();
  await expect(page).toHaveURL(/\/g\/rogue-thirteen\/play$/);
  await expect(page.locator('.game-screen')).toBeVisible();
});

test('the tools end with the same: what is missing goes into the wish jar', async ({ page }) => {
  await page.goto('/tools');
  const last = page.locator('.tools > :last-child');
  await expect(last).toHaveAttribute('href', '/wish/new');
  await last.click();
  await expect(page.locator('#wish-text')).toBeVisible();
  await expect(page).toHaveURL('/wish');
  await page.goBack();
  await expect(page.locator('#wish-text')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL('/tools');
  await expect(last).toBeAttached();
});
