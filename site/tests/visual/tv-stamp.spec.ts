import type { WebSocketRoute } from '@playwright/test';
import { freshRoom, RoomEngine } from '../../src/shared/engine/room';
import type { RoomEvent } from '../../src/shared/protocol';
import { expect, test } from './fixtures';

/**
 * A penalty has the big screen for a breath, and who it landed on is all anybody looks for: every name, whoever drinks and the
 * word are in the picture, however many they are, in both languages. (Until 2026-12-26 they stood beside the word: of three the
 * first name and the last of the drinkers were off the screen, of two one was with "Drink", and four went out at the top.)
 */
const NAMES = ['Charlotte Wong', '欧阳娜娜子', '大鹏展翅九万里', 'Alexander', 'Christopher', '小雨', '老K', 'Jo', '妮妮', 'Kevin'];
const HATS = ['bunny', 'cat', 'beanie', 'halo', 'party', 'flower', 'bow', 'egg', 'horns', 'chef'] as const;
const NOW = Date.parse('2026-11-01T19:00:00Z');

for (const lang of ['zh', 'en'] as const)
  test(`${lang}: whoever a penalty lands on is in the picture, one of them or ten`, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === baseURL && !url.pathname.includes('/api/') ? route.fallback() : route.fulfill({ json: {} });
    });
    await page.clock.install({ time: NOW });
    await page.addInitScript(l => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: l, sound: false, music: false, players: [], customPenalty: '' })), lang);
    const table = new RoomEngine(freshRoom('STMP', NOW), { now: () => NOW, rand: () => 0.4 });
    NAMES.forEach((name, i) => table.hello(`p${i}`, name, i === 0));
    let line: WebSocketRoute | undefined;
    let playing = 'undercover';
    let penalty = '';
    const room = () => {
      const seen = table.view('');
      const seats = seen.seats.map((s, i) => ({ ...s, h: HATS[i] }));
      line!.send(JSON.stringify({ t: 'room', now: NOW, room: { ...seen, seats, playing, penalty, screens: 1 } }));
    };
    await page.routeWebSocket('**/*', ws => {
      line = ws;
      ws.onMessage(raw => {
        if (raw === '?') return ws.send('!');
        const m = JSON.parse(String(raw)) as { t: string; c?: number };
        if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: NOW }));
        if (m.t === 'hello') room();
      });
    });
    const says = (e: RoomEvent) => line!.send(JSON.stringify({ t: 'event', now: NOW, e }));
    const stamp = page.locator('.tv-stamp');
    /** What of the stamp is off the screen, or under 流氓十三张's hostess when she stands there. */
    const lost = () => stamp.evaluate(el => {
      const her = document.querySelector('.tv-lady .xj-her')?.getBoundingClientRect();
      return [...el.querySelectorAll('b, .fig, .rg-drinkers > *, .tv-stamp-big, .tv-stamp-second, .tv-stamp-more, .tv-stamp-note, .glass-wrap')].flatMap(x => {
        const r = x.getBoundingClientRect();
        const off = r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || (her && r.right > her.left + r.width * 0.2);
        return off ? [`${x.textContent || x.className} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`] : [];
      });
    });
    await page.goto('/tv/STMP');
    await expect(page.locator('#shell')).toHaveCount(0);
    await expect(page.locator('.tv-canvas')).toContainText(lang === 'zh' ? '谁是卧底' : 'Undercover');
    let id = 0;
    // whoever stands there and a glass; whoever drinks it, in their own picture; the table's own penalty, in words
    for (const [game, own] of [['undercover', ''], ['superlatives', ''], ['undercover', '唱一首歌，唱到大家满意为止'], ['superlatives', '唱一首歌，唱到大家满意为止']])
      for (const n of [1, 2, 3, 4, 6, 8, 10]) {
        [playing, penalty] = [game, own];
        room();
        says({ k: 'penalty', id: `x${id++}`, who: NAMES.slice(0, n).map((_, i) => `p${i}`), kind: n === 10 ? 'everyone' : 'sip', note: { zh: '看世界杯喊破嗓子', en: 'Lost their voice at the World Cup' } });
        await expect(stamp).toBeVisible();
        await expect(stamp.locator('b')).toHaveText(NAMES.slice(0, n > 8 ? 7 : n));
        expect(await lost(), `${game}, ${n}${own && ', in words'}`).toEqual([]);
        await page.clock.fastForward(4_000);
        await expect(stamp).toHaveCount(0);
      }
    // 流氓十三张's hostess comes on at the side: they move over for her
    [playing, penalty] = ['rogue', ''];
    room();
    for (const n of [1, 3, 10]) {
      says({ k: 'lady', pid: 'p0', pen: 'x', line: 'strong' });
      await expect(page.locator('.tv-lady')).toBeVisible();
      says({ k: 'penalty', id: `x${id++}`, who: NAMES.slice(0, n).map((_, i) => `p${i}`), kind: 'sip' });
      await expect(stamp).toBeVisible();
      await expect.poll(lost, { message: `beside the hostess, ${n}` }).toEqual([]);
      await page.clock.fastForward(4_000);
      await expect(stamp).toHaveCount(0);
    }
    await page.close();
  });
