// The phone's line to its room (net.ts), with a pretend socket and the clock in the test's hands.
import assert from "node:assert/strict";
import test, { mock } from "node:test";

type Handler = ((event: never) => void) | null;

class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  closed = false;
  onopen: Handler = null;
  onmessage: Handler = null;
  onerror: Handler = null;
  onclose: Handler = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  // (the test's side: the room answers, the line opens or goes)
  open() {
    this.readyState = 1;
    (this.onopen as (() => void) | null)?.();
  }
  say(message: object) {
    (this.onmessage as ((event: { data: string }) => void) | null)?.({ data: JSON.stringify(message) });
  }
  lose(code: number) {
    this.readyState = 3;
    (this.onclose as ((event: { code: number }) => void) | null)?.({ code });
  }
  pings() {
    return this.sent.filter((data) => data === '{"t":"ping"}').length;
  }
}

const listeners = new Set<() => void>();
const onlineAgain = new Set<() => void>();
const page = { visibilityState: "visible" as "visible" | "hidden" };
Object.assign(globalThis, {
  window: globalThis,
  addEventListener: (type: string, listener: () => void) => type === "online" && onlineAgain.add(listener),
  removeEventListener: (type: string, listener: () => void) => type === "online" && onlineAgain.delete(listener),
  location: { protocol: "http:", host: "phone.test", hostname: "phone.test" },
  WebSocket: FakeSocket,
  document: {
    get visibilityState() {
      return page.visibilityState;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener)
  }
});
const wake = () => {
  page.visibilityState = "visible";
  for (const listener of [...listeners]) listener();
};

const { openRoomClient } = await import("../src/client/net");

function connect() {
  FakeSocket.all = [];
  const statuses: string[] = [];
  const messages: unknown[] = [];
  const connection = openRoomClient("1234", "player", "me", "Me", "zh", (message) => messages.push(message), (status) => statuses.push(status));
  return { connection, statuses, messages, socket: () => FakeSocket.all[FakeSocket.all.length - 1] };
}

const START = 1_765_000_000_000;
/** the device's clock put forward (or back) by this much: the page's own clock (performance.now) isn't */
let jumped = 0;
test.beforeEach(() => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout", "Date"], now: START });
  jumped = 0;
  mock.method(performance, "now", () => Date.now() - START - jumped);
});
test.afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

test("one ping at a time, and its pong is its own: the trip is what it took", () => {
  const { connection, socket } = connect();
  socket().open();
  assert.equal(socket().pings(), 1);
  // no pong yet: no second ping on top of the first
  mock.timers.tick(2_000);
  assert.equal(socket().pings(), 1);
  mock.timers.tick(140);
  socket().say({ t: "pong" });
  assert.equal(connection.roundTrip?.(), 2_140);
  mock.timers.tick(2_000);
  assert.equal(socket().pings(), 2);
  mock.timers.tick(35);
  socket().say({ t: "pong" });
  assert.equal(connection.roundTrip?.(), 35);
  connection.close();
});

test("an open line that brings nothing for 6.5 s is let go and opened again", () => {
  const { connection, socket, statuses } = connect();
  const first = socket();
  first.open();
  // frames keep it alive
  for (let at = 0; at < 10_000; at += 50) {
    mock.timers.tick(50);
    first.say({ t: "view", view: {} });
  }
  assert.equal(FakeSocket.all.length, 1);
  // then nothing, not even the pongs
  mock.timers.tick(8_000);
  assert.equal(FakeSocket.all.length, 2, "a new line");
  assert.ok(first.closed && first.onmessage === null, "the old one let go, and not listened to");
  assert.deepEqual(statuses.slice(-2), ["offline", "connecting"]);
  connection.close();
});

test("a hidden page's silence isn't held against the line, and waking up gives it a fresh count", () => {
  const { connection, socket } = connect();
  socket().open();
  page.visibilityState = "hidden";
  mock.timers.tick(30_000);
  assert.equal(FakeSocket.all.length, 1);
  wake();
  mock.timers.tick(1_000);
  socket().say({ t: "pong" });
  mock.timers.tick(5_000);
  assert.equal(FakeSocket.all.length, 1);
  connection.close();
});

test("a phone that slept comes back to a line that only looks open: it has two and a half seconds to bring something", () => {
  const { connection, socket, statuses } = connect();
  const first = socket();
  first.open();
  first.say({ t: "pong" });
  const asked = first.pings();
  page.visibilityState = "hidden";
  mock.timers.tick(1_000);
  wake();
  assert.equal(first.pings(), asked + 1, "asked at once");
  mock.timers.tick(2_400);
  assert.equal(FakeSocket.all.length, 1);
  mock.timers.tick(200);
  assert.equal(FakeSocket.all.length, 2, "a new line");
  assert.ok(first.closed);
  assert.deepEqual(statuses.slice(-2), ["offline", "connecting"]);
  // (hidden again before the time's up: nothing is judged)
  socket().open();
  wake();
  page.visibilityState = "hidden";
  mock.timers.tick(5_000);
  assert.equal(FakeSocket.all.length, 2);
  page.visibilityState = "visible";
  connection.close();
  assert.equal(onlineAgain.size + listeners.size, 0, "nothing goes on listening");
});

