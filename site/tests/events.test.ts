/**
 * The hub's daily event counts, on in-memory SQLite as in hub.test.ts.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/events.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Hub } from "../worker/hub";

const db = new DatabaseSync(":memory:");
let ready: Promise<unknown>;
const ctx = {
  storage: {
    sql: {
      exec(query: string, ...args: SQLInputValue[]) {
        if (!args.length && /;\s*\S/.test(query)) return db.exec(query);
        const rows = db.prepare(query).all(...args).map((row) => ({ ...row }));
        return { one: () => rows[0], toArray: () => rows, [Symbol.iterator]: () => rows[Symbol.iterator]() };
      },
    },
    getAlarm: async () => null,
  },
  blockConcurrencyWhile: (f: () => Promise<unknown>) => (ready = f()),
  getWebSockets: () => [],
};
const hub = new Hub(ctx as never, { DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test" });
await ready!;

const ip = "192.0.2.1";
async function post(body: unknown, from = ip) {
  const r = await hub.call({ method: "POST", path: "/ev", body, token: "", device: "", ip: from });
  assert.equal(r.status, 204);
  assert.equal(r.json, undefined);
  assert.equal(r.bytes?.byteLength, 0);
}
async function signIn(name: string) {
  const email = name + "@example.test";
  async function auth(path: string, body: unknown) {
    const r = await hub.call({ method: "POST", path, body, token: "", device: name + "-test-phone", ip });
    assert.equal(r.status, 200, path);
    return r.json as Record<string, unknown>;
  }
  const { dev } = await auth("/auth/code", { email, lang: "en" });
  const { ticket } = await auth("/auth/verify", { email, code: dev });
  const { token } = await auth("/auth/signup", {
    ticket, name, phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", adult: true, agree: true,
  });
  return String(token);
}
const report = (token: string, days?: string) =>
  hub.call({ method: "GET", path: "/admin/events", body: { days }, token, device: "", ip });
const rows = () => db.prepare("SELECT * FROM events ORDER BY day, e, i").all().map((r) => ({ ...r }));

const clock = Date.now;
let now = Date.parse("2026-07-01T06:58:00Z"); // still June 30 in Vancouver
Date.now = () => now;
try {
  const start = { e: "start", i: "truth", m: "one", s: "friend" };
  await post({ ...start, e: "unknown" });
  await post({ ...start, m: "unknown" });
  await post({ ...start, e: ["start"] });
  await post(null);
  assert.deepEqual(rows(), []);
  await post(start);
  await post(start);
  assert.deepEqual(rows(), [{ day: "2026-06-30", ...start, n: 2 }]);
  console.log("ok   Invalid events and modes drop silently. Matching events increment one row.");

  for (let i = 3; i <= 61; ++i) await post(start);
  assert.equal(rows()[0].n, 60);
  await post(start, "192.0.2.2");
  now += 60_000;
  await post(start);
  assert.equal(rows()[0].n, 62);
  console.log("ok   The 61st event is dropped. Another address and the next minute have their own allowance.");

  const today = "2026-07-01";
  const ago = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
  for (const n of [401, 400, 120, 119, 28, 27]) {
    db.prepare("INSERT INTO events VALUES (?, 'visit', 'home', '-', 'direct', 1)").run(ago(n));
  }
  now += 60_000;
  await post(start);
  assert.equal(rows()[0].day, ago(400));
  assert.deepEqual(rows().slice(-2), [
    { day: "2026-06-30", ...start, n: 62 },
    { day: today, ...start, n: 1 },
  ]);
  console.log("ok   Vancouver midnight splits the counts and removes only dates older than 400 days.");

  await post({ ...start, i: "truth/private", s: "unlisted" });
  await post({ ...start, e: "join", m: "net", i: "code" });
  await post({ e: "visit", m: "-", i: "g/truth", s: "wx" });
  await post({ e: "pay", m: "-", i: ["year"], s: ["wx"] });
  assert.deepEqual(rows().slice(-5), [
    { day: today, e: "join", i: "code", m: "net", s: "friend", n: 1 },
    { day: today, e: "pay", i: "other", m: "-", s: "other", n: 1 },
    { day: today, e: "start", i: "other", m: "one", s: "other", n: 1 },
    { day: today, ...start, n: 1 },
    { day: today, e: "visit", i: "other", m: "-", s: "wx", n: 1 },
  ]);
  console.log("ok   Only the allowed fields, items and sources reach SQLite.");

  // a tool's steps (约时间 counts these three itself): kept under its id, on a day of their own so what follows still adds up
  now += 86_400_000;
  for (const e of ["open", "fill", "set"]) await post({ e, i: "when", m: "net", s: "friend" });
  await post({ e: "open", i: "周末火锅", m: "net", s: "friend" });
  assert.deepEqual(rows().slice(-4), [
    { day: "2026-07-02", e: "fill", i: "when", m: "net", s: "friend", n: 1 },
    { day: "2026-07-02", e: "open", i: "other", m: "net", s: "friend", n: 1 },
    { day: "2026-07-02", e: "open", i: "when", m: "net", s: "friend", n: 1 },
    { day: "2026-07-02", e: "set", i: "when", m: "net", s: "friend", n: 1 },
  ]);
  db.exec("DELETE FROM events WHERE day = '2026-07-02'");
  now -= 86_400_000;
  console.log("ok   A tool's steps count under its id; a title never gets in.");

  assert.equal((await report("")).status, 401);
  assert.equal((await report(await signIn("guest"))).status, 403);
  const owner = await signIn("owner");
  const r = await report(owner, "2");
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, {
    today,
    rows: rows().slice(-6),
    totals: [
      { day: "2026-06-30", e: "start", n: 62 },
      { day: today, e: "join", n: 1 },
      { day: today, e: "pay", n: 1 },
      { day: today, e: "start", n: 2 },
      { day: today, e: "visit", n: 1 },
    ],
    steps: [],
  });
  console.log("ok   Only the owner gets the report, including per-day totals across items and sources.");

  for (const [days, first] of [[undefined, 27], ["bad", 27], ["0", 0], ["1", 0], ["999", 119]] as const) {
    const { rows } = (await report(owner, days)).json as { rows: { day: string }[] };
    assert.equal(rows[0].day, ago(first));
  }
  console.log("ok   The report defaults to 28 days and clamps to 1–120 days, including today.");

  // one network, sixty a minute for forty minutes: what it adds in a day has an end
  now = Date.parse("2026-07-05T19:00:00Z");
  const wolf = { ...start, i: "werewolf" };
  const counted = () => Number(db.prepare("SELECT n FROM events WHERE i = 'werewolf' ORDER BY day DESC LIMIT 1").get()?.n ?? 0);
  for (let i = 0; i < 2400; ++i) {
    if (i % 60 === 0) now += 60_000;
    await post(wolf);
  }
  assert.equal(counted(), 2000);
  await post(wolf, "192.0.2.2");
  assert.equal(counted(), 2001);
  now += 86_400_000;
  await post(wolf);
  assert.equal(counted(), 1);
  console.log("ok   One network counts two thousand times a day at most. Another has its own, and so has tomorrow.");
} finally {
  Date.now = clock;
  db.close();
}
