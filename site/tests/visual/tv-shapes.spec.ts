import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ME, table } from './party';

/**
 * The big screen is any shape: an iPad (4:3), a MacBook (16:10), a phone lying on its side. The stage is 16:9 in the lobby and
 * in 打碟, and what covers it has to cover the screen. Steve, 2026-12-25, with an iPad as the TV: 「这个放烟花的界面上下没有完整覆盖屏幕」,
 * the room showing above the fireworks and below them, and 打碟 with a seam there and somebody's hat over the words. Whatever
 * is as big as the stage and has a picture or a colour of its own is looked at here, new ones too (tv/stageOf.ts, --out-y).
 */
const SHAPES = { iPad: [1194, 834], 'an old iPad': [1024, 768], MacBook: [1440, 900], TV: [1280, 720], 'a phone on its side': [844, 390] } as const;

/** What stands on the stage from edge to edge, can be seen, and stops short of the screen's. */
const short = (page: Page) => page.evaluate(() => {
  const stage = document.querySelector('.tv-canvas')!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>('.tv-canvas *')].flatMap(el => {
    const r = el.getBoundingClientRect();
    if (r.width < stage.width * 0.98 || r.height < stage.height * 0.98) return [];
    // (out of sight altogether: 干杯's beer, before anybody has poured any)
    if (r.top >= innerHeight || r.bottom <= 0) return [];
    if (r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5) return [];
    const s = getComputedStyle(el);
    const seen = s.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor) || /^(CANVAS|IMG|VIDEO)$/.test(el.tagName);
    return seen && s.visibility !== 'hidden' ? [el.className] : [];
  });
});

for (const [name, [width, height]] of Object.entries(SHAPES))
  test(`${name}: the fireworks and 打碟 go to every edge`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width, height }, isMobile: false, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' });
    // (打碟 says more on an iPad: it is the speaker, and must not go to sleep. And it opens straight into the party since
    // Dec 25: its record has a button and all its words only while another tab plays, party/dj/alone.ts)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
      const line = new BroadcastChannel('changle-dj-sound');
      line.onmessage = e => { if (e.data === 'who?') line.postMessage('TAB2'); };
    });
    await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
    const { does, says } = await table(page, 'SHPE');
    await page.goto('/tv/SHPE');
    // (the program's own lobby, not the page's first picture of it)
    await expect(page.locator('#shell')).toHaveCount(0);
    await expect(page.locator('.tv-lobby')).toContainText('真心话大冒险');
    expect(await short(page)).toEqual([]);
    does('p1', { a: 'fire', say: 'toast' });
    await expect(page.locator('.fire')).toBeVisible({ timeout: 15_000 });
    expect(await short(page)).toEqual([]);
    const fire = await page.locator('.fire').boundingBox();
    expect(fire!.x).toBeLessThan(0.5);
    expect(fire!.y).toBeLessThan(0.5);
    expect(fire!.x + fire!.width).toBeGreaterThan(width - 0.5);
    expect(fire!.y + fire!.height).toBeGreaterThan(height - 0.5);

    does(ME, { a: 'start', game: 'dj' });
    await expect(page.locator('.tvx-start')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.dj-floor [data-dancer]')).toHaveCount(4);
    expect(await short(page)).toEqual([]);
    // everyone stands at the foot of the screen, and no hat is over the words
    const feet = await page.locator('.dj-floor').boundingBox();
    expect(height - feet!.y - feet!.height).toBeLessThan(24);
    const words = await page.locator('.tvx-idle-side > :last-child').boundingBox();
    const heads = await page.locator('.dj-floor [data-dancer]').evaluateAll(all => Math.min(...all.map(el => el.getBoundingClientRect().top)));
    expect(heads).toBeGreaterThan(words!.y + words!.height);
    // nor does anyone stand behind the two buttons
    const keys = await page.locator('.dj-share-col').boundingBox();
    const last = await page.locator('.dj-floor [data-dancer]').evaluateAll(all => Math.max(...all.map(el => el.getBoundingClientRect().right)));
    if (width / height <= 16 / 9) expect(last).toBeLessThan(keys!.x);
    // and the stage as it opens, a song of the DJ's on
    await page.locator('.tvx-start').click();
    says({ x: 'live', source: 'fake' });
    says({ x: 'req', yt: ['dQw4w9WgXcQ', '晴天', '周杰伦'], auto: true });
    await expect(page.locator('.tvx-join')).toBeVisible({ timeout: 15_000 });
    expect(await short(page)).toEqual([]);
    await page.close();
  });
