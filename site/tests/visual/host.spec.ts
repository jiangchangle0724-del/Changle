import type { Browser, Page } from '@playwright/test';
import type { Action } from '../../src/shared/protocol';
import { expect, test } from './fixtures';
import { ME, table } from './party';

/**
 * Whose table it is, and the host's say over the noise at it. Steve, 2027-01-01: 「我这个号有绝对的权限，如果我不是房主后，我可以抢回来。
 * 并且in general 房主也可以去禁言某个玩家比如不让他发弹幕音效之类的。房主也可以完全禁止音效。」 (The rules themselves: tests/host.test.ts.)
 */
async function phone(browser: Browser, baseURL: string | undefined) {
  const page = await browser.newPage({ baseURL, viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(15_000);
  await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
  return page;
}
type Table = Awaited<ReturnType<typeof table>>;
const sitDown = async (page: Page, t: Table) => {
  await page.goto('/t/CHBR');
  await expect(page.locator('.lobby .rt-seat').first()).toBeVisible({ timeout: 20_000 });
  return t;
};
/** what this phone asked for last, done at the table too */
const asks = async (t: Table, want: Action) => {
  await expect.poll(() => t.asked.at(-1)).toEqual(want);
  t.does(ME, want);
};

test('the host keeps one person quiet, and turns the sounds off for everybody', async ({ browser, baseURL }) => {
  const page = await phone(browser, baseURL);
  const t = await sitDown(page, await table(page, 'CHBR'));
  await page.locator('.table-btn').tap();
  const ann = page.locator('.ts-person').nth(2);
  await expect(ann).toContainText('Ann');
  await ann.tap();
  const card = page.locator('.who-card');
  await card.getByRole('button', { name: '禁言' }).tap();
  await asks(t, { a: 'quiet', pid: 'p2', on: true });
  // on the card at once, and on them: tape over the mouth
  await expect(card.getByRole('button', { name: '解除禁言' })).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('.guest img[src*="/hush."]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ann).toContainText('禁言中');
  const sounds = page.locator('.ts-lets button').nth(1);
  await expect(sounds).toHaveAttribute('aria-pressed', 'true');
  await sounds.tap();
  await asks(t, { a: 'hush', what: 'sound', on: true });
  await expect(sounds).toHaveText('音效关了');
  await expect(page.locator('.ts-lets button').first()).toHaveAttribute('aria-pressed', 'true');
  // somebody else's table now: none of it is this phone's to say
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  await expect(page.locator('.ts-lets')).toHaveCount(0);
  await ann.tap();
  await expect(card.getByRole('button', { name: '拍一拍' })).toBeVisible();
  await expect(card.getByRole('button', { name: /禁言|主人|请出去/ })).toHaveCount(0);
  await expect(card.getByRole('button', { name: '投票请走' })).toBeVisible();
  // the site owner: nobody is offered a way to send him off
  t.boss('p2');
  await expect(card).toContainText('TA 是站长');
  await expect(card.getByRole('button', { name: '投票请走' })).toHaveCount(0);
  await page.close();
});

test('a phone kept quiet: a tap says why, and nothing leaves it', async ({ browser, baseURL }) => {
  test.slow();
  const page = await phone(browser, baseURL);
  const t = await table(page, 'CHBR');
  await sitDown(page, t);
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  t.does('p1', { a: 'start', game: 'undercover' });
  await expect(page.locator('.uc-stage').first()).toBeVisible({ timeout: 20_000 });
  const why = page.locator('.toast-net', { hasText: '主人让你先安静一下' });
  await page.locator('.react-cheers').tap();
  await expect.poll(() => t.asked.at(-1)).toEqual({ a: 'react', r: 'cheers' });
  t.does('p1', { a: 'quiet', pid: ME, on: true });
  await expect(why).toBeVisible();
  await expect(page.locator('.uc-p[data-id="visual-phone"] img[src*="/hush."]')).toBeAttached();
  await expect(why).toHaveCount(0, { timeout: 8000 });
  const n = t.asked.length;
  await page.locator('.react-cheers').tap({ force: true });
  await expect(why).toBeVisible();
  await page.locator('.react-loud').tap();
  await expect(page.locator('.ld-off')).toHaveText('主人让你先安静一下，游戏照样玩');
  await page.locator('.ld-lines button').first().tap({ force: true });
  await page.locator('.ld-tabs button').nth(2).tap();
  await page.locator('.ld-sounds button').first().tap({ force: true });
  expect(t.asked.length).toBe(n);
  // (the sounds off for everybody says something else, and lines still go)
  t.does('p1', { a: 'quiet', pid: ME, on: false });
  await expect(page.locator('.ld-off')).toHaveCount(0);
  t.does('p1', { a: 'hush', what: 'sound', on: true });
  await expect(page.locator('.ld-off')).toHaveText('主人先关掉了音效和搞怪配音');
  await page.locator('.ld-tabs button').first().tap();
  await expect(page.locator('.ld-off')).toHaveCount(0);
  await page.locator('.ld-lines button').first().tap();
  await expect.poll(() => t.asked.at(-1)).toMatchObject({ a: 'loud', r: ['up', 0] });
  await page.close();
});

test('the site owner takes the table from wherever he is', async ({ browser, baseURL }) => {
  test.slow();
  const page = await phone(browser, baseURL);
  const t = await sitDown(page, await table(page, 'CHBR'));
  const mine = page.getByRole('button', { name: '我来当主人' });
  // a guest like the others has no such key
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  await expect(page.locator('.lobby-actions')).toContainText('想玩这个');
  await expect(mine).toHaveCount(0);
  t.boss();
  await mine.tap();
  await asks(t, { a: 'takeHost' });
  await expect(page.locator('.lobby-actions')).toContainText('开始');
  await expect(mine).toHaveCount(0);
  // in 这桌, and on the head of whoever has it
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  await page.locator('.table-btn').tap();
  await expect(page.locator('.ts-host')).toBeVisible();
  await page.locator('.ts-person').nth(1).tap();
  await page.locator('.who-card').getByRole('button', { name: '我来当主人' }).tap();
  await asks(t, { a: 'takeHost' });
  await expect(page.locator('.ts-lets')).toBeVisible();
  await page.keyboard.press('Escape');
  // in a game: at the door, and the door is the host's from then on
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  t.does('p1', { a: 'start', game: 'undercover' });
  await expect(page.locator('.uc-stage').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('header button').first().tap();
  await page.locator('.exit-ways').getByRole('button', { name: '我来当主人' }).tap();
  await asks(t, { a: 'takeHost' });
  await expect(page.getByRole('button', { name: /带大家一起回/ })).toBeVisible();
  await page.close();
});

test('打碟: quiet, a phone still asks for songs; the sounds off, the host turns them on again', async ({ browser, baseURL }) => {
  test.slow();
  const page = await phone(browser, baseURL);
  const t = await sitDown(page, await table(page, 'CHBR', { tv: true }));
  t.does(ME, { a: 'start', game: 'dj' });
  await page.locator('#djr-tab-vibe').tap({ timeout: 30_000 });
  await expect(page.locator('.djk-cats')).toBeVisible();
  t.does(ME, { a: 'hush', what: 'sound', on: true });
  await expect(page.locator('.djk-cats')).toHaveCount(0);
  await page.locator('.djk-board').getByRole('button', { name: '打开' }).tap();
  await asks(t, { a: 'hush', what: 'sound', on: false });
  await expect(page.locator('.djk-cats')).toBeVisible();
  t.does(ME, { a: 'makeHost', pid: 'p1' });
  t.does('p1', { a: 'quiet', pid: ME, on: true });
  await expect(page.locator('.djr-shh')).toContainText('点歌照样行');
  await expect(page.locator('.djk-board, .djr-say-in, .djr-toss')).toHaveCount(0);
  await page.locator('[id^=djr-tab-]').first().tap();
  await expect(page.locator('.djr-panel:not([hidden])')).toContainText('告白气球');
  await page.close();
});
