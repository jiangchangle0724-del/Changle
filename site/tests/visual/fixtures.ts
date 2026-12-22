import { test as base, expect } from '@playwright/test';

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
      } else {
        unexpected.push(`External ${url.origin}${url.pathname}`);
        await route.abort();
      }
    });
    await context.routeWebSocket('**/*', ws => {
      // Synthetic TV lobby; no socket ever connects to a server.
      ws.onMessage(raw => {
        const message = JSON.parse(String(raw));
        if (message.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: message.c, s: 1793559600000 }));
        if (message.t === 'hello' && message.screen) ws.send(JSON.stringify({
          t: 'room', now: 1793559600000,
          room: { code: new URL(ws.url()).pathname.split('/')[2], you: '', host: 'p0', seats: players.map(p => ({ ...p, on: true })), penalty: '', front: 0, game: null, playing: null, screens: 1, v: 1 },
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
