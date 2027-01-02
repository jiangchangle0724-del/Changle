import type { Page, WebSocketRoute } from '@playwright/test';
import { freshRoom, RoomEngine } from '../../src/shared/engine/room';
import type { Action } from '../../src/shared/protocol';
import { NOW } from './fixtures';

/** This phone at the table (`table`): it is the host's. */
export const ME = 'visual-phone';
/**
 * A table of four that goes by the real rules (src/shared/engine), for a phone or a TV of the tests: `does` is somebody at it
 * doing something on their own phone, `asked` what this one has asked for (that part isn't played: a test does it if it wants),
 * `says` what a big screen opened by the test tells the room, `heard` whether anything can be heard from it (and `mutes` what it has
 * said of that itself). `tv`: there is one at the table already; `big`: one comes or goes, or can't be heard yet. `lay`: the game is
 * at this point now, which would take a test many turns to get to. `later`: so much time goes by for the room, and what was due is done
 * (`told`: and the page hears what time it is by now, for a test about a clock: its own stands still, fixtures.ts).
 * `state`: the game as only the room knows it (who is behind which card), for a test that has to find something.
 * `boss`: this phone is signed in to one of the site owner's accounts.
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
  const mutes: boolean[] = [];
  let screen = '';
  room.setScreens(tv ? 1 : 0);
  room.flush();
  const tell = (out = room.flush()) => {
    for (const [ws, pid] of lines) {
      for (const e of out.events) ws.send(JSON.stringify({ t: 'event', e, now: clock() }));
      ws.send(JSON.stringify({ t: 'room', now: clock(), room: { ...room.view(pid), screens: pid === ME && !tv ? 0 : 1 } }));
    }
  };
  await page.route(/rooms\.changle\.ca\/room\/\w+\/info/, route => route.fulfill({ json: room.info() }));
  await page.routeWebSocket('**/*', ws => {
    ws.onMessage(raw => {
      if (raw === '?') return ws.send('!');
      const m = JSON.parse(String(raw)) as { t: string; c?: number; pid: string; screen?: boolean; a?: Action; on?: boolean };
      if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: clock() }));
      if (m.t === 'act' && m.a) asked.push(m.a);
      if (m.t === 'mute') mutes.push(!!m.on);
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
    room.setScreens(on ? 1 : 0);
    room.setMute(on && deaf);
    tell();
  };
  /** the big screen can be heard, or not (yet) */
  const heard = (is: boolean) => {
    room.setMute(!is);
    tell();
  };
  const lay = (part: object) => {
    Object.assign(room.d.game!.s as object, part);
    tell();
  };
  const later = (ms: number, told = false) => {
    more += ms;
    room.due();
    if (told) for (const ws of lines.keys()) ws.send(JSON.stringify({ t: 'pong', c: NOW, s: clock() }));
    tell();
  };
  const state = () => room.d.game!.s;
  const boss = (pid = ME) => {
    room.setOwner(pid, true);
    tell();
  };
  return { does, asked, says, big, heard, mutes, lay, later, state, boss };
}
