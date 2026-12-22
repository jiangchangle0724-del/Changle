/**
 * The guard at the rooms server's door (worker/guard.ts, worker/signGates.ts) and the keys to a
 * table's seats (worker/index.ts, the real Durable Object class with a stand-in for the runtime).
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/guard.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cutOff, doorOf, isLocal, keyPrint, mayPass, networkOf, Pace, sealed, strangerId, tooFast } from "../worker/guard";
import { forgetPhones, GATES, gateTables, knowPhone, knowsPhone, opensAt, pass, shut } from "../worker/signGates";
import worker, { Room, type Env } from "../worker/index";
import { validPid } from "../src/shared/engine/room";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

/* ---------------- whose request it is ---------------- */

assert.equal(networkOf("24.86.10.9"), "24.86.10.9");
assert.equal(networkOf("2604:3d08:1234:5600:aaaa:bbbb:cccc:dddd"), "2604:3d08:1234:5600::/64");
assert.equal(networkOf("2604:3D08:1234:5600::1"), networkOf("2604:3d08:1234:5600:ffff:ffff:ffff:ffff"));
assert.notEqual(networkOf("2604:3d08:1234:5600::1"), networkOf("2604:3d08:1234:5601::1"));
assert.equal(networkOf("2001:0db8::1"), "2001:db8:0:0::/64");
assert.equal(networkOf("::1"), "0:0:0:0::/64");
assert.equal(networkOf("::ffff:24.86.10.9"), "24.86.10.9");
assert.equal(networkOf("::ffff:1856:a09"), "24.86.10.9");
assert.equal(networkOf("2604:3d08:1234:5600::24.86.10.9"), "2604:3d08:1234:5600::/64");
assert.equal(networkOf(null), "");
ok("a home is one network: an IPv4 address, or the first half of an IPv6 one");

assert.equal(await mayPass(undefined, "x"), true);
assert.equal(await mayPass({ limit: async () => ({ success: false }) }, "x"), false);
assert.equal(await mayPass({ limit: async () => Promise.reject(new Error("down")) }, "x"), true);
ok("a guard that is down, or not there, lets the party in");

const req = (ip: string | null, headers: Record<string, string> = {}, url = "https://rooms.changle.ca/health") => new Request(url, { headers: { ...(ip ? { "CF-Connecting-IP": ip } : {}), ...headers } });
assert.ok(isLocal(req("127.0.0.1")));
assert.ok(!isLocal(req("24.86.10.9")));
const env = {} as Env;
const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
const allowed = async (origin: string, ip: string) => (await worker.fetch(req(ip, { Origin: origin }), env, ctx)).headers.get("Access-Control-Allow-Origin");
assert.equal(await allowed("https://changle.ca", "24.86.10.9"), "https://changle.ca");
assert.equal(await allowed("http://localhost:5173", "24.86.10.9"), null);
assert.equal(await allowed("http://localhost:5173", "127.0.0.1"), "http://localhost:5173");
assert.equal(await allowed("https://changle.ca.evil.example", "24.86.10.9"), null);
ok("only our own pages may read an answer; a local page only from a local server");

const plain = await worker.fetch(req("24.86.10.9"), env, ctx);
assert.equal(plain.headers.get("X-Content-Type-Options"), "nosniff");
assert.match(plain.headers.get("Content-Security-Policy") ?? "", /default-src 'none'/);
ok("every answer says it is data, and nothing in it runs");

const busy = { ...env, ASKS: { limit: async () => ({ success: false }) }, DOORS: { limit: async () => ({ success: false }) } } as Env;
const turned = await worker.fetch(req("24.86.10.9", {}, "https://rooms.changle.ca/api/time"), busy, ctx);
assert.equal(turned.status, 429);
assert.equal(turned.headers.get("Retry-After"), "60");
assert.equal((await worker.fetch(req("24.86.10.9", {}, "https://rooms.changle.ca/room/ABCD/info"), busy, ctx)).status, 429);
ok("a network that asks too fast is told to wait, and no table is woken");

