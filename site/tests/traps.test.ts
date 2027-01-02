/**
 * The traps (worker/traps.ts): who is written down, who is shut out, and above all who isn't. The real hub on Node's
 * SQLite, and the real entry (worker/index.ts) before it.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/traps.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { type Env } from "../worker/index";
import { Hub } from "../worker/hub";
import { didOf } from "../worker/passkeys";
import { ShutOut } from "../worker/shut";
import { AGAIN, BOX, caught, filled, FIRST, FORMS, HIDDEN, hitOf, KEPT, letIn, LINES_MOST, PATHS, ring, ROUTES, shutNow, trapAt, trapTables, weightOf, type Hit, type Trap } from "../worker/traps";
import { Traps } from "../worker/trapsDoor";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
type Row = Record<string, unknown>;
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const HOUR = 3600_000;

/* ---------------- where they are ---------------- */

assert.deepEqual(["/api/users", "/api/users/1", "/api/users.json", "/API/Users?x", "/api/users-old", "/api/v1/accounts"].map((p) => trapAt(p.split("?")[0])), ["/api/users", "/api/users", "/api/users", "/api/users", "/api/users", "/api/v1"]);
assert.deepEqual(["/", "/api", "/api/usersmanual", "/api/v10", "/g/draw-and-guess", "/debugger", "/tuan/api/users", "/split", "/config.jsonp"].map(trapAt), Array(9).fill(null));
const wrangler = read("../worker/wrangler.jsonc");
const routed = [...wrangler.matchAll(/"pattern": "(changle\.ca[^"]*)", "zone_name": "changle\.ca"/g)].map((m) => m[1]);
assert.deepEqual(routed, ROUTES, "wrangler.jsonc sends the traps' addresses here, and no other of changle.ca");
const robots = read("../public/robots.txt");
for (const path of HIDDEN) assert.ok(robots.includes(`Disallow: ${path}/`), path);
for (const path of PATHS) assert.ok(!robots.includes(path), `${path} is told to nobody`);
const known = [read("../public/_redirects"), read("../src/games/registry.ts"), read("../src/App.tsx")].join("\n");
for (const path of [...PATHS, ...HIDDEN]) assert.ok(!known.includes(`"${path}`) && !new RegExp(`^${path}`, "m").test(known), `${path} is an address of the site's own`);
assert.equal(PATHS.length + HIDDEN.length + FORMS.length, 18);
ok("fourteen addresses that lead nowhere, sent here and nowhere else, and the two robots are asked to leave alone");

/** What robots.txt says to a robot it doesn't name: the longest line that fits decides, and of two as long the kind one (RFC 9309). */
const everyone = robots.slice(robots.indexOf("User-agent: *"), robots.indexOf("User-agent: GPTBot"));
const rules = [...everyone.matchAll(/^(Allow|Disallow): (\S+)$/gm)].map(([, word, path]) => ({ may: word === "Allow", long: path.length, fits: new RegExp("^" + path.replace(/[.?+()[\]\\{}|^]/g, "\\$&").replace(/\*/g, ".*")) }));
const mayRead = (address: string) => rules.filter((x) => x.fits.test(address)).sort((a, b) => b.long - a.long || Number(b.may) - Number(a.may))[0]?.may ?? true;
for (const open of ["/", "/g/truth-or-dare", "/go/", "/go/?lang=zh", "/go/?lang=en", "/go/?day=weekend", "/go/?day=weekend&lang=en", "/go/?lang=zh&day=weekend", "/go/e/8ozj0t", "/go/e/8ozj0t?lang=en", "/tuan/s/demo-cloud-bakery"]) assert.ok(mayRead(open), open);
for (const shut of ["/go?cat=music", "/go/?lang=zh&day=2027-01-03", "/go/?lang=en&cat=music", "/go/?lang=zh&day=weekend&cat=music&area=burnaby", "/go/?q=lights", "/go/s/8ozj0t,1kfbiym", "/go/e/8ozj0t.ics?lang=zh", "/go/api/deck", "/eat/api/table"]) assert.ok(!mayRead(shut), shut);
ok("robots.txt: of 玩什么 the whole list, the weekend's and each event; none of the hundred thousand mixes of its filters");

