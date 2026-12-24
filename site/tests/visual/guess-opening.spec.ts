import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * A drawing somebody sent (画给朋友猜, /g/draw-and-guess/guess?c=…) opens on a first picture that is in the page
 * itself (scripts/openingGuess.ts): it has to be where the app draws the same a moment later, on every kind of
 * screen, and a tap that comes before the app does is not lost.
 */
const path = '/g/draw-and-guess/guess';
const [, umbrella] = JSON.parse(readFileSync('tests/fixtures/drawfriend.json', 'utf8')) as [string, string, number, boolean][];
const parts = ['.dg-top', '.dg-top .dg-line', '.dg-board', '.dg-foot', '.dg-rack .btn'];
const sizes = [
  { width: 390, height: 664, isMobile: true, lang: 'zh' },
  { width: 320, height: 568, isMobile: true, lang: 'en' },
  { width: 844, height: 390, isMobile: true, lang: 'zh' },
  { width: 1280, height: 720, isMobile: false, lang: 'en' },
] as const;

for (const { width, height, isMobile, lang } of sizes)
  test(`a friend's drawing at ${width} by ${height}: the first picture is the app's`, async ({ browser }) => {
    const look = async (app: boolean) => {
      const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, locale: lang === 'zh' ? 'zh-CN' : 'en-CA', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
      const page = await context.newPage();
      await page.route(url => url.pathname === path, route => route.fulfill({ path: 'dist/g/draw-and-guess/guess.html', contentType: 'text/html' }));
      await page.route(/rooms\.changle\.ca/, route => route.abort());
      if (!app) await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
      await page.goto(`${path}?c=${umbrella[0]}`, { waitUntil: 'commit' });
      await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1);
      await expect(page.locator('.dg-rack .btn')).toHaveText(lang === 'zh' ? '开始猜' : 'Start guessing');
      await expect(page.locator('.dg-top .dg-line')).toHaveText(lang === 'zh' ? '朋友画了一幅，给你猜' : 'A friend drew this for you');
      if (app) await expect(page.locator('.dg.is-friend[data-phase=open]')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const boxes = await page.evaluate(selectors => selectors.map(selector => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        return box ? [box.left, box.top, box.width, box.height].map(Math.round) : null;
      }), parts);
      const seen = await page.evaluate(() => ['.dg-rack .btn', '.dg-top .dg-line'].map(selector => getComputedStyle(document.querySelector(selector)!).opacity));
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      await context.close();
      return { boxes: Object.fromEntries(parts.map((part, i) => [part, boxes[i]])), seen, wide };
    };
    const [first, app] = [await look(false), await look(true)];
    expect(Object.values(first.boxes).every(Boolean), JSON.stringify(first.boxes)).toBe(true);
    for (const part of parts) for (const i of [0, 1, 2, 3]) expect(Math.abs(first.boxes[part]![i] - app.boxes[part]![i]), `${part}: ${first.boxes[part]} and ${app.boxes[part]}`).toBeLessThanOrEqual(1);
    expect(first.seen, 'nothing waits for an animation: Safari has none until the page has loaded').toEqual(['1', '1']);
    expect(first.wide || app.wide, 'no wider than the screen').toBe(false);
  });

test('a tap before the app is there begins the drawing once it is', async ({ page }) => {
  const hold = () => {
    let come = () => {};
    const held = new Promise<void>(done => (come = done));
    return { held, come: () => come() };
  };
  const [app, board] = [hold(), hold()];
  await page.route(url => url.pathname === path, route => route.fulfill({ path: 'dist/g/draw-and-guess/guess.html', contentType: 'text/html' }));
  await page.route(/rooms\.changle\.ca/, route => route.abort());
  for (const [file, part] of [[/\/assets\/index-[^/]+\.js$/, app], [/\/assets\/Friend-[^/]+\.js$/, board]] as const)
    await page.route(file, async route => {
      await part.held;
      await route.continue();
    });
  await page.goto(`${path}?c=${umbrella[0]}`, { waitUntil: 'commit' });
  await page.locator('#shell .btn').click();
  app.come();
  // on slow data the app is there before the board is: the first picture stays over its "loading"
  await expect(page.locator('#root .game-loading')).toBeAttached({ timeout: 20_000 });
  await page.waitForTimeout(400);
  await expect(page.locator('#shell')).toBeVisible();
  board.come();
  await expect(page.locator('#root .dg.is-friend')).toHaveAttribute('data-phase', 'watch', { timeout: 20_000 });
  await expect(page.locator('#shell')).toHaveCount(0);
});

test('without a drawing in the address there is no first picture of one', async ({ page }) => {
  await page.route(url => url.pathname === path, route => route.fulfill({ path: 'dist/g/draw-and-guess/guess.html', contentType: 'text/html' }));
  await page.route(/rooms\.changle\.ca/, route => route.abort());
  await page.goto(path);
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('.dg.is-friend')).toHaveAttribute('data-phase', 'pick', { timeout: 20_000 });
});
