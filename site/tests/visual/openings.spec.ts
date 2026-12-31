import { test, expect } from '@playwright/test';

/**
 * An online table and the big screen have a first picture in the page itself, there before any script has run
 * (scripts/openings.ts). It has to be the one the app draws a moment later, in the same place on every kind of
 * screen, or everything jumps when the app takes over: each is measured with the site's script held back, and
 * again once the app is up and waiting for the table to answer.
 */
const PARTS = ['.susan-base', '.susan-top', '.susan-dish[data-front], .susan-dish:nth-of-type(7)', '.rt-sign', '.rt-sign-code'];
const pages = [
  { path: '/t/WQ7B', file: 'dist/t.html', parts: [...PARTS, '.topbar', '.lobby-light', '.pick-name'], says: ['.pick-name', '正在入座', 'Sitting down'] },
  { path: '/tv/WQ7B', file: 'dist/tv.html', parts: [...PARTS, '.tv-wordmark', '.room-walls', '.room-lantern', '.tv-neon', '.tv-neon h2', '.tv-qr'], says: ['.tv-neon h2', '正在摆桌子', 'Laying the table'] },
];
const sizes = [
  { width: 390, height: 664, isMobile: true, lang: 'zh' },
  { width: 320, height: 568, isMobile: true, lang: 'en' },
  { width: 844, height: 390, isMobile: true, lang: 'zh' },
  { width: 1280, height: 720, isMobile: false, lang: 'en' },
] as const;

for (const { path, file, parts, says } of pages)
  for (const { width, height, isMobile, lang } of sizes)
    test(`${path} at ${width} by ${height}: the first picture is the app's`, async ({ browser }) => {
      const look = async (app: boolean) => {
        const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, locale: lang === 'zh' ? 'zh-CN' : 'en-CA', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
        const page = await context.newPage();
        await page.addInitScript(() => localStorage.setItem('lazysusan.name', 'Steve'));
        await page.route(url => url.pathname === path, route => route.fulfill({ path: file, contentType: 'text/html' }));
        await page.route(/rooms\.changle\.ca/, route => route.abort());
        // the table never answers: the app goes on waiting
        await page.routeWebSocket('**/*', () => {});
        // (held back, not failed: index.html opens a page again when a file of its own fails)
        if (!app) await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
        await page.goto(path, { waitUntil: 'commit' });
        await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1);
        await expect(page.locator(says[0])).toHaveText(says[lang === 'zh' ? 1 : 2]);
        await expect(page.locator('.rt-sign-code')).toHaveText('WQ7B');
        await page.evaluate(() => document.fonts.ready);
        const boxes = await page.evaluate(selectors => selectors.map(selector => {
          const box = document.querySelector(selector)?.getBoundingClientRect();
          return box ? [box.left, box.top, box.width, box.height].map(Math.round) : null;
        }), parts);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        const number = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.rt-sign-code')!).fontSize));
        await context.close();
        return { boxes: Object.fromEntries(parts.map((part, i) => [part, boxes[i]])), wide, number };
      };
      const [first, app] = [await look(false), await look(true)];
      expect(Object.values(first.boxes).every(Boolean), JSON.stringify(first.boxes)).toBe(true);
      for (const part of parts) for (const i of [0, 1, 2, 3]) expect(Math.abs(first.boxes[part]![i] - app.boxes[part]![i]), `${part}: ${first.boxes[part]} and ${app.boxes[part]}`).toBeLessThanOrEqual(1);
      expect(first.number, 'the number, as big in both').toBeCloseTo(app.number, 1);
      expect(first.wide || app.wide, 'no wider than the screen').toBe(false);
    });

