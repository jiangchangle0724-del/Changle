import { readdirSync } from 'node:fs';
import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * A shared game's page (/g/<slug>) has its card in it, there before any script has run (scripts/cards.ts). It has to be
 * the card the app draws a moment later, word for word and in the same place, or it jumps when the app takes over: each is
 * looked at with the site's script held back, and again once the app is up.
 */
const games = readdirSync('dist/g').filter(file => file.endsWith('.html')).map(file => file.slice(0, -5));
const SCRIPT = /\/assets\/index-[^/]+\.js$/;

async function open(browser: Browser, slug: string, o: { width?: number; height?: number; lang?: string; mobile?: boolean; saved?: object; hold?: (go: () => void) => void } = {}) {
  const mobile = o.mobile ?? true;
  const context = await browser.newContext({ viewport: { width: o.width ?? 390, height: o.height ?? 664 }, isMobile: mobile, hasTouch: mobile, locale: o.lang === 'en' ? 'en-CA' : 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
  const page = await context.newPage();
  if (o.saved) await page.addInitScript(saved => localStorage.setItem('lazysusan.settings.v1', JSON.stringify(saved)), o.saved);
  await page.route(url => url.pathname === `/g/${slug}`, route => route.fulfill({ path: `dist/g/${slug}.html`, contentType: 'text/html' }));
  await page.route(/rooms\.changle\.ca/, route => route.abort());
  // (held back, not failed: index.html opens a page again when a file of its own fails)
  if (o.hold) await page.route(SCRIPT, route => o.hold!(() => void route.continue()));
  await page.goto(`/g/${slug}`, { waitUntil: 'commit' });
  return page;
}
/** What the card says, and where each part of it is. */
const look = (page: Page) => page.evaluate(() => {
  const card = [...document.querySelectorAll<HTMLElement>('.sheet')].find(sheet => sheet.getClientRects().length)!;
  const at = (el: Element) => { const box = el.getBoundingClientRect(); return [box.left, box.top, box.width, box.height].map(Math.round).join(); };
  const parts = card.querySelectorAll('.game-card-art, .game-card-names > *, .game-card-facts > *, .sheet-close, .rs-stage, .rs-photo, .rs-say, .rs-step, .way, .way img, .way strong, .way small, .mode-btn, .mode-btn strong, .mode-btn small');
  return { words: card.innerText.replace(/\s+/g, ' '), places: [at(card), ...[...parts].map(part => `${part.classList[0] ?? part.tagName} ${at(part)}`)], wide: document.documentElement.scrollWidth > innerWidth };
});
const settled = async (page: Page) => {
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('.sheet .game-card-modes')).toBeVisible();
};

for (const size of [{ lang: 'zh', width: 390, height: 664 }, { lang: 'en', width: 320, height: 568 }])
  test(`all ${games.length} cards are the app's (${size.lang}, ${size.width} wide)`, async ({ browser }) => {
    test.setTimeout(120_000);
    for (const slug of games) {
      const first = await open(browser, slug, { ...size, hold: () => {} });
      await expect(first.locator('.game-card-modes >> visible=true')).toHaveCount(1);
      const app = await open(browser, slug, size);
      await settled(app);
      for (const page of [first, app]) await page.evaluate(() => document.fonts.ready);
      const [a, b] = [await look(first), await look(app)];
      expect(a, slug).toEqual(b);
      expect(a.wide, `${slug}: no wider than the screen`).toBe(false);
      await first.context().close();
      await app.context().close();
    }
  });

test('a tap before the app is up goes on to the start as soon as it is', async ({ browser }) => {
  let go = () => {};
  const page = await open(browser, 'undercover', { hold: release => { go = release; } });
  await page.locator('.way.is-one >> visible=true').tap();
  await expect(page.locator('.way.is-one.is-wanted')).toHaveCount(1);
  await expect(page).toHaveURL(/\/g\/undercover$/);
  go();
  await expect(page.locator('.start-game[aria-checked="true"]')).toContainText('谁是卧底');
  await page.locator('.start-go').tap();
  await expect(page).toHaveURL(/\/g\/undercover\/play$/);
  await page.context().close();
});

test('back, pressed again before the app is up, leaves no card over the front page', async ({ browser }) => {
  let go = () => {};
  const page = await open(browser, 'undercover', { hold: release => { go = release; } });
  await expect(page.locator('.game-card-modes >> visible=true')).toHaveCount(1);
  // (as the phone does it when both addresses were one page before: this page stays, at the other address)
  await page.evaluate(() => history.replaceState(null, '', '/'));
  go();
  await expect(page.locator('.pick-name')).toBeVisible();
  await expect(page.locator('#shell, .sheet')).toHaveCount(0);
  await page.locator('.dock button').first().tap();
  await page.context().close();
});

test('closed, the card leaves its own game in front of the table', async ({ browser }) => {
  const page = await open(browser, 'kings-game');
  await settled(page);
  await page.locator('.sheet-close').tap();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  await expect(page.locator('.pick-name')).toHaveText('国王游戏');
  await page.context().close();
});

for (const [who, o, says] of [
  ['somebody with a penalty of their own', { saved: { lang: 'en', players: [], customPenalty: '10 push-ups' } }, 'Share one phone'],
  ['a computer', { mobile: false, width: 1280, height: 800 }, '这块屏幕当大屏'],
] as const)
  test(`${who} has another card: what is on it comes with the app`, async ({ browser }) => {
    let go = () => {};
    const page = await open(browser, 'undercover', { ...o, hold: release => { go = release; } });
    await expect(page.locator('.game-card-names >> visible=true')).toHaveCount(1);
    await expect(page.locator('.game-card-loading >> visible=true')).toHaveCount(1);
    await expect(page.locator('.game-card-modes >> visible=true')).toHaveCount(0);
    go();
    await settled(page);
    await expect(page.locator('.sheet')).toContainText(says);
    await page.context().close();
  });
