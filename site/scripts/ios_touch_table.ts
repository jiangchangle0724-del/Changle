/**
 * A table inside the page itself, for plays in the iPhone simulator (ios_touch.mjs): GitHub's Macs can hardly run a phone, and
 * with the table's server beside it the line to it broke again and again (2027-01-02). The table goes by the real rules
 * (src/shared/engine); its people are made up, sit round it in the order they are named, each on the right of the one before,
 * and can count off (报数: online/table/Count.tsx). 老王 never presses: his phone is in his coat.
 *
 * A play bundles it and puts it first in the page (ios_touch/count-off.mjs, which leaves the games out: only the lobby is needed).
 *
 * What happens goes by the first letter of the table's code: C, the newcomer gets the crown a moment after sitting down; T, they
 * have counted off before anybody else comes.
 */
import { freshRoom, RoomEngine } from "../src/shared/engine/room";

const NAMES = ["阿强", "小美", "老王", "Kelly", "大卫"];
const HATS = ["chef", "cat", "bunny", "shades", "egg"] as const;
const SLEEPS = "老王";
const idOf = (i: number) => `count${String(i).padStart(2, "0")}aaaaaaaaaaaa`;

function seat(code: string) {
  const now = () => Date.now();
  const room = new RoomEngine(freshRoom(code, now()), { now, rand: () => Math.random() });
  NAMES.forEach((name, i) => room.hello(idOf(i), name, i === 0, null, { c: (i * 4 + 3) % 15, h: HATS[i] }));
  if (code[0] === "T") {
    room.act(idOf(0), { a: "line" });
    for (let i = 1; i < NAMES.length; i++) room.act(idOf(i), { a: "here", after: idOf(i - 1) });
  }
  room.flush();
  const lines = new Map<Line, string>();
  let crowned = false;
  let said = "";
  const tell = () => {
    const out = room.flush();
    for (const [line, pid] of lines) {
      for (const e of out.events) line.tell({ t: "event", e, now: now() });
      line.tell({ t: "room", now: now(), room: { ...room.view(pid), screens: 0 } });
    }
    think();
  };
  const does = (i: number, a: Parameters<RoomEngine["act"]>[1], ms: number) =>
    setTimeout(() => {
      room.act(idOf(i), a);
      tell();
    }, ms);
  const think = () => {
    const guest = [...lines.values()][0];
    if (code[0] === "C" && guest && !crowned) {
      crowned = true;
      does(0, { a: "makeHost", pid: guest }, 3000);
    }
    const counted = room.d.line;
    if (!counted) return void (said = "");
    const last = counted[counted.length - 1] ?? "";
    // (whoever sits on the right of the one who has just said so; after the newcomer, the first of them)
    const next = NAMES.findIndex((_, i) => idOf(i) === last) + 1;
    if (said === last || next >= NAMES.length || counted.includes(idOf(next))) return;
    said = last;
    if (NAMES[next] !== SLEEPS) does(next, { a: "here", after: last }, 900);
  };
  setInterval(() => {
    // (a count that nobody presses in for 75 seconds is given up: a slow Mac's finger needs longer than that)
    if (room.d.line) return;
    const was = room.d.v;
    room.due();
    const out = room.flush();
    if (out.changed || out.events.length || room.d.v !== was) tell();
  }, 400);
  return {
    info: () => room.info(),
    take(line: Line, m: { t: string; c?: number; pid?: string; name?: string; create?: boolean; look?: never; a?: never }) {
      if (m.t === "ping") return line.tell({ t: "pong", c: m.c, s: now() });
      if (m.t === "hello" && m.pid) {
        room.hello(m.pid, m.name ?? "", !!m.create, null, m.look);
        lines.set(line, m.pid);
        line.tell({ t: "strokes", list: [] });
      } else if (m.t === "act" && m.a && lines.has(line)) room.act(lines.get(line)!, m.a);
      else return;
      tell();
    },
    leave: (line: Line) => void lines.delete(line),
  };
}

const tables = new Map<string, ReturnType<typeof seat>>();
const tableOf = (url: string) => {
  const code = /\/room\/([A-Z0-9]{4})\//.exec(url)?.[1];
  if (!code) return null;
  if (!tables.has(code)) tables.set(code, seat(code));
  return tables.get(code)!;
};

/** What the page takes for its line to the server. */
class Line {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  readyState = 0;
  bufferedAmount = 0;
  binaryType = "arraybuffer";
  onopen?: (e: Event) => void;
  onmessage?: (e: MessageEvent) => void;
  onclose?: (e: CloseEvent) => void;
  onerror?: (e: Event) => void;
  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.(new Event("open"));
    }, 60);
  }
  tell(what: object | string) {
    const data = typeof what === "string" ? what : JSON.stringify(what);
    setTimeout(() => this.readyState === 1 && this.onmessage?.(new MessageEvent("message", { data })), 20);
  }
  send(raw: string) {
    if (raw === "?") return this.tell("!");
    tableOf(this.url)?.take(this, JSON.parse(raw));
  }
  close() {
    this.readyState = 3;
    tableOf(this.url)?.leave(this);
    this.onclose?.(new CloseEvent("close", { code: 1000 }));
  }
}

const real = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
  if (!/^rooms\./.test(url.hostname)) return real(input, init);
  const table = /\/info$/.test(url.pathname) ? tableOf(`${url.pathname.slice(0, -4)}/`) : null;
  return Promise.resolve(Response.json(table ? table.info() : {}));
};
Object.assign(window, { WebSocket: Line });

/** What moved the page, for a play to read when it isn't where it should be: [ms, what, how far down it is, how far the screen is pushed, how tall that is]. */
const moves: [number, string, number, number, number][] = [];
Object.assign(window, { moves });
const seen = window.visualViewport;
const note = (what: string) => {
  const last = moves[moves.length - 1];
  const now = [Math.round(window.scrollY), Math.round(seen?.offsetTop ?? 0), Math.round(seen?.height ?? 0)] as const;
  if (last?.[1] === what && last.slice(2).join() === now.join()) return;
  moves.push([Math.round(performance.now()), what, ...now]);
  if (moves.length > 60) moves.shift();
};
for (const what of ["resize", "scroll"]) seen?.addEventListener(what, () => note(`screen ${what}`));
for (const what of ["scroll", "touchstart", "focusin", "focusout", "submit"]) window.addEventListener(what, () => note(what), { capture: true, passive: true });
setInterval(() => note("-"), 500);
