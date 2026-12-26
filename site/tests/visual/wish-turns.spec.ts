import { expect, test } from './fixtures';
import { table } from './party';

/**
 * Somebody at the table says 想玩: the table turns to that game by itself, on the host's phone and on the TV, with whose
 * wish it is, and the host starts it from there. Steve, 2026-12-25, from a table with a TV: 「别的玩家点了想玩后，转盘会自动
 * 转到那个游戏，并且显示是谁想玩，我主持人这边可以开始」. The table here goes by the real rules (src/shared/engine); when it
 * turns and when it waits is in tests/engine.test.ts.
 */
const CODE = 'WSHH';

test("the host's table turns to what somebody wants, says who, and starts it", async ({ page }) => {
  const { does, asked } = await table(page, CODE);
  await page.goto(`/t/${CODE}`);
  await expect(page.locator('.pick-name')).toHaveText('真心话大冒险');
  does('p1', { a: 'want', game: 'undercover' });
  await expect(page.locator('.pick-name')).toHaveText('谁是卧底');
  await expect(page.locator('.lobby-fans')).toHaveText('jj想玩');
  const start = page.locator('.lobby-actions .btn-primary');
  await expect(start).toHaveText('开始');
  await start.click();
  await expect.poll(() => asked.at(-1)).toEqual({ a: 'start', game: 'undercover' });
  // (the host didn't turn it: nothing of theirs says so)
  expect(asked.filter(a => a.a === 'spin')).toEqual([]);
});

test('and so does the TV', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
  const { does } = await table(page, CODE);
  await page.goto(`/tv/${CODE}`);
  await expect(page.locator('.tv-lobby')).toContainText('真心话大冒险');
  does('p1', { a: 'want', game: 'undercover' });
  await expect(page.locator('.tv-lobby')).toContainText('谁是卧底');
  await expect(page.locator('.tv-cue')).toContainText('jj想玩这个');
  await page.close();
});
