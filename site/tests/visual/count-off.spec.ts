import type { Page } from '@playwright/test';
import { expect, NOW, test } from './fixtures';
import { ME, table } from './party';

/* 报数 (Steve, 2027-01-01, after a party: 「人多之后玩起来就很混乱，比如左边右边都很不明确」): at a table online everybody says where they
   sit, once, before the first game, each on the right of the one before; from then on the table on every screen, and every game that
   goes round, is as the room is. The table goes by the real rules; its people are 小雨 (this phone), jj, Ann and Ben. */

const CODE = 'EEEE';
test.beforeEach(({ page }) => page.route('**/api/time', route => route.fulfill({ json: { now: NOW } })));
const layer = (page: Page) => page.locator('.count-layer');
/** Who stands where round the lobby's table, from the left of the screen to the right. */
const row = (page: Page) =>
  page.locator('.rt-seat[data-seat]').evaluateAll(all => all.map(e => ({ id: (e as HTMLElement).dataset.seat!, x: e.getBoundingClientRect().left })).sort((a, b) => a.x - b.x).map(s => s.id));

test('the host has everybody count off in the lobby, and they sit there as they really do', async ({ page }) => {
  const room = await table(page, CODE);
  await page.goto(`/t/${CODE}`);
  await page.locator('.lobby-count').tap();
  expect(room.asked).toContainEqual({ a: 'line' });
  room.does(ME, { a: 'line' });
  await expect(layer(page).locator('.rgq-ask')).toContainText('谁坐在你右手边？');
  // everybody left can be hit with a thumb, in case their own phone is asleep
  const left = layer(page).locator('.rgq-one');
  await expect(left).toHaveText(['jj', 'Ann', 'Ben']);
  for (const b of await left.all()) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  room.does('p2', { a: 'here', after: ME });
  await expect(layer(page).locator('.rgq-ask')).toContainText('谁坐在 Ann 右手边？');
  // (the host may press for somebody, and take the last one back)
  await left.filter({ hasText: 'Ben' }).tap();
  expect(room.asked).toContainEqual({ a: 'here', after: 'p2', who: 'p3' });
  room.does(ME, { a: 'here', after: 'p2', who: 'p3' });
  await layer(page).getByRole('button', { name: '退一步' }).tap();
  expect(room.asked).toContainEqual({ a: 'oops' });
  room.does(ME, { a: 'oops' });
  room.does('p1', { a: 'here', after: 'p2' });
  room.does('p3', { a: 'here', after: 'p1' });
  // that was everybody. They look at us across the table: whoever is on the host's right is on the screen's left of them
  await expect(layer(page)).toHaveCount(0);
  await expect.poll(async () => (await row(page)).join()).toMatch(new RegExp(`p2,${ME},p3`));
  // (the line has done its job; 有人换了位置 is in the table's sheet)
  await expect(page.locator('.lobby-count')).toHaveCount(0);
  await page.locator('.table-btn').tap();
  await expect(page.locator('.ts-count')).toContainText('重新报数排座位');
});

test('on everybody else’s phone there is one thing to press, and it says beside whom', async ({ page }) => {
  const room = await table(page, CODE);
  room.does(ME, { a: 'makeHost', pid: 'p1' });
  await page.goto(`/t/${CODE}`);
  await expect(page.locator('.table-btn')).toBeVisible();
  await expect(page.locator('.lobby-count')).toHaveCount(0);
  room.does('p1', { a: 'line' });
  await expect(layer(page).locator('.rgq-ask')).toContainText('谁坐在 jj 右手边？');
  await layer(page).getByRole('button', { name: '是我' }).tap();
  expect(room.asked).toContainEqual({ a: 'here', after: 'p1' });
  room.does(ME, { a: 'here', after: 'p1' });
  await expect(layer(page)).toContainText('你是 2 号');
  await layer(page).getByRole('button', { name: '按错了' }).tap();
  expect(room.asked).toContainEqual({ a: 'oops' });
});

