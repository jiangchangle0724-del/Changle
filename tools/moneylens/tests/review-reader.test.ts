import { askErase } from "../src/server/erase";
import { request, accountWays } from "./accounthelp";
/**
 * C15 review (the hourly wake while an erasing is pending, the readers' worker, what is said after saving, the marks
 * of old layouts), at 92c0b3b2: the reviewer's own tests, not the author's. The reviewer is Claude Sonnet 5.5, a model
 * other than the author's (Claude Opus 5.5), on the owner's word of 28 November 2026 (docs/moneylens/reviews/
 * reader-worker.md says so).
 *
 * Written from the rules and from a model of "kept out" apart from the code's own, not from the author's tests. Tests
 * marked `todo` show a finding of the review and fail while it stands; the rest pin what the review checked and
 * found right (or, where marked "pins", what is true and left as it is). Every id, name, number and account here is
 * invented (SEC-12).
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mock, test } from "node:test";
import { afterSaving, type Sent } from "../src/app/saving";
import { answer, type Job } from "../src/app/readerjob";
import { readFile, type Hints, type Reading } from "../src/app/importing";
import { readAnyCsv, readCsvAs } from "../src/core/anycsv";
import { newId } from "../src/core/ids";
import { headerMark, shown } from "../src/core/marks";
import type { CsvLayout } from "../src/core/model";
import { signIn, wakeErase, type Answer } from "../src/server/account";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf, type Gate } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Synced } from "../src/vault/sync";
import { sqlite } from "./sqlremote";
import { testVault } from "./vaulthelp";
import { workerModule } from "./workermod";

const A = "ureviewreader1";
const T0 = Date.UTC(2026, 10, 28, 16, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// ---------------------------------------------------------------------------------------------
// The server's side
// ---------------------------------------------------------------------------------------------

type Db = ReturnType<typeof sqlite>;
const count = (db: Db, table: string): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).all()[0] as { n: number }).n);

async function device(db: Db, at: number, label = "Firefox on Linux") {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  const ask = async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return await request(db, { account: A, hash, action, body: bytes }, when, cfg);
  };
  return { session, hash, ask };
}

/** A vault made by one session, locked, and an erasing asked for by another that never opened the vault. */
async function asked(db: Db = sqlite()) {
  const maker = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  assert.equal((await maker.ask("vault/start", T0 + 1, { vault, ways: accountWays() })).status, 200);
  assert.equal((await maker.ask("vault/lock", T0 + 2)).status, 200);
  const stranger = await device(db, T0 + 10);
  askErase(db, vault, stranger.session, T0 + 11);
  const made = await stranger.ask("vault", T0 + 11);
  assert.equal(made.status, 200);
  return { db, maker, stranger, vault, due: pendingErase(db)!.due, wake: made.wake! };
}

// ---------------------------------------------------------------------------------------------
// 1. The hourly wake
// ---------------------------------------------------------------------------------------------