/* ---------------- what the apps beside the site share (games/*, tools/*) ---------------- */

assert.equal(doorOf(req("2604:3d08:1234:5600::1")), "2604:3d08:1234:5600::/64");
assert.equal(doorOf(req(null)), "");
assert.deepEqual([tooFast().status, tooFast().headers.get("Retry-After"), await tooFast().json()], [429, "60", { error: "slow-down" }]);
const own = sealed(new Response("{}", { status: 201, headers: { "content-type": "application/json", "content-security-policy": "sandbox" } }));
assert.deepEqual([own.status, own.headers.get("X-Content-Type-Options"), own.headers.get("Content-Security-Policy"), await own.text()], [201, "nosniff", "sandbox", "{}"]);
const away = sealed(Response.redirect("https://changle.ca/tv", 302));
assert.deepEqual([away.status, away.headers.get("location"), away.headers.get("X-Content-Type-Options")], [302, "https://changle.ca/tv", "nosniff"]);
ok("an app's answers say the same of themselves, and keep what they say already");

const pace = new Pace(5, 1);
const line = {};
const said = (at: number) => pace.next(line, at);
assert.deepEqual(Array.from({ length: 5 }, () => said(0)), Array(5).fill("take"));
assert.equal(said(0), "skip");
assert.equal(pace.next({}, 0), "take");
assert.equal(said(3000), "take");
assert.deepEqual(new Set(Array.from({ length: 6 }, () => said(3000))), new Set(["take", "skip"]));
assert.equal(said(3000), "cut");
let closed: unknown[] = [];
cutOff({ close: (...a: unknown[]) => void (closed = a) });
assert.deepEqual(closed, [4029, "slow down"]);
cutOff({ close: () => { throw new Error("closed already"); } });
ok("a line may talk in bursts; one that never lets up is cut off, and only that one");

/* ---------------- signing in ---------------- */

const db = new DatabaseSync(":memory:");
const sql = {
  exec(q: string, ...args: (string | number)[]) {
    const rows = db.prepare(q).all(...args) as Record<string, unknown>[];
    return { toArray: () => rows };
  },
} as unknown as Parameters<typeof gateTables>[0];
gateTables(sql);
const t0 = Date.UTC(2026, 11, 22);
for (let i = 0; i < GATES.code.max; i++) assert.ok(pass(sql, "code", "a@x.ca", t0 + i));
assert.ok(shut(sql, "code", "a@x.ca", t0 + 9));
assert.ok(!pass(sql, "code", "a@x.ca", t0 + 9));
assert.ok(!shut(sql, "code", "b@x.ca", t0 + 9));
assert.equal(opensAt(sql, "code", "a@x.ca", t0 + 9), t0 + GATES.code.ms);
assert.ok(pass(sql, "code", "a@x.ca", t0 + GATES.code.ms + 1));
ok("a gate counts in the database, and opens again when its time is up");
pass(sql, "net", "1.2.3.4", t0 + 2 * GATES.wrong.ms);
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM gates").get()!.n, 1);
ok("nobody's address is kept longer than it's counted");

knowPhone(sql, "u1", "p1", t0);
assert.ok(knowsPhone(sql, "u1", "p1", t0 + 1));
assert.ok(!knowsPhone(sql, "u2", "p1", t0 + 1));
assert.ok(!knowsPhone(sql, "u1", "", t0 + 1));
for (let i = 0; i < 20; i++) knowPhone(sql, "u1", `q${i}`, t0 + 10 + i);
assert.ok(!knowsPhone(sql, "u1", "p1", t0 + 40));
assert.ok(knowsPhone(sql, "u1", "q19", t0 + 40));
forgetPhones(sql, "u1");
assert.ok(!knowsPhone(sql, "u1", "q19", t0 + 40));
ok("an account knows its own phones, the last dozen, until it's signed out of them");

/* ---------------- a seat's key ---------------- */

