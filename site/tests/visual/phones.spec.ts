import type { Page } from '@playwright/test';
import { expect, onePhone, play, players, test } from './fixtures';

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
type Kept = { name: string; c: number; h: string };
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lazysusan.settings.v1')!).players as Kept[]);
const names = async (page: Page) => (await kept(page)).map((p) => p.name);

for (const lang of ['zh', 'en']) for (const [phone, width, height] of SCREENS) {
  test(`the front door fits ${phone} (${lang})`, async ({ page }) => {
    // the week New Year's invitation is in the top bar too
    await page.clock.setFixedTime(new Date('2026-12-28T19:00:00Z'));
    await page.setViewportSize({ width, height });
    await open(page, lang, []);
    const bar = await box(page, '.dock');
    const join = await box(page, '.dock-join .dock-icon');
    const two = await box(page, '.pick-go');
    expect(two.y + two.height, 'the two buttons under the game are clear of the one that starts it').toBeLessThanOrEqual(Math.min(bar.y, join.y));
    await expect(page.locator('.hero .pick-start'), 'which is the only one').toBeHidden();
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

for (const [phone, width, height] of [['iPhone', 844, 340], ['iPhone SE', 667, 331], ['iPhone, on the home screen', 844, 390]] as const)
  test(`held sideways the front door fits ${phone}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // (somebody's first look, with the hint)
    await page.addInitScript(() => sessionStorage.removeItem('changle.entered'));
    await open(page, 'zh', players);
    const [bar, name, hint, start] = await Promise.all(['.dock', '.pick-name', '.pick-hint', '.pick-start'].map((what) => box(page, what)));
    expect(name.y, 'its name is under the bar at the top').toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(hint.y, 'and so is the hint').toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(start.y + start.height, 'the button that starts it is whole').toBeLessThanOrEqual(height);
    // it asks the same as the bar's
    await page.locator('.pick-start').click();
    await expect(page.locator('.way')).toHaveCount(2);
  });

/* 开局 asks one question at a time: each of them on the smallest phones too, with what it takes to go on in sight. */
for (const lang of ['zh', 'en']) for (const [phone, width, height] of SCREENS)
  test(`开局 fits ${phone} (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, lang, []);
    const fits = async (what: string, goOn: string) => {
      const sheet = await box(page, '.sheet');
      expect(sheet.y, `${what}: the table is still there behind it`).toBeGreaterThan(20);
      expect(await page.evaluate(() => { const body = document.querySelector('.sheet-body')!; return body.scrollWidth - body.clientWidth; }), `${what}: nothing sticks out sideways`).toBeLessThanOrEqual(0);
      const last = page.locator(goOn).last();
      await last.scrollIntoViewIfNeeded();
      await expect(last, `${what}: the way on can be reached`).toBeInViewport({ ratio: 0.99 });
    };
    await page.locator('.dock-join').click();
    await fits('the two ways', '.way');
    await page.locator('.way.is-one').click();
    await fits('one phone', '.start-go');
    await page.locator('.start-back').click();
    await page.locator('.way.is-own').click();
    await fits('is there a TV', '.start-row');
    await page.locator('.start-row.join-tv').click();
    await fits('this one on the TV', '.btn.join-tv');
    // (the phone's own back button goes a question back too)
    await page.goBack();
    await page.locator('.start-row').last().click();
    await fits("the TV's own browser", '.start-step .btn');
    await page.goBack();
    await expect(page.locator('.start-row')).toHaveCount(3);
    await page.goBack();
    await expect(page.locator('.way')).toHaveCount(2);
    await page.goBack();
    await expect(page.locator('.sheet')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/');
  });

test('a way to play, chosen on a card: the card steps aside, and is back when the start sheet goes', async ({ page }) => {
  await open(page, 'zh', players);
  await page.locator('[data-tile="king"] button').click();
  await page.locator('.way.is-one').click();
  await expect(page.locator('.start-game[aria-checked="true"]')).toContainText('国王游戏');
  await expect(page.locator('.game-card')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.game-card')).toBeVisible();
  await expect(page).toHaveURL(/\/g\/kings-game$/);
  await page.locator('.way.is-one').click();
  await page.locator('.start-go').click();
  await expect(page).toHaveURL(/\/g\/kings-game\/play$/);
  // (the card's place in the history is the game's now: back is the table)
  await page.goBack();
  await expect(page.locator('.pick-name')).toBeVisible();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
});

// (a transition of a thousandth of a second is still one, on every element there is, for whatever changes: while one ran, an
// iPhone set to less motion drew a box before and after things with nothing there, and a keypad's keys moved up by one)
test('with less motion nothing is ever in transition', async ({ page }) => {
  for (const path of ['/', '/tools/currency']) {
    await page.goto(path);
    await expect(page.locator('#shell')).toHaveCount(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('*')].flatMap(el => [null, '::before', '::after'].map(part => getComputedStyle(el, part).transitionDuration)).filter(time => time.split(',').some(t => parseFloat(t) > 0)).length)).toBe(0);
  }
});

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
  await expect.poll(() => names(page)).toEqual(['1号', '2号', '3号', '4号']);
  await onePhone(page);
  await page.getByRole('button', { name: '多一个人' }).click();
  await expect.poll(() => names(page)).toEqual(['1号', '2号', '3号', '4号', '5号']);
  await expect(page.locator('.crew-one:not(.is-gone)')).toHaveCount(5);
  await page.locator('.sheet-close').click();
  await page.locator('.home-head-right > :last-child').click();
  await expect.poll(() => names(page)).toEqual(['Seat 1', 'Seat 2', 'Seat 3', 'Seat 4', 'Seat 5']);
});