/** A tiny seeded generator, so a failing run can be run again. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  }
}

test("an erasing falls due exactly seven days after the last wake that found the gate keeping the account out, whatever the gate did in between; and the object never sleeps more than an hour while one is pending (a model of 'kept out' written apart from the code, on 60 random gates)", async () => {
  const shuts: Gate[] = [{ mode: "closed" }, cfg.gate.mode === "list" ? { ...cfg.gate, accounts: new Set<string>() } : { mode: "closed" }];
  for (let seed = 1; seed <= 60; seed++) {
    const next = random(seed);
    const { db, due, wake } = await asked(sqlite());
    // the gate: runs of shut and open, for 20 days, open from then on
    const open = 20 * DAY;
    const runs: { until: number; shut: Gate | null }[] = [];
    for (let t = T0 + 11; t < T0 + open; ) {
      t += Math.floor(next() * 300) * HOUR;
      runs.push({ until: t, shut: next() < 0.45 ? shuts[Math.floor(next() * shuts.length)]! : null });
    }
    const gateAt = (t: number): Gate => (runs.find((r) => t < r.until)?.shut ?? cfg.gate) as Gate;
    let at = wake;
    let lastShut = T0 + 11;
    let erased: number | null = null;
    for (let n = 0; n < 24 * 100 && erased === null; n++) {
      const gate = gateAt(at);
      if (gate !== cfg.gate) lastShut = at;
      const following = wakeErase(db, at, gate);
      if (following === null) {
        erased = at;
        break;
      }
      assert.ok(following > at && following - at <= HOUR, `seed ${seed}: slept ${(following - at) / MINUTE} minutes`);
      at = following;
    }
    assert.notEqual(erased, null, `seed ${seed}: never erased`);
    assert.equal(erased, lastShut + ERASE_DELAY, `seed ${seed}: erased ${((erased! - lastShut) / DAY).toFixed(3)} days after the gate last kept the account out`);
    assert.ok(erased! >= due, "erased before it was first due");
    assert.equal(count(db, "vault"), 0);
  }
});

test("what an erasing costs while the gate is open: an alarm an hour (168 for the seven days, 169 with the one that erases), no write to the database, no line in the events", async () => {
  const { db, wake, due } = await asked(sqlite());
  const events = count(db, "events");
  const before = JSON.stringify(pendingErase(db));
  let at = wake;
  let wakes = 0;
  for (; ; wakes++) {
    const following = wakeErase(db, at, cfg.gate);
    if (following === null) break;
    assert.equal(JSON.stringify(pendingErase(db)), before, "the erasing row was written while the gate was open");
    at = following;
  }
  assert.equal(at, due);
  assert.ok(wakes >= 167 && wakes <= 169, `${wakes} wakes`);
  assert.equal(count(db, "events"), events + 1, "only the line that says it was erased");
});

// ---- the object itself, with a stand-in for the platform's storage

type Storage = { sql: Db["sql"]; transactionSync: Db["atomically"]; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; getAlarm(): Promise<number | null> };
type VaultObject = { fetch(request: Request): Promise<Response>; alarm(): Promise<void> };
const classes = workerModule() as Promise<{ VaultDO: new (ctx: { storage: Storage }, env: Record<string, string>) => VaultObject }>;

async function object(db: Db = sqlite()) {
  const { VaultDO } = await classes;
  const log: number[] = [];
  const state = { alarm: null as number | null, refuse: false };
  const storage: Storage = {
    sql: db.sql,
    transactionSync: (work) => db.atomically(work),
    deleteAll: async () => undefined,
    getAlarm: async () => state.alarm,
    setAlarm: async (at) => {
      if (state.refuse) throw new Error("alarm refused");
      log.push(at);
      state.alarm = at;
    },
  };
  const env = { CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A };
  const thing = new VaultDO({ storage }, env);
  const send = (hash: string, action: string, body: unknown = {}) => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return thing.fetch(new Request(`https://vault.internal/${action}`, { method: "POST", headers: { "x-ml-account": A, "x-ml-hash": hash, "Content-Length": String(bytes.length) }, body: bytes }));
  };
  /** The platform runs the alarm: it is not set while it runs. */
  const fire = async (): Promise<void> => {
    state.alarm = null;
    await thing.alarm();
  };
  return { db, env, state, log, send, fire, thing };
}

async function withClock<T>(clock: { at: number }, work: () => Promise<T>): Promise<T> {
  const real = Date.now;
  Date.now = () => clock.at;
  try {
    return await work();
  } finally {
    Date.now = real;
  }
}

/** An erasing asked for through the object, as the platform would carry it. */
async function askedThroughObject(clock: { at: number }) {
  const o = await object();
  const maker = await device(o.db, clock.at, "Safari on iPhone");
  const vault = newId();
  assert.equal((await maker.ask("vault/start", clock.at, { vault, ways: accountWays() })).status, 200);
  assert.equal((await o.send(maker.hash, "vault/lock")).status, 200);
  clock.at += 10;
  const stranger = await device(o.db, clock.at);
  askErase(o.db, vault, stranger.session, clock.at);
  assert.equal((await o.send(stranger.hash, "vault")).status, 200);
  return { o, maker, stranger, vault, due: pendingErase(o.db)!.due };
}

