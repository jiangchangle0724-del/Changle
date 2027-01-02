/**
 * The guard at the rooms server's door (worker/guard.ts, worker/signGates.ts) and the keys to a
 * table's seats (worker/index.ts, the real Durable Object class with a stand-in for the runtime).
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/guard.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cutOff, doorOf, isLocal, keyPrint, mayPass, networkOf, Pace, pageFor, sealed, SeatKeys, smallBody, smallBytes, strangerId, tooFast } from "../worker/guard";
import { pageHeaders, policy } from "../scripts/headers.mjs";
import { forgetPhones, GATES, gateTables, knowPhone, knowsPhone, opensAt, pass, shut } from "../worker/signGates";
import worker, { Room, type Env } from "../worker/index";
import { encodePiece } from "../src/shared/dj/songwire";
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
assert.deepEqual([doorOf(req(null)), doorOf(req("127.0.0.1"))], ["", ""]);
assert.deepEqual([tooFast().status, tooFast().headers.get("Retry-After"), await tooFast().json()], [429, "60", { error: "slow-down" }]);
const sent = (body: BodyInit | null, headers: Record<string, string> = {}) => new Request("https://changle.ca/trip/api/rooms", { method: "POST", body, headers, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) } as RequestInit);
assert.deepEqual(await smallBody(sent('{"mode":15,"名":"小明"}')), { mode: 15, 名: "小明" });
assert.deepEqual([await smallBody(sent(null)), await smallBody(sent("not json")), await smallBody(sent(JSON.stringify("x".repeat(9000))))], [null, null, null]);
let read = 0;
const endless = new ReadableStream<Uint8Array>({ pull: (c) => void c.enqueue(new Uint8Array(1000).fill(32, 0, (read += 1000) && 1000)) });
assert.equal(await smallBody(sent(endless), 5_000), null);
assert.ok(read < 20_000, `read ${read} of a body with no end`);
read = 0;
assert.equal(await smallBytes(sent(new ReadableStream<Uint8Array>({ pull: (c) => void c.enqueue(new Uint8Array(1000).fill(32, 0, (read += 1000) && 1000)) })), 5_000), null);
assert.ok(read < 20_000, `read ${read} of a body with no end`);
assert.deepEqual([(await smallBytes(sent(null), 10))?.length, [...(await smallBytes(sent(new Uint8Array([1, 2, 3])), 3))!], await smallBytes(sent(new Uint8Array(4)), 3)], [0, [1, 2, 3], null]);
assert.deepEqual(await smallBody(sent('{"名":"小明"}', { "Content-Length": "16" })), { 名: "小明" });
ok("a body longer than it should be is put down, not read to its end");

// the same at the site's own door: whatever is sent there, and whatever it says it is
{
  const calls: unknown[] = [];
  const hub = { call: async (c: { body?: unknown; bytes?: ArrayBuffer }) => (calls.push(c.bytes ? c.bytes.byteLength : c.body), { status: 200, json: {} }), knows: async () => false, drawAllowance: async (b: unknown) => (calls.push(b), { left: 1 }), stripeWebhook: async (b: string) => (calls.push(b.length), { status: 200, body: "ok" }) };
  const house = { HUB: { idFromName: () => "hub", get: () => hub } } as unknown as Env;
  const poured = (path: string, type: string, piece = 64_000) => {
    let poured = 0;
    const body = new ReadableStream<Uint8Array>({ pull: (c) => void c.enqueue(new Uint8Array(piece).fill(32, 0, (poured += piece) && piece)) });
    const r = worker.fetch(new Request(`https://rooms.changle.ca/api${path}`, { method: "POST", body, headers: { "CF-Connecting-IP": "24.86.10.9", "Content-Type": type }, duplex: "half" } as RequestInit), house, ctx);
    return r.then((res) => ({ status: res.status, poured }));
  };
  for (const [path, type, most] of [["/me", "application/json", 3_000_000], ["/me/avatar", "image/jpeg", 450_000], ["/avatar/allowance", "application/json", 8_192], ["/stripe/webhook", "application/json", 1_000_000]] as const) {
    const r = await poured(path, type);
    assert.ok(r.poured <= most + 3 * 64_000, `${path}: read ${r.poured}`);
  }
  assert.ok(!calls.some((c) => typeof c === "number"), "no picture, and nothing of Stripe's, was handed on");
  const small = await worker.fetch(new Request("https://rooms.changle.ca/api/me", { method: "POST", body: '{"name":"小明"}', headers: { "CF-Connecting-IP": "24.86.10.9", "Content-Type": "application/json" } }), house, ctx);
  assert.equal(small.status, 200);
  assert.deepEqual(calls.at(-1), { name: "小明" });
  ok("nor at the site's own door, whatever it is sent as; what is the right size goes on as it came");
}

const own = sealed(new Response("{}", { status: 201, headers: { "content-type": "application/json", "content-security-policy": "sandbox" } }));
assert.deepEqual([own.status, own.headers.get("X-Content-Type-Options"), own.headers.get("Content-Security-Policy"), await own.text()], [201, "nosniff", "sandbox", "{}"]);
const away = sealed(Response.redirect("https://changle.ca/tv", 302));
assert.deepEqual([away.status, away.headers.get("location"), away.headers.get("X-Content-Type-Options")], [302, "https://changle.ca/tv", "nosniff"]);
ok("an app's answers say the same of themselves, and keep what they say already");

const kept = new Map<string, unknown>();
const store = { get: async <T>(k: string) => structuredClone(kept.get(k)) as T | undefined, put: async (k: string, v: unknown) => void kept.set(k, structuredClone(v)), delete: async (k: string) => kept.delete(k) };
const [annKey, benKey] = ["a".repeat(32), "b".repeat(32)];
let seats = new SeatKeys(store);
const here = new Set(["ann", "ben"]);
const sit = async (seat: string, key: unknown) => (await seats.opens(seat, key)) && (await seats.keep(seat, key, (s) => here.has(s)), true);
assert.deepEqual([await sit("ann", annKey), await sit("ben", undefined), await sit("ann", benKey), await sit("ann", undefined), await sit("ann", annKey)], [true, true, false, false, true]);
assert.ok(!JSON.stringify([...kept]).includes(annKey), "the key itself is never kept");
seats = new SeatKeys(store);
assert.deepEqual([await sit("ann", benKey), await sit("ben", benKey), await sit("ben", annKey), await sit("ann", annKey)], [false, true, false, true]);
here.delete("ann");
await sit("cat", "c".repeat(32));
assert.deepEqual(Object.keys(kept.get("seatKeys") as object), ["ben", "cat"]);
await seats.forget();
assert.deepEqual([await sit("ben", annKey), await sit("constructor", annKey), await sit("constructor", benKey)], [true, true, false]);
ok("in an app's room too, a seat opens only to the key that sat down there, also after a sleep");

const lines = pageHeaders("/trip/*", { more: { "script-src": ["'wasm-unsafe-eval'"], "frame-src": ["https://www.youtube.com"] }, may: ["camera"] }).split("\n");
assert.equal(lines[0], "/trip/*");
assert.ok(lines.slice(1, -1).every((l) => /^ {2}[A-Z][A-Za-z-]+: \S/.test(l)), "each line a header, as Cloudflare reads them");
const said1 = lines.find((l) => l.startsWith("  Content-Security-Policy: "))!.slice(27);
const kinds = Object.fromEntries(said1.split("; ").map((k) => [k.split(" ")[0], k.split(" ").slice(1)]));
assert.deepEqual(kinds["script-src"], ["'self'", "https://static.cloudflareinsights.com", "'wasm-unsafe-eval'"]);
assert.deepEqual([kinds["frame-src"], kinds["object-src"], kinds["base-uri"], kinds["frame-ancestors"]], [["https://www.youtube.com"], ["'none'"], ["'none'"], ["'self'"]]);
assert.match(lines.find((l) => l.startsWith("  Permissions-Policy: "))!, /camera=\(self\), microphone=\(\), /);
assert.throws(() => policy({ "scripts-src": ["https://x.example"] }), /no such kind/);
assert.throws(() => pageHeaders("/x/*", { more: { "img-src": Array(200).fill("https://pictures.example") } }), /characters long/);
ok("an app's pages run their own scripts only, and ask the phone only for what they use");

const pageAs = (ua: string) => pageFor(new Request("https://changle.ca/trip/r/1234", { headers: { "User-Agent": ua } }), new Response("<p>x</p>", { headers: { "Content-Security-Policy": said1 } })).headers.get("Content-Security-Policy")!.includes("'unsafe-eval'");
assert.equal(pageAs("Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50"), true);
assert.equal(pageAs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Safari/605.1.15"), true);
assert.equal(pageAs("Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/89.0.4389.72 Mobile Safari/537.36"), true);
assert.equal(pageAs("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"), false);
assert.equal(pageAs("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"), false);
assert.equal(pageAs(""), false);
ok("an older phone's page says WebAssembly the older way, nobody else's does");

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

type Sent = { t: string; pid?: string; code?: string; e?: { k: string; pid: string }; room?: { you: string; screens: number; mute?: boolean; seats: { id: string; name: string; on: boolean }[] } };
class Line {
  sent: Sent[] = [];
  /** how many messages that was: a list of them is one */
  heard = 0;
  at: unknown = { pid: "" };
  closed = 0;
  send(x: string | ArrayBuffer) { this.heard++; this.sent.push(...(typeof x === "string" ? ([JSON.parse(x)].flat() as Sent[]) : [{ t: "piece" }])); }
  hush() { this.sent.length = this.heard = 0; }
  close(code: number) { this.closed = code || 1; }
  serializeAttachment(a: unknown) { this.at = a; }
  deserializeAttachment() { return this.at; }
}
function table() {
  const kept = new Map<string, unknown>();
  /** what the storage was asked to keep, and whether the table waits till that is safe on several machines */
  const puts: { k: string; o?: { allowUnconfirmed?: boolean } }[] = [];
  /** how many seats the hub heard of, each time */
  const told: number[] = [];
  let slow: Promise<void> | null = null;
  let lines: Line[] = [];
  const state = {
    setWebSocketAutoResponse: () => {},
    storage: { get: async (k: string) => structuredClone(kept.get(k)), put: async (k: string, v: unknown, o?: { allowUnconfirmed?: boolean }) => { puts.push({ k, o }); const now = structuredClone(v); await slow; kept.set(k, now); }, setAlarm: async (_: number, o?: { allowUnconfirmed?: boolean }) => void puts.push({ k: "alarm", o }), deleteAll: async () => kept.clear() },
    getWebSockets: () => lines.filter((l) => !l.closed),
    acceptWebSocket: (l: Line) => void lines.push(l),
  };
  const hub = { admit: async ({ auth }: { auth: string }) => ({ who: auth ? { uid: auth, name: auth, av: 0, ac: 0 } : null, owner: auth === "the-owner" }), roomReport: async (r: { seats: unknown[] }) => void told.push(r.seats.length) };
  const env = { HUB: { idFromName: () => "hub", get: () => hub } };
  let room = new Room(state as never, env as never);
  const load = () => (room as unknown as { load(c: string): Promise<{ d: { code: string } }> }).load("ABCD");
  return {
    kept,
    puts,
    told,
    /** its alarm goes off, this long after it was last played at, with a clock of its game's due */
    async ring(hours: number) {
      const d = kept.get("room") as { played: number; touched: number; timers: unknown[] };
      d.played = d.touched = Date.now() - hours * 3_600_000;
      d.timers = [{ key: "g:next", at: Date.now() - 1000 }];
      room = new Room(state as never, env as never);
      await room.alarm();
    },
    /** the storage takes its time from here on, until what this gives is called */
    drag() { let done = () => {}; slow = new Promise((r) => { done = r; }); return () => { slow = null; done(); }; },
    async wake() { room = new Room(state as never, env as never); await load(); },
    async hello(pid: string, name: string, key?: string, more: Record<string, unknown> = {}) {
      await load();
      const l = new Line();
      lines.push(l);
      await room.webSocketMessage(l as never, JSON.stringify({ t: "hello", pid, name, key, ...more }));
      return l;
    },
    async says(l: Line, m: Record<string, unknown>) { await room.webSocketMessage(l as never, JSON.stringify(m)); },
    /** a piece of a file */
    async raw(l: Line, b: ArrayBuffer) { await room.webSocketMessage(l as never, b); },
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
  const both = [await t.hello("ann-id", "Ann", K("a"), { create: true }), await t.hello("bob-id", "Bob", K("b"))];
  await t.says(both[0], { t: "act", a: { a: "start", game: "king" } });
  for (const l of both) await t.leave(l);
  await t.ring(4.9);
  assert.ok(t.kept.has("room") && t.told.at(-1) === 2);
  await t.ring(5.1);
  assert.ok(!t.kept.size && t.told.at(-1) === 0);
  ok("a table nobody has played at for five hours is cleared away at its next alarm, whatever its game's clock still had to do, and the hub hears of it");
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
  const idle = t.crowd(99);
  assert.equal(await t.knock(), 101);
  assert.ok(idle.every((l) => l.closed === 4008));
  assert.equal(ann.closed, 0);
  ok("lines that never say who they are don't keep anyone out of a table");
}

/* ---------------- twenty people tap, and nobody waits for the storage ---------------- */

const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
const last = (l: Line) => JSON.stringify(l.sent.filter((m) => m.t === "room").at(-1) ?? null);
/** twenty phones and a big screen, all on a page of today */
async function full(t: ReturnType<typeof table>, tvToo = true) {
  const all: Line[] = [];
  for (let i = 0; i < 20; i++) all.push(await t.hello(`id-${i}`, `N${i}`, K(String.fromCharCode(97 + i)), { create: i === 0, many: true }));
  const tv = tvToo ? await t.hello("tv-1", "", undefined, { screen: true, many: true }) : null;
  await rest(60);
  for (const l of [...all, ...(tv ? [tv] : [])]) l.hush();
  t.puts.length = 0;
  return { all, tv: tv!, lines: tv ? [...all, tv] : all };
}
const act = (t: ReturnType<typeof table>, l: Line, a: Record<string, unknown>) => t.says(l, { t: "act", a });

{
  const t = table();
  const { all } = await full(t);
  await act(t, all[1], { a: "want", game: "king" });
  assert.equal((JSON.parse(last(all[0])) as Sent).room!.seats.length, 20);
  const extra = await t.hello("id-20", "Late", K("z"));
  assert.ok(extra.sent.some((m) => m.t === "error") && !extra.sent.some((m) => m.t === "room"));
  ok("twenty sit down, and the twenty-first is told the table is full");
}
{
  const t = table();
  const { all, lines } = await full(t);
  const g = (l: Line, x: string) => act(t, l, { a: "g", g: { x } });
  /** 谁是卧底, everybody looking at their word: who has said that they've read it, on this screen */
  const ready = (l: Line) => (JSON.parse(last(l)) as { room: { game: { ready: string[] } } }).room.game.ready.length;
  await act(t, all[0], { a: "start", game: "undercover" });
  await g(all[0], "deal");
  await rest(60);
  for (const l of lines) l.hush();
  const done = t.drag();
  const saying = [g(all[1], "ready")];
  await rest(1);
  assert.equal((t.kept.get("room") as { game: { s: { ready: string[] } } }).game.s.ready.length, 0, "the storage hasn't answered yet");
  assert.ok(lines.every((l) => ready(l) === 1), "and everybody has heard");
  ok("one tap: every phone and the TV hear of it at once, before the storage has answered");

  for (const l of lines) l.hush();
  saying.push(...all.slice(2).map((l) => g(l, "ready")));
  await rest(60);
  assert.ok(lines.every((l) => ready(l) === 19), "all of them, on every screen");
  assert.ok(lines.every((l) => l.heard <= 3), `in ${Math.max(...lines.map((l) => l.heard))} messages each, not eighteen`);
  done();
  await Promise.all(saying);
  assert.equal((t.kept.get("room") as { game: { s: { ready: string[] } } }).game.s.ready.length, 19);
  assert.ok(t.puts.length > 0 && t.puts.every((p) => p.o?.allowUnconfirmed), "nothing the table keeps holds its words back");
  ok("eighteen more in the same moment come together, and then all of it is kept");

  // what everybody waits for doesn't wait: it takes along whatever was about to go
  await act(t, all[0], { a: "end" });
  await rest(60);
  for (const l of lines) l.hush();
  await act(t, all[3], { a: "react", r: "cheers" });
  await act(t, all[4], { a: "react", r: "cheers" });
  assert.equal(all[7].sent.length, 1, "the second waits its moment");
  await act(t, all[0], { a: "start", game: "king" });
  assert.ok(lines.every((l) => (JSON.parse(last(l)) as { room: { playing: string } }).room.playing === "king"));
  assert.equal(all[7].sent.filter((m) => m.t === "event" && m.e?.k === "react").length, 2);
  ok("a game starts: that goes out at once, with what was waiting");
  await rest(60);
  for (const l of lines) l.hush();
  await act(t, all[5], { a: "react", r: "cheers" });
  await act(t, all[6], { a: "react", r: "cheers" });
  all[8].hush();
  await t.says(all[8], { t: "ping", c: 1 });
  assert.deepEqual(all[8].sent.map((m) => m.t), ["event", "pong"], "asked whether that was all, the table says it first");
  ok("a phone that asks is told everything before the answer");
}
{
  // twenty fingers at the fireworks: seen on the big screen, so a phone only has to know that it goes on
  const t = table();
  const { all, tv } = await full(t);
  const sparks = (l: Line) => l.sent.filter((m) => m.t === "event" && m.e?.k === "spark").length;
  for (const l of all) await act(t, l, { a: "spark", x: 0.5, y: 0.5 });
  await rest(60);
  assert.equal(sparks(tv), 20);
  assert.ok(tv.heard <= 3 && all.every((l) => sparks(l) === 1), `${tv.heard} messages, ${sparks(all[3])} sparks on a phone`);
  await t.leave(tv);
  await rest(60);
  for (const l of all) l.hush();
  await rest(60);
  for (const l of all) await act(t, l, { a: "spark", x: 0.5, y: 0.5 });
  await rest(60);
  assert.ok(all.every((l) => sparks(l) === 20 && l.heard <= 3));
  ok("twenty sparks: all of them on the TV and one on a phone; with no TV all of them on every phone, in a message or two");
}
{
  // a page from before gets each by itself; and at a small table everything goes at once, as ever
  const t = table();
  const { all } = await full(t);
  const old = await t.hello("id-7", "N7", K("h"));
  await rest(60);
  old.hush();
  for (const l of all.slice(1, 5)) await act(t, l, { a: "react", r: "cheers" });
  await act(t, all[5], { a: "want", game: "king" });
  await rest(60);
  assert.equal(old.heard, old.sent.length);
  assert.equal(old.sent.filter((m) => m.t === "event" && m.e?.k === "react").length, 4);
  const small = table();
  const few: Line[] = [];
  for (let i = 0; i < 6; i++) few.push(await small.hello(`id-${i}`, `N${i}`, K(String.fromCharCode(97 + i)), { create: i === 0, many: true }));
  few[0].hush();
  for (const l of few.slice(1)) await act(small, l, { a: "want", game: "king" });
  assert.equal(few[0].sent.filter((m) => m.t === "room").length, 5);
  ok("a page from before 2026-12-31 gets each by itself, and a small table hears each as it happens");
}

/* ---------------- a big screen that can't be heard ---------------- */

{
  const t = table();
  const now = (l: Line) => { const r = l.sent.filter((m) => m.t === "room").at(-1)!.room!; return [r.screens, !!r.mute]; };
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  const bob = await t.hello("bob-id", "Bob", K("b"));
  const tv = await t.hello("tv-1", "", undefined, { screen: true });
  assert.deepEqual(now(ann), [1, false]);
  await t.says(tv, { t: "mute", on: true });
  assert.deepEqual([now(ann), now(bob)], [[1, true], [1, true]]);
  await t.says(tv, { t: "mute", on: false });
  assert.deepEqual(now(ann), [1, false]);
  ok("a TV nobody has tapped says so, and every phone at the table knows; from the tap on it is heard");
  await t.says(tv, { t: "mute", on: true });
  const two = await t.hello("tv-2", "", undefined, { screen: true });
  assert.deepEqual(now(ann), [2, false]);
  await t.leave(two);
  assert.deepEqual(now(ann), [1, true]);
  ok("with another TV that can be heard there is nothing for the phones to sound, till it goes");
  // (the table's program put to sleep and woken: the lines are still open, and what they said is kept with them)
  await t.wake();
  await t.says(ann, { t: "act", a: { a: "react", r: "cheers" } });
  await t.says(ann, { t: "act", a: { a: "penalty", text: "跳舞" } });
  assert.deepEqual(now(ann), [1, true]);
  await t.leave(tv);
  assert.deepEqual(now(ann), [0, false]);
  ok("it is still known when the table has slept, and gone with the TV");
  // a phone that is the big screen: the same, and only while it is one
  await t.says(bob, { t: "mute", on: true });
  assert.deepEqual(now(ann), [0, false]);
  await t.says(bob, { t: "act", a: { a: "watch", on: true } });
  assert.deepEqual(now(ann), [0, true]);
  await t.says(bob, { t: "mute", on: false });
  assert.deepEqual(now(ann), [0, false]);
  await t.says(bob, { t: "mute", on: true });
  await t.says(bob, { t: "act", a: { a: "watch", on: false } });
  assert.deepEqual(now(ann), [0, false]);
  ok("a phone put on the TV says it too, and it counts only while it is there");
}

/* ---------------- whose table it is ---------------- */

{
  const t = table();
  const view = (l: Line) => l.sent.filter((m) => m.t === "room").at(-1)!.room! as unknown as { host: string; boss?: true; above?: string[]; seats: { id: string; quiet?: true }[]; you: string };
  const ann = await t.hello("ann-id", "Ann", K("a"), { create: true });
  // (what a phone says of itself counts for nothing: only the account it is signed in to, as the hub knows it)
  const bob = await t.hello("bob-id", "Bob", K("b"), { owner: true, boss: true, auth: "somebody" });
  const steve = await t.hello("own-id", "S", K("s"), { auth: "the-owner" });
  assert.deepEqual([view(ann).boss, view(bob).boss, view(steve).boss], [undefined, undefined, true]);
  await t.says(bob, { t: "act", a: { a: "takeHost" } });
  assert.equal(view(ann).host, "ann-id");
  await t.says(steve, { t: "act", a: { a: "takeHost" } });
  assert.equal(view(ann).host, "own-id");
  ok("only the site owner's own account takes a table from its host, whatever a phone says of itself");
  // the same seat, signed out: an ordinary one
  await t.says(steve, { t: "act", a: { a: "makeHost", pid: "ann-id" } });
  const out = await t.hello("own-id", "S", K("s"));
  await t.says(out, { t: "act", a: { a: "takeHost" } });
  assert.deepEqual([view(out).boss, view(ann).host, view(ann).above], [undefined, "ann-id", undefined]);
  ok("signed out, that phone is a guest's");
  // 禁言: their photos don't go up on 打碟's screen either, and their songs do
  await t.says(ann, { t: "act", a: { a: "start", game: "dj" } });
  const tv = await t.hello("tv-1", "", undefined, { screen: true });
  const sends = async (type: string) => {
    const was = tv.sent.length;
    await t.raw(bob, encodePiece({ id: "file1", i: 0, n: 1, size: 4, type, name: "x" }, new Uint8Array([1, 2, 3, 4])));
    return tv.sent.slice(was).filter((m) => m.t === "piece").length;
  };
  assert.deepEqual([await sends("image/jpeg"), await sends("audio/mpeg")], [1, 1]);
  await t.says(ann, { t: "act", a: { a: "quiet", pid: "bob-id", on: true } });
  assert.deepEqual([await sends("image/jpeg"), await sends("audio/mpeg")], [0, 1]);
  ok("whoever the host keeps quiet sends no photos to the booth's screen, and songs all the same");
}

console.log(`\n${n} checks passed`);
