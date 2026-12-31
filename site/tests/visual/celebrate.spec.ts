import type { Browser, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ME, table } from './party';

/**
 * 庆祝: a place for each, and what people throw there. Steve, 2026-12-25: 「生日快乐，干杯，圣诞快乐，恭喜，欢迎你应该里面背景，特效，
 * 背景音乐等等都不一样，玩家不止可以放烟花，还可以扔彩带，啤酒，香槟」, and with a TV at the table it all happens on the TV.
 */
/** A phone of its own, or a TV: their clocks run (the tests' own page has its stopped, and nobody would ever count to one). */
async function screen(browser: Browser, baseURL: string | undefined, tv = false) {
  const page = await browser.newPage({ baseURL, viewport: tv ? { width: 1194, height: 834 } : { width: 393, height: 852 }, isMobile: !tv, hasTouch: !tv, locale: 'zh-CN', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
  return page;
}
const begun = (page: Page, place: string) => expect(page.locator(`.fire[data-place="${place}"][data-step="on"]`)).toBeVisible({ timeout: 20_000 });

test('干杯 on the TV: the beer comes up with every mug, over the top, and drains', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL, true);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const { does } = await table(page, 'CHBR');
  await page.goto('/tv/CHBR');
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('.tv-lobby')).toContainText('真心话大冒险');
  does('p1', { a: 'fire', say: 'toast' });
  await begun(page, 'toast');
  await expect.poll(() => page.locator('.fire-place img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(1000);
  const level = () => page.locator('.fire').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--level')));
  const before = await level();
  for (let i = 0; i < 6; i++) does(['p1', 'p2', 'p3'][i % 3], { a: 'spark', x: 0.2 + i * 0.1, y: 0.3, w: 'beer' });
  await expect.poll(level).toBeGreaterThan(before + 0.1);
  for (let i = 0; i < 30; i++) does(['p1', 'p2', 'p3'][i % 3], { a: 'spark', x: 0.2 + (i % 6) * 0.1, y: 0.3, w: 'beer' });
  await expect(page.locator('.fire-brim')).toHaveText('干了！', { timeout: 10_000 });
  await expect.poll(level, { timeout: 10_000 }).toBeLessThan(0.5);
  for (const w of ['streamer', 'champagne', 'cake', 'balloon', 'rose', 'snow', 'coin', 'gift'] as const) does('p2', { a: 'spark', x: 0.4, y: 0.4, w });
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
  await page.close();
});

test('a phone at a table without a TV: ten things in the tray, and what is taken is what flies', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  const { does, asked } = await table(page, 'CHBR');
  await page.goto('/t/CHBR');
  await expect(page.locator('.pick-name')).toHaveText('真心话大冒险');
  does('p1', { a: 'fire', say: 'birthday', pid: ME });
  await begun(page, 'birthday');
  await expect(page.locator('.fire')).not.toHaveAttribute('data-far');
  const tray = page.locator('.fire-tray button');
  await expect(tray).toHaveCount(10);
  await tray.filter({ hasText: '蛋糕' }).tap();
  await expect(tray.filter({ hasText: '蛋糕' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'spark', w: 'cake' });
  await page.waitForTimeout(200);
  await page.locator('.fire-tap').tap({ position: { x: 196, y: 300 } });
  await expect.poll(() => asked.filter(a => a.a === 'spark').length).toBe(2);
  expect(asked.at(-1)).toMatchObject({ a: 'spark', w: 'cake' });
  await page.close();
});

test('with a TV at the table the phone is quiet, and throws up to it', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  const { does, asked } = await table(page, 'CHBR', { tv: true });
  await page.goto('/t/CHBR');
  await expect(page.locator('.pick-name')).toHaveText('真心话大冒险');
  does('p1', { a: 'fire', say: 'toast' });
  await begun(page, 'toast');
  await expect(page.locator('.fire')).toHaveAttribute('data-far', 'true');
  await expect(page.locator('.fire-hint')).toHaveText('点一下，扔到电视上');
  await expect(page.locator('.fire-beer')).toHaveCount(0);
  await page.locator('.fire-tray button').filter({ hasText: '啤酒' }).tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'spark', w: 'beer' });
  await page.close();
});
