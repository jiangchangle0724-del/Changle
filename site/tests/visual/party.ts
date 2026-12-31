import type { Page, WebSocketRoute } from '@playwright/test';
import { freshRoom, RoomEngine } from '../../src/shared/engine/room';
import type { Action } from '../../src/shared/protocol';
import { NOW } from './fixtures';

/** This phone at the table (`table`): it is the host's. */
export const ME = 'visual-phone';
/**
 * A table of four that goes by the real rules (src/shared/engine), for a phone or a TV of the tests: `does` is somebody at it
 * doing something on their own phone, `asked` what this one has asked for (that part isn't played: a test does it if it wants),
 * `says` what a big screen opened by the test tells the room. `tv`: there is one at the table already; `big`: one comes or
 * goes, or can't be heard yet; `ears` what one opened by the test has told the table of its own sound.
 */
export async function table(page: Page, CODE: string, { tv = false } = {}) {
  let seed = 7;
  // (its clock goes on by itself, and a little with everything somebody does: nobody's phone may send too often)
  const began = Date.now();
  let more = 0;
  const clock = () => NOW + Date.now() - began + more;
  const room = new RoomEngine(freshRoom(CODE, NOW), { now: clock, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
  for (const [pid, name] of [[ME, '小雨'], ['p1', 'jj'], ['p2', 'Ann'], ['p3', 'Ben']]) room.hello(pid, name, pid === ME);
  room.flush();
  const lines = new Map<WebSocketRoute, string>();
  const asked: Action[] = [];
  const ears: boolean[] = [];
  let screen = '';
  let unheard = false;
  room.setScreens(tv ? 1 : 0);
  room.flush();
  const tell = (out = room.flush()) => {
    for (const [ws, pid] of lines) {
      for (const e of out.events) ws.send(JSON.stringify({ t: 'event', e, now: clock() }));
      ws.send(JSON.stringify({ t: 'room', now: clock(), room: { ...room.view(pid), screens: pid === ME && !tv ? 0 : 1, ...(unheard ? { unheard } : {}) } }));
    }
  };
  await page.route(/rooms\.changle\.ca\/room\/\w+\/info/, route => route.fulfill({ json: room.info() }));
  await page.routeWebSocket('**/*', ws => {
    ws.onMessage(raw => {
      if (raw === '?') return ws.send('!');
      const m = JSON.parse(String(raw)) as { t: string; c?: number; pid: string; screen?: boolean; a?: Action; on?: boolean };
      if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: clock() }));
      if (m.t === 'act' && m.a) asked.push(m.a);
      if (m.t === 'ears') ears.push(!!m.on);
      if (m.t !== 'hello') return;
      if (m.screen) {
        room.screenHello(m.pid, false);
        screen = m.pid;
      }
      lines.set(ws, m.pid);
      tell();
    });
  });
  await page.addInitScript(({ code, me }) => {
    localStorage.setItem('lazysusan.name', '小雨');
    localStorage.setItem('lazysusan.pid', me);
    sessionStorage.setItem(`changle.table.${code}`, me);
  }, { code: CODE, me: ME });
  /** one of the others does something on their phone */
  const does = (pid: string, a: Action) => {
    more += 200;
    room.act(pid, a);
    tell();
  };
  /** the big screen tells the room something */
  const says = (g: { x: string; [k: string]: unknown }) => {
    more += 200;
    room.screenAct(screen, g);
    tell();
  };
  const big = (on: boolean, deaf = false) => {
    tv = on;
    unheard = deaf;
    room.setScreens(on ? 1 : 0);
    tell();
  };
  return { does, asked, says, big, ears };
}
