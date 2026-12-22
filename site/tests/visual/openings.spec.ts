import { test, expect } from '@playwright/test';

/**
 * An online table and the big screen have a first picture in the page itself, there before any script has run
 * (scripts/openings.ts). It has to be the one the app draws a moment later, in the same place on every kind of
 * screen, or everything jumps when the app takes over: each is measured with the site's script held back, and
 * again once the app is up and waiting for the table to answer.
 */
const PARTS = ['.susan-base', '.susan-top', '.susan-dish[data-front], .susan-dish:nth-of-type(7)', '.rt-sign', '.rt-sign-code'];
const pages = [
  { path: '/t/KQ7B', file: 'dist/t.html', parts: [...PARTS, '.topbar', '.lobby-light', '.pick-name'], says: ['.pick-name', '正在入座', 'Sitting down'] },
  { path: '/tv/KQ7B', file: 'dist/tv.html', parts: [...PARTS, '.tv-wordmark', '.room-walls', '.room-lantern', '.tv-neon', '.tv-neon h2', '.tv-qr'], says: ['.tv-neon h2', '正在摆桌子', 'Laying the table'] },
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
        if (!app) await page.route(/\/assets\/index-[^/]+\.js$/, route => route.abort());
        await page.goto(path);
        await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1);
        await expect(page.locator(says[0])).toHaveText(says[lang === 'zh' ? 1 : 2]);
        await expect(page.locator('.rt-sign-code')).toHaveText('KQ7B');
        await page.evaluate(() => document.fonts.ready);
        const boxes = await page.evaluate(selectors => selectors.map(selector => {
          const box = document.querySelector(selector)?.getBoundingClientRect();
          return box ? [box.left, box.top, box.width, box.height].map(Math.round) : null;
        }), parts);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        await context.close();
        return { boxes: Object.fromEntries(parts.map((part, i) => [part, boxes[i]])), wide };
      };
      const [first, app] = [await look(false), await look(true)];
      expect(Object.values(first.boxes).every(Boolean), JSON.stringify(first.boxes)).toBe(true);
      for (const part of parts) for (const i of [0, 1, 2, 3]) expect(Math.abs(first.boxes[part]![i] - app.boxes[part]![i]), `${part}: ${first.boxes[part]} and ${app.boxes[part]}`).toBeLessThanOrEqual(1);
      expect(first.wide || app.wide, 'no wider than the screen').toBe(false);
    });
