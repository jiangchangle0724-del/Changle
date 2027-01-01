import type { Page } from '@playwright/test';
import { GAMES } from '../../src/games/registry';
import { TOOLS } from '../../src/tools/ids';
import { expect, players, test } from './fixtures';

/**
 * What is pinned to the screen stays where it is, on every page of the site, on an iPhone that goes on thinking its
 * keyboard is up (src/lib/unstick.ts). Steve, 2026-12-25, with the front page's bar in the middle of the games: 「我从单人版
 * 真心话大冒险回来又出现这个情况彻查不许再有类似低级的错误发生」. 打碟's player had floated on the 22nd and 两清's buttons twice
 * that day, and each time that one page had been put right. So here it is every page, and a new game or tool is in the list
 * by itself.
 *
 * No browser here has a keyboard to leave behind, so the screen is made up as Safari then has it: a keyboard short, hanging
 * at the foot of the one things are pinned to when the window has been scrolled down, and at its top when it has been
 * scrolled up. `off` is how far too high that shows whatever is pinned, looked at in every frame. (A real iPhone's finger and
 * keyboard: scripts/ios_touch/pinned.mjs.)
 */
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1';
/** the keyboard Safari goes on seeing, in Steve's second picture of 两清 */
const KEYS = 329;
test.use({ userAgent: IPHONE, viewport: { width: 393, height: 852 } });

type Glass = { off: number; worst: number; keys: number; window: () => number };
/** An iPhone, the site opened from its home screen (`app`) or in Safari, with `keys` px of a keyboard that isn't there. */
async function phone(page: Page, { app = true, keys = KEYS } = {}) {
  await page.addInitScript(({ app, keys, roster }) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
    if (app) Object.defineProperty(navigator, 'standalone', { value: true });
    // (the window's own word for how far down it is, whatever stands in for it later)
    const own = Object.getOwnPropertyDescriptor(window, 'scrollY')!.get!;
    const glass = { off: 0, worst: 0, keys, window: () => own.call(window) as number };
    Object.assign(window, { glass });
    const v = Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, scale: 1 });
    Object.defineProperty(v, 'width', { get: () => innerWidth });
    Object.defineProperty(v, 'height', { get: () => innerHeight - glass.keys });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: v });
    let was = 0;
    let still = 0;
    const look = () => {
      const y = glass.window();
      if (y !== was) {
        glass.off = Math.max(0, Math.min(glass.keys, glass.off + y - was));
        glass.worst = Math.max(glass.worst, glass.off);
        was = y;
        // (while a finger scrolls Safari says nothing of it: only once the page is still)
        clearTimeout(still);
        still = window.setTimeout(() => {
          Object.assign(v, { offsetTop: glass.off, pageTop: y });
          v.dispatchEvent(new Event('scroll'));
        }, 60);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, { app, keys, roster: players });
}
const boxed = /(^| )is-boxed( |$)/;
const glass = (page: Page) => page.evaluate(() => {
  const { off, worst, window: at } = (window as unknown as { glass: Glass }).glass;
  return { off, worst, window: at() };
});
/** A finger pulls the page by about so much, down (more of it is seen) or, below nothing, up. */
async function pull(page: Page, by: number) {
  const cdp = await page.context().newCDPSession(page);
  // (the browser's own scrolling, touch by touch: its ready-made gesture moves nothing without a screen)
  for (let left = Math.abs(by); left > 0; left -= 450) {
    const far = Math.min(450, left) + 15;
    const y = (k: number) => Math.round(by > 0 ? 640 - far * k : 640 - far * (1 - k));
    const touch = (type: string, k = 0) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x: 386, y: y(k) }] });
    await touch('touchStart');
    for (let k = 1; k <= 5; k++) await touch('touchMove', k / 5);
    await touch('touchEnd');
  }
  await page.waitForTimeout(80);
  await cdp.detach();
}
const at = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
/** Pulled, it goes on for a while by itself: till it has stopped. */
const still = (page: Page) => page.waitForFunction(() => {
  const w = window as unknown as { was?: number[] };
  w.was = [...(w.was ?? []).slice(-9), window.scrollY];
  return w.was.length === 10 && w.was.every(y => y === window.scrollY);
});
/** The front page, all of it: its games under the first screen come a moment after it. */
const whole = (page: Page) => expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollHeight), { timeout: 15_000 }).toBeGreaterThan(2000);

