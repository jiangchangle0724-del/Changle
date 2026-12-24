import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * A drawing somebody sent (画给朋友猜, /g/draw-and-guess/guess?c=…) opens on a first picture that is in the page
 * itself (scripts/openingGuess.ts): it has to be where the app draws the same a moment later, on every kind of
 * screen, and a tap that comes before the app does is not lost.
 */
// (a light board drawn without a graphics chip, four pages at once: on a busy evening GitHub's machines take a minute for what takes ten seconds)
test.describe.configure({ timeout: 90_000 });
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
      await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1, { timeout: 25_000 });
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

// (an iPhone's Copy may take the words and leave the link behind, and WeChat's place in its share sheet wants a link and nothing else)
for (const [phone, userAgent, words] of [
  ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', false],
  ['an Android phone', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', true],
] as const)
  test(`passed on from ${phone}: the link, ${words ? 'and the words with it' : 'and nothing else'}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, userAgent, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
    const page = await context.newPage();
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => void Object.assign(window, { handed: d }) }));
    await page.route(url => url.pathname === path, route => route.fulfill({ path: 'dist/g/draw-and-guess/guess.html', contentType: 'text/html' }));
    await page.route(/rooms\.changle\.ca/, route => route.abort());
    await page.goto(`${path}?c=${umbrella[0]}`);
    await page.locator('#root .is-friend[data-phase=open] .btn-primary').click();
    // the light bulb to its end: what kind of thing it is, a letter, the answer
    for (let i = 0; i < 3; i++) await page.locator('.fr-hint').click();
    await page.locator('.is-friend[data-phase=answer] .fr-less').click({ timeout: 20_000 });
    const handed = await page.evaluate(() => (window as unknown as { handed: ShareData }).handed);
    expect(handed.url).toBe(`http://127.0.0.1:4173${path}?c=${umbrella[0]}&from=friend`);
    expect([handed.title, handed.text]).toEqual(['这幅画我没猜出来，你看看是什么？', words ? '这幅画我没猜出来，你看看是什么？' : undefined]);
    await context.close();
  });