test("an alarm that was set before 0.25 (for the due time) is brought to within the hour by the next read of the vault; with no read, the old gap stays until the due time (pins)", async () => {
  const clock = { at: T0 };
  await withClock(clock, async () => {
    const { o, stranger, due } = await askedThroughObject(clock);
    // as 0.24 left it
    o.state.alarm = due;
    o.log.length = 0;
    clock.at += 5 * MINUTE;
    assert.equal((await o.send(stranger.hash, "vault")).status, 200);
    assert.deepEqual(o.log, [clock.at + HOUR], "the read did not bring the old alarm to within the hour");
    // an old alarm and no read: the gate shut for six days and open at the end is not seen; erased at the due time
    const old = await askedThroughObject({ at: T0 });
    old.o.state.alarm = old.due;
    clock.at = old.due;
    const was = JSON.stringify(pendingErase(old.o.db));
    assert.ok(was.length > 4);
    await old.o.fire();
    assert.equal(count(old.o.db, "vault"), 0, "with the gate open at the due time, an old alarm erases at the due time, as 0.24 did");
  });
});

test("an alarm that cannot be set in the alarm handler is the handler's failure (so the platform tries it again); in a request it is not the request's", async () => {
  const clock = { at: T0 };
  await withClock(clock, async () => {
    const { o, stranger } = await askedThroughObject(clock);
    clock.at += HOUR;
    o.state.refuse = true;
    await assert.rejects(o.fire(), /alarm refused/);
    // nothing erased, and a read still answers
    assert.equal(count(o.db, "vault"), 1);
    clock.at += 1;
    const fresh = await device(o.db, clock.at);
    assert.equal((await o.send(fresh.hash, "vault")).status, 200);
    void stranger;
    // the platform's retry, with the platform working again
    o.state.refuse = false;
    await o.fire();
    assert.ok(o.state.alarm !== null && o.state.alarm <= clock.at + HOUR);
  });
});

test("an alarm lost while the gate is shut (the platform's failing to set it) leaves a gate shut for six days unseen; the first read after it opens finds the vault erased at the due time (pins: needs the platform to lose an alarm)", async () => {
  const clock = { at: T0 };
  await withClock(clock, async () => {
    const { o, stranger, due } = await askedThroughObject(clock);
    clock.at += HOUR;
    o.state.alarm = null; // lost
    o.env.GATE = "closed";
    clock.at = due - 12 * HOUR;
    assert.equal((await o.send(stranger.hash, "vault")).status, 403);
    assert.equal(o.state.alarm, null, "a shut gate sets no alarm");
    o.env.GATE = "list";
    clock.at = due + 1;
    const fresh = await device(o.db, clock.at);
    const read = await o.send(fresh.hash, "vault");
    assert.equal(count(o.db, "vault"), 0);
    void read;
  });
});

// ---------------------------------------------------------------------------------------------
// 2. The readers' worker
// ---------------------------------------------------------------------------------------------

/** The files a module reads, by value: `import type` and `import { type A }` do not count, `export … from` does. */
function importsOf(path: string, followLazy = false): string[] {
  const text = src(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  const found: string[] = [];
  for (const m of text.matchAll(/(?:^|\n)\s*(import|export)\s+(type\s+)?([^;]*?)\s*from\s+["']([^"']+)["']/g)) {
    if (m[2]) continue;
    const names = m[3]!.replace(/[{}]/g, "").split(",").map((s) => s.trim()).filter(Boolean);
    if (names.length && names.every((n) => n.startsWith("type "))) continue;
    found.push(m[4]!);
  }
  for (const m of text.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g)) found.push(m[1]!);
  if (followLazy) for (const m of text.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) found.push(m[1]!);
  return found;
}
function closure(entry: string, followLazy = false): Set<string> {
  const seen = new Set<string>();
  const todo = [entry];
  while (todo.length) {
    const path = todo.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    for (const spec of importsOf(path, followLazy)) {
      if (!spec.startsWith(".")) continue;
      const base = path.split("/").slice(0, -1);
      for (const part of spec.split("/")) part === ".." ? base.pop() : part !== "." && base.push(part);
      const joined = base.join("/");
      const file = ["", ".ts", ".tsx", "/index.ts"].map((tail) => joined + tail).find((p) => existsSync(new URL(`../${p}`, import.meta.url)) && /\.(ts|tsx)$/.test(p));
      if (file) todo.push(file);
    }
  }
  return seen;
}
const READERS = ["src/core/anycsv.ts", "src/core/ofx.ts", "src/core/pdfstatement.ts", "src/app/importing.ts", "src/app/readerjob.ts", "src/web/readerload.ts"];

