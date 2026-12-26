import type { Page, WebSocketRoute } from '@playwright/test';
import { freshRoom, RoomEngine } from '../../src/shared/engine/room';
import type { Action } from '../../src/shared/protocol';
import { expect, NOW, test } from './fixtures';

/**
 * Somebody at the table says 想玩: the table turns to that game by itself, on the host's phone and on the TV, with whose
 * wish it is, and the host starts it from there. Steve, 2026-12-25, from a table with a TV: 「别的玩家点了想玩后，转盘会自动
 * 转到那个游戏，并且显示是谁想玩，我主持人这边可以开始」. The table here goes by the real rules (src/shared/engine); when it
 * turns and when it waits is in tests/engine.test.ts.
 */
const CODE = 'WSHH';
const ME = 'visual-phone';

async function table(page: Page) {
  let seed = 7;
  const room = new RoomEngine(freshRoom(CODE, NOW), { now: () => NOW, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
  for (const [pid, name] of [[ME, '小雨'], ['p1', 'jj'], ['p2', 'Ann'], ['p3', 'Ben']]) room.hello(pid, name, pid === ME);
  room.flush();
  const lines = new Map<WebSocketRoute, string>();
  const asked: Action[] = [];
  const tell = (out = room.flush()) => {
    for (const [ws, pid] of lines) {
      for (const e of out.events) ws.send(JSON.stringify({ t: 'event', e, now: NOW }));
      ws.send(JSON.stringify({ t: 'room', now: NOW, room: { ...room.view(pid), screens: pid === ME ? 0 : 1 } }));
    }
  };
  await page.route(/rooms\.changle\.ca\/room\/\w+\/info/, route => route.fulfill({ json: room.info() }));
  await page.routeWebSocket('**/*', ws => {
    ws.onMessage(raw => {
      if (raw === '?') return ws.send('!');
      const m = JSON.parse(String(raw)) as { t: string; c?: number; pid: string; screen?: boolean; a?: Action };
      if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: NOW }));
      if (m.t === 'act' && m.a) asked.push(m.a);
      if (m.t !== 'hello') return;
      if (m.screen) room.screenHello(m.pid, false);
      lines.set(ws, m.pid);
      tell();
    });
  });
  await page.addInitScript(({ code, me }) => {
    localStorage.setItem('lazysusan.name', '小雨');
    sessionStorage.setItem(`changle.table.${code}`, me);
  }, { code: CODE, me: ME });
  /** one of the others does something on their phone */
  const does = (pid: string, a: Action) => {
    room.act(pid, a);
    tell();
  };
  return { does, asked };
}

test("the host's table turns to what somebody wants, says who, and starts it", async ({ page }) => {
  const { does, asked } = await table(page);
  await page.goto(`/t/${CODE}`);
  await expect(page.locator('.pick-name')).toHaveText('真心话大冒险');
  does('p1', { a: 'want', game: 'undercover' });
  await expect(page.locator('.pick-name')).toHaveText('谁是卧底');
  await expect(page.locator('.lobby-fans')).toHaveText('jj想玩');
  const start = page.locator('.lobby-actions .btn-primary');
  await expect(start).toHaveText('开始');
  await start.click();
  await expect.poll(() => asked.at(-1)).toEqual({ a: 'start', game: 'undercover' });
  // (the host didn't turn it: nothing of theirs says so)
  expect(asked.filter(a => a.a === 'spin')).toEqual([]);
});

test('and so does the TV', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
  const { does } = await table(page);
  await page.goto(`/tv/${CODE}`);
  await expect(page.locator('.tv-lobby')).toContainText('真心话大冒险');
  does('p1', { a: 'want', game: 'undercover' });
  await expect(page.locator('.tv-lobby')).toContainText('谁是卧底');
  await expect(page.locator('.tv-cue')).toContainText('jj想玩这个');
  await page.close();
});
