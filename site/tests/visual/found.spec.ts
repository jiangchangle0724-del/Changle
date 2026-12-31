import { existsSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * The pages in one language (changle.ca/en/…, changle.ca/zh/…), as somebody comes to them from a search engine: whatever
 * their phone's language is, and with a guide under the card, on the home page and on a collection (scripts/guide.ts),
 * which is in the page before the app is and has to be there after it as well.
 */
async function open(browser: Browser, path: string, o: { locale?: string; saved?: object; hold?: (go: () => void) => void } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: o.locale ?? 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
  const page = await context.newPage();
  if (o.saved) await page.addInitScript(saved => localStorage.getItem('lazysusan.settings.v1') || localStorage.setItem('lazysusan.settings.v1', JSON.stringify(saved)), o.saved);
  // (Cloudflare Pages has the page at its address without .html; the preview server doesn't)
  await page.route(url => url.origin === 'http://127.0.0.1:4173' && existsSync(`dist${url.pathname}.html`), route => route.fulfill({ path: `dist${new URL(route.request().url()).pathname}.html`, contentType: 'text/html' }));
  await page.route(/rooms\.changle\.ca/, route => route.abort());
  if (o.hold) await page.route(/\/assets\/index-[^/]+\.js$/, route => o.hold!(() => void route.continue()));
  await page.goto(path, { waitUntil: 'commit' });
  return page;
}
const lang = (page: Page) => page.evaluate(() => document.documentElement.lang);
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lazysusan.settings.v1') ?? '{}').lang);
const up = (page: Page) => expect(page.locator('#shell')).toHaveCount(0);

test('a card in English on a Chinese phone, with its guide, before the app and after it', async ({ browser }) => {
  let go = () => {};
  const page = await open(browser, '/en/g/undercover', { hold: release => { go = release; } });
  await expect(page).toHaveTitle('Undercover: the imposter word game on one phone · Lazy Susan');
  const guide = page.locator('#guide');
  await expect(guide).toBeVisible();
  await expect(page.locator('.game-card-names >> visible=true')).toContainText('Undercover');
  const question = guide.locator('summary', { hasText: 'imposter game' });
  await question.tap();
  const down = () => page.locator('.sheet-body >> visible=true').evaluate(body => body.scrollTop);
  const before = await down();
  expect(before, 'the question was further down').toBeGreaterThan(100);
  go();
  await up(page);
  // the same guide, where it was, with the question still open
  await expect(page.locator('.sheet #guide')).toHaveCount(1);
  await expect(guide.locator('details[open]')).toHaveCount(1);
  expect(await down()).toBe(before);
  expect(await lang(page)).toBe('en');
  await expect(page).toHaveURL(/\/en\/g\/undercover$/);
  await expect(page).toHaveTitle('Undercover: the imposter word game on one phone · Lazy Susan');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).include('#guide').analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  await page.context().close();
});

test('its language is the address\'s for this visit, and nobody\'s own is changed by it', async ({ browser }) => {
  const page = await open(browser, '/zh/g/kings-game', { locale: 'en-CA', saved: { lang: 'en', sound: false, players: [] } });
  await up(page);
  expect(await lang(page)).toBe('zh-CN');
  await expect(page.locator('.sheet .way.is-one')).toContainText('多人用一部手机玩');
  // closed, it is the site as ever: still in Chinese for now, and English again next time
  await page.locator('.sheet-close').tap();
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  expect([await lang(page), await kept(page)]).toEqual(['zh-CN', 'en']);
  // somebody new reads on in the language they searched in
  const fresh = await open(browser, '/zh/g/kings-game', { locale: 'en-CA' });
  await up(fresh);
  await expect.poll(() => kept(fresh)).toBe('zh');
  await page.context().close();
  await fresh.context().close();
});

test('the home page in English: every game in words at its end, and one tap back to Chinese', async ({ browser }) => {
  const page = await open(browser, '/en');
  await up(page);
  await expect(page).toHaveTitle(/^Free party games/);
  const guide = page.locator('.library #guide');
  await expect(guide).toBeVisible();
  await expect(guide.locator('a[href^="/en/g/"]')).toHaveCount(28);
  // the bar at the bottom takes the tools on top of the games, as on the home page itself
  await page.locator('.dock-item', { hasText: 'Tools' }).tap();
  await expect(page).toHaveURL(/\/tools$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator('#all-games')).toBeAttached();
  await page.getByRole('button', { name: /中/ }).first().tap();
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  expect([await lang(page), await kept(page)]).toEqual(['zh-CN', 'zh']);
  await expect(page.locator('#guide')).toBeHidden();
  await page.context().close();
});

test('from one guide to the next game\'s, each a page of its own', async ({ browser }) => {
  const page = await open(browser, '/en/g/truth-or-dare');
  await up(page);
  await page.locator('.guide-like a').first().tap();
  await expect(page).toHaveURL(/\/en\/g\/never-have-i-ever$/);
  await up(page);
  await expect(page.locator('#guide[data-of="prompts"]')).toBeVisible();
  // a game started from there is at its usual address
  await page.locator('.sheet .way.is-one').tap();
  await page.locator('.start-go').tap();
  await expect(page).toHaveURL(/\/g\/never-have-i-ever\/play$/);
  expect(new URL(page.url()).pathname).toBe('/g/never-have-i-ever/play');
  expect(await lang(page)).toBe('en');
  await page.context().close();
});

test('a collection says how each of its games goes', async ({ browser }) => {
  const page = await open(browser, '/zh/games/family', { locale: 'en-CA' });
  await expect(page.locator('.collection #guide')).toBeVisible();
  await expect(page.locator('#guide .guide-each > li').first()).toBeVisible();
  expect(await lang(page)).toBe('zh-CN');
  await expect(page).toHaveTitle(/^全家一起玩的游戏/);
  await page.context().close();
});

test('the three tools answer what people ask, in daylight', async ({ browser }) => {
  for (const id of ['clock', 'currency', 'price']) {
    const page = await open(browser, `/en/tools/${id}`);
    const guide = page.locator('#guide');
    await expect(guide).toBeVisible();
    // it comes with the tool, and lies under it: before that it stood on the first screen for a moment, and then was gone from under the finger
    expect(await guide.evaluate(el => el.getBoundingClientRect().top + scrollY), id).toBeGreaterThan(700);
    await guide.locator('summary').first().tap();
    await expect(guide.locator('details[open] p')).toBeVisible();
    // dark words on a bright page, and nothing against its edge
    const [light, left] = await guide.evaluate(el => [getComputedStyle(el).color, el.querySelector('h2')!.getBoundingClientRect().left] as const);
    expect(light, id).toBe('rgb(14, 12, 34)');
    expect(left, id).toBeGreaterThanOrEqual(12);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), id).toBeLessThanOrEqual(0);
    await page.context().close();
  }
});
