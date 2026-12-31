import { readFileSync, statSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * New Year's Eve, the Lunar New Year, 两清 and the links to its ledgers, the tools and the games for an occasion have a first picture in
 * the page itself, there before any script (scripts/openingDrawn.ts): what the app's own components draw, while the site is built. It has to be
 * in the same places as what the app shows a moment later, on every kind of screen, or everything jumps.
 */
/**
 * Noon on the day the site was built. The pictures are of that day: what a season has on its first table and the word 新 on a card change overnight, and
 * for somebody who came on another day than that they would differ from the app's (until 2026-12-31 this was December 28, whatever day it was).
 */
const NOON = `${statSync('dist/index.html').mtime.toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' })}T12:00:00-07:00`;
/** (a countdown has its days on it, and is drawn so whenever the site is built: seen well before its day) */
const BEFORE = '2026-12-28T12:00:00-07:00';
type Spot = { path: string; file: string; parts: string[]; /** (what only the app knows: their places are measured, not their words) */ silent?: string[]; at?: string; /** somebody is signed in on this phone */ signedIn?: boolean };
const NYE = ['.ui-hall', '.ui-game-header h1', '.ui-lang', '.nye-until', '.nye-days b', '.nye-days span', '.nye-hms', '.nye-digit:first-child', '.nye-shore > :first-child', '.nye-shore > :last-child', '.nye-games h2', '.nye-board > :first-child', '.nye-board > :nth-child(3) .ui-tile-title'];
const LEDGER = '/split/k3x9q2mzab/snow#k=abcdefghijklmnopqrstuv';
const spots: Spot[] = [
  { path: '/nye', file: 'nye', parts: NYE, at: BEFORE },
  { path: '/cny', file: 'cny', parts: NYE, at: BEFORE },
  { path: '/split', file: 'split', parts: ['.ui-hall', '.split-bar-title', '.split-show-one.is-on', '.split-show-one.is-on strong', '.split-first h2', '.split-first li:first-child', '.split-first li:last-child', '.split-first-actions > .ui-button', '.split-first-more > :last-child'] },
  { path: LEDGER, file: 'split-in/snow', parts: ['.split-bar .ui-button', '.split-bar-title', '.split-arriving .ui-skeleton-shape', '.split-arriving > :last-child .ui-skeleton-shape:last-child'] },
  { path: '/tools', file: 'tools', parts: ['.wordmark', '.home-music', '.ui-lang', '.tool-when .ui-tile', '.tool-go .ui-tile-title', '.tool-split .ui-tile-line', '.tools > :last-child', '.dock-join', '.dock-item[aria-current]'] },
  { path: '/tools/price', file: 'tools/price', parts: ['.ui-hall', '.shop-modes', '.shop-say h2', '.shop-say p', '.shop-sample', '.shop-item:first-child .shop-tag', '.shop-item:last-child .tag-price', '.tag-sticker', '.shop-move', '.shop-main'] },
  { path: '/tools/currency', file: 'tools/currency', parts: ['.ui-hall', '.ui-game-header h1', '.cash-now', '.note:first-child', '.note:first-child .note-figure', '.note:last-child .note-who', '.day-tools', '.key-cell:first-child', '.key-word'] },
  { path: '/tools/clock', file: 'tools/clock', parts: ['.ui-hall', '.ui-game-header h1', '.clock-now', '.window:first-child', '.window:nth-child(4) .window-name > span', '.window:nth-child(4) .window-time', '.day-main'], silent: ['.clock-now', '.window:first-child'] },
  { path: '/me', file: 'me', signedIn: true, parts: ['.game-loading-back', '.page-loading-head', '.page-loading-panel', '.dock-item:first-child', '.dock-join', '.dock-item[aria-current]'] },
  { path: '/u/usomebody', file: 'u', parts: ['.game-loading-back', '.page-loading-head', '.page-loading-short', '.page-loading-panel'] },
  { path: '/chat/usomebody', file: 'chat', signedIn: true, parts: ['.game-loading-back', '.page-loading-head', '.page-loading-panel'] },
  { path: '/privacy', file: 'privacy', parts: ['.icon-btn', '.legal h2', '.legal li', '.legal section:last-of-type'] },
  { path: '/games/drinking', file: 'games/drinking', parts: ['.ui-hall', '.ui-lang', '.collection h1', '.collection > p', '.board > :first-child', '.board > :nth-child(3) .ui-tile-title', '.collection nav h2'] },
];
const sizes = [
  { width: 393, height: 793, isMobile: true, lang: 'zh' },
  { width: 320, height: 568, isMobile: true, lang: 'en' },
  { width: 844, height: 390, isMobile: true, lang: 'zh' },
  { width: 1280, height: 720, isMobile: false, lang: 'en' },
] as const;

/** The page as Cloudflare sends it, whatever the preview server would; `held`: the app's own script doesn't come before it is let go. */
async function open(page: Page, { path, file }: Pick<Spot, 'path' | 'file'>, { at = NOON, held = Promise.resolve() as Promise<unknown> } = {}) {
  await page.clock.setFixedTime(new Date(at));
  await page.route(url => url.pathname === path.split('#')[0], route => route.fulfill({ path: `dist/${file}.html`, contentType: 'text/html' }));
  // (nobody answers: a ledger goes on arriving, the rates and the weather on their way)
  await page.route(/rooms\.changle\.ca|\/cdn-cgi\/|\/split\/api\/|\/when\/api\/|open\.er-api|bankofcanada/, () => {});
  // (held back, not failed: index.html opens a page again when a file of its own fails)
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => { await held; await route.continue(); });
  await page.goto(path, { waitUntil: 'commit' });
  // (for a moment the page has the words in both languages)
  await expect(page.locator('#shell [data-face]')).toHaveCount(held === never ? 1 : 0);
}
const never = new Promise(() => {});