test("the phone's back button comes back to the games before it leaves the site", async ({ page }) => {
  await open(page, 'zh', players);
  const at = () => page.evaluate(() => [location.pathname, scrollY]);
  const bar = (href: string) => page.locator(`.dock a[href="${href}"]`).click();
  await page.evaluate(() => window.scrollTo(0, 700));
  const entries = await page.evaluate(() => history.length);
  // from one other place, and from the second in a row: one back, and the games are where they were
  await bar('/tools');
  await expect(page.locator('#tool-eat')).toBeVisible();
  await page.goBack();
  await expect.poll(at).toEqual(['/', 700]);
  await bar('/tools');
  await bar('/wish');
  await expect(page.locator('.wish-go')).toBeVisible();
  await page.goBack();
  await expect.poll(at).toEqual(['/', 700]);
  // (the jar has a second door, at the end of the games)
  await page.locator('.library-wish').click();
  await expect(page.locator('.wish-go')).toBeVisible();
  await page.goBack();
  await expect.poll(async () => (await at())[0]).toBe('/');
  await expect.poll(async () => Number((await at())[1])).toBeGreaterThan(700);
  await page.evaluate(() => window.scrollTo(0, 700));
  // the bar's own way back is the same step, so going round and round leaves nothing to undo
  for (const href of ['/tools', '/', '/wish', '/tools', '/']) await bar(href);
  await expect.poll(at).toEqual(['/', 700]);
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
  // (one entry ahead, the last place looked at; none behind but what was there before the site)
  await page.goBack();
  await expect.poll(() => page.url()).toBe('about:blank');
});

