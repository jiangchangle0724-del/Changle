import { test as base, expect } from '@playwright/test';

const HATS = ['party', 'chef', 'cat', 'steamer', 'bunny', 'shades', 'egg', 'sprout', 'phones', 'flower', 'beanie', 'halo', 'horns', 'bow', 'party'];
/** (dressed already: hats dealt at random would be drawn from the same seeded numbers as everything after them) */
export const players = ['小明', 'Ann', 'Ben', '小雨', 'Cathy'].map((name, i) => ({ id: `p${i}`, name, c: i, h: HATS[i] }));
/**
 * Online tables that exist only here, by their code: who is there, and where this phone ("me") sits. At DDDD
 * it has no name yet, so it stands at the door and asks who is there (`/info`).
 */
const me = 'visual-phone';
const NAMES = ['小明', 'Ann', 'Ben', '小雨', 'Cathy', '阿May', 'Ken', '思琪', 'Leo', '大雄', 'Nina', '阿强', 'Sophie', '老王', 'Alexander'];
const COLORS = [4, 1, 9, 2, 10, 3, 5, 0, 6, 8, 11, 12, 13, 7, 14];
const table = (n: number, mine: number, more: Record<number, object> = {}) =>
  Array.from({ length: n }, (_, i) => ({ id: i === mine ? me : `p${i}`, name: NAMES[i], on: true, c: COLORS[i], h: HATS[i], ...more[i] }));
const night = {
  games: [{ g: 'king', ms: 540000 }, { g: 'undercover', ms: 900000 }], last: null,
  people: table(6, 0).map((s, i) => ({ id: s.id, name: s.name, c: s.c, h: s.h, games: 2, won: [2, 0, 1, 0, 0, 0][i], pens: [1, 4, 0, 2, 1, 2][i], reacts: [0, 1, 6, 0, 2, 0][i], pokes: 0 })),
};
const tables: Record<string, { seats: ReturnType<typeof table>; host?: string; front?: number; night?: object }> = {
  HHHH: { seats: table(6, 0, { 2: { want: 'king' }, 4: { want: 'king' }, 5: { on: false } }), night },
  GGGG: { seats: table(5, 3, { 1: { want: 'draw' } }), front: 4 },
  SSSS: { seats: table(1, 0) },
  FFFF: { seats: table(15, 6) },
  DDDD: { seats: table(4, -1) },
};

export const test = base.extend<{ isolatedNetwork: void }>({
  isolatedNetwork: [async ({ context, page, baseURL }, use) => {
    const unexpected: string[] = [];
    const replies: Record<string, unknown> = {
      '/status': { paused: false },
      '/auth/restore': {},
      '/auth/keep': {},
      '/auth/code': { sent: true },
      '/wishes': { wishes: [] },
      '/scenes': { scenes: [] },
      '/fx': { rates: { USD: 1, CAD: 1.4, CNY: 7.2, HKD: 7.8 }, at: 1793491200000, source: 'Visual fixture' },
      // the owner's edits to the site's words (lib/copy.ts): none, so every screen shows the code's own
      '/copy': { zh: {}, en: {} },
    };
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith('/api/')) {
        const path = url.pathname.slice(4);
        if (!(path in replies)) unexpected.push(`API ${route.request().method()} ${path}`);
        await route.fulfill({ json: replies[path] ?? {} });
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
    await page.clock.setFixedTime(new Date('2026-11-01T19:00:00Z'));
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
