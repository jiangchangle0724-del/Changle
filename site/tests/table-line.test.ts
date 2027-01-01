/*
 * A phone's line to its table (src/online/socket.ts), with a pretend socket and the clock in the test's hands.
 * Run with `npx tsx tests/table-line.test.ts`
 * What it's about: an attempt to connect that comes to nothing never says so. Nothing gave up on one before 2026-12-24,
 * and a phone at the edge of its Wi-Fi sat at 「网断了，正在重连」 for minutes. Nor does a line that has died: a move that
 * went down one is handed back (`lost`), to be made again.
 */
import { register } from "node:module";
import { mock } from "node:test";

// (where the rooms server lives and who's signed in are Vite's and the browser's: not here)
const stub = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = { config: stub(`export const wsUrl = (code) => "ws://table.test/" + code;`), api: stub(`export const sessionToken = () => "";`) };
register(
  stub(`const stubs = ${JSON.stringify(stubs)};
  export async function resolve(s, c, next) {
    const at = c.parentURL?.includes("/src/online/socket") && /(?:^|\\/)(config|api)(?:\\.ts)?(?:\\?|$)/.exec(s);
    return at ? { url: stubs[at[1]], shortCircuit: true } : next(s, c);
  }`),
);

type Handler = ((e: unknown) => void) | null;
class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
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
    this.readyState = 3;
  }
  // (the test's side)
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  say(message: object | string) {
    this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) });
  }
  lose() {
    this.readyState = 3;
    this.onclose?.({ code: 1006 });
  }
}

const heard = new Map<string, Set<() => void>>();
const listen = { addEventListener: (type: string, fn: () => void) => void (heard.get(type) ?? heard.set(type, new Set()).get(type)!).add(fn), removeEventListener: (type: string, fn: () => void) => void heard.get(type)?.delete(fn) };
const happen = (type: string) => [...(heard.get(type) ?? [])].forEach((fn) => fn());
const page = { visibilityState: "visible", ...listen };
Object.assign(globalThis, { window: globalThis, document: page, WebSocket: FakeSocket, ...listen });
mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: Date.UTC(2026, 11, 25, 4) });

const { RoomSocket } = await import("../src/online/socket");

/** Time goes by in small steps: a timer set by another one has its turn too. */
const wait = (ms: number) => {
  for (let at = 0; at < ms; at += 50) mock.timers.tick(50);
};

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

const statuses: string[] = [];
const sit = () => {
  FakeSocket.all = [];
  statuses.length = 0;
  const line = new RoomSocket("QRAT", "p1", "Steve", false, { onStatus: (s) => statuses.push(s), onMessage: () => {}, onStop: () => {}, onOffset: () => {} });
  line.start();
  return line;
};
const last = () => FakeSocket.all[FakeSocket.all.length - 1];
const through = () => {
  last().open();
  last().say({ t: "room", now: Date.now() });
};

{
  // (a table of twenty says several things in one message: worker/index.ts, `tell`)
  FakeSocket.all = [];
  const got: string[] = [];
  const line = new RoomSocket("QRAT", "p1", "Steve", false, { onStatus: () => {}, onMessage: (m) => got.push(m.t), onStop: (s) => got.push(`stop ${s.kind}`), onOffset: () => {} });
  line.start();
  last().open();
  ok((JSON.parse(last().sent[0]) as { many?: boolean }).many === true, "it says that it can take several messages in one");
  last().say([{ t: "room", now: Date.now() }, { t: "event", e: { k: "react" }, now: Date.now() }, { t: "stroke", op: { o: "u" } }]);
  ok(line.status === "open" && got.join() === "room,event,stroke", `each of them, in the order they were put in (${got})`);
  last().say([{ t: "event", e: {}, now: 0 }, { t: "error", code: "kicked" }, { t: "event", e: {}, now: 0 }]);
  ok(got.slice(3).join() === "event,stop error", `and nothing any more once it is off the table (${got.slice(3)})`);
}

{
  const line = sit();
  through();
  ok(line.status === "open" && FakeSocket.all.length === 1, "seated");
  last().lose();
  wait(500);
  ok(FakeSocket.all.length === 2 && line.status === "reconnecting", "the line's lost: it knocks again");
  const lost = last();
  wait(5_700);
  ok(FakeSocket.all.length === 2, "six seconds are given to a knock");
  wait(500);
  ok(FakeSocket.all.length === 3 && lost.readyState === 3, "nothing came of it: a new one, and the old one let go");
  lost.open();
  ok(line.status === "reconnecting", "what the old one says later isn't listened to");
  through();
  ok(line.status === "open", "the new one's through: back at the table");
  // (an open line that goes on hearing is left alone)
  for (let s = 0; s < 30; s++) {
    wait(1_000);
    last().say("ok");
  }
  ok(FakeSocket.all.length === 3 && line.status === "open", "and it stays there");
  line.stop();
  wait(60_000);
  ok(FakeSocket.all.length === 3, "gone from the table, nothing knocks");
}
{
  const line = sit();
  const made: number[] = [];
  for (let at = 0; at < 60_000; at += 50) {
    if (FakeSocket.all.length > made.length) made.push(at);
    wait(50);
  }
  const waits = made.slice(1).map((at, k) => at - made[k]);
  ok(waits[0] >= 6_000 && waits[0] < 6_300 && waits[1] >= 9_000 && waits[1] < 9_300 && waits.slice(2).every((w) => w >= 14_000 && w < 14_300), `a network that slow still gets in: each knock in a row has longer (${waits.join(", ")})`);
  through();
  last().lose();
  wait(500);
  const n = FakeSocket.all.length;
  wait(6_300);
  ok(FakeSocket.all.length === n + 1, "once it's been through, the count starts afresh");
  line.stop();
}
{
  const line = sit();
  through();
  last().lose();
  wait(500);
  const lost = last();
  happen("online");
  ok(FakeSocket.all.length === 3 && lost.readyState === 3, "the network's back: a knock from before it isn't waited for");
  through();
  happen("online");
  ok(FakeSocket.all.length === 3 && line.status === "open", "a line that's up isn't touched by it");
  last().lose();
  wait(500);
  const n = FakeSocket.all.length;
  line.kick();
  ok(FakeSocket.all.length === n + 1 && FakeSocket.all[n - 1].readyState === 3, "再试一次 begins anew, and lets the old one go");
  line.stop();
  ok(heard.get("online")!.size === 0, "nothing goes on listening");
}

{
  const line = sit();
  through();
  let lost = 0;
  const move = () => line.send({ t: "act", a: { a: "g", g: { x: "pick" } } }, () => lost++);
  move();
  wait(300);
  last().say({ t: "room", now: Date.now() });
  wait(8_000);
  ok(!lost && FakeSocket.all.length === 1, "a move the table answers is over and done with");
  move();
  wait(3_900);
  ok(!lost && FakeSocket.all.length === 1, "four seconds are given to an answer");
  wait(400);
  ok(lost === 1 && FakeSocket.all.length === 2 && line.status === "reconnecting", "not a word: the line's down, and the move is handed back");
  through();
  wait(5_000);
  ok(lost === 1 && FakeSocket.all.length === 2, "once");
  move();
  wait(200);
  last().lose();
  ok(lost === 2, "a line that goes in the middle hands it back at once");
  wait(500);
  through();
  line.send({ t: "act", a: { a: "react", r: "cheers" } });
  wait(6_000);
  ok(FakeSocket.all.length === 3 && lost === 2, "what nobody needs an answer to is as before");
  line.stop();
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
