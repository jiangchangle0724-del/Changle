import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/* 大厅 (src/ui/HallButton.tsx): the way back to the front page, the same house and word at the top left of every
   game and tool (Steve, 2026-12-22: 「所有的游戏和工具好像都缺一个回到大厅的选项」), and no way of going back that
   leaves anyone standing in front of a dimmed page. */

const hall = (page: Page) => page.getByRole('button', { name: '回大厅' }).first();

/** 流氓十三张 under way, opened from the front page as a person does. */
async function play(page: Page) {
  await page.addInitScript(roster => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
  }, players);
  await page.goto('/');
  await page.goto('/g/rogue-thirteen/play');
  await page.locator('.game-body').waitFor();
}

for (const path of [
  '/g/truth-or-dare/play', '/g/limbo/play', '/g/undercover/play', '/g/name-that-tune/play', '/g/last-card/play', '/g/euchre/play',
  '/tools/currency', '/tools/clock', '/tools/price', '/tools/finance', `/tools/jian?handoff=${'n'.repeat(43)}`, '/split', '/nye', '/cny', '/games/family',
])
  test(`${path}: 大厅 is at the top left, big enough for a finger, and goes there`, async ({ page }) => {
    await page.addInitScript(roster => {
      localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
    }, players);
    await page.goto(path);
    if (path.includes('last-card')) {
      // (it opens with its sheet for a table up)
      await page.locator('.sheet').waitFor();
      await page.keyboard.press('Escape');
      await expect(page.locator('.sheet')).toHaveCount(0);
    }
    const button = page.locator('.ui-hall').first();
    // (again if it moved: the shape that keeps a page's place while its file is on the way has one too)
    await expect(async () => {
      await expect(page.locator('.game-loading')).toHaveCount(0);
      await expect(button).toHaveText('大厅');
      const box = (await button.boundingBox())!;
      expect(box.x).toBeLessThan(24);
      expect(box.y).toBeLessThan(24);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }).toPass({ timeout: 15_000 });
    await button.click();
    // (a game that has begun asks first)
    const asked = page.locator('dialog[open]').getByRole('button', { name: '回大厅' });
    await expect(asked.or(page.locator('.pick-start, .dock').first()).first()).toBeVisible();
    if (await asked.count()) await asked.click();
    // (a tool's hall is the front page on its tools)
    await expect(page).toHaveURL(/^http:\/\/[^/]+\/(tools)?$/);
  });

test("the phone's back opens the tally, and once more is the hall", async ({ page }) => {
  await play(page);
  await page.goBack();
  await expect(page.locator('dialog[open]').getByRole('button', { name: '回大厅' })).toBeVisible();
  await expect(page).toHaveURL(/\/play$/);
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('大厅, then 继续这局: the game goes on, and the ways out still work', async ({ page }) => {
  await play(page);
  await hall(page).click();
  await page.getByRole('button', { name: '继续这局' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.goBack();
  await page.locator('dialog[open]').getByRole('button', { name: '回大厅' }).click();
  await expect(page).toHaveURL('/');
});

test('a double tap on 大厅 opens the tally and leaves it open', async ({ page }) => {
  await play(page);
  const box = (await hall(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(180);
  await page.mouse.click(x, y);
  await page.waitForTimeout(700);
  await expect(page.locator('dialog[open]').getByRole('button', { name: '回大厅' })).toBeVisible();
});