test('a game started from the table goes back to the table, not off the site', async ({ page }) => {
  await page.goto('/');
  await play(page);
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.locator('.game-body')).toBeVisible();
  // (the phone's own button, or a swipe from the edge: the home page has to have an entry of its own under the game)
  await page.goBack();
  await expect(page.locator('.pick-name')).toBeVisible();
  await expect(page.locator('.sheet')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('whoever stands on the start sheet is who sits down in the game', async ({ page }) => {
  await open(page, 'zh', []);
  await onePhone(page);
  const hats = await page.locator('.crew-one img[src*="/hat-"]').evaluateAll((all) => all.map((i) => /hat-(\w+)/.exec((i as HTMLImageElement).src)![1]));
  expect(new Set(hats).size).toBe(4);
  await page.locator('.start-go').click();
  await expect(page.locator('.game-screen')).toBeVisible();
  expect((await kept(page)).map((p) => p.h)).toEqual(hats);
});

test.describe('who is here', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('names, hats and places, round a small table', async ({ page, context }) => {
    await open(page, 'zh', [1, 2, 3, 4].map(n => ({ id: `seat-${n}`, name: `Seat ${n}` })));
    await onePhone(page);
    await page.getByRole('button', { name: '写上名字' }).click();
    const seat = (n: number) => page.locator('.wr-seat:not(.is-gone)').nth(n - 1);
    const field = page.locator('.who-field input');
    // (it comes up over 开局, and that is there again once it is done)
    const sheet = page.locator('.sheet', { has: page.locator('.who-field') });
    await seat(4).waitFor();
    await page.waitForTimeout(700);
    // a tap, and the name; then on to the next one without; the last two at once
    await seat(2).click();
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute('placeholder', '第 2 个叫什么？');
    await field.fill('小明');
    await field.press('Enter');
    await expect(field).toHaveAttribute('placeholder', '第 3 个叫什么？');
    await field.fill('阿美、大刘');
    await field.press('Enter');
    await expect.poll(() => names(page)).toEqual(['1号', '小明', '阿美', '大刘']);
    await field.blur();

    // held and dragged, somebody sits down somewhere else, and everybody keeps their color
    const before = await kept(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
    const middle = async (n: number) => {
      const b = (await seat(n).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height * 0.62 };
    };
    const [from, to, top] = [await middle(2), await middle(4), (await sheet.boundingBox())!.y];
    await touch('touchStart', from);
    // round the front of the table
    for (let i = 1; i <= 16; i++) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 16, y: from.y + ((to.y - from.y) * i) / 16 + 70 * Math.sin((Math.PI * i) / 16) });
    expect((await sheet.boundingBox())!.y, 'the sheet stays where it is').toBe(top);
    await touch('touchEnd');
    await expect.poll(() => names(page)).toEqual(['1号', '阿美', '大刘', '小明']);
    const after = await kept(page);
    for (const p of before.slice(1)) expect(after.find((x) => x.name === p.name)).toMatchObject({ c: p.c, h: p.h });
    // (a drag isn't a tap: nobody is being renamed)
    await expect(seat(4)).toHaveAttribute('aria-pressed', 'false');

    // tapped twice: another hat. Gone, and back again by name, in their own color
    await page.waitForTimeout(700);
    await seat(4).click();
    await seat(4).click();
    await expect.poll(async () => (await kept(page))[3].h).not.toBe(after[3].h);
    await page.getByRole('button', { name: '先走了' }).click();
    await expect.poll(() => names(page)).toEqual(['1号', '阿美', '大刘']);
    await page.locator('.who-back').getByRole('button', { name: '小明' }).click();
    await expect.poll(() => names(page)).toEqual(['小明', '阿美', '大刘']);
    expect((await kept(page))[0].c).toBe(after[3].c);
    // what is still in the field isn't lost
    await field.fill('Leo');
    await page.getByRole('button', { name: '好了' }).click();
    await expect(sheet).toHaveCount(0);
    expect(await names(page)).toEqual(['小明', '阿美', '大刘', 'Leo']);
    await expect(page.getByRole('button', { name: '改名单' })).toBeVisible();
  });
});

test.describe('a sheet follows the finger', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('down with it, back when it is put down, away when it is pulled far enough', async ({ page, context }) => {
    await open(page, 'zh', players);
    await page.locator('.dock-join').click();
    const sheet = page.locator('.sheet');
    const still = () => page.waitForFunction(() => !document.querySelector('.sheet')?.getAnimations().length && !/held/.test(document.querySelector('.sheet')!.className));
    await sheet.waitFor();
    await page.waitForTimeout(700);
    await still();
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y, id: 1 }] });
    // (sent all at once: waiting for each, a busy machine takes so long that the finger seems to rest first, and that is a press)
    const drag = (from: number, by: number, steps: number) =>
      Promise.all([touch('touchStart', from), ...Array.from({ length: steps }, (_, i) => touch('touchMove', from + (by * (i + 1)) / steps))]);
    const top = (await sheet.boundingBox())!.y;
    // from the middle of it, not only by its handle
    const middle = (await box(page, '.sit-code .field-label')).y + 6;
    await drag(middle, 80, 8);
    await expect.poll(async () => Math.round((await sheet.boundingBox())!.y - top)).toBe(80);
    await page.waitForTimeout(150);
    await touch('touchEnd');
    await still();
    expect(Math.round((await sheet.boundingBox())!.y - top)).toBe(0);
    // (how fast it goes counts too: that is arithmetic, in tests/split-gesture.test.ts)
    await drag(top + 14, 330, 6);
    await touch('touchEnd');
    await expect(sheet).toHaveCount(0);
  });
});
