import type { Browser, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ME, table } from './party';

/**
 * 闹一闹 (online/loud). Steve, 2026-12-25: 「玩家在可以发弹幕的游戏里面应该能发更多不同的弹幕，特效，也可以自定义文字 … 玩家也可以更改自己的角色的心情 …
 * 还可以放DJ 打碟里面的所有音效。注意在玩游戏有连接电视的情况下，这些音效弹幕都只会出现在电视大屏幕」
 */
async function screen(browser: Browser, baseURL: string | undefined, { tv = false, still = false } = {}) {
  const page = await browser.newPage({ baseURL, viewport: tv ? { width: 1194, height: 834 } : { width: 393, height: 852 }, isMobile: !tv, hasTouch: !tv, locale: 'zh-CN', reducedMotion: still ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
  await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
  return page;
}
/** `game`: 谁是卧底 where the bottle isn't needed: on a TV its glass is drawn by the graphics chip, which a test's machine hasn't got */
const inGame = async (page: Page, CODE: string, at: string, tv: boolean, game: 'truth' | 'undercover' = 'undercover') => {
  const t = await table(page, CODE, { tv });
  await page.goto(at);
  await expect(page.locator('#shell')).toHaveCount(0);
  t.does(ME, { a: 'start', game });
  await expect(page.locator(game === 'truth' ? '.td-table' : '.uc-stage').first()).toBeVisible({ timeout: 20_000 });
  return t;
};

test('no TV: what is thrown comes up on every phone, and the sheet stays up to throw more', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const { does, asked } = await inGame(page, 'CHBR', '/t/CHBR', false, 'truth');
  await page.locator('.react-loud').tap();
  await expect(page.locator('.ld-lines button')).toHaveCount(6);
  await page.locator('.ld-styles button').nth(2).tap();
  await page.locator('.ld-lines button').first().tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'loud', s: 'fire', r: ['up', 0] });
  // (one's own words, once the last line has had its moment)
  await page.waitForTimeout(1200);
  await page.locator('.ld-own input').fill('今晚不醉不归');
  await page.locator('.ld-own .btn').tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'loud', s: 'fire', t: '今晚不醉不归' });
  // over the sheet that is open, where whoever sends a line can see it go
  does('p1', { a: 'loud', s: 'rainbow', t: '我先干为敬' });
  const line = page.locator('.loud-line');
  await expect(line).toContainText('我先干为敬');
  expect(await line.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom < 200; })).toBe(true);
  does('p2', { a: 'loud', v: 'case' });
  await expect(page.locator('.loud-slam')).toContainText('服务员');
  // a mood on somebody, at the bottle too
  does('p1', { a: 'feel', f: 'rage' });
  await expect(page.locator('.td-doll[data-felt="rage"]').first()).toBeAttached();
  await page.locator('.ld-tabs button').nth(3).tap();
  await expect(page.locator('.ld-feels button')).toHaveCount(12);
  await page.locator('.ld-feels button').first().tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'feel', f: 'rage' });
  // a tab doesn't change where anything is
  const top = () => page.locator('.ld-tabs').evaluate(el => Math.round(el.getBoundingClientRect().top));
  const was = await top();
  for (const i of [1, 2, 0]) { await page.locator('.ld-tabs button').nth(i).tap(); expect(await top()).toBe(was); }
  expect(errors).toEqual([]);
  await page.close();
});

test('a TV at the table: the phone shows none of it, and says where it went', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  const { does, asked } = await inGame(page, 'CHBR', '/t/CHBR', true);
  await page.locator('.react-loud').tap();
  await page.locator('.ld-lines button').nth(1).tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'loud', r: ['up', 1] });
  await expect(page.locator('.ld-sent')).toHaveText('上电视了');
  does('p1', { a: 'loud', t: '电视上见' });
  does('p2', { a: 'react', r: 'cheers' });
  await page.waitForTimeout(900);
  await expect(page.locator('.loud')).toHaveCount(0);
  await expect(page.locator('.shout')).toHaveCount(0);
  await page.close();
});

test('…and the TV shows all of it: a line flies, a voice comes up from the edge, a mood too', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL, { tv: true });
  const { does } = await inGame(page, 'CHBR', '/tv/CHBR', true);
  does('p1', { a: 'loud', s: 'wave', t: '电视上见' });
  const line = page.locator('.loud-line');
  await expect(line).toContainText('电视上见');
  const x = () => line.evaluate(el => el.getBoundingClientRect().left);
  // (the program that draws it may still be on its way in: it flies from the moment it is there)
  const from = await x();
  await expect.poll(x, { timeout: 15_000 }).toBeLessThan(from - 30);
  does('p2', { a: 'loud', v: 'case' });
  await expect(page.locator('.shout-word.is-voice')).toContainText('服务员');
  does('p3', { a: 'feel', f: 'love' });
  await expect(page.locator('.shout-word.is-feel')).toContainText('恋爱了');
  await expect(page.locator('.uc-p[data-felt="love"]')).toHaveCount(1);
  await page.close();
});

test('less motion: a line stands still, and goes', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL, { still: true });
  const { does } = await inGame(page, 'CHBR', '/t/CHBR', false);
  does('p1', { a: 'loud', s: 'shake', t: '慢慢来' });
  const line = page.locator('.loud-line');
  await expect(line).toContainText('慢慢来');
  const at = () => line.evaluate(el => Math.round(el.getBoundingClientRect().left));
  const from = await at();
  await page.waitForTimeout(600);
  expect(await at()).toBe(from);
  await expect(line).toHaveCount(0, { timeout: 8000 });
  await page.close();
});
