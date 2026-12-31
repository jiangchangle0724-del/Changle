import { test as base, expect, type Page } from '@playwright/test';
import { me, table, tables } from './tables';

/** The moment every picture is taken at. */
export const NOW = Date.parse('2026-11-01T19:00:00Z');
export const players = ['小明', 'Ann', 'Ben', '小雨', 'Cathy'].map((name, i) => ({ id: `p${i}`, name }));
/** A jar with something in it: made up for these pictures. */
const wish = (id: number, text: string, more: Record<string, unknown> = {}) => ({ id, text, desc: '', rules: '', kind: 'game', paper: id % 7, name: '', votes: 0, status: 'new', at: 1793480000000 + id * 60_000, voted: false, mine: false, ...more });
const wishes = [
  wish(1, '测试愿望：站里的一个点子', { en: 'A test wish: one of our own ideas', house: true }),
  wish(2, '测试愿望二', { en: 'Test wish two', votes: 12, name: '小明' }),
  wish(3, '测试愿望三：长一点的一句话，看看两行放不放得下', { en: 'Test wish three: a longer line, to see that two rows of it fit', votes: 5, status: 'planned', voted: true }),
  wish(4, 'Test wish four, in English', { zh: '测试愿望四，用英文写的', votes: 3, name: 'Ann' }),
  wish(5, '测试愿望五', { en: 'Test wish five', house: true, kind: 'feature' }),
  wish(6, '测试愿望六', { en: 'Test wish six', votes: 1, mine: true, voted: true, claimed: false, mail: false }),
  wish(7, '测试愿望七', { en: 'Test wish seven', house: true }),
  wish(8, '测试愿望八', { en: 'Test wish eight', votes: 2 }),
  wish(9, '测试愿望九，已经成真', { en: 'Test wish nine, come true', status: 'done', made: '/g/limbo' }),
];
/** The same weather all along for these cities (made up): °C, clouds in tenths, what falls (shared/sky.ts). */
const skies = Object.fromEntries(
  Object.entries({ vancouver: [9, 10, 'r'], toronto: [-2, 9, 's'], paris: [7, 9, 'f'], london: [8, 7, 'd'], tokyo: [12, 1, '-'], sydney: [21, 10, 't'], harbin: [-14, 9, 's'], chengdu: [11, 10, 'f'], hangzhou: [13, 3, '-'], xian: [6, 6, '-'], hongkong: [24, 10, 'p'] } as Record<string, [number, number, string]>).map(([id, [t, c, w]]) => {
    const h = Array.from({ length: 60 }, (_, i) => i);
    return [id, { from: 498210, h, t: h.map(() => t), c: c.toString(11).repeat(60), w: w.repeat(60) }];
  }),
);
export const test = base.extend<{ isolatedNetwork: void }>({
  isolatedNetwork: [async ({ context, page, baseURL }, use) => {
    const unexpected: string[] = [];
    const replies: Record<string, unknown> = {
      '/status': { paused: false },
      '/auth/restore': {},
      '/auth/keep': {},
      '/auth/code': { sent: true },
      '/wishes': { wishes },
      '/scenes': { scenes: [] },
      '/fx': { rates: { USD: 1, CAD: 1.4, CNY: 7.2, HKD: 7.8 }, at: 1793491200000, source: 'Visual fixture' },
      '/sky': { at: 1793559600000, cities: skies },
      // the owner's edits to the site's words (lib/copy.ts): none, so every screen shows the code's own
      '/copy': { zh: {}, en: {} },
    };
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      const toy = /^\/api\/figure\/(utoytoytoy\d)\/seat$/.exec(url.pathname);
      if (toy) {
        await route.fulfill({ path: `tests/fixtures/seats/${toy[1]}.jpg`, headers: { 'Access-Control-Allow-Origin': '*' } });
      } else if (url.pathname.startsWith('/api/')) {
        const path = url.pathname.slice(4);
        if (!(path in replies)) unexpected.push(`API ${route.request().method()} ${path}`);
        await route.fulfill({ json: replies[path] ?? {} });
      } else if (url.pathname === '/when/api/weather') {
        // what the big screen's window asks 约时间's Worker (src/tv/weather.ts): partly cloudy
        await route.fulfill({ json: { at: NOW, periods: [], hours: [{ at: NOW, icon: 2, chance: 0, temp: 9 }] } });
      } else if (url.origin === baseURL) {
        await route.continue();
      } else if (url.hostname === 'rooms.changle.ca' && url.pathname.endsWith('/info')) {
        const seats = tables[url.pathname.split('/')[2]]?.seats ?? [];
        await route.fulfill({ json: { exists: !!seats.length, seated: seats.length, online: seats.length, host: seats[0]?.name ?? '', game: null, full: false, table: seats.map((s, i) => ({ c: s.c, h: s.h, on: s.on, ...(i ? {} : { host: true }) })) } });
      } else {
        unexpected.push(`External ${url.origin}${url.pathname}`);
        await route.abort();
      }
    });
    await context.routeWebSocket('**/*', ws => {
      // Synthetic lobbies, on the TV and on a phone; no socket ever connects to a server.
      ws.onMessage(raw => {
        // (a phone asking whether the line is up: shared/protocol.ts, LINE_ASK)
        if (raw === '?') return ws.send('!');
        const message = JSON.parse(String(raw));
        const code = new URL(ws.url()).pathname.split('/')[2];
        const at = tables[code];
        if (message.t === 'hello' && !message.screen && at) return ws.send(JSON.stringify({
          t: 'room', now: 1793559600000,
          room: { code, you: me, host: at.seats[0].id, seats: at.seats, penalty: '', front: at.front ?? 0, game: null, playing: null, screens: 0, v: 1, ...(at.night ? { night: at.night } : {}) },
        }));
        if (message.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: message.c, s: 1793559600000 }));
        if (message.t === 'hello' && message.screen) ws.send(JSON.stringify({
          t: 'room', now: 1793559600000,
          room: { code, you: '', host: 'p0', seats: table(5, -1, { 1: { want: 'king' } }), penalty: '', front: 0, game: null, playing: null, screens: 1, v: 1 },
        }));
      });
    });
    await page.clock.setFixedTime(new Date(NOW));
    await context.addInitScript(() => {
      let seed = 20261101;
      Math.random = () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      // Room codes use Web Crypto rather than Math.random. This isolated test context
      // has no credentials or real network; seed those UI identifiers separately.
      let codeSeed = 42;
      Object.defineProperty(crypto, 'getRandomValues', { value: (values: Uint32Array) => {
        for (let i = 0; i < values.length; i++) {
          codeSeed = (Math.imul(1664525, codeSeed) + 1013904223) >>> 0;
          values[i] = codeSeed;
        }
        return values;
      } });
      localStorage.setItem('lazysusan.pid', 'visual-phone');
      localStorage.setItem('changle.screen', 'tv-visualfixture');
      sessionStorage.setItem('changle.entered', '1');
    });
    await use();
    expect(unexpected, 'Every API and external request must have an explicit fixture').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** 开局 as anyone gets there: the bar's button, then everybody round this one phone (home/Ways.tsx). What to play, how many, and `.start-go`. */
export async function onePhone(page: Page) {
  await page.locator('.dock-join').click();
  await page.locator('.way.is-one').click();
  await expect(page.locator('.start-go')).toBeVisible();
}
/** … and off it goes, with the game at the front of the table. */
export async function play(page: Page) {
  await onePhone(page);
  await page.locator('.start-go').click();
}