for (const spot of spots)
  for (const { width, height, isMobile, lang } of sizes)
    test(`${spot.path.split('#')[0]} at ${width} by ${height}: the first picture is the app's`, async ({ browser }) => {
      const look = async (app: boolean) => {
        const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, locale: lang === 'zh' ? 'zh-CN' : 'en-CA', timezoneId: 'America/Vancouver', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
        const page = await context.newPage();
        if (spot.signedIn) await page.addInitScript(() => localStorage.setItem('changle.session', 'x'.repeat(40)));
        await open(page, spot, { at: spot.at, held: app ? undefined : never });
        const where = app ? '#root' : '#shell';
        await expect(page.locator(`${where} ${spot.parts[0]}`).first()).toBeAttached();
        // (a font is asked for once something is laid out in it: only then is there anything to wait for)
        await page.evaluate(async () => { for (let i = 0; i < 3; i++) { void document.body.offsetHeight; await new Promise(requestAnimationFrame); await document.fonts.ready; } });
        const seen = await page.evaluate(([where, ...parts]) => parts.map(part => {
          const el = document.querySelector(`${where} ${part}`);
          const box = el?.getBoundingClientRect();
          // (新 on a game's card goes by the real day: on a page that is seen before the day it was built on, it may be there or not)
          const isNew = el?.querySelector('.ui-tile-tag')?.textContent ?? '';
          return { part, box: box ? [box.left, box.top, box.width, box.height].map(Math.round) : null, says: (el?.textContent ?? '').replace(isNew, '').trim() };
        }), [where, ...spot.parts]);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        const light = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--light').trim());
        await context.close();
        return { seen, wide, light };
      };
      const [first, app] = [await look(false), await look(true)];
      for (const [i, { part, box, says }] of first.seen.entries()) {
        expect(box, part).toBeTruthy();
        expect(app.seen[i].box, `the app's ${part}`).toBeTruthy();
        for (const k of [0, 1, 2, 3]) expect(Math.abs(box![k] - app.seen[i].box![k]), `${part}: ${box} and ${app.seen[i].box}`).toBeLessThanOrEqual(1);
        if (!spot.silent?.includes(part)) expect(says, part).toBe(app.seen[i].says);
      }
      expect(first.wide || app.wide, 'no wider than the screen').toBe(false);
      expect(first.light, 'the light it is in').toBe(app.light);
    });

test('on the last evening of the year the hours are what is large, in the first picture too', async ({ page }) => {
  await open(page, { path: '/nye', file: 'nye' }, { at: '2026-12-31T21:04:09-07:00', held: never });
  await expect(page.locator('#shell .nye-clock[data-near] .nye-hms.nye-gold')).toHaveText('02:55:51');
  await expect(page.locator('#shell .nye-days')).toHaveCount(0);
});

// (on December 31, 2026 /nye had no first picture: the site had been built that day, and there were no days in it to write into)
for (const [path, at] of [
  ['/nye', '2026-12-31T00:20:00-07:00'],
  ['/nye', '2026-12-31T23:59:54-07:00'],
  ['/nye', '2027-01-01T00:00:05-07:00'],
  ['/nye', '2027-01-02T09:00:00-07:00'],
  ['/cny', '2027-02-05T20:00:00-07:00'],
  ['/cny', '2027-02-06T00:00:05-07:00'],
  ['/cny', '2027-02-07T09:00:00-07:00'],
])
  test(`${path} at ${at}: its picture goes, and the page is there`, async ({ page }) => {
    const wrong: string[] = [];
    page.on('pageerror', e => wrong.push(String(e)));
    await open(page, { path, file: path.slice(1) }, { at });
    await expect(page.locator('#shell')).toHaveCount(0);
    await expect(page.locator('#root .nye-clock')).toBeVisible();
    expect(wrong).toEqual([]);
  });