assert.equal(await keyPrint("short"), "");
assert.equal(await keyPrint({}), "");
assert.match(await keyPrint("k".repeat(24)), /^[0-9a-f]{32}$/);
assert.ok(validPid(strangerId()));
(globalThis as Record<string, unknown>).WebSocketRequestResponsePair = class {};

type Sent = { t: string; pid?: string; code?: string; e?: { k: string; pid: string }; room?: { you: string; seats: { id: string; name: string; on: boolean }[] } };
class Line {
  sent: Sent[] = [];
  at: unknown = { pid: "" };
  closed = 0;
  send(x: string) { this.sent.push(JSON.parse(x) as Sent); }
  close(code: number) { this.closed = code || 1; }
  serializeAttachment(a: unknown) { this.at = a; }
  deserializeAttachment() { return this.at; }
}
function table() {
  const kept = new Map<string, unknown>();
  let lines: Line[] = [];
  const state = {
    setWebSocketAutoResponse: () => {},
    storage: { get: async (k: string) => structuredClone(kept.get(k)), put: async (k: string, v: unknown) => void kept.set(k, structuredClone(v)), setAlarm: async () => {}, deleteAll: async () => kept.clear() },
    getWebSockets: () => lines.filter((l) => !l.closed),
    acceptWebSocket: (l: Line) => void lines.push(l),
  };
  const hub = { admit: async ({ auth }: { auth: string }) => ({ who: auth ? { uid: auth, name: auth, av: 0, ac: 0 } : null }), roomReport: async () => {} };
  const env = { HUB: { idFromName: () => "hub", get: () => hub } };
  let room = new Room(state as never, env as never);
  const load = () => (room as unknown as { load(c: string): Promise<{ d: { code: string } }> }).load("ABCD");
  return {
    kept,
    async wake() { room = new Room(state as never, env as never); await load(); },
    async hello(pid: string, name: string, key?: string, more: Record<string, unknown> = {}) {
      await load();
      const l = new Line();
      lines.push(l);
      await room.webSocketMessage(l as never, JSON.stringify({ t: "hello", pid, name, key, ...more }));
      return l;
    },
    /** lines opened and left silent */
    crowd(n: number) { const more = Array.from({ length: n }, () => new Line()); lines.push(...more); return more; },
    async knock() {
      const G = globalThis as Record<string, unknown>;
      const [pair, response] = [G.WebSocketPair, G.Response];
      G.WebSocketPair = class { 0 = new Line(); 1 = new Line(); };
      G.Response = class { status: number; constructor(_: unknown, o: { status: number }) { this.status = o.status; } };
      try {
        return (await room.fetch(new Request("https://x/room/ABCD/ws?code=ABCD", { headers: { Upgrade: "websocket" } }))).status;
      } finally {
        [G.WebSocketPair, G.Response] = [pair, response];
      }
    },
    async leave(l: Line) { l.closed = 1; await room.webSocketClose(l as never, 1001); lines = lines.filter((x) => x !== l); },
  };
}
const seat = (l: Line) => l.sent.filter((m) => m.t === "room").at(-1)?.room?.you;
const adopt = (l: Line) => l.sent.find((m) => m.t === "adopt")?.pid;
const K = (x: string) => x.repeat(24);

