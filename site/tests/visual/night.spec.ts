import { expect, players, test } from './fixtures';

test('after a game, another is one tap away with the same people', async ({ page }) => {
  await page.addInitScript(roster => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
  }, players);
  await page.goto('/');
  await page.goto('/g/rogue-thirteen/play');
  // (the game itself, not its shape while its files are on the way: ‹ on that goes straight home)
  await page.locator('.game-body').waitFor();
  await page.locator('.game-screen header button').first().click();
  const next = page.locator('dialog[open] .next-up-dish');
  await expect(next).toHaveText(['谁是卧底', '林波舞', '真心话大冒险', '全部游戏']);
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