test("knocking five seconds without an answer, it starts again: nobody says when an attempt has come to nothing", () => {
  const { connection, socket, statuses } = connect();
  const first = socket();
  mock.timers.tick(4_900);
  assert.equal(FakeSocket.all.length, 1);
  mock.timers.tick(200);
  assert.ok(first.closed && first.onopen === null);
  assert.equal(FakeSocket.all.length, 2, "at once: it has waited long enough");
  assert.deepEqual(statuses.slice(-2), ["offline", "connecting"]);
  // (one that comes through is left alone)
  socket().open();
  for (let at = 0; at < 6_000; at += 500) {
    mock.timers.tick(500);
    socket().say({ t: "pong" });
  }
  assert.equal(FakeSocket.all.length, 2);
  assert.equal(statuses[statuses.length - 1], "online");
  connection.close();
  mock.timers.tick(20_000);
  assert.equal(FakeSocket.all.length, 2);
});

test("a network so slow that five seconds aren't enough still gets in: each knock in a row has longer", () => {
  const { connection, socket } = connect();
  const made: number[] = [];
  for (let at = 0; at < 60_000; at += 100) {
    if (FakeSocket.all.length > made.length) made.push(at);
    mock.timers.tick(100);
  }
  assert.deepEqual(made.slice(1).map((at, k) => at - made[k]), [5_000, 8_000, 12_000, 12_000, 12_000]);
  // (it's through in the end, and the next time it's lost the count starts afresh)
  socket().open();
  socket().lose(1006);
  mock.timers.tick(1_000);
  const n = FakeSocket.all.length;
  mock.timers.tick(4_900);
  assert.equal(FakeSocket.all.length, n);
  mock.timers.tick(200);
  assert.equal(FakeSocket.all.length, n + 1);
  connection.close();
});

test("the network's back: it knocks at once, not when the timer says, and not on the attempt that was lost with it", () => {
  const { connection, socket } = connect();
  socket().open();
  socket().lose(1006);
  mock.timers.tick(100);
  for (const back of [...onlineAgain]) back();
  assert.equal(FakeSocket.all.length, 2);
  // (still knocking when the network changes again: begun anew, once)
  const lost = socket();
  mock.timers.tick(100);
  for (const back of [...onlineAgain]) back();
  assert.equal(FakeSocket.all.length, 3);
  assert.ok(lost.closed);
  socket().open();
  socket().say({ t: "pong" });
  mock.timers.tick(1_500);
  assert.equal(FakeSocket.all.length, 3);
  connection.close();
});

test("the room saying no (4004) is the end: no knocking again, not even on waking up", () => {
  const { connection, socket, statuses } = connect();
  socket().open();
  socket().lose(4004);
  mock.timers.tick(20_000);
  wake();
  assert.equal(FakeSocket.all.length, 1);
  assert.equal(statuses[statuses.length - 1], "offline");
  connection.close();
});

test("a line that drops comes back by itself, and a new line forgets the old one's trip", () => {
  const { connection, socket } = connect();
  socket().open();
  mock.timers.tick(90);
  socket().say({ t: "pong" });
  assert.equal(connection.roundTrip?.(), 90);
  socket().lose(1006);
  assert.equal(connection.send({ t: "move", x: 1, y: 0 }), false, "nothing goes out while it's down");
  mock.timers.tick(1_000);
  assert.equal(FakeSocket.all.length, 2);
  socket().open();
  assert.equal(connection.roundTrip?.(), 0);
  assert.equal(connection.send({ t: "move", x: 1, y: 0 }), true);
  connection.close();
});

test("once closed, the connection says nothing more", () => {
  const { connection, socket, statuses, messages } = connect();
  const line = socket();
  line.open();
  const said = statuses.length;
  connection.close();
  line.lose(1000);
  line.say({ t: "view", view: {} });
  mock.timers.tick(20_000);
  wake();
  assert.equal(statuses.length, said);
  assert.equal(messages.length, 0);
  assert.equal(FakeSocket.all.length, 1);
});

test("the device's clock put forward 10 s drops nothing: the line is timed on the page's own clock", () => {
  const { connection, socket } = connect();
  socket().open();
  for (let at = 0; at < 1_000; at += 50) {
    mock.timers.tick(50);
    socket().say({ t: "view", view: {} });
  }
  mock.timers.setTime(Date.now() + 10_000);
  jumped += 10_000;
  for (let at = 0; at < 3_000; at += 50) {
    mock.timers.tick(50);
    socket().say({ t: "view", view: {} });
  }
  assert.equal(FakeSocket.all.length, 1);
  connection.close();
});