const PAGES = [
  '/', '/tools', '/wish', '/me', '/me/friends', '/me/toy', '/member', '/privacy', '/terms', '/signin', '/split', '/nye', '/cny', '/tools/finance', '/games/family', '/g/truth-or-dare', '/tv',
  // (a table: the host's phone, a guest's, somebody at its door)
  '/t/HHHH', '/t/GGGG', '/t/DDDD',
  ...Object.keys(TOOLS).map(id => `/tools/${id}`),
  // (到此一游 and 藏在人群里 play on pages of their own, other Workers')
  ...GAMES.filter(g => g.ready && !g.stage && !g.speaker && g.id !== 'trip' && g.id !== 'hide').map(g => `/g/${g.slug}/play`),
];
for (const path of PAGES)
  test(`${path}: nothing that is pinned moves under a finger`, async ({ page }) => {
    // (a page with a 3D picture on it draws a frame for every touch, without a graphics card)
    test.slow();
    await phone(page);
    await page.route('**/api/{member,sf/stats}', route => route.fulfill({ json: {} }));
    await page.goto(path);
    await expect(page.locator('#shell')).toHaveCount(0);
    // (the watcher comes after the page itself is painted, and behind its own files. Three pages in a row have a figure in 3D on them: when
    // all three start at once, on a machine without a graphics card, that takes one of them more than a quarter of a minute)
    await expect(page.locator('html')).toHaveClass(boxed, { timeout: 45_000 });
    await expect(page.locator('.game-loading')).toHaveCount(0);
    for (const by of [420, 420, -300]) await pull(page, by);
    expect(await glass(page)).toEqual({ off: 0, worst: 0, window: 0 });
    // and the end of the page can still be reached
    const left = await page.evaluate(() => {
      window.scrollTo(0, 1e6);
      return document.body.scrollHeight - document.body.clientHeight - document.body.scrollTop;
    });
    expect(left).toBeLessThan(1);
  });