{
  const t = table();
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  assert.equal(seat(ann), "ann-id");
  const eve = await t.hello("ann-id", "Eve", K("e"));
  assert.equal(seat(eve), undefined);
  assert.ok(adopt(eve) && adopt(eve) !== "ann-id");
  assert.equal(ann.closed, 0);
  ok("someone who knows Ann's id but not her key sits down as somebody new, and Ann stays");
  const stale = await t.hello("ann-id", "Ann");
  assert.ok(adopt(stale) && adopt(stale) !== "ann-id");
  ok("no key at all is the same as the wrong one, once the seat has a key");
  const again = await t.hello("ann-id", "Ann", K("a"));
  assert.equal(seat(again), "ann-id");
  assert.equal(ann.closed, 4000);
  ok("the phone with the key comes back to its own seat, whatever else is open");
  await t.wake();
  assert.ok(adopt(await t.hello("ann-id", "Eve", K("e"))));
  assert.doesNotMatch(JSON.stringify([...t.kept]), new RegExp(K("a")));
  ok("the table still knows it after a sleep, and keeps a fingerprint, never the key");
}
{
  const t = table();
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  await t.hello("bob-id", "Bob", K("b"));
  await t.leave(ann);
  assert.ok(adopt(await t.hello("ann-id", "Eve", K("e"))) !== "ann-id");
  const other = await t.hello("ann-id", "Ann", K("w"));
  assert.equal(seat(other), "ann-id");
  ok("Ann back under her name on another browser, her first one gone: it's her seat");
  await t.leave(other);
  const third = await t.hello("safari", "ann", K("s"));
  assert.equal(adopt(third), "ann-id");
  assert.equal(seat(await t.hello("ann-id", "ann", K("s"))), "ann-id");
  ok("a phone that had forgotten the table is handed its seat, and its key opens it");
}
{
  // someone sits down under Ann's name while her phone is asleep
  const t = table();
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  const bob = await t.hello("bob-id", "Bob", K("b"));
  await t.leave(ann);
  const eve = await t.hello("ann-id", "Ann", K("e"));
  assert.equal(seat(eve), "ann-id");
  assert.ok(bob.sent.some((m) => m.t === "event" && m.e?.k === "join" && m.e.pid === "ann-id"));
  ok("and the table is told someone sat down there");
  const back = await t.hello("ann-id", "Ann", K("a"));
  assert.equal(seat(back), "ann-id");
  assert.equal(eve.closed, 4000);
  ok("the phone that sat down first always gets its seat back");
  const eve2 = await t.hello("ann-id", "Ann", K("e"));
  assert.equal(seat(eve2), "ann-id");
  assert.equal(back.closed, 4000);
  await t.wake();
  assert.equal(seat(await t.hello("ann-id", "Ann", K("a"))), "ann-id");
  assert.ok(adopt(await t.hello("ann-id", "Ann", K("e"))) !== "ann-id");
  ok("put out of it by the other, it comes back and the other's key no longer opens it");
  await t.wake();
  assert.ok(adopt(await t.hello("ann-id", "Ann", K("e"))) !== "ann-id");
  ok("nor after the table has slept");
}
{
  const t = table();
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true, auth: "u-ann" });
  await t.hello("bob-id", "Bob", K("b"));
  await t.leave(ann);
  assert.ok(adopt(await t.hello("ann-id", "Ann", K("e"))) !== "ann-id");
  assert.equal(seat(await t.hello("ann-id", "Ann", K("e"), { auth: "u-ann" })), "ann-id");
  ok("a seat with an account goes only to that account");
}
{
  const t = table();
  await t.leave(await t.hello("ann-id", "Ann", K("a"), { create: true }));
  const bob = await t.hello("bob-id", "Bob", K("b"));
  const none = await t.hello("ann-id", "Ann");
  assert.equal(seat(none), "ann-id");
  assert.ok(bob.sent.some((m) => m.t === "event" && m.e?.k === "join" && m.e.pid === "ann-id"));
  assert.equal(seat(await t.hello("ann-id", "Ann", K("a"))), "ann-id");
  ok("the same with no key at all: the table is told, and the first phone still wins it back");
}
{
  const t = table();
  const old = await t.hello("old-page", "Olga", undefined, { create: true });
  assert.equal(seat(old), "old-page");
  assert.equal(seat(await t.hello("old-page", "Olga", K("o"))), "old-page");
  assert.ok(adopt(await t.hello("old-page", "Eve", K("e"))));
  ok("a page from before keys keeps its seat, and the seat takes the first key it's shown");
}

{
  const t = table();
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  const idle = t.crowd(79);
  assert.equal(await t.knock(), 101);
  assert.ok(idle.every((l) => l.closed === 4008));
  assert.equal(ann.closed, 0);
  ok("lines that never say who they are don't keep anyone out of a table");
}

console.log(`\n${n} checks passed`);