/* ---------------- who came ---------------- */

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const OLD_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_8_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6.6 Mobile/15E148 Safari/604.1";
const OLD_WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x1800323a) NetType/WIFI Language/zh_CN";
const OLD_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6.1 Safari/605.1.15";
const typed = { "User-Agent": CHROME, "Sec-Fetch-Site": "none", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document", "Sec-Fetch-User": "?1" };
const said = (h: Record<string, string>) => weightOf(new Headers(h));
const PAGE = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
assert.deepEqual(
  [
    said({ "User-Agent": "curl/8.5.0" }),
    said({ "User-Agent": "python-requests/2.32" }),
    said({}),
    // a script that says it's a browser: a new one would have said how the address was opened
    said({ "User-Agent": CHROME, Accept: PAGE }),
    said({ "User-Agent": IPHONE, Accept: PAGE }),
    // the console of a page of ours
    said({ "User-Agent": CHROME, "Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "cors", "Sec-Fetch-Dest": "empty" }),
  ],
  [2, 2, 2, 2, 2, 2],
);
assert.deepEqual(
  [
    said(typed),
    // Safari doesn't tell that a person did it (no Sec-Fetch-User), only how
    said({ "User-Agent": IPHONE, "Sec-Fetch-Site": "none", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document" }),
    said({ ...typed, "Sec-Fetch-Site": "same-origin" }),
    said({ "User-Agent": OLD_IPHONE, Accept: PAGE }),
    said({ "User-Agent": OLD_WECHAT, Accept: PAGE }),
    said({ "User-Agent": OLD_MAC, Accept: PAGE }),
  ],
  [1, 1, 1, 1, 1, 1],
);
ok("a script is known by what it doesn't say; an address typed in, on a phone of any age, is a person's");

const picture = { "Sec-Fetch-Mode": "no-cors", "Sec-Fetch-Dest": "image" };
assert.deepEqual(
  [
    said({ "User-Agent": CHROME, ...picture, "Sec-Fetch-Site": "cross-site" }),
    said({ "User-Agent": CHROME, ...picture, "Sec-Fetch-Site": "same-site" }),
    // (a shop's or a wish's picture whose address somebody made ours)
    said({ "User-Agent": CHROME, ...picture, "Sec-Fetch-Site": "same-origin" }),
    said({ "User-Agent": CHROME, "Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "iframe" }),
    said({ "User-Agent": CHROME, "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "cors", "Sec-Fetch-Dest": "empty" }),
    said({ ...typed, "Sec-Fetch-Site": "cross-site" }),
    said({ "User-Agent": OLD_IPHONE, Accept: "image/webp,image/png,image/svg+xml,image/*;q=0.8,video/*;q=0.8,*/*;q=0.5" }),
  ],
  Array(7).fill(0),
);
ok("a page that has its visitors' browsers go to a trap gets none of them written down, let alone shut out");

const at = (headers: Record<string, string>, cf?: Row, url = "https://changle.ca/api/users") => Object.assign(new Request(url, { headers }), { cf }) as Request;
const cf = { city: "Ashburn", country: "US", asOrganization: "Example Hosting LLC", asn: 64500 };
assert.deepEqual(hitOf(at({ "User-Agent": "curl/8.5.0" }, cf), "192.0.2.7", "/api/users"), { net: "192.0.2.7", trap: "/api/users", ua: "curl/8.5.0", place: "Ashburn, US · Example Hosting LLC", weight: 2, spared: false });
assert.equal(hitOf(at({ "User-Agent": CHROME, ...picture, "Sec-Fetch-Site": "cross-site" }, cf), "192.0.2.7", "/api/users"), null);
assert.equal(hitOf(at({ "User-Agent": "curl/8.5.0" }), "", "/api/users"), null);
const long = hitOf(at({ "User-Agent": `x${"y".repeat(900)}\t<b>` }), "192.0.2.7", "/debug")!;
assert.deepEqual([long.ua.length, long.place], [160, ""]);
assert.equal(hitOf(at({ "User-Agent": CHROME }), "192.0.2.7", "sign-in")!.weight, 1);
assert.deepEqual(["160.79.104.1", "160.79.111.255", "160.79.112.1", "160.79.103.9", "153.61.208.3", "153.61.223.9", "153.61.224.1", "153.61.207.1"].map((net) => hitOf(at({}), net, "/debug")!.spared), [true, true, false, false, true, true, false, false]);
assert.equal(hitOf(at({ "User-Agent": "Googlebot/2.1" }, { verifiedBotCategory: "Search Engine Crawler" }), "66.249.66.1", "/debug")!.spared, true);
ok("written of whoever came: the network, the browser it says it is, and whose machine it is; our own checks and search engines are spared");

assert.deepEqual([{ [BOX]: "Cheap pills" }, { [BOX]: "  " }, { [BOX]: "" }, { [BOX]: 1 }, {}, null, "x"].map(filled), [true, false, false, false, false, false, false]);
ok("a box with something in it, and only that");

/* ---------------- what is kept ---------------- */

const plain = () => {
  const s = state();
  trapTables(s.ctx.storage.sql as never);
  return { sql: s.ctx.storage.sql as never as Parameters<typeof ring>[0], db: s.db };
};
const hit = (net: string, more: Partial<Hit> = {}): Hit => ({ net, trap: "/api/users", ua: "curl/8.5.0", place: "Ashburn, US", weight: 2, spared: false, ...more });
const T = Date.UTC(2026, 11, 26, 20);
{
  const { sql } = plain();
  assert.equal(ring(sql, hit("a"), T), T + FIRST);
  assert.deepEqual([...shutNow(sql, T)], [["a", T + FIRST]]);
  assert.equal(ring(sql, hit("a", { trap: "/debug" }), T + HOUR), 0, "shut out already: nothing new to tell the servers");
  assert.deepEqual([...shutNow(sql, T + FIRST)], []);
  // it's back the next day, and stays out for a week; and again after that
  assert.equal(ring(sql, hit("a"), T + FIRST + HOUR), T + FIRST + HOUR + AGAIN);
  assert.equal(ring(sql, hit("a"), T + FIRST + 2 * HOUR + AGAIN), T + FIRST + 2 * HOUR + 2 * AGAIN);
  ok("a script is shut out the first time, for a day; when it comes back, for a week");

  assert.equal(ring(sql, hit("b", { weight: 1, trap: "/debug" }), T), 0);
  assert.equal(ring(sql, hit("b", { weight: 1, trap: "/metrics" }), T + 25 * HOUR), 0, "one a day is nobody's scan");
  assert.equal(ring(sql, hit("b", { weight: 1, trap: "/metrics" }), T + 26 * HOUR), T + 26 * HOUR + FIRST);
  ok("a person is written down the first time in a day, and shut out the second");

  for (let i = 0; i < 9; i++) assert.equal(ring(sql, hit("c", { spared: true }), T + i), 0);
  assert.ok(!shutNow(sql, T).has("c"));
  ok("our own checks are written down and never shut out");
}
{
  const { sql } = plain();
  ring(sql, hit("a", { trap: "/debug", ua: "one" }), T);
  ring(sql, hit("a", { trap: "/debug", ua: "two" }), T + 1000);
  ring(sql, hit("a", { trap: "sign-in", ua: "three", weight: 1 }), T + 2000);
  ring(sql, hit("b", { weight: 1 }), T + 3000);
  ring(sql, hit("a"), T + 2 * FIRST);
  const list = caught(sql, T + 2 * FIRST);
  assert.deepEqual(list.caught.map((c) => [c.net, c.day, c.traps.map((t) => `${t.trap} ${t.n}`)]), [["a", "2026-12-28", ["/api/users 1"]], ["b", "2026-12-26", ["/api/users 1"]], ["a", "2026-12-26", ["sign-in 1", "/debug 2"]]]);
  assert.deepEqual([list.shut, list.caught[0].until, list.caught[1].until, list.caught[2].ua, list.caught[2].first, list.caught[2].last], [1, T + 2 * FIRST + AGAIN, 0, "three", T, T + 2000]);
  ok("the owner reads one entry for a network and a day, the latest first, with each trap it came to");

  assert.equal(letIn(sql, "nobody"), false);
  assert.equal(letIn(sql, { toString: () => "a" }), false);
  assert.equal(letIn(sql, "a"), true);
  assert.deepEqual([shutNow(sql, T + 2 * FIRST).size, caught(sql, T + 2 * FIRST).caught.length], [0, 3]);
  // let in, it starts over: a hand-opened address is written down, no more
  assert.equal(ring(sql, hit("a", { weight: 1 }), T + 2 * FIRST + 5), 0);
  assert.equal(ring(sql, hit("a"), T + 2 * FIRST + 6), T + 2 * FIRST + 6 + FIRST);
  ok("one let in by the owner is in, and what it did before counts for nothing");
}
{
  const { sql, db } = plain();
  const lines = () => Number((db.prepare("SELECT COUNT(*) AS n FROM trap_log").get() as Row).n);
  for (let i = 0; i < 30; i++) ring(sql, hit(`old-${i}`), T + i);
  ring(sql, hit("new"), T + KEPT + AGAIN + 40);
  ring(sql, hit("new"), T + KEPT + AGAIN + 41);
  assert.deepEqual([lines(), Number((db.prepare("SELECT COUNT(*) AS n FROM shut_nets").get() as Row).n)], [1, 1]);
  const put = db.prepare("INSERT INTO trap_log (net, trap, day, n, weight, first, last, ua, place) VALUES (?, '/debug', 'd', 1, 1, 1, ?, '', '')");
  for (let i = 0; i < LINES_MOST + 50; i++) put.run(`many-${i}`, T + KEPT + AGAIN);
  ring(sql, hit("last"), T + KEPT + AGAIN + 50);
  assert.equal(lines(), LINES_MOST);
  assert.ok(db.prepare("SELECT 1 FROM trap_log WHERE net = 'last'").get());
  // (the day's reading is counted: no list is read from end to end when somebody comes)
  const plan = (q: string, ...args: (string | number)[]) => (db.prepare(`EXPLAIN QUERY PLAN ${q}`).all(...args) as Row[]).map((r) => String(r.detail)).join("; ");
  for (const [q, args] of [
    ["DELETE FROM trap_log WHERE id <= (SELECT MAX(id) FROM trap_log) - ?", [5]],
    ["DELETE FROM trap_log WHERE id < (SELECT MIN(id) FROM trap_log) + 20 AND last < ?", [5]],
    ["DELETE FROM shut_nets WHERE until < ?", [5]],
    ["SELECT SUM(weight) AS n FROM trap_log WHERE net = ? AND last > ?", ["a", 5]],
  ] as [string, (string | number)[]][])
    assert.ok(!/SCAN (trap_log|shut_nets)/.test(plan(q, ...args)), `${q}: ${plan(q, ...args)}`);
  ok("a line is kept ninety days, and so many at most; writing one reads only a few");
}

/* ---------------- the list, where it's asked for ---------------- */

{
  const real = globalThis.caches;
  const edge = new Map<string, Response>();
  let puts = 0;
  Object.assign(globalThis, { caches: { default: { match: async (k: string) => edge.get(k)?.clone(), put: async (k: string, r: Response) => (puts++, void edge.set(k, r)) } } });
  const KEY = "https://rooms.changle.ca/__shut/test";
  let asked = 0;
  let nets: string[] = ["a"];
  const ask = async () => (asked++, nets);
  const later: Promise<unknown>[] = [];
  const has = (door: ShutOut, net: string, now: number) => door.has(net, ask, (p) => void later.push(p), now);
  const one = new ShutOut(KEY);
  assert.deepEqual([await has(one, "a", T), await has(one, "b", T), await has(one, "", T), asked, puts], [true, false, false, 1, 1]);
  assert.match(edge.get(KEY)!.headers.get("Cache-Control")!, /max-age=300/);
  // another machine of the same place has it from the edge
  const two = new ShutOut(KEY);
  assert.deepEqual([await has(two, "a", T), asked], [true, 1]);
  // changed here: known here at once, and at the edge
  await one.learn(["a", "b"], T + 1);
  assert.deepEqual([await has(one, "b", T + 2), await has(two, "b", T + 2)], [true, false]);
  await has(two, "b", T + 61_000);
  await Promise.all(later.splice(0));
  assert.deepEqual([await has(two, "b", T + 61_001), asked], [true, 1]);
  ok("the list is asked for once, kept for the machines beside it, and a change is known there within a minute");

  edge.clear();
  const broken = async (): Promise<string[]> => Promise.reject(new Error("down"));
  const three = new ShutOut(KEY);
  assert.equal(await three.has("a", broken, () => {}, T), false);
  await three.learn(["a"], T);
  edge.clear();
  assert.equal(await three.has("a", broken, (p) => void later.push(p), T + 61_000), true);
  await Promise.all(later.splice(0));
  assert.equal(await three.has("a", broken, () => {}, T + 61_001), true, "as it last was");
  const slow = new ShutOut(KEY);
  const from = Date.now();
  assert.equal(await slow.has("a", () => new Promise(() => {}), () => {}, T), false);
  assert.ok(Date.now() - from < 2500);
  Object.assign(globalThis, { caches: undefined });
  assert.equal(await new ShutOut(KEY).has("a", ask, () => {}, T), true, "without a cache it asks");
  Object.assign(globalThis, { caches: real });
  ok("while the list can't be had, or doesn't come, everyone is let in");
}

/* ---------------- the hub, and the door before it ---------------- */

const BOSS = "boss@example.test";
const s = state();
const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: BOSS, MASTER_EMAIL: BOSS } as never);
await s.ready();
let rings = 0;
let lists = 0;
// (the hub as another Worker has it: whatever it's asked, and how often)
const stub = new Proxy(hub, {
  get: (to, name) => (...args: never[]) => {
    if (name === "trap") rings++;
    if (name === "shutNets") lists++;
    return (to as unknown as Record<string | symbol, (...a: never[]) => unknown>)[name](...args);
  },
});
const env = { HUB: { idFromName: () => "hub", get: () => stub } } as unknown as Env;
const waiting: Promise<unknown>[] = [];
const ctx = { waitUntil: (p: Promise<unknown>) => void waiting.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext;
const settle = async () => {
  while (waiting.length) await Promise.allSettled(waiting.splice(0));
};
const kept = new Map<string, Response>();
Object.assign(globalThis, { caches: { default: { match: async (k: string | Request) => kept.get(typeof k === "string" ? k : k.url)?.clone(), put: async (k: string | Request, r: Response) => void kept.set(typeof k === "string" ? k : k.url, r), delete: async (k: string | Request) => kept.delete(typeof k === "string" ? k : k.url) } } });

const go = async (path: string, ip: string, o: { method?: string; body?: unknown; token?: string; headers?: Record<string, string>; host?: string } = {}) => {
  const headers: Record<string, string> = { "CF-Connecting-IP": ip, "User-Agent": CHROME, ...(o.host ? {} : { Origin: "https://changle.ca" }), ...(o.body ? { "Content-Type": "application/json" } : {}), ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}), ...o.headers };
  const res = await worker.fetch(new Request(`https://${o.host ?? "rooms.changle.ca"}${path}`, { method: o.method ?? (o.body ? "POST" : "GET"), headers, body: o.body ? JSON.stringify(o.body) : undefined }) as never, env, ctx);
  await settle();
  return { status: res.status, json: (await res.clone().json().catch(() => null)) as Row, text: await res.text(), headers: res.headers };
};

// signed in from home, like anyone
const signIn = async (email: string, ip: string) => {
  const code = (await go("/api/auth/code", ip, { body: { email, lang: "zh", v: 2 } })).json;
  const v = (await go("/api/auth/verify", ip, { body: { email, code: code.dev, ask: code.ask } })).json;
  const up = await go("/api/auth/signup", ip, { body: { v: 2, ticket: v.ticket, name: email.split("@")[0], phone: "", city: "", bio: "", gender: "private", age: "25-34", agree: true, adult: true } });
  assert.equal(up.status, 200, up.text);
  return String(up.json.token);
};
const HOME = "203.0.113.5";
const boss = await signIn(BOSS, HOME);
const amy = await signIn("amy@example.test", HOME);
assert.ok(boss.length > 20 && amy.length > 20);

// what the site gives for an address it doesn't know
const realFetch = globalThis.fetch;
let origin: (r: Request) => Promise<Response> = async () => new Response("<!doctype html>home", { status: 200, headers: { "Content-Type": "text/html" } });
const passed: string[] = [];
globalThis.fetch = (async (r: Request) => (passed.push(r.url), origin(r))) as never;

const script = { "User-Agent": "Mozilla/5.0 zgrab/0.x", Origin: "" };
const first = await go("/api/users?limit=1000", "192.0.2.10", { host: "changle.ca", headers: script });
assert.deepEqual([first.status, first.text, passed, rings], [200, "<!doctype html>home", ["https://changle.ca/api/users?limit=1000"], 1]);
assert.deepEqual(await hub.shutNets(), ["192.0.2.10"]);
ok("whoever goes there gets the page any unknown address gets, and is shut out behind it");

origin = async () => Promise.reject(new Error("down"));
assert.equal((await go("/debug", "192.0.2.10", { host: "changle.ca", headers: script })).status, 404);
origin = async () => new Response("bad gateway", { status: 522 });
assert.equal((await go("/debug", "192.0.2.10", { host: "changle.ca", headers: script })).status, 404);
assert.equal(rings, 1, "and isn't written down again while it's out");
origin = async () => new Response("home", { headers: { Vary: "accept-encoding", "X-Frame-Options": "SAMEORIGIN" } });
for (const path of ["/api/usersmanual", "/api/v10/x"]) {
  const { text, headers } = await go(path, "192.0.2.11", { host: "changle.ca", headers: script });
  assert.deepEqual([text, headers.get("Vary"), headers.get("X-Frame-Options")], ["home", null, "SAMEORIGIN"], "down to its headers");
}
assert.equal(rings, 1, "an address that only looks like one is passed on, no more");
ok("nothing there ever fails or answers more than that");

for (const ip of ["198.51.100.1", "198.51.100.2", "198.51.100.3"])
  for (let i = 0; i < 3; i++) await go("/api/users", ip, { host: "changle.ca", headers: { ...picture, "Sec-Fetch-Site": "cross-site", Origin: "" } });
assert.deepEqual([rings, (await hub.shutNets()).length], [1, 1]);
ok("a page elsewhere that shows a trap as its picture has nobody shut out");

const out = (r: { status: number; json: Row }) => [r.status, r.json?.error];
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.10", { body: { email: "x@example.test" } })), [403, "shut-out"]);
assert.deepEqual(out(await go("/api/me", "192.0.2.10", { token: "made-up-made-up-made-up-made-up" })), [403, "shut-out"]);
assert.deepEqual(out(await go("/api/ai/prompts", "192.0.2.10", { body: {} })), [403, "shut-out"]);
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.99", { body: { email: "x@example.test" } })).slice(0, 1), [200]);
assert.equal((await go("/api/me", "192.0.2.10", { headers: { Origin: "https://changle.ca" } })).headers.get("Access-Control-Allow-Origin"), "https://changle.ca", "our page can read why");
ok("from there, no signing in and nothing of anybody's");

assert.equal(((await go("/api/me", "192.0.2.10", { token: amy })).json.user as Row).name, "amy");
for (const path of ["/api/status", "/api/time", "/api/doors", "/api/copy", "/api/songs?ids=x", "/api/avatar/u123456789"]) assert.notEqual((await go(path, "192.0.2.10")).status, 403, path);
assert.notEqual((await go("/api/auth/logout", "192.0.2.10", { body: {} })).status, 403);
assert.notEqual((await go("/api/email/cancel", "192.0.2.10", { body: { token: "x" } })).status, 403);
ok("somebody signed in there goes on as before; pages open, pictures show, and a letter's link to undo a change works");

const lately = lists;
for (let i = 0; i < 20; i++) await go("/api/time", "192.0.2.50");
for (let i = 0; i < 20; i++) await go("/api/me", "192.0.2.50");
assert.equal(lists, lately, "nobody asks the hub for the list each time");
ok("an ordinary request costs the hub nothing more");

// the box on the sign-in form
const boxed = { email: "robot@example.test", lang: "en", v: 2, [BOX]: "Best SEO offers" };
const codes = () => Number((s.db.prepare("SELECT COUNT(*) AS n FROM asks WHERE email = 'robot@example.test'").get() as Row).n);
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.20", { body: boxed })), [400, "again"]);
assert.ok(!(await hub.shutNets()).includes("192.0.2.20"), "a phone that filled it in by itself");
assert.deepEqual([out(await go("/api/auth/code", "192.0.2.20", { body: { ...boxed, [BOX]: "" } }))[0], codes()], [200, 1]);
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.21", { body: boxed })), [400, "again"]);
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.21", { body: boxed })), [400, "again"]);
assert.deepEqual(out(await go("/api/auth/code", "192.0.2.21", { body: { email: "robot@example.test" } })), [403, "shut-out"]);
assert.equal(codes(), 1);
ok("a robot that fills in what nobody sees gets no code and is out the second time; a person gets theirs");

assert.equal((await go("/api/auth/code", "192.0.2.22", { body: boxed, headers: { Origin: "https://evil.example" } })).status, 403);
assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM trap_log WHERE net = '192.0.2.22'").get() as Row).n, 0);
ok("another site can't fill it in for its visitors");

// the back office
assert.deepEqual(out(await go("/api/admin/traps", HOME)), [401, "signin"]);
assert.deepEqual(out(await go("/api/admin/traps", HOME, { token: amy })), [403, "forbidden"]);
const list = (await go("/api/admin/traps", HOME, { token: boss })).json as unknown as ReturnType<typeof caught>;
assert.deepEqual([list.shut, list.caught.map((c) => c.net)], [2, ["192.0.2.21", "192.0.2.20", "192.0.2.10"]]);
assert.deepEqual(out(await go("/api/admin/traps/in", HOME, { token: amy, body: { net: "192.0.2.10" } })), [403, "forbidden"]);
assert.deepEqual(out(await go("/api/admin/traps/in", HOME, { token: boss, body: { net: "192.0.2.250" } })), [404, "none"]);
assert.equal((await go("/api/admin/traps/in", HOME, { token: boss, body: { net: "192.0.2.10" } })).json.shut, 1);
assert.equal((await go("/api/auth/code", "192.0.2.10", { body: { email: "x2@example.test" } })).status, 200, "in again at once where he is");
assert.deepEqual(didOf("traps/in", { net: "192.0.2.10" }, null), { what: "traps/in", who: "", detail: "192.0.2.10" });
assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM mail_out WHERE subject LIKE '%陷阱%' OR subject LIKE '%trap%'").get() as Row).n, 0);
ok("only the owner reads who came, and lets one in again; nobody is written to about it");

// a flood
const before = Number((s.db.prepare("SELECT SUM(n) AS n FROM trap_log").get() as Row).n);
for (let i = 0; i < 60; i++) await hub.trap(hit("192.0.2.77", { spared: true }));
assert.equal(Number((s.db.prepare("SELECT SUM(n) AS n FROM trap_log").get() as Row).n) - before, 20);
for (let i = 0; i < 2100; i++) await hub.trap(hit(`2001:db8:0:${i.toString(16)}::/64`));
assert.ok(Number((s.db.prepare("SELECT SUM(n) AS n FROM trap_log").get() as Row).n) <= 2000);
assert.equal((await hub.shutNets()).length, 1000);
assert.ok(!(await hub.shutNets()).includes("192.0.2.21"), "the oldest make room");
ok("a thousand machines at once use up neither the day's writing nor the list");

// the tools' door
{
  const door = new Traps({} as never, env as never);
  assert.equal((await door.shut()).length, 1000);
  const fresh = state();
  const other = new Hub(fresh.ctx as never, {} as never);
  await fresh.ready();
  const its = new Traps({} as never, { HUB: { idFromName: () => "hub", get: () => other } } as never);
  await its.ring(hit("192.0.2.88", { trap: "ledger" as Trap, weight: 1 }));
  assert.deepEqual(await its.shut(), []);
  await its.ring(hit("192.0.2.88", { trap: "ledger" as Trap, weight: 1 }));
  assert.deepEqual(await its.shut(), ["192.0.2.88"]);
  // after a sleep it knows who's out from what it wrote down
  const woken = new Hub(state(fresh.db).ctx as never, {} as never);
  assert.deepEqual(await woken.shutNets(), ["192.0.2.88"]);
  ok("a tool asks who's out and tells of its own form through a door only our own Workers have");
}

globalThis.fetch = realFetch;
console.log(`\n${n} checks passed`);