test('the front page, a finger all over it: the bar at its foot stays at its foot, the way the picture was', async ({ page }) => {
  test.slow();
  await phone(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(boxed);
  await whole(page);
  const foot = () => page.locator('.dock').evaluate(el => Math.round(innerHeight - el.getBoundingClientRect().bottom + (window as unknown as { glass: Glass }).glass.off));
  const rests = await foot();
  // (a busy machine lets a finger slip: that it did pull the page is what counts, not how far)
  let far = 0;
  for (const by of [300, 500, 700, -200, 400, -900]) {
    await pull(page, by);
    far = Math.max(far, await at(page));
    expect(await foot()).toBe(rests);
  }
  expect(await glass(page)).toEqual({ off: 0, worst: 0, window: 0 });
  expect(far).toBeGreaterThan(300);
  // the way back from 真心话大冒险 on one phone, the way Steve came: by its 大厅, and by the phone's own back
  for (const back of ['hall', 'phone'] as const) {
    await still(page);
    await page.locator('.ui-tile').filter({ hasText: '真心话大冒险' }).first().tap();
    await page.locator('.sheet .way.is-one').tap();
    await page.locator('.start-go').tap();
    await expect(page).toHaveURL(/\/play$/);
    await expect(page.locator('.ui-hall').first()).toBeVisible();
    if (back === 'hall') await page.locator('.ui-hall').first().tap();
    else await page.goBack();
    await expect(page.locator('.dock')).toBeVisible();
    await pull(page, 600);
    expect(await foot()).toBe(rests);
    expect(await glass(page)).toEqual({ off: 0, worst: 0, window: 0 });
  }
});

test('back on a page, it is where it was left, as it is where the window scrolls', async ({ page }) => {
  await phone(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(boxed);
  await whole(page);
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.evaluate(() => {
    history.pushState({ inSite: true }, '', '/privacy');
    dispatchEvent(new Event('changle:navigate'));
  });
  await expect(page.locator('.dock')).toHaveCount(0);
  expect(await at(page)).toBe(0);
  await page.goBack();
  await expect(page.locator('.dock')).toBeVisible();
  await expect.poll(() => at(page)).toBe(700);
  // and opened afresh, too
  await page.reload();
  await expect(page.locator('html')).toHaveClass(boxed);
  await expect.poll(() => at(page)).toBe(700);
});

test('in Safari itself: in its box a moment after it is found stuck, and so is every page after that', async ({ page }) => {
  await phone(page, { app: false, keys: 0 });
  await page.goto('/');
  await whole(page);
  await page.waitForTimeout(1500);
  // nothing wrong: it scrolls as pages do
  await expect(page.locator('html')).not.toHaveClass(boxed);
  await pull(page, 500);
  await still(page);
  const down = await at(page);
  expect(down).toBeGreaterThan(200);
  expect((await glass(page)).window).toBeCloseTo(down, 0);
  // a keyboard comes and goes, and Safari keeps it
  await page.evaluate(() => {
    const { glass, visualViewport: v } = window as unknown as { glass: Glass; visualViewport: EventTarget };
    glass.keys = 329;
    v.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('html')).toHaveClass(boxed);
  // (nobody sees it happen: the page is where it was)
  expect(Math.abs((await at(page)) - down)).toBeLessThan(2);
  await page.evaluate(() => ((window as unknown as { glass: Glass }).glass.worst = 0));
  await pull(page, 400);
  expect(await glass(page)).toMatchObject({ worst: 0, window: 0 });
  await page.goto('/tools');
  await expect(page.locator('html')).toHaveClass(boxed, { timeout: 3000 });
});

// (html.has-sheet in 跟一单 and 约时间, .under-sheet in 随便; this site's own sheets write it on <body> itself, ui/scrollLock.ts)
test('a page that holds itself still under a sheet is held still in its box too, and is where it was after', async ({ page }) => {
  await phone(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(boxed);
  await whole(page);
  await page.addStyleTag({ content: 'html.has-sheet, html.has-sheet body { overflow: hidden }' });
  await page.evaluate(() => window.scrollTo(0, 600));
  await still(page);
  await page.evaluate(() => document.documentElement.classList.add('has-sheet'));
  for (const by of [400, -200]) await pull(page, by);
  expect(await at(page)).toBe(600);
  await page.evaluate(() => document.documentElement.classList.remove('has-sheet'));
  await pull(page, 400);
  await still(page);
  expect(await at(page)).toBeGreaterThan(650);
});

test('a page that gets shorter while it was scrolled down is at its very top, not a pixel under it', async ({ page }) => {
  await phone(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(boxed);
  await whole(page);
  await page.evaluate(() => window.scrollTo(0, 900));
  await still(page);
  await page.addStyleTag({ content: '.short #root { height: 300px; min-height: 0; overflow: hidden }' });
  const down = () => page.evaluate(() => [document.body.scrollTop, window.scrollY]);
  await page.evaluate(() => document.documentElement.classList.add('short'));
  expect(await down()).toEqual([0, 0]);
  // (and there it has its pixel again, for a finger to pull at)
  await expect.poll(() => page.evaluate(() => document.body.scrollHeight - document.body.clientHeight)).toBe(1);
});

test('a sheet stands on the foot of the screen, and on the keyboard while somebody types, wherever the page is', async ({ page }) => {
  await phone(page, { keys: 0 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(boxed);
  await page.evaluate(() => window.scrollTo(0, 260));
  await page.locator('.dock-join').evaluate((el: HTMLElement) => el.click());
  const foot = () => page.locator('.sheet').evaluate(el => Math.round(el.getBoundingClientRect().bottom));
  await expect.poll(foot).toBe(852);
  await page.locator('.sheet input').first().focus();
  await page.evaluate(() => {
    const { glass, visualViewport: v } = window as unknown as { glass: Glass; visualViewport: EventTarget };
    glass.keys = 329;
    v.dispatchEvent(new Event('resize'));
  });
  await expect.poll(foot).toBe(852 - KEYS);
  // the keyboard goes, and Safari doesn't notice: the sheet does
  await page.locator('.sheet input').first().evaluate((el: HTMLElement) => el.blur());
  await expect.poll(foot).toBe(852);
});