test('it comes up over whatever else is open on a phone, and that is still there afterwards', async ({ page }) => {
  const room = await table(page, CODE);
  room.does(ME, { a: 'makeHost', pid: 'p1' });
  await page.goto(`/t/${CODE}`);
  await page.locator('.rt-seat[data-seat="p2"]').waitFor();
  await page.locator('.table-btn').tap();
  await expect(page.locator('.ts-count')).toHaveCount(0);
  const sheet = page.locator('.sheet-title', { hasText: `这桌 ${CODE}` });
  await expect(sheet).toBeVisible();
  room.does('p1', { a: 'line' });
  const mine = layer(page).getByRole('button', { name: '是我' });
  await expect(mine).toBeVisible();
  const box = (await mine.boundingBox())!;
  expect(await mine.evaluate((e, at) => e.contains(document.elementFromPoint(at[0], at[1])), [box.x + box.width / 2, box.y + box.height / 2])).toBe(true);
  room.does('p1', { a: 'line', on: false });
  await expect(layer(page)).toHaveCount(0);
  await expect(sheet).toBeVisible();
});

test('somebody who came after that is asked one thing, whom they sit beside', async ({ page }) => {
  const room = await table(page, CODE);
  room.does(ME, { a: 'makeHost', pid: 'p1' });
  // (jj, then Ann on his right, then Ben; and nobody waited for 小雨)
  room.does('p1', { a: 'line' });
  room.does('p2', { a: 'here', after: 'p1' });
  room.does('p3', { a: 'here', after: 'p2' });
  room.does('p1', { a: 'seated' });
  await page.goto(`/t/${CODE}`);
  await expect(layer(page).locator('.rgq-ask')).toContainText('谁坐在你左手边？');
  await layer(page).locator('.rgq-one', { hasText: 'Ann' }).tap();
  expect(room.asked).toContainEqual({ a: 'beside', of: 'p2' });
  room.does(ME, { a: 'beside', of: 'p2' });
  await expect(layer(page)).toHaveCount(0);
  // from jj to the right: Ann, 小雨, Ben (he looks at us, so Ann stands on the left of him, and 小雨 between the two at the ends)
  await expect.poll(async () => (await row(page)).join()).toMatch(new RegExp(`^(${ME},p2,p1,p3|p2,p1,p3,${ME})$`));
});

test('the big screen shows who has, and whose turn it is to say so', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const room = await table(page, CODE, { tv: true });
  await page.goto(`/tv/${CODE}`);
  await expect(page.locator('.rt-seat[data-seat]')).toHaveCount(4);
  room.does(ME, { a: 'line' });
  room.does('p3', { a: 'here', after: ME });
  await expect(layer(page)).toContainText('谁坐在 Ben 右手边？');
  await expect(layer(page).locator('.rgq-line li')).toHaveText([/小雨/, /Ben/, /\?/]);
  // (nobody presses for over a minute: the host has wandered off, and the lobby is back)
  room.later(80_000);
  await expect(layer(page)).toHaveCount(0);
});

test.describe('an iPhone that goes on thinking its keyboard is up (pinned.spec.ts)', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1', viewport: { width: 393, height: 760 } });
  test('the layer is over the whole glass all the same, however far down the lobby was', async ({ page }) => {
    await page.addInitScript(() => {
      const v = Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, scale: 1 });
      Object.defineProperty(v, 'width', { get: () => innerWidth });
      Object.defineProperty(v, 'height', { get: () => innerHeight - 329 });
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: v });
    });
    const room = await table(page, CODE);
    await page.goto(`/t/${CODE}`);
    await expect(page.locator('.lobby-count')).toBeVisible();
    // (found stuck, the page is in its box after a second: lib/unstick.ts)
    await expect(page.locator('html')).toHaveClass(/(^| )is-boxed( |$)/);
    await page.evaluate(() => {
      // (by hand: until then the lobby holds itself at its top, online/fromTheTop.ts)
      window.dispatchEvent(new WheelEvent('wheel'));
      scrollTo(0, 420);
    });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(420);
    room.does(ME, { a: 'line' });
    await expect(layer(page).locator('.rgq-one').first()).toBeVisible();
    await expect.poll(() => layer(page).evaluate(e => {
      const r = e.getBoundingClientRect();
      const on = (x: number, y: number) => e.contains(document.elementFromPoint(x, y));
      return [Math.round(r.top), Math.round(r.bottom - innerHeight), on(12, 40), on(innerWidth - 12, 40), on(innerWidth / 2, innerHeight - 20)];
    })).toEqual([0, 0, true, true, true]);
  });
});
