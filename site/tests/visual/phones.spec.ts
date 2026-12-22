import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/*
 * The front door on real phones, by numbers (no pictures): a phone's screen is a good deal shorter inside
 * Safari or WeChat than the phone is, and what matters has to stay clear of the bar at the bottom.
 */
const SCREENS: [string, number, number][] = [
  ['iPhone SE (first), Safari', 320, 460],
  ['small Android', 320, 568],
  ['iPhone SE, Safari', 375, 553],
  ['Android, Chrome', 360, 640],
  ['iPhone, Safari', 390, 664],
  ['iPhone, on the home screen', 390, 844],
];
const open = async (page: Page, lang: string, roster: { id: string; name: string }[], path = '/') => {
  await page.addInitScript(({ lang, roster }) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang, players: roster, sound: false }));
  }, { lang, roster });
  await page.goto(path);
  await page.locator('.library > .board > .board-wish').waitFor();
};
const box = async (page: Page, what: string) => (await page.locator(what).first().boundingBox())!;

for (const lang of ['zh', 'en']) for (const [phone, width, height] of SCREENS) {
  test(`the front door fits ${phone} (${lang})`, async ({ page }) => {
    // the week New Year's invitation is in the top bar too
    await page.clock.setFixedTime(new Date('2026-12-28T19:00:00Z'));
    await page.setViewportSize({ width, height });
    await open(page, lang, []);
    const bar = await box(page, '.dock');
    const join = await box(page, '.dock-join .dock-icon');
    const start = await box(page, '.pick-start');
    expect(start.y + start.height, 'the button that starts a game is clear of the bar').toBeLessThanOrEqual(Math.min(bar.y, join.y));
    if (height > 480) {
      const seats = await box(page, '.seats');
      expect(seats.y + seats.height, 'and so is the row of people').toBeLessThanOrEqual(Math.min(bar.y, join.y));
    }
    const tag = await box(page, '.season-tag');
    const right = await box(page, '.home-head-right');
    expect(tag.height, "the season's invitation stands in the bar, on a line or two").toBeLessThanOrEqual(46);
    expect(tag.x + tag.width).toBeLessThanOrEqual(right.x + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'nothing sticks out sideways').toBeLessThanOrEqual(0);
    // however many games there are, their last row is full
    const board = await box(page, '.library > .board');
    const last = (await page.locator('.library > .board > *').last().boundingBox())!;
    expect(board.x + board.width - last.x - last.width).toBeLessThan(2);
  });
}

test('each place is where it was left', async ({ page }) => {
  await open(page, 'zh', players);
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.locator('.dock a[href="/tools"]').click();
  await expect(page.locator('#tool-eat')).toBeVisible();
  expect(await page.evaluate(() => scrollY), 'a place not opened yet starts at its top').toBe(0);
  await page.evaluate(() => window.scrollTo(0, 200));
  await page.locator('.dock a[href="/me"]').click();
  await expect(page.locator('.me')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.locator('.dock a[href="/"]').click();
  await expect(page.locator('.board')).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY), 'the games are where they were').toBe(700);
  await page.locator('.dock a[href="/tools"]').click();
  await expect.poll(() => page.evaluate(() => scrollY), 'and the tools').toBe(200);
});

test('counting people needs no names, and seats speak the language on now', async ({ page }) => {
  await open(page, 'zh', [1, 2, 3, 4].map(n => ({ id: `seat-${n}`, name: `Seat ${n}` })));
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('lazysusan.settings.v1')!).players.map((p: { name: string }) => p.name));
  await expect.poll(kept).toEqual(['1号', '2号', '3号', '4号']);
  await page.getByRole('button', { name: '多一个人' }).click();
  await expect.poll(kept).toEqual(['1号', '2号', '3号', '4号', '5号']);
  await page.locator('.home-head-right > :last-child').click();
  await expect.poll(kept).toEqual(['Seat 1', 'Seat 2', 'Seat 3', 'Seat 4', 'Seat 5']);
});

test.describe('a sheet follows the finger', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('down with it, back when it is put down, away when it is thrown', async ({ page, context }) => {
    await open(page, 'zh', players);
    await page.locator('.seats-names').click();
    const sheet = page.locator('.sheet');
    const still = () => page.waitForFunction(() => !document.querySelector('.sheet')?.getAnimations().length && !/held/.test(document.querySelector('.sheet')!.className));
    await sheet.waitFor();
    await page.waitForTimeout(700);
    await still();
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y, id: 1 }] });
    const drag = async (from: number, by: number, steps: number) => {
      await touch('touchStart', from);
      for (let i = 1; i <= steps; i++) {
        await page.waitForTimeout(16);
        await touch('touchMove', from + (by * i) / steps);
      }
    };
    const top = (await sheet.boundingBox())!.y;
    // from the middle of it, not only by its handle
    await drag(top + 130, 80, 8);
    await expect.poll(async () => Math.round((await sheet.boundingBox())!.y - top)).toBe(80);
    await page.waitForTimeout(150);
    await touch('touchEnd');
    await still();
    expect(Math.round((await sheet.boundingBox())!.y - top)).toBe(0);
    await drag(top + 130, 110, 4);
    await touch('touchEnd');
    await expect(sheet).toHaveCount(0);
  });
});
