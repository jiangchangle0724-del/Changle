// A tap is never lost to a dead socket (client/net.ts): an answer the room doesn't answer within a
// moment, or one tapped while the socket is down, brings a new socket at once, and goes again on it if
// the room is still waiting for that question. A fake WebSocket and fake clocks stand in for the phone.
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import type { ClientMsg, ServerMsg } from "../src/room/protocol";

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: ClientMsg[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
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
