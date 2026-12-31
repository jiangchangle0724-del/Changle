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

/** Every clip this page starts (打碟's sounds and the voices are files; what the site makes itself isn't): [how long it is in seconds] */
const clips = (page: Page) => page.addInitScript(() => {
  const all: number[] = ((window as unknown as { clips: number[] }).clips = []);
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a: Parameters<typeof start>) {
    // (the noise the site cuts its own sounds from is two seconds long)
    if (this.buffer && this.buffer.duration > 0.25 && Math.abs(this.buffer.duration - 2) > 0.001 && !this.loop) all.push(+this.buffer.duration.toFixed(2));
    return start.apply(this, a);
  };
});
const played = (page: Page) => page.evaluate(() => (window as unknown as { clips: number[] }).clips.length);

/** Steve, 2026-12-26: 「里面放不了任何音效」: a TV nobody had clicked kept them, and made no sound; and 「联机大屏模式下，只应该大屏有声音」 */
test('a TV that nothing can be heard from: the phones are silent all the same, and the sheet says to go and tap it', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  await clips(page);
  const { does, asked, heard } = await inGame(page, 'CHBR', '/t/CHBR', true);
  await page.locator('.react-loud').tap();
  await page.locator('.ld-tabs button').nth(2).tap();
  const line = page.locator('.ld-heard');
  await expect(line).toContainText('声音从电视出来');
  does('p1', { a: 'sound', i: 0 });
  await page.waitForTimeout(1500);
  expect(await played(page)).toBe(0);
  heard(false);
  await expect(line).toContainText('去点一下它');
  does('p2', { a: 'sound', i: 1 });
  does('p3', { a: 'loud', v: 'case' });
  await page.waitForTimeout(2500);
  expect(await played(page)).toBe(0);
  // (what there is to see is up there all the same, and this phone says no 上电视了 of what isn't)
  await expect(page.locator('.loud')).toHaveCount(0);
  await page.locator('.ld-sounds button').first().tap();
  await expect.poll(() => asked.at(-1)).toMatchObject({ a: 'sound' });
  await page.waitForTimeout(300);
  await expect(page.locator('.ld-sent')).toHaveText('');
  heard(true);
  await expect(line).toContainText('声音从电视出来');
  does('p1', { a: 'sound', i: 2 });
  await page.waitForTimeout(1500);
  expect(await played(page)).toBe(0);
  await page.close();
});

test('no sound: this phone\'s is off and one tap turns it on; 没声音？ makes it anew, and what is pressed after that is heard', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await clips(page);
  await page.addInitScript(() => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: false, music: false, players: [] })));
  const { does } = await inGame(page, 'CHBR', '/t/CHBR', false);
  await page.locator('.react-loud').tap();
  await page.locator('.ld-tabs button').nth(2).tap();
  const line = page.locator('.ld-heard');
  await expect(line).toContainText('这台手机的声音关着');
  does('p1', { a: 'sound', i: 0 });
  await page.waitForTimeout(1500);
  expect(await played(page)).toBe(0);
  await line.locator('button').tap();
  await expect(line).toContainText('每部手机都会响');
  does('p2', { a: 'sound', i: 1 });
  await expect.poll(() => played(page), { timeout: 15_000 }).toBe(1);
  await line.locator('button').tap();
  await expect(line).toContainText('声音重开了');
  await page.waitForTimeout(400);
  does('p3', { a: 'sound', i: 2 });
  await expect.poll(() => played(page), { timeout: 15_000 }).toBe(2);
  // it stays at the foot of the sheet, whole, while the list goes by under it
  // (from its top: to press the line, the test may have moved the list to its end, where the line has a place of its own)
  await page.locator('.sheet-body').evaluate(el => el.scrollTo(0, 0));
  const at = () => line.evaluate(el => { const r = el.getBoundingClientRect(); return [Math.round(innerHeight - r.bottom), Math.round(r.right - innerWidth)]; });
  await expect.poll(at).toEqual([0, 0]);
  await page.locator('.sheet-body').evaluate(el => el.scrollTo(0, 200));
  await expect.poll(at).toEqual([0, 0]);
  expect(errors).toEqual([]);
  await page.close();
});

test('a TV says whether anything can be heard from it: with its sound off, and on again', async ({ browser, baseURL }) => {
  test.slow();
  const page = await screen(browser, baseURL, { tv: true });
  const { mutes } = await inGame(page, 'CHBR', '/tv/CHBR', true);
  await page.mouse.click(600, 300);
  await expect.poll(() => mutes.at(-1), { timeout: 10_000 }).toBe(false);
  await page.keyboard.press('m');
  await expect.poll(() => mutes.at(-1), { timeout: 10_000 }).toBe(true);
  await page.keyboard.press('m');
  await expect.poll(() => mutes.at(-1), { timeout: 10_000 }).toBe(false);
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