test("the app's script reaches none of the readers by value, and the readers' worker reaches nothing of the page (the imports, followed file by file)", () => {
  const first = closure("web/app/main.tsx");
  for (const file of ["web/app/ui/Import.tsx", "src/web/readerload.ts", "src/web/pdfload.ts"]) assert.ok(!first.has(file), file + " should load after startup");
  const app = closure("web/app/main.tsx", true);
  for (const reader of READERS.filter((p) => p !== "src/web/readerload.ts")) assert.ok(!app.has(reader), `${reader} is in the app's script`);
  assert.ok(app.has("src/web/readerload.ts"), "the loader is where the screen reaches it");
  const worker = closure("web/app/reader.ts");
  for (const reader of ["src/core/anycsv.ts", "src/core/ofx.ts", "src/core/pdfstatement.ts", "src/app/readerjob.ts"]) assert.ok(worker.has(reader), `${reader} is not in the worker`);
  for (const file of worker) assert.doesNotMatch(file, /^(web\/app\/ui|src\/web|src\/vault|src\/app\/(ledger|door)|src\/server)/, `${file} is in the readers' worker`);
});

test("nothing in the readers' worker can send anything: no network, no storage, no nested worker, no import of a script; and what it posts is one message to the page (the source of every file it is made of)", () => {
  const forbidden = /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|indexedDB|localStorage|sessionStorage|caches\b|new Worker|new SharedWorker|BroadcastChannel|navigator\.|\bimport\s*\(|\beval\s*\(|new Function|console\./;
  for (const file of closure("web/app/reader.ts")) {
    const text = src(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
    assert.doesNotMatch(text, forbidden, file);
  }
  const posts = [...closure("web/app/reader.ts")].filter((file) => /postMessage/.test(src(file)));
  assert.deepEqual(posts, ["web/app/reader.ts"]);
  // and the file the build made, when there is one (the build is not run by this test)
  const dir = new URL("../dist/app/assets/", import.meta.url);
  const built = existsSync(dir) ? readdirSync(dir).find((f) => /^reader-[A-Za-z0-9]+\.js$/.test(f)) : undefined;
  if (built) assert.doesNotMatch(readFileSync(new URL(built, dir), "utf8"), /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|importScripts|indexedDB|new Worker\b/, built);
});

test("what comes back from the worker is plain data: every reading of every kind of file survives structured cloning unchanged, and nothing of the file but what was read comes back", () => {
  const hints: Hints = { kind: "chequing", currency: "CAD", today: "2026-11-28" };
  const csv = new TextEncoder().encode("Date,Description for Jordan Q Example,Amount\n2026-10-01,Coffee,-4.50\n2026-10-02,Payroll,1200.00\n");
  const ofx = new TextEncoder().encode("OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>CAD<BANKACCTFROM><BANKID>1<ACCTID>99900011112222<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST><DTSTART>20261001<DTEND>20261031<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261002<TRNAMT>-4.50<FITID>x1<NAME>COFFEE</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>");
  for (const bytes of [csv, ofx, new TextEncoder().encode("%PDF-1.4\n"), new TextEncoder().encode("nothing")]) {
    const read = answer({ op: "file", bytes, hints });
    assert.deepEqual(structuredClone(read), read);
    assert.deepEqual(read, readFile(bytes, hints));
    // no raw account number comes back (IMP-6), whatever the file
    assert.doesNotMatch(JSON.stringify(read), /99900011112222/);
  }
});

// ---- the loader, with a stand-in for the browser's Worker, of my own

type Listener = (event: { data?: unknown }) => void;
class Stand {
  static made: Stand[] = [];
  static mode: "answer" | "hold" = "answer";
  private on = new Map<string, Set<Listener>>();
  terminated = false;
  got: { id: number; job: Job }[] = [];
  constructor(readonly url: string) {
    Stand.made.push(this);
  }
  addEventListener(type: string, listener: Listener): void {
    this.on.set(type, (this.on.get(type) ?? new Set()).add(listener));
  }
  fire(type: string, event: { data?: unknown } = {}): void {
    if (this.terminated) return;
    for (const listener of [...(this.on.get(type) ?? [])]) listener(event);
  }
  postMessage(message: { id: number; job: Job }): void {
    const copy = structuredClone(message);
    this.got.push(copy);
    if (Stand.mode === "answer") setImmediate(() => this.fire("message", { data: { id: copy.id, reading: answer(copy.job) } }));
  }
  terminate(): void {
    this.terminated = true;
  }
}
(globalThis as Record<string, unknown>).Worker = Stand;
(globalThis as Record<string, unknown>).READER_WORKER = "/assets/reader-REVIEW001.js";
const { readIn, endReader, READ_MS } = await import("../src/web/readerload");
const BANK: Hints = { kind: "chequing", currency: "CAD", today: "2026-11-28" };
const FILE_A = new TextEncoder().encode("Date,Description,Amount\n10/01/2026,CAFE MAPLE,4.50\n10/02/2026,NORTH SHORE GROCER,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n");
const job = (bytes: Uint8Array): Job => ({ op: "file", bytes, hints: BANK });
const tick = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("a worker that answers with a number nobody waits for, or answers twice, or answers after it was ended, changes nothing: each reading gets its own answer, once", async () => {
  Stand.mode = "hold";
  try {
    // (since the fix of finding 1 the readings take turns: the second is sent when the first is answered)
    const first = readIn(job(FILE_A));
    const second = readIn(job(new TextEncoder().encode("garbage")));
    await tick();
    const worker = Stand.made.at(-1)!;
    assert.equal(worker.got.length, 1);
    const [one] = worker.got;
    // a number never given out, and the second's number before it is sent
    worker.fire("message", { data: { id: 987654, reading: { is: "pdf" } } });
    worker.fire("message", { data: { id: one!.id + 1, reading: { is: "pdf" } } });
    let settled = false;
    void second.then(() => (settled = true));
    await tick();
    assert.equal(settled, false);
    // the answer to the first, then a second answer to the same number that says something else
    worker.fire("message", { data: { id: one!.id, reading: answer(one!.job) } });
    worker.fire("message", { data: { id: one!.id, reading: { is: "pdf" } } });
    assert.deepEqual(await first, answer(one!.job));
    // the second's turn: sent to the same worker, and it gets its own
    await tick();
    assert.equal(worker.got.length, 2);
    const two = worker.got[1]!;
    worker.fire("message", { data: { id: two.id, reading: answer(two.job) } });
    assert.deepEqual(await second, answer(two.job));
    endReader();
    // a late answer from the ended worker (a worker that is ended fires nothing; a stray one is ignored all the same)
    worker.terminated = false;
    worker.fire("message", { data: { id: one!.id, reading: { is: "pdf" } } });
    worker.terminated = true;
  } finally {
    Stand.mode = "answer";
    endReader();
  }
});

test("a worker that never answers, with the clock: the page's own timer gives it up at READ_MS from the call (the worker's start counted), ends it, and the next file gets another", async () => {
  Stand.mode = "hold";
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const slow = readIn(job(FILE_A));
    await tick();
    const worker = Stand.made.at(-1)!;
    mock.timers.tick(READ_MS - 1);
    assert.equal(worker.terminated, false);
    mock.timers.tick(1);
    assert.deepEqual(await slow, { is: "refused", why: "too-slow" });
    assert.equal(worker.terminated, true);
    Stand.mode = "answer";
    const made = Stand.made.length;
    assert.deepEqual(await readIn(job(FILE_A)), readFile(FILE_A, BANK));
    assert.equal(Stand.made.length, made + 1);
  } finally {
    mock.timers.reset();
    Stand.mode = "answer";
    endReader();
  }
});

test("finding 1 (fixed: readings take turns, each with its own clock and fate): the second is not refused 'no-reader' ('this browser can't read in the background') when the first runs past its clock; it gets its own thirty seconds", async () => {
  // How two readings can be at once: the import screen shows 'reading' with its link to another account still on it
  // (Import.tsx, the `reading` step); a person who goes there and chooses a second file starts a second reading while
  // the first is still in the worker.
  Stand.mode = "hold";
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const first = readIn(job(FILE_A));
    await new Promise((resolve) => setImmediate(resolve));
    mock.timers.tick(20_000);
    const second = readIn(job(FILE_A));
    await new Promise((resolve) => setImmediate(resolve));
    mock.timers.tick(10_000); // the first's clock: 30 s from its call
    assert.deepEqual(await first, { is: "refused", why: "too-slow" });
    // (since the fix: the second is sent on its turn, after the first, with thirty seconds of its own)
    await new Promise((resolve) => setImmediate(resolve));
    mock.timers.tick(30_000);
    const said = await second;
    assert.notDeepEqual(said, { is: "refused", why: "no-reader" }, "the second was told this browser cannot read files, ten seconds into its own thirty");
  } finally {
    mock.timers.reset();
    Stand.mode = "answer";
    endReader();
  }
});

test("(reads the source) the screen reads only through the worker, and every one of its four readings is checked against the screen's being alive before it is used", () => {
  const screen = src("web/app/ui/Import.tsx");
  assert.doesNotMatch(screen, /\b(?:readFile|readPages|reread|readCsvAs|readAnyCsv|readOfx|readPdfStatement|sniff)\s*\(/);
  assert.equal((screen.match(/readIn\(/g) ?? []).length, 4);
  assert.match(screen, /endReader\(\);\s*\n\s*endPdfReader\(\);/);
  // every use of a reading follows a look at `alive`, or is `went`, which looks itself
  const fileRead = screen.slice(screen.indexOf("const first = await readIn"), screen.indexOf("const keep = async"));
  assert.match(fileRead, /return went\(target, first\);\s*\n\s*if \(!alive\.current\) return;/);
  assert.match(screen, /void readIn\(\{ op: "again"[\s\S]*?\.then\(\(again\) => \{\s*\n\s*if \(!alive\.current\) return;/g);
});

// ---------------------------------------------------------------------------------------------
// 3. What is said after saving
// ---------------------------------------------------------------------------------------------

const ok: Synced = { ok: true, received: 0, sent: 1, clashes: [] };
const failed = (why: string): Synced => ({ ok: false, why: why as never, received: 0, sent: 0, clashes: [] });

test("afterSaving against what is true: a table of every input, checked against two facts worked out apart from it (is it on the server; is it on this device)", () => {
  const syncs: (Synced | null)[] = [null, ok, failed("wrong-vault"), failed("locked"), failed("quota-writes"), failed("quota-bytes"), failed("offline")];
  const said = new Set<Sent>();
  for (const synced of syncs)
    for (const kept of [true, false])
      for (const pending of [0, 1, 5])
        for (const locked of [true, false])
          for (const keeps of [true, false]) {
            const label = JSON.stringify({ synced: synced && (synced.ok ? "ok" : (synced as { why: string }).why), kept, pending, locked, keeps });
            const { sent } = afterSaving({ kept, synced, pending, locked, keeps });
            said.add(sent);
            // on the server: nothing is left to send, and the vault is still there (since the fix of finding 2, whatever
            // else the sync answered: with nothing pending, the server holds all this device holds)
            const gone = synced !== null && !synced.ok && synced.why === "wrong-vault";
            const onServer = pending === 0 && !gone;
            if (sent === "savedSent") assert.ok(onServer, `says sent of lines that are not on the server: ${label}`);
            if (onServer) assert.equal(sent, "savedSent", `does not say sent of lines that are: ${label}`);
            if (sent === "savedGone") assert.ok(gone && !onServer, label);
            if (gone && !onServer) assert.equal(sent, "savedGone", label);
            // these say "saved on this device": they may only be said where the copy took it and the device keeps anything
            if (["savedPending", "savedLocked", "savedQuota", "savedFull"].includes(sent)) assert.ok(kept && keeps && synced !== null, `says saved on this device of lines that are not: ${label}`);
            // "not saved at all" is for a device that keeps nothing and a server that does not have it
            if (sent === "savedNowhere") assert.ok(!keeps && !onServer && !gone, label);
            if (!keeps && !onServer && !gone) assert.equal(sent, "savedNowhere", label);
            // "may not be saved": a copy that refused, or a sync that threw before the server took it all
            if (sent === "savedUnsure") assert.ok(keeps && !onServer && (!kept || synced === null), label);
          }
  assert.deepEqual([...said].sort(), ["savedFull", "savedGone", "savedLocked", "savedNowhere", "savedPending", "savedQuota", "savedSent", "savedUnsure"]);
});

test("a file whose lines are all in the vault already, with the server out of reach: nothing is left to send, and the screen says so and does not say the statement is waiting to be sent (finding 2, fixed)", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const store = await Store.open(vault, new MemoryCache());
  for (let i = 0; i < 3; i++) store.add("txn", "t/review-account", { id: newId(), account: "review-account", day: "2026-10-01", amount: -100 - i, description: `Invented line ${i}` });
  await store.flush();
  assert.equal((await store.sync(remote)).ok, true);
  assert.equal(store.status().pending, 0);
  // the same statement again: every line is skipped (the screen's `saved.added` is 0), and the server cannot be reached
  await store.flush();
  let synced: Synced | null;
  try {
    synced = await store.sync({ pull: async () => Promise.reject(new Error("offline")), push: async () => Promise.reject(new Error("offline")) });
  } catch {
    synced = null;
  }
  const pending = store.status().pending;
  assert.equal(pending, 0);
  for (const keeps of [true, false]) {
    const { sent } = afterSaving({ kept: true, synced, pending, locked: false, keeps });
    assert.equal(sent, "savedSent", `nothing was added and nothing is pending; the screen says ${sent} (sync: ${synced === null ? "threw" : synced.ok ? "ok" : synced.why}, keeps: ${keeps})`);
  }
});

// ---------------------------------------------------------------------------------------------
// 4. Old layouts given marks
// ---------------------------------------------------------------------------------------------

const TODAY = "2026-11-28";
const HEADERS = [
  "Description for Jordan Q Example",
  "Détails de l'opération — Titulaire: Zoé Éxample",
  "Card 4500 1234 5678 9012 transactions for the account holder named on it",
  "Account 99900012345678 description",
  "ΠΕΡΙΓΡΑΦΗ ΣΥΝΑΛΛΑΓΗΣ",
  "交易说明 张三",
  "Description    with   spaces",
  "X".repeat(60),
  "Memo #1234 ****5678 ref",
  "Amount (CAD)",
];

test("a layout kept before marks, read and given back, keeps exactly the marks the reader makes of the same file's header, whatever the header (so what is saved matches the next file); and the file still reads", () => {
  for (const header of HEADERS) {
    const text = [`Date,${header.includes(",") ? `"${header}"` : header},Amount`, "2026-10-01,Coffee,-4.50", "2026-10-02,Payroll,1200.00", "2026-10-03,Books,-31.25"].join("\n");
    const first = readAnyCsv(text, { kind: "chequing", currency: "CAD", today: TODAY });
    if (!first.ok) continue; // a header the reader cannot read at all is not a layout
    // the layout as it was kept before marks: the words, cut and masked as the reader showed them
    const old: CsvLayout = { ...first.layout, names: ["Date", shown(header, 40), "Amount"] };
    const again = readCsvAs(text, old, { currency: "CAD", today: TODAY });
    assert.equal(again.ok, true, header);
    if (!again.ok) continue;
    assert.deepEqual(again.layout.names, first.layout.names, `the upgraded marks differ from the reader's own for ${JSON.stringify(header)}`);
    assert.ok(again.layout.names!.every((name) => name.startsWith("~")), header);
    assert.doesNotMatch(JSON.stringify(again.layout), /Jordan|Zoé|Titulaire|99900012345678|4500 1234|张三/i);
    // and what is kept now still matches the next file of the bank
    assert.equal(readCsvAs(text, again.layout, { currency: "CAD", today: TODAY }).ok, true, header);
  }
});

test("a header's words are in no other place the page keeps or shows but the column-picking screen's memory: not in the layout, the statement, its lines or its warnings (a header that names a holder, read three ways)", () => {
  const holder = "Description for Jordan Q Example";
  const text = ["Date," + holder + ",Amount", "2026-10-01,Coffee,-4.50", "2026-10-02,Payroll,1200.00", "2026-10-03,Books,-31.25"].join("\n");
  const bytes = new TextEncoder().encode(text);
  const read = readFile(bytes, BANK);
  assert.equal(read.is, "read");
  if (read.is !== "read") return;
  const without = JSON.stringify({ statements: read.statements, layout: read.layout });
  assert.doesNotMatch(without, /Jordan|Example/);
  const old: CsvLayout = { ...read.layout!, names: ["Date", holder, "Amount"] };
  const upgraded = readFile(bytes, { ...BANK, layout: old });
  assert.equal(upgraded.is, "read");
  if (upgraded.is === "read") assert.doesNotMatch(JSON.stringify({ statements: upgraded.statements, layout: upgraded.layout }), /Jordan|Example/);
  // the layout a person's picks make is marked too
  assert.equal(headerMark(holder), headerMark(shown(holder, 40)));
});
void ((): Reading | null => null);
