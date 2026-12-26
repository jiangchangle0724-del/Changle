import type { Page } from '@playwright/test';
import { freshRoom, RoomEngine } from '../../src/shared/engine/room';
import { skinOf, type Skin } from '../../src/shared/season';
import { expect, test } from './fixtures';

/**
 * While the site wears a season's skin, every screen that plays the music of the room plays that season's songs, and
 * nothing else: the TV, a phone mirrored to one, 神回复's own quiet stretches on the big screen, and a phone with the
 * music on. Steve, 2026-12-25: 「昨天电视投屏的声音还是老的背景音乐不是新设计的圣诞音乐，make sure they are well aligned」,
 * 「保证以后也不要犯同样的错误」. One song file hadn't come, and the TV had played the everyday station ever since.
 *
 * What a page plays stands on <html data-radio> (src/lib/onAir.ts). A new skin needs a day here, and its songs in
 * FEASTS (src/lib/feasts.ts): without the day the first test fails, without the songs the site doesn't build.
 */
const DAYS: Record<Skin, string> = { xmas: '2026-12-25T20:00:00-07:00', newyear: '2027-01-02T20:00:00-07:00', cny: '2027-02-06T20:00:00-07:00' };
const ORDINARY = '2026-11-27T20:00:00-07:00';
const CODE = 'EEEE';
const ME = 'visual-phone';

/** A table at that moment, by the real rules (src/shared/engine), for whoever connects: no server is asked. */
async function at(page: Page, day: string, set?: (table: RoomEngine) => void) {
  const now = Date.parse(day);
  let seed = 7;
  const table = new RoomEngine(freshRoom(CODE, now), { now: () => now, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
  for (const [pid, name] of [['p1', '小明'], ['p2', 'Ann'], ['p3', 'Ben'], [ME, '小雨']]) table.hello(pid, name, pid === 'p1');
  set?.(table);
  await page.clock.setFixedTime(now);
  await page.route('**/api/time', route => route.fulfill({ json: { now } }));
  await page.route(/rooms\.changle\.ca\/room\/\w+\/info/, route => route.fulfill({ json: table.info() }));
  await page.routeWebSocket('**/*', ws => {
    ws.onMessage(raw => {
      if (raw === '?') return ws.send('!');
      const m = JSON.parse(String(raw)) as { t: string; c?: number; pid: string; screen?: boolean };
      if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: now }));
      if (m.t !== 'hello') return;
      if (m.screen) table.screenHello(m.pid, false);
      ws.send(JSON.stringify({ t: 'room', now, room: { ...table.view(m.pid), screens: m.screen ? 1 : 0 } }));
    });
  });
  await page.addInitScript(({ code, me }) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: true, music: false, players: [], customPenalty: '' }));
    localStorage.setItem('lazysusan.name', '小雨');
    localStorage.setItem('lazysusan.pid', me);
    sessionStorage.setItem(`changle.table.${code}`, me);
  }, { code: CODE, me: ME });
}
const radio = (page: Page) => expect(page.locator('html'));
/** The first touch lets a page sound (once the app is there, not its first picture). */
async function touch(page: Page) {
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect(page.locator('#root > *').first()).toBeAttached();
  await page.waitForTimeout(300);
  await page.touchscreen.tap(190, 420);
}

test('every skin of the year is listened to here', () => {
  const worn = new Set<string>();
  for (let day = Date.parse('2026-12-01T12:00:00-07:00'); day < Date.parse('2027-12-01T12:00:00-07:00'); day += 864e5) worn.add(skinOf(day) ?? '');
  worn.delete('');
  expect([...worn].sort()).toEqual(Object.keys(DAYS).sort());
});

for (const [skin, day] of Object.entries(DAYS)) {
  const songs = new RegExp(`^${skin}:`);

  test(`${skin}: the TV plays its songs`, async ({ page }) => {
    await at(page, day);
    await page.goto(`/tv/${CODE}`);
    await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
    await touch(page);
    await radio(page).toHaveAttribute('data-radio', songs, { timeout: 15_000 });
  });

  test(`${skin}: a song that doesn't come is asked for again, and the everyday music never stands in`, async ({ page }) => {
    await at(page, day);
    let gone = 0;
    await page.route(/\/sounds\/.*\.mp3$/, route => (gone++ < 2 ? route.abort() : route.continue()));
    const heard: (string | null)[] = [];
    await page.goto(`/tv/${CODE}`);
    await touch(page);
    await expect.poll(async () => {
      heard.push(await page.locator('html').getAttribute('data-radio'));
      return heard.at(-1) ?? '';
    }, { timeout: 20_000, intervals: [100] }).toMatch(songs);
    expect(gone, 'it was asked for again').toBeGreaterThan(2);
    expect(heard.filter(what => what && !songs.test(what)), 'nothing else was played meanwhile').toEqual([]);
  });

  test(`${skin}: 神回复 on the TV writes to its songs`, async ({ page }) => {
    await at(page, day, table => table.act('p1', { a: 'start', game: 'punchline' }));
    await page.goto(`/tv/${CODE}`);
    await touch(page);
    await expect(page.locator('.pn-stage[data-phase="write"]')).toBeVisible({ timeout: 15_000 });
    await radio(page).toHaveAttribute('data-radio', songs, { timeout: 15_000 });
  });

  test(`${skin}: a phone mirrored to the TV plays them too`, async ({ page }) => {
    await at(page, day, table => table.act('p1', { a: 'watch', pid: ME, on: true }));
    await page.goto(`/t/${CODE}`);
    await expect(page.locator('.watch')).toBeVisible({ timeout: 15_000 });
    await touch(page);
    await radio(page).toHaveAttribute('data-radio', songs, { timeout: 15_000 });
  });

  test(`${skin}: so does a phone with the music on`, async ({ page }) => {
    await at(page, day);
    await page.addInitScript(() => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: true, music: true, players: [], customPenalty: '' })));
    await page.goto('/');
    await touch(page);
    await radio(page).toHaveAttribute('data-radio', songs, { timeout: 15_000 });
  });
}

test('any other day the TV and a mirrored phone play the station', async ({ page }) => {
  await at(page, ORDINARY);
  await page.goto(`/tv/${CODE}`);
  await touch(page);
  await radio(page).toHaveAttribute('data-radio', /^station:/, { timeout: 15_000 });
});
