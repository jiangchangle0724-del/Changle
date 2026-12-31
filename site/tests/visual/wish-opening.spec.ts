import { expect, test, type Page } from '@playwright/test';

/**
 * 许愿罐 has a first picture in the page itself, there before any script (scripts/openingWish.ts), as an online table
 * has (openings.spec.ts): it has to be the one the app draws, in the same places on every kind of screen.
 */
const PARTS = ['.wish-title', '.wish-sub', '.jar', '.jar-scene', '.jar-mascot', '.pick-start', '.wish-go > :first-child', '.wish-go > :nth-child(3)', '.wish-go svg', '.dock'];
const sizes = [
  { width: 390, height: 664, isMobile: true, lang: 'zh' },
  { width: 320, height: 568, isMobile: true, lang: 'en' },
  { width: 844, height: 390, isMobile: true, lang: 'zh' },
  { width: 1280, height: 720, isMobile: false, lang: 'en' },
] as const;
const wishes = [{ id: 7, text: '测试愿望', zh: '测试愿望', en: 'A test wish', desc: '', rules: '', kind: 'game', paper: 2, name: '', votes: 3, status: 'new', at: 1793480000000, voted: false, mine: false }];

/** The page as Cloudflare sends it, whatever the preview server would; `held`: the app's own script doesn't come. */
async function open(page: Page, path: string, held: boolean) {
  await page.route(url => /^\/wish(\/|$)/.test(url.pathname), route => route.fulfill({ path: 'dist/wish.html', contentType: 'text/html' }));
  await page.route(/rooms\.changle\.ca/, route => route.fulfill({ json: route.request().url().endsWith('/wishes') ? { wishes } : {}, headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4173', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': '*' } }));
  // (held back, not failed: index.html opens a page again when a file of its own fails)
  if (held) await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
  await page.goto(path, { waitUntil: 'commit' });
}

for (const { width, height, isMobile, lang } of sizes)
  test(`the wish jar at ${width} by ${height}: the first picture is the app's`, async ({ browser }) => {
    const look = async (app: boolean) => {
      const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, locale: lang === 'zh' ? 'zh-CN' : 'en-CA', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
      const page = await context.newPage();
      await open(page, '/wish', !app);
      const at = app ? '#root' : '#shell';
      if (app) await expect(page.locator('#root .wish-row:not(.is-blank)')).toBeVisible();
      await expect(page.locator('#shell')).toHaveCount(app ? 0 : 1);
      // (a slow machine asks before the page's own script has put the words there: until then the title is empty)
      await expect(page.locator(`${at} .wish-title`)).not.toBeEmpty();
      await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(([where, ...parts]) => parts.map(part => {
        const el = document.querySelector(`${where} ${part}`);
        const box = el?.getBoundingClientRect();
        return { part, box: box ? [box.left, box.top, box.width, box.height].map(Math.round) : null, says: part === '.dock' ? '' : (el?.textContent ?? '').trim() };
      }), [at, ...PARTS]);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      await context.close();
      return { seen, wide };
    };
    const [first, app] = [await look(false), await look(true)];
    for (const [i, { part, box, says }] of first.seen.entries()) {
      expect(box, part).toBeTruthy();
      for (const k of [0, 1, 2, 3]) expect(Math.abs(box![k] - app.seen[i].box![k]), `${part}: ${box} and ${app.seen[i].box}`).toBeLessThanOrEqual(1);
      expect(says, part).toBe(app.seen[i].says);
    }
    expect(first.wide || app.wide, 'no wider than the screen').toBe(false);
  });

test('at Christmas the first picture is the app\'s too, and only the jar with the ribbon is fetched', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => { if (/\/jar\/(scene|front|pile)/.test(r.url())) asked.push(new URL(r.url()).pathname); });
  let come = () => {};
  const waits = new Promise<void>(on => (come = on));
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => { await waits; await route.continue(); });
  await open(page, '/wish?skin=xmas', false);
  await expect(page.locator('#shell .wish-title')).toHaveText('圣诞想玩什么？');
  come();
  await expect(page.locator('#root .wish-title')).toHaveText('圣诞想玩什么？');
  await expect(page.locator('#root .jar-scene')).toHaveAttribute('src', '/art/xmas/v1/jar/scene.webp');
  await expect(page.locator('#root .jar-hat'), 'and he has his hat on').toHaveAttribute('src', /hat-santa/);
  await expect(page.locator('#root .jar[data-laid]')).toHaveCount(1);
  expect(new Set(asked.map(a => a.replace(/[^/]+$/, '')))).toEqual(new Set(['/art/xmas/v1/jar/']));
});

test('nothing of it is seen before its words are', async ({ browser }) => {
  // (a phone may draw the page before it runs the script that puts them there: here none ever runs)
  const context = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
  const page = await context.newPage();
  await open(page, '/wish', true);
  await expect(page.locator('#shell .pick-start')).toHaveCount(1);
  for (const part of ['.pick-start', '.jar-mascot', '.dock']) await expect(page.locator(`#shell ${part}`)).toBeHidden();
  await context.close();
});

test('a tap on its button before the app is there is done once it is', async ({ page }) => {
  let come = () => {};
  const waits = new Promise<void>(on => (come = on));
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => { await waits; await route.continue(); });
  await open(page, '/wish', false);
  await page.locator('#shell .pick-start').tap();
  await expect(page.locator('#wish-text')).toHaveCount(0);
  come();
  await expect(page.locator('#wish-text')).toBeVisible();
  await expect(page.locator('#shell')).toHaveCount(0);
});

test('when the app never comes it says so, and a tap tries again', async ({ page }) => {
  let opened = 0;
  page.on('request', r => { if (r.isNavigationRequest()) opened++; });
  await page.clock.install();
  await open(page, '/wish/7', true);
  await expect(page.locator('#shell .pick-start')).toHaveText('许个愿');
  await page.clock.fastForward(6_000);
  await expect(page.locator('#shell .wish-sub')).toHaveText('网有点慢，马上就好');
  await page.clock.fastForward(10_000);
  await expect(page.locator('#shell .wish-sub')).toHaveText('还没连上，点一下屏幕再试');
  await page.mouse.click(180, 300);
  await expect.poll(() => opened).toBe(2);
});
