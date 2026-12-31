// A tap is never lost to a dead socket (client/net.ts): an answer the room doesn't answer within a
// moment, or one tapped while the socket is down, brings a new socket at once, and goes again on it if
// the room is still waiting for that question. And no phone sits on a dead line: a page on screen asks
// whether it's up, and an attempt to connect that comes to nothing is given up and begun again.
// A fake WebSocket and fake clocks stand in for the phone.
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { LINE_ASK, LINE_OK, type ClientMsg, type ServerMsg } from "../src/room/protocol";

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: ClientMsg[] = [];
  /** How often it was asked whether it's up; and whether it says so (a room's server from before that doesn't). */
  asks = 0;
  answers = false;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    if (data !== LINE_ASK) return void this.sent.push(JSON.parse(data));
    this.asks++;
    if (this.answers) this.onmessage?.({ data: LINE_OK });
  }
  close() {
    this.readyState = 3;
  }
  /** The room opens it. */
  up() {
    this.readyState = 1;
    this.onopen?.();
  }
  /** The room says something on it. */
  say(msg: ServerMsg) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  /** It closes, and says so. */
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
  acts() {
    return this.sent.filter((m) => m.t === "act");
  }
}

const listeners: Record<string, () => void> = {};
const page = { visibilityState: "visible" as "visible" | "hidden" };
const g = globalThis as unknown as Record<string, unknown>;

beforeEach(() => {
  FakeSocket.all = [];
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  g.WebSocket = FakeSocket;
  g.location = { href: "https://changle.ca/trip/r/ABCD", protocol: "https:", hostname: "changle.ca", search: "" };
  g.document = {
    get visibilityState() {
      return page.visibilityState;
    },
    addEventListener: (k: string, f: () => void) => (listeners[k] = f),
    removeEventListener: () => {},
  };
  g.window = { addEventListener: (k: string, f: () => void) => (listeners[k] = f), removeEventListener: () => {} };
});
afterEach(() => mock.timers.reset());

/** A view of the room whose game waits for question `d`. */
const view = (d: number) => ({ t: "view", view: { game: { decision: d } } }) as unknown as ServerMsg;
const endTurn = (d: number): ClientMsg => ({ t: "act", d, a: {}, seat: 0 });

async function connected() {
  const { connectWs } = await import("../src/client/net");
  const conn = connectWs("ABCD", { cid: "c", key: "k", name: "甲", lang: "zh", role: "player" }, { onMsg: () => {}, onStatus: () => {} });
  const first = FakeSocket.all[0];
  first.up();
  first.say(view(5));
  return { conn, first };
}

test("an answer on a socket that has died goes again on a new one, at once", async () => {
  const { conn, first } = await connected();
  conn.send(endTurn(5));
  assert.equal(first.acts().length, 1);
  mock.timers.tick(2999);
  assert.equal(FakeSocket.all.length, 1, "a moment to answer");
  mock.timers.tick(2);
  assert.equal(FakeSocket.all.length, 2, "no answer in 3 s: a new socket, without waiting for the old one to close");
  const next = FakeSocket.all[1];
  next.up();
  next.say(view(5));
  assert.deepEqual(next.acts(), [endTurn(5)], "the room still waits for it: it goes again");
  conn.close();
});

test("one the room had already isn't sent again (it moved on), nor on a live socket", async () => {
  const { conn, first } = await connected();
  conn.send(endTurn(5));
  mock.timers.tick(3001);
  const next = FakeSocket.all[1];
  next.up();
  next.say(view(6));
  assert.deepEqual(next.acts(), [], "the game moved on: not again");
  // (a live socket: the room answers, nothing goes twice and no new socket comes)
  next.say(view(6));
  conn.send(endTurn(6));
  next.say(view(6));
  mock.timers.tick(10_000);
  assert.equal(FakeSocket.all.length, 2);
  assert.deepEqual(next.acts(), [endTurn(6)]);
  assert.equal(first.acts().length, 1);
  conn.close();
});

test("tapped while the socket is down: a new one at once, and the answer goes on it", async () => {
  const { conn, first } = await connected();
  first.drop();
  conn.send(endTurn(5));
  assert.equal(FakeSocket.all.length, 2, "not at the end of the backoff");
  const next = FakeSocket.all[1];
  next.up();
  next.say(view(5));
  assert.deepEqual(next.acts(), [endTurn(5)]);
  conn.close();
});

test("back from the lock screen, a ping finds a dead socket out at once", async () => {
  const { conn, first } = await connected();
  page.visibilityState = "hidden";
  listeners.visibilitychange();
  mock.timers.tick(20_000);
  const pings = first.sent.length;
  page.visibilityState = "visible";
  listeners.visibilitychange();
  assert.deepEqual(first.sent.slice(pings), [{ t: "ping" }], "a ping as the page comes back");
  mock.timers.tick(3001);
  assert.equal(FakeSocket.all.length, 2, "no pong: a new socket");
  // (one that answers is kept)
  const next = FakeSocket.all[1];
  next.up();
  next.say(view(5));
  page.visibilityState = "hidden";
  listeners.visibilitychange();
  mock.timers.tick(20_000);
  page.visibilityState = "visible";
  listeners.visibilitychange();
  next.say({ t: "pong", now: 0 });
  mock.timers.tick(10_000);
  assert.equal(FakeSocket.all.length, 2);
  conn.close();
});