test('a picture that something is wrong with goes at once, and the page is there', async ({ page }) => {
  const wrong: string[] = [];
  page.on('pageerror', e => wrong.push(String(e)));
  // (its clock without the hours: there is nothing to write this phone's time into)
  const lame = readFileSync('dist/nye.html', 'utf8').replace(/<span class="nye-digit">/g, '<span>');
  // (Playwright's own clock keeps what goes wrong in a timer to itself)
  await page.addInitScript(ahead => {
    const Real = Date;
    window.Date = class extends Real {
      constructor(...when: []) { super(...((when.length ? when : [Real.now() + ahead]) as [])); }
      static now() { return Real.now() + ahead; }
    } as DateConstructor;
  }, Date.parse(BEFORE) - Date.now());
  await page.route(url => url.pathname === '/nye', route => route.fulfill({ body: lame, contentType: 'text/html' }));
  await page.goto('/nye');
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('#root .nye-clock')).toBeVisible();
  // (and it isn't kept quiet)
  expect(wrong.length).toBe(1);
});

test('whoever plays on this phone is on the shore', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: false, players: [{ id: 'a', name: '小明', c: 6, h: 'crown' }, { id: 'b', name: '阿杰', c: 2, h: 'cat' }] })));
  await open(page, { path: '/nye', file: 'nye' }, { at: BEFORE, held: never });
  await expect(page.locator('#shell .nye-shore .guest')).toHaveCount(2);
  const asked = await page.locator('#shell .nye-shore img').evaluateAll(all => all.map(i => i.getAttribute('data-src')).filter(src => /body|hat/.test(src ?? '')));
  expect(asked).toEqual(['/art/v1/guest/body-6.webp', '/art/v1/guest/hat-crown.webp', '/art/v1/guest/body-2.webp', '/art/v1/guest/hat-cat.webp']);
});

test('a tap that came before the app is done, at the same place, once it is there', async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>(on => { go = on; });
  // (a sky that holds still isn't one to tap)
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route(url => url.pathname === '/nye', route => route.fulfill({ path: 'dist/nye.html', contentType: 'text/html' }));
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => { await held; await route.continue(); });
  await page.goto('/nye', { waitUntil: 'commit' });
  await expect(page.locator('#shell [data-face]')).toHaveCount(1);
  await page.mouse.click(300, 260);
  go();
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('.nye-shore .guest[data-mood=cheer]').first()).toBeVisible();
});

test('and the way home is there without the app', async ({ page }) => {
  await open(page, { path: '/split', file: 'split' }, { held: never });
  await page.locator('#shell .ui-hall').click();
  await expect(page).toHaveURL(/\/$/);
});

test('somebody with ledgers sees their shape, not the page for somebody new', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('changle.split.v2', '{"held":[{"server":{}}],"me":{}}'));
  await open(page, { path: '/split', file: 'split' }, { held: never });
  await expect(page.locator('#shell .split-finding')).toHaveCount(1);
  await expect(page.locator('#shell .split-first')).toHaveCount(0);
});

test('whoever has compared prices before finds their own things, not the example', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('changle.price.compare', '{"at":0,"packs":[]}'));
  await open(page, { path: '/tools/price', file: 'tools/price' }, { held: never });
  await expect(page.locator('#shell .shop-say h2')).toBeHidden();
  await expect(page.locator('#shell .shop-modes')).toBeVisible();
});

test("somebody else's numbers, and one's own cities, aren't in the first picture", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('changle.clock.cities', '["tokyo","vancouver"]'));
  await open(page, { path: '/tools/clock', file: 'tools/clock' }, { held: never });
  await expect(page.locator('#shell .window-name').first()).toBeHidden();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await open(page, { path: '/tools/currency', file: 'tools/currency' }, { held: never });
  await expect(page.locator('#shell .note-figure').first()).toBeVisible();
});

test("an address without a page of its own hasn't the home page's first picture, not for a blink", async ({ page }) => {
  await page.route(/\/assets\/index-[^/]+\.js$/, () => {});
  // (the page as it is while it comes in: up to the script that takes the picture away)
  const html = readFileSync('dist/index.html', 'utf8').replace(/<script>(?=\s*if \(!\/)[\s\S]*$/, '');
  for (const [path, seen] of [['/member', false], ['/me/toy', false], ['/', true], ['/en', true]] as const) {
    await page.route(url => url.pathname === path, route => route.fulfill({ body: html, contentType: 'text/html' }));
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('#shell .home-head')).toBeVisible({ visible: seen });
  }
});

test('the pages in one language have only its words', () => {
  for (const [file, zh, en] of [['nye', '>今晚玩什么<', '>What to play<'], ['tools/price', '>左边更划算<', '>The left one wins<'], ['split', '>开一个账本<', '>Start a ledger<']]) {
    expect(readFileSync(`dist/zh/${file}.html`, 'utf8'), file).toContain(zh);
    expect(readFileSync(`dist/zh/${file}.html`, 'utf8'), file).not.toContain(en);
    expect(readFileSync(`dist/en/${file}.html`, 'utf8'), file).toContain(en);
    expect(readFileSync(`dist/en/${file}.html`, 'utf8'), file).not.toContain(zh);
    expect(readFileSync(`dist/${file}.html`, 'utf8'), file).toMatch(new RegExp(`${zh}[\\s\\S]*${en}`));
  }
});