for (const { path, file } of pages)
  test(`${path}: when the site's script never comes, a tap tries again`, async ({ page }) => {
    let opened = 0;
    await page.clock.install();
    await page.route(url => url.pathname === path, route => { opened++; return route.fulfill({ path: file, contentType: 'text/html' }); });
    await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('.rt-sign-code')).toHaveText('WQ7B');
    await page.clock.fastForward(4_000);
    await expect(page.locator('#shell')).toContainText('网有点慢');
    await page.clock.fastForward(12_000);
    await expect(page.locator('#shell')).toContainText('点一下屏幕再试');
    await page.mouse.click(180, 400);
    await expect.poll(() => opened).toBe(2);
  });

// 一个人当裁判 (scripts/openingSerious.ts): its first page is the app's own, drawn while the site is built
const ALONE = '/g/in-all-seriousness/play?c=solo';
const ALONE_PARTS = ['.solo-bench > img', '.solo-bench i:nth-child(1)', '.solo-bench i:nth-child(3)', '.solo-hello .sf-title', '.solo-hello .sf-lead', '.solo-hello .sf-note', '.game-actions .btn'];
// (and with Vancouver's words, where changle.ca/cidian leads, and the New Year's, /guonian; and by a friend's link, whose line only the app knows: it
// has room for one there, which is enough from 360 wide)
const DARED = `${ALONE}_vancouver_d20811zh3000`;
for (const at of [ALONE, `${ALONE}_vancouver`, `${ALONE}_newyear`, DARED])
 for (const { width, height, isMobile, lang } of sizes.filter(({ width }) => at !== DARED || width >= 360))
  test(`${at} at ${width} by ${height}: the first picture is the app's`, async ({ browser }) => {
    const look = async (app: boolean) => {
      const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, locale: lang === 'zh' ? 'zh-CN' : 'en-CA', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
      const page = await context.newPage();
      await page.route(url => url.pathname === '/g/in-all-seriousness/play', route => route.fulfill({ path: 'dist/g/in-all-seriousness/play.html', contentType: 'text/html' }));
      await page.route(/rooms\.changle\.ca/, route => route.abort());
      if (!app) await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
      await page.goto(at, { waitUntil: 'commit' });
      await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1);
      // (as lists: for a moment the page has the words in both languages, and a single one is no single one then)
      await expect(page.locator('.solo-hello .sf-title')).toHaveText([lang === 'zh' ? '一个人当裁判' : 'Be the judge']);
      await expect(page.locator('.game-actions .btn')).toHaveText([lang === 'zh' ? '开庭' : 'Begin']);
      await expect(page.locator('.solo-bench .guest[data-whole]')).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready);
      const said = await page.locator('.solo-hello').innerText();
      const boxes = await page.evaluate(selectors => selectors.map(selector => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        return box ? [box.left, box.top, box.width, box.height].map(Math.round) : null;
      }), ALONE_PARTS);
      await context.close();
      return { boxes, said };
    };
    const [first, app] = [await look(false), await look(true)];
    if (at === DARED) expect(first.said.trim().split('\n').length).toBeLessThan(app.said.trim().split('\n').length);
    else expect(first.said).toBe(app.said);
    for (const [i, part] of ALONE_PARTS.entries()) for (const k of [0, 1, 2, 3]) expect(Math.abs(first.boxes[i]![k] - app.boxes[i]![k]), `${part}: ${first.boxes[i]} and ${app.boxes[i]}`).toBeLessThanOrEqual(1);
  });

test(`${ALONE}: a tap that came before the app is done once it is there`, async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>(done => { go = done; });
  await page.route(url => url.pathname === '/g/in-all-seriousness/play', route => route.fulfill({ path: 'dist/g/in-all-seriousness/play.html', contentType: 'text/html' }));
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => { await held; await route.continue(); });
  await page.goto(ALONE, { waitUntil: 'commit' });
  await page.locator('#shell .btn').click();
  await expect(page.locator('.solo-stand')).toHaveCount(0);
  go();
  await expect(page.locator('.solo-stand')).toBeVisible();
  await expect(page.locator('#shell')).toHaveCount(0);
});