test("sent again once at most: an answer the room never answers doesn't keep opening sockets", async () => {
  const { conn } = await connected();
  conn.send(endTurn(5));
  for (let i = 1; i <= 3; i++) {
    mock.timers.tick(3001);
    const s = FakeSocket.all[i];
    if (!s) break;
    s.up();
    s.say(view(5));
  }
  assert.equal(FakeSocket.all.length, 3, "the first socket, the one it went again on, and one more when that stayed quiet too");
  assert.deepEqual(FakeSocket.all[2].acts(), []);
  conn.close();
});

/** A line that answers when it's asked, up and in its room; and what the page said of itself, in order. */
async function online() {
  const { connectWs } = await import("../src/client/net");
  const said: string[] = [];
  page.visibilityState = "visible";
  const conn = connectWs("ABCD", { cid: "c", key: "k", name: "甲", lang: "zh", role: "player" }, { onMsg: () => {}, onStatus: (st) => said.push(st) });
  const up = (s = FakeSocket.all.at(-1)!) => {
    s.answers = true;
    s.up();
    s.say(view(5));
    return s;
  };
  return { conn, said, up, last: () => FakeSocket.all.at(-1)! };
}

test("an attempt that comes to nothing is given up after six seconds, and the next ones in a row have longer", async () => {
  const { conn, said, up, last } = await online();
  up().drop();
  mock.timers.tick(400);
  assert.equal(FakeSocket.all.length, 2, "the line's lost: it tries again");
  const made: number[] = [Date.now()];
  for (let i = 0; i < 900; i++) {
    const n = FakeSocket.all.length;
    mock.timers.tick(50);
    if (FakeSocket.all.length > n) made.push(Date.now());
  }
  const waits = made.slice(1).map((at, i) => at - made[i]);
  assert.deepEqual(waits.map((w) => Math.round(w / 500) / 2), [6, 9, 14, 14], `${waits}`);
  assert.equal(said.at(-1), "reconnecting", "all that while the page says so");
  assert.ok(FakeSocket.all.slice(1, -1).every((s) => s.readyState === 3 && !s.onopen), "each let go of, and not listened to any more");
  // (through at last: the count starts afresh)
  up();
  assert.equal(said.at(-1), "open");
  last().drop();
  mock.timers.tick(400);
  const n = FakeSocket.all.length;
  mock.timers.tick(5500);
  assert.equal(FakeSocket.all.length, n);
  mock.timers.tick(600);
  assert.equal(FakeSocket.all.length, n + 1);
  conn.close();
  mock.timers.tick(60_000);
  assert.equal(FakeSocket.all.length, n + 1, "gone from the room, nothing tries");
});

test("the network's back: an attempt from before it isn't waited for, and a line that's up is left alone", async () => {
  const { conn, up, last } = await online();
  up().drop();
  mock.timers.tick(400);
  const old = last();
  listeners.online();
  assert.equal(FakeSocket.all.length, 3);
  assert.equal(old.readyState, 3);
  up();
  listeners.online();
  assert.equal(FakeSocket.all.length, 3);
  conn.close();
});

test("a line that has died without a word is found out in some ten seconds, with nobody tapping", async () => {
  const { conn, said, up } = await online();
  const line = up();
  mock.timers.tick(120_000);
  assert.equal(FakeSocket.all.length, 1, "one that answers is kept, however little happens in the room");
  assert.ok(line.asks >= 28 && line.asks <= 31, `asked every four seconds (${line.asks})`);
  line.answers = false;
  const died = Date.now();
  while (FakeSocket.all.length === 1 && Date.now() - died < 60_000) mock.timers.tick(100);
  assert.ok(Date.now() - died <= 14_000, `${Date.now() - died} ms`);
  assert.equal(said.at(-1), "connecting", "at once, not at the end of a wait");
  conn.close();
});

test("a page that was busy for a while listens to what's waiting before it gives a line up; a hidden one asks nothing", async () => {
  const { conn, up } = await online();
  const line = up();
  mock.timers.tick(4000);
  // (nothing ran for twelve seconds: only the clock went on, and an ask's answer is waiting to be heard)
  const clock = Date.now;
  Date.now = () => clock() + 12_000;
  line.answers = false;
  mock.timers.tick(4000);
  assert.equal(FakeSocket.all.length, 1);
  line.answers = true;
  line.say(view(5));
  mock.timers.tick(20_000);
  assert.equal(FakeSocket.all.length, 1);
  Date.now = clock;
  page.visibilityState = "hidden";
  const asks = line.asks;
  mock.timers.tick(20_000);
  assert.equal(line.asks, asks);
  page.visibilityState = "visible";
  conn.close();
});

test("a room's server from before it could say so: its line has its pings, and forty seconds", async () => {
  const { conn, first } = await connected();
  const from = Date.now();
  for (let i = 0; i < 6; i++) {
    mock.timers.tick(10_000);
    first.say({ t: "pong", now: 0 });
  }
  assert.ok(first.asks > 10);
  mock.timers.tick(30_000);
  assert.equal(FakeSocket.all.length, 1, `${Date.now() - from}`);
  mock.timers.tick(30_000);
  assert.equal(FakeSocket.all.length, 2);
  conn.close();
});
