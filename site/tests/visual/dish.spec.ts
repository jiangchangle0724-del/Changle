import type { Page } from '@playwright/test';
import { ONLINE_GAMES } from '../../src/shared/protocol';
import { expect, players, test } from './fixtures';

/* A game's card at an online table (src/online/table/DishSheet.tsx). Steve, 2026-12-22: 「联机状态下，玩家和主持人点一下
   任何游戏都会先弹出游戏描述，然后再可以选定」. */

/** At a made-up table (tables.ts), with what this phone tells it kept: 小明 hosts HHHH, 小雨 is a guest at GGGG. */
async function sit(page: Page, code: 'HHHH' | 'GGGG' | 'SSSS', seat: string) {
  await page.addInitScript(({ seat, roster }) => {
    localStorage.setItem('lazysusan.name', seat);
    localStorage.setItem('changle.dressed', '1');
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false, music: false, customPenalty: '' }));
    const said: unknown[] = ((window as unknown as { said: unknown[] }).said = []);
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (what) {
      if (String(what)[0] === '{') said.push(JSON.parse(String(what)));
      return send.call(this, what);
    };
  }, { seat, roster: players });
  await page.goto(`/t/${code}`);
  await page.locator(code === 'SSSS' ? '.call-card' : '.lobby .rt-seat').first().waitFor();
}
const said = (page: Page, act: string) => page.evaluate(act => (window as unknown as { said: { t?: string; a?: { a?: string } & Record<string, unknown> }[] }).said.map(m => (m.a && typeof m.a === 'object' ? m.a : m) as Record<string, unknown>).filter(a => a.a === act), act);
const tile = (page: Page, id: string) => page.locator(`.lobby-all [data-tile="${ONLINE_GAMES.indexOf(id as (typeof ONLINE_GAMES)[number])}"] button`);
const card = (page: Page) => page.getByRole('dialog');

test('the host taps a game: its card first, and only its button turns the table', async ({ page }) => {
  await sit(page, 'HHHH', '小明');
  await tile(page, 'king').tap();
  await expect(card(page)).toContainText('国王游戏');
  await expect(card(page)).toContainText('King\'s Game');
  await expect(card(page).locator('.rule-strip')).toBeVisible();
  await expect(card(page), 'who would like it').toContainText('Ben、Cathy想玩');
  await page.waitForTimeout(600);
  expect(await said(page, 'spin'), 'looking picks nothing').toEqual([]);
  await card(page).getByRole('button', { name: '就玩这个' }).tap();
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.lobby-pick:not(.is-turning) .pick-name')).toHaveText('国王游戏');
  expect((await said(page, 'spin'))[0]).toMatchObject({ scope: 'lobby', index: ONLINE_GAMES.indexOf('king') });
  await expect.poll(() => page.evaluate(() => scrollY), 'back up at the table').toBe(0);
});

test('the host taps the dish at the front: its card, with 开始 on it', async ({ page }) => {
  await sit(page, 'HHHH', '小明');
  await page.locator('.lobby-how-btn').tap();
  await expect(card(page)).toContainText('真心话大冒险');
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  const dish = (await page.locator('.lobby-scene .susan-dish[data-front] .susan-toy').boundingBox())!;
  await page.touchscreen.tap(dish.x + dish.width / 2, dish.y + dish.height * 0.6);
  await expect(card(page)).toContainText('真心话大冒险');
  expect(await said(page, 'start')).toEqual([]);
  await card(page).getByRole('button', { name: '开始' }).tap();
  expect((await said(page, 'start'))[0]).toMatchObject({ game: 'truth' });
});

test('a guest taps a game: its card, and 想玩这个 tells the table', async ({ page }) => {
  await sit(page, 'GGGG', '小雨');
  await tile(page, 'dice').tap();
  await expect(card(page)).toContainText('七八九');
  await page.waitForTimeout(500);
  expect(await said(page, 'want'), 'looking asks for nothing').toEqual([]);
  await card(page).getByRole('button', { name: '想玩这个' }).tap();
  await expect(card(page)).toHaveCount(0);
  expect((await said(page, 'want'))[0]).toMatchObject({ game: 'dice' });
});

test("the phone's back closes the card and stays at the table", async ({ page }) => {
  await sit(page, 'GGGG', '小雨');
  await tile(page, 'king').tap();
  await expect(card(page)).toBeVisible();
  await page.goBack();
  await expect(card(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/t\/GGGG$/);
  await expect(page.locator('.lobby')).toBeVisible();
});

test('every game has a card, and its button is on the smallest screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await sit(page, 'HHHH', '小明');
  const tiles = page.locator('.lobby-all [data-tile] button');
  const n = await tiles.count();
  for (let i = 0; i < n; i++) {
    await tiles.nth(i).tap();
    const go = card(page).locator('.dish-do .btn-primary');
    await expect(go).toBeVisible();
    // (it rises for half a second)
    await expect.poll(async () => { const b = await go.boundingBox(); return b ? b.y + b.height <= 568 && b.height >= 44 : false; }, `tile ${i}`).toBe(true);
    await page.keyboard.press('Escape');
    await expect(card(page)).toHaveCount(0);
  }
});
