/**
 * C14 review (the fixes for the import page's review and the third look at erasing), at 69e78eb1: the reviewer's own
 * tests, not the author's. The reviewer is Claude Sonnet 5.5, a model other than the author's (Claude Opus 5.5), on the
 * owner's word of 28 November 2026 (docs/moneylens/reviews/import-fixes.md says so).
 *
 * Five places, as the card names them: the right proof looked at before a due erasing is done; the object's alarm
 * while the gate keeps the account out (`wakeErase`); the marks of column names (`headerMark`); saving when this
 * device's copy cannot be written; PDF.js's loader, in every order of start, end and "up".
 *
 * Tests marked `todo` show a finding of the review and fail while it stands. The others pin what the review checked and
 * found right. Two tests read the source of a screen (marked so): the screens are Preact components that Node cannot
 * draw, and the browser check is not mine to run. Every id, name, number and proof here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { newId } from "../src/core/ids";
import { readAnyCsv, readCsvAs } from "../src/core/anycsv";
import { headerMark } from "../src/core/marks";
import type { CsvLayout } from "../src/core/model";
import { afterSaving } from "../src/app/saving";
import { act, proofsIn, signEveryoneOut, signIn, wakeErase, type Answer } from "../src/server/account";
import type { Db } from "../src/server/chunks";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf, type Gate } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush } from "../src/server/wire";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Cache } from "../src/vault/sync";
import { sqlite } from "./sqlremote";
import { testVault } from "./vaulthelp";
import { workerModule } from "./workermod";

const A = "ureviewfixes1";
const T0 = Date.UTC(2026, 10, 28, 14, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// ---------------------------------------------------------------------------------------------
// Helpers for the server's side (as the earlier reviews' tests have them; none is the author's)
// ---------------------------------------------------------------------------------------------

type Store3 = ReturnType<typeof sqlite>;
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });
type Way = ReturnType<typeof way>;

const askerFor =
  (db: Store3, hash: string, config = cfg) =>
  async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const proofs = await proofsIn(action, bytes);
    return proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, when, config) : { status: 400, json: { ok: false, why: "bad-request" } };
  };
async function device(db: Store3, at: number, label = "Firefox on Linux") {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  return { session, hash, ask: askerFor(db, hash) };
}
const count = (db: Store3, table: string): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).all()[0] as { n: number }).n);
function push(db: Store3, hash: string, vault: string, at: number, fill: number): number {
  const blobs = Array.from({ length: 3 }, () => new Uint8Array(64).fill(fill));
  return act(db, { account: A, hash, action: "sync/push", body: packPush(vault, blobs.map((blob) => ({ id: newId(), base: 0, blob }))), proofs: [] }, at, cfg).status;
}
/** A vault made by its maker, who then locks it, with chunks in it; a stranger (a session that never showed a proof) asks for it to be erased in seven days. */
async function asked(db: Store3 = sqlite()) {
  const maker = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const ways: Way[] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await maker.ask("vault/start", T0 + 1, { vault, ways })).status, 200);
  assert.equal(push(db, maker.hash, vault, T0 + 2, 0x5a), 200);
  assert.equal((await maker.ask("vault/lock", T0 + 3)).status, 200);
  const stranger = await device(db, T0 + 10);
  assert.equal((await stranger.ask("vault/erase-later", T0 + 11, { vault })).status, 200);
  return { db, maker, stranger, vault, ways, due: pendingErase(db)!.due };
}
const unlock = (who: { ask: ReturnType<typeof askerFor> }, at: number, w: Way) => who.ask("vault/unlock", at, { id: w.wrapper.id, proof: w.proof });
const stands = (db: Store3): { vault: number; chunks: number; erasing: boolean } => ({ vault: count(db, "vault"), chunks: count(db, "chunks"), erasing: pendingErase(db) !== null });

// ---------------------------------------------------------------------------------------------
// 1. A right proof is looked at before a due erasing is done
// ---------------------------------------------------------------------------------------------

test("a due erasing that was not yet done: only a right proof of a way in calls it off; a wrong proof, a proof for no way, a proof that cannot be hashed, a locked session's press and any other request find the vault gone", async () => {
  const late = (due: number) => due + 5000;
  const cases: { name: string; run: (c: Awaited<ReturnType<typeof asked>>, holder: Awaited<ReturnType<typeof device>>) => Promise<Answer>; saved: boolean }[] = [
    { name: "right proof of the passphrase", run: (c, h) => unlock(h, late(c.due), c.ways[0]!), saved: true },
    { name: "right proof of the recovery code", run: (c, h) => unlock(h, late(c.due), c.ways[1]!), saved: true },
    { name: "wrong proof for a real way", run: (c, h) => h.ask("vault/unlock", late(c.due), { id: c.ways[0]!.wrapper.id, proof: newToken() }), saved: false },
    { name: "right proof of one way sent against the other way's id", run: (c, h) => h.ask("vault/unlock", late(c.due), { id: c.ways[1]!.wrapper.id, proof: c.ways[0]!.proof }), saved: false },
    { name: "proof for a way that is not there", run: (c, h) => h.ask("vault/unlock", late(c.due), { id: newId(), proof: newToken() }), saved: false },
    { name: "an id that is not an id", run: (c, h) => h.ask("vault/unlock", late(c.due), { id: { a: 1 }, proof: c.ways[0]!.proof }), saved: false },
    { name: "a locked session pressing 'call it off'", run: (c, h) => h.ask("vault/erase-cancel", late(c.due), { vault: c.vault }), saved: false },
    { name: "another signed-in session reading the vault", run: (_c, h) => h.ask("vault", late(_c.due)), saved: false },
    { name: "another signed-in session asking again", run: (c, h) => h.ask("vault/erase-later", late(c.due), { vault: c.vault }), saved: false },
  ];
  for (const one of cases) {
    const c = await asked();
    const holder = await device(c.db, c.due - 5000, "Safari on iPhone");
    await one.run(c, holder);
    const now = stands(c.db);
    if (one.saved) assert.deepEqual(now, { vault: 1, chunks: 3, erasing: false }, one.name);
    else assert.deepEqual(now, { vault: 0, chunks: 0, erasing: false }, one.name);
  }
});

test("order of two requests at the due time: a right proof first calls it off and a wrong one after changes nothing; a wrong one first, and the right one finds no vault", async () => {
  for (const order of ["right-first", "wrong-first"] as const) {
    const c = await asked();
    const holder = await device(c.db, c.due - 5000, "Safari on iPhone");
    const wrong = { id: c.ways[0]!.wrapper.id, proof: newToken() };
    const first = order === "right-first" ? await unlock(holder, c.due + 1, c.ways[0]!) : await holder.ask("vault/unlock", c.due + 1, wrong);
    const second = order === "right-first" ? await holder.ask("vault/unlock", c.due + 2, wrong) : await unlock(holder, c.due + 2, c.ways[0]!);
    if (order === "right-first") assert.deepEqual([first.status, second.status, stands(c.db).vault], [200, 422, 1]);
    else assert.deepEqual([first.status, second.status, stands(c.db).vault], [404, 404, 0]);
  }
});

test("turned-away proofs do not erase, and do not save: ten wrong proofs from a stranger just before the due time push it past the hour that follows, and the holder's right proof inside that hour is turned away with the vault still there", async () => {
  const c = await asked();
  const holder = await device(c.db, c.due - 5 * MINUTE, "Safari on iPhone");
  const stranger = await device(c.db, c.due - 4 * MINUTE - 1000);
  for (let i = 0; i < 10; i++) await stranger.ask("vault/unlock", c.due - 4 * MINUTE + i, { id: c.ways[0]!.wrapper.id, proof: newToken() });
  assert.ok(pendingErase(c.db)!.due >= c.due + 50 * MINUTE + ERASE_DELAY - 10 * MINUTE, "the hold was not applied");
  const turned = await unlock(holder, c.due + 5000, c.ways[0]!);
  assert.deepEqual([turned.status, stands(c.db).vault, stands(c.db).erasing], [429, 1, true]);
  // an hour on, the right proof calls it off
  const holder2 = await device(c.db, c.due + 60 * MINUTE, "Safari on iPhone");
  const later = await unlock(holder2, c.due + 61 * MINUTE, c.ways[0]!);
  assert.deepEqual([later.status, stands(c.db).vault, stands(c.db).erasing], [200, 1, false]);
});

test("the alarm after a right proof: the alarm that was set for the old due time wakes, finds nothing pending, and sets nothing", async () => {
  const c = await asked();
  const holder = await device(c.db, c.due - 5000, "Safari on iPhone");
  assert.equal((await unlock(holder, c.due + 1000, c.ways[0]!)).status, 200);
  assert.equal(wakeErase(c.db, c.due + 2000, cfg.gate), null);
  assert.deepEqual(stands(c.db), { vault: 1, chunks: 3, erasing: false });
});

// ---------------------------------------------------------------------------------------------
// 2. wakeErase and the object's alarm
// ---------------------------------------------------------------------------------------------

type Storage = { sql: Db["sql"]; transactionSync: Db["atomically"]; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; getAlarm(): Promise<number | null> };
type VaultObject = { fetch(request: Request): Promise<Response>; alarm(): Promise<void> };
const classes = workerModule() as Promise<{ VaultDO: new (ctx: { storage: Storage }, env: object) => VaultObject }>;

/** The object with a stand-in for the platform's storage (a log of every alarm set), and a setting the test may change as the operator may. */
async function object() {
  const { VaultDO } = await classes;
  const db = sqlite();
  let current: number | null = null;
  const alarms: number[] = [];
  const storage: Storage = { sql: db.sql, transactionSync: (work) => db.atomically(work), deleteAll: async () => undefined, getAlarm: async () => current, setAlarm: async (at) => void (alarms.push(at), (current = at)) };
  const env: Record<string, string> = { CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A };
  const vaultObject = new VaultDO({ storage }, env);
  const send = (hash: string, action: string, body: unknown = {}) => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return vaultObject.fetch(new Request(`https://vault.internal/${action}`, { method: "POST", headers: { "x-ml-account": A, "x-ml-hash": hash, "Content-Length": String(bytes.length) }, body: bytes }));
  };
  return { db, env, send, alarms, alarm: () => current, fire: async () => ((current = null), vaultObject.alarm()) };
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

test("wakeErase and the door agree: for every setting and account the alarm keeps the account out exactly where a request would be turned away (403) before it reaches the vault", async () => {
  const gates: { name: string; gate: Gate | null; owner: boolean }[] = [
    { name: "closed", gate: { mode: "closed" }, owner: true },
    { name: "owner, listed, the account is the owner's", gate: { mode: "owner", accounts: new Set([A]) }, owner: true },
    { name: "owner, listed, the account is not the owner's", gate: { mode: "owner", accounts: new Set([A]) }, owner: false },
    { name: "owner, not listed", gate: { mode: "owner", accounts: new Set(["ubbbbbb2"]) }, owner: true },
    { name: "list, listed", gate: { mode: "list", accounts: new Set([A]) }, owner: false },
    { name: "list, not listed", gate: { mode: "list", accounts: new Set() }, owner: false },
    { name: "no setting to read", gate: null, owner: true },
  ];
  for (const { name, gate, owner } of gates) {
    const c = await asked();
    const holder = await device(c.db, c.due - 5000);
    c.db.raw.prepare(`UPDATE account SET owner = ?`).run(owner ? 1 : 0);
    const door = gate === null ? 403 : (await askerFor(c.db, holder.hash, { ...cfg, gate })("vault", c.due + 1)).status;
    // a fresh copy of the same state for the alarm (the request above may have erased the vault when it was let in)
    const d = await asked();
    d.db.raw.prepare(`UPDATE account SET owner = ?`).run(owner ? 1 : 0);
    const next = wakeErase(d.db, d.due + 1, gate);
    if (door === 403) assert.deepEqual([next, stands(d.db).vault], [d.due + 1 + HOUR, 1], `${name}: a request is turned away; the alarm must keep out`);
    else assert.deepEqual([next, stands(d.db).vault], [null, 0], `${name}: a request is let in; the alarm erases`);
  }
});

test("while the gate keeps the account out: one write an hour, no line in the events, the alarm set once an hour and never set again once nothing is pending", async () => {
  const c = await asked();
  const shut: Gate = { mode: "closed" };
  const events = count(c.db, "events");
  let at = c.due + 1;
  let wakes = 0;
  for (; wakes < 48; wakes++) {
    const next = wakeErase(c.db, at, shut);
    assert.equal(next, at + HOUR);
    at = next!;
  }
  assert.equal(count(c.db, "events"), events, "a line in the events log an hour");
  assert.equal(pendingErase(c.db)!.due, at - HOUR + ERASE_DELAY);
  // let in again within the hour: nothing is erased before the due time, and (since the fix of finding 1) the object
  // goes on waking every hour to look at the gate, until the due time
  const back = wakeErase(c.db, at, cfg.gate);
  assert.equal(back, at + HOUR);
  assert.equal(stands(c.db).vault, 1);
  assert.equal(wakeErase(c.db, at - 2 * HOUR + ERASE_DELAY, cfg.gate), at - HOUR + ERASE_DELAY);
  // called off: the alarm that was set wakes once more, and sets nothing
  const holder = await device(c.db, at + 1, "Safari on iPhone");
  assert.equal((await unlock(holder, at + 2, c.ways[0]!)).status, 200);
  assert.equal(wakeErase(c.db, back!, shut), null);
});

test("an account whose own row is missing is treated as kept out: with an erasing pending, the alarm wakes every hour for good and the vault is never erased (a damaged database only: nothing here deletes the row)", async () => {
  const c = await asked();
  c.db.raw.prepare(`DELETE FROM account`).run();
  let at = c.due + 1;
  for (let i = 0; i < 24 * 30; i++) {
    const next = wakeErase(c.db, at, cfg.gate);
    assert.equal(next, at + HOUR);
    at = next!;
  }
  assert.equal(stands(c.db).vault, 1);
});

test("an alarm that is lost or early is harmless: woken before the due time it sets itself for the hour after, or the due time if sooner, and reading the vault sets nothing twice", async () => {
  const clock = { at: T0 };
  await withClock(clock, async () => {
    const o = await object();
    const maker = await device(o.db, clock.at, "Safari on iPhone");
    const vault = newId();
    assert.equal((await o.send(maker.hash, "vault/start", { vault, ways: [way(vault, "passphrase"), way(vault, "recovery")] })).status, 200);
    assert.equal((await o.send(maker.hash, "vault/lock")).status, 200);
    clock.at += 10;
    const stranger = await device(o.db, clock.at);
    assert.equal((await o.send(stranger.hash, "vault/erase-later", { vault })).status, 200);
    const due = pendingErase(o.db)!.due;
    const first = clock.at + HOUR;
    assert.deepEqual(o.alarms, [first]);
    // reading the vault again does not set it again (one is set, and sooner)
    clock.at += 60_000;
    assert.equal((await o.send(stranger.hash, "vault")).status, 200);
    assert.deepEqual(o.alarms, [first]);
    clock.at = due - 3 * 24 * HOUR;
    await o.fire();
    assert.deepEqual(o.alarms, [first, clock.at + HOUR]);
    assert.equal(stands(o.db).vault, 1);
    // within the hour of the due time, the due time
    clock.at = due - 1000;
    await o.fire();
    assert.deepEqual(o.alarms.at(-1), due);
  });
});

test("finding 1 (fixed: the object wakes every hour while an erasing is pending): the gate shut for most of the seven days, and open again before the due time, is seen; the erasing falls due seven days after the gate last kept the account out", async () => {
  const clock = { at: T0 };
  await withClock(clock, async () => {
    const o = await object();
    const maker = await device(o.db, clock.at, "Safari on iPhone");
    const vault = newId();
    assert.equal((await o.send(maker.hash, "vault/start", { vault, ways: [way(vault, "passphrase"), way(vault, "recovery")] })).status, 200);
    assert.equal((await o.send(maker.hash, "vault/lock")).status, 200);
    clock.at += 10;
    const stranger = await device(o.db, clock.at);
    assert.equal((await o.send(stranger.hash, "vault/erase-later", { vault })).status, 200);
    const due = pendingErase(o.db)!.due;
    // the alarms the object sets, fired at their times as the platform does, up to a time
    const runUntil = async (until: number): Promise<void> => {
      for (let n = 0; n < 1000; n++) {
        const at = o.alarm();
        if (at === null || at > until) break;
        clock.at = Math.max(clock.at, at);
        await o.fire();
      }
      clock.at = until;
    };
    // the operator shuts the gate an hour after the erasing was asked for (he has learned of the stranger) and opens it
    // again thirty minutes before the due time
    await runUntil(clock.at + HOUR);
    o.env.GATE = "closed";
    assert.equal((await o.send(stranger.hash, "vault")).status, 403);
    await runUntil(due - 30 * MINUTE);
    const lastShut = pendingErase(o.db)!.due - ERASE_DELAY;
    assert.ok(lastShut > due - 30 * MINUTE - HOUR && lastShut <= due - 30 * MINUTE, `last kept out at ${(due - lastShut) / MINUTE} minutes before the due time`);
    o.env.GATE = "list";
    // the holder has not yet been to look; the old due time comes, and goes, and the vault stands
    await runUntil(due + HOUR);
    assert.equal(stands(o.db).vault, 1, "the vault was erased at the due time: its holder was kept out by the gate for nearly all of the seven days and had thirty minutes");
    // seven days after the gate last kept the account out, it is erased
    await runUntil(lastShut + ERASE_DELAY);
    assert.equal(stands(o.db).vault, 0);
  });
});

test("signEveryoneOut holds an erasing as a sign-out does, and brings none nearer or into being", async () => {
  const c = await asked();
  const at = c.due - 2 * 24 * HOUR;
  signEveryoneOut(c.db, at);
  assert.equal(pendingErase(c.db)!.due, at + ERASE_DELAY);
  // with no session left to end, nothing is held again
  signEveryoneOut(c.db, at + HOUR);
  assert.equal(pendingErase(c.db)!.due, at + ERASE_DELAY);
  // and with no erasing, none is made
  const none = sqlite();
  const maker = await device(none, T0);
  void maker;
  signEveryoneOut(none, T0 + 5);
  assert.equal(pendingErase(none), null);
});

// ---------------------------------------------------------------------------------------------
// 3. The marks of column names
// ---------------------------------------------------------------------------------------------

const HOLDER_CSV = ["Date,Description for Jordan Q Example,Amount", "2026-10-01,Coffee,-4.50", "2026-10-02,Payroll,1200.00", "2026-10-03,Books,-31.25"].join("\n");

test("a kept layout holds a mark of each column's name and none of its words: a header that names its holder is not in it", () => {
  const read = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  if (!read.ok) return;
  const kept = JSON.stringify(read.layout);
  for (const word of ["Jordan", "Example", "jordan", "Description"]) assert.ok(!kept.includes(word), `the layout keeps "${word}"`);
  assert.deepEqual(read.layout.names!.every((name) => /^~[0-9a-f]{16}$/.test(name)), true);
  assert.equal(read.layout.names!.length, 3);
});

test("what a mark matches: the same name in any case, spacing and punctuation, and a long number masked as it is shown; not another name", () => {
  assert.equal(headerMark("Date"), headerMark("  DATE "));
  assert.equal(headerMark("Posting Date"), headerMark("posting-date"));
  assert.equal(headerMark("Amount (CAD)"), headerMark("amount  cad"));
  assert.notEqual(headerMark("Date"), headerMark("Dates"));
  assert.notEqual(headerMark("Debit"), headerMark("Credit"));
  assert.notEqual(headerMark("Amount"), headerMark("Amount CAD"));
  // a name past 40 characters is cut at 40 before it is marked (as it was before marks): two that differ only after it match
  const forty = "Transaction description with a long tail";
  assert.equal(forty.length, 40);
  assert.equal(headerMark(`${forty} one`), headerMark(`${forty} two`));
  // a number inside a name is cut to its last four digits first
  assert.equal(headerMark("Account 99900012345"), headerMark("Account 99900022345"));
  assert.notEqual(headerMark("Account 99900012345"), headerMark("Account 99900012346"));
  // empty and blank names are marks like any other (a column with no header)
  assert.equal(headerMark(""), headerMark("   "));
  assert.match(headerMark(""), /^~[0-9a-f]{16}$/);
  // text in other scripts is told apart
  assert.notEqual(headerMark("日期"), headerMark("金额"));
});

test("a file of the same bank reads with the layout kept for it; a file whose names differ does not match it; the same words in another order do not match", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const next = HOLDER_CSV.replace("2026-10-01", "2026-11-01").replace("2026-10-02", "2026-11-02").replace("2026-10-03", "2026-11-03");
  assert.equal(readCsvAs(next, first.layout, { currency: "CAD", today: "2026-11-28" }).ok, true);
  const upper = next.split("\n")[0]!.toUpperCase();
  assert.equal(readCsvAs([upper, ...next.split("\n").slice(1)].join("\n"), first.layout, { currency: "CAD", today: "2026-11-28" }).ok, true);
  const renamed = next.replace("Description for Jordan Q Example", "Description for Someone Else");
  const refused = readCsvAs(renamed, first.layout, { currency: "CAD", today: "2026-11-28" });
  assert.deepEqual(refused.ok ? null : refused.error, "layout-unclear");
  const swapped = next.replace("Date,Description for Jordan Q Example,Amount", "Description for Jordan Q Example,Date,Amount");
  assert.equal(readCsvAs(swapped, first.layout, { currency: "CAD", today: "2026-11-28" }).ok, false);
});

test("a layout kept before marks matches by its words, in any case; one that is a mark is not taken for words", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const old: CsvLayout = { ...first.layout, names: ["Date", "description for jordan q example", "Amount"] };
  const read = readCsvAs(HOLDER_CSV, old, { currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  const wrong: CsvLayout = { ...first.layout, names: ["Date", "Details", "Amount"] };
  assert.equal(readCsvAs(HOLDER_CSV, wrong, { currency: "CAD", today: "2026-11-28" }).ok, false);
});

test("finding 2: a layout kept before marks is handed back with its words, so the page saves it again with them: a header that named its holder stays in the vault for good", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const old: CsvLayout = { ...first.layout, names: ["Date", "Description for Jordan Q Example", "Amount"] };
  const read = readCsvAs(HOLDER_CSV, old, { currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  if (!read.ok) return;
  // Import.tsx keeps `reading.layout` with the account (ledger.save: store.change(account, { layout })): what is handed back is what is kept
  assert.ok(!JSON.stringify(read.layout).includes("Jordan"), "the layout handed back for saving still holds the header's words");
});

test("what is shown or kept of a header besides the layout: the preview cuts names to 40 characters with long numbers masked, and nothing else in the app's records keeps them", () => {
  const records = ["src/app/ledger.ts", "src/core/model.ts"].map(src).join("\n");
  assert.doesNotMatch(records.replace(/\/\*[\s\S]*?\*\//g, ""), /names\s*:/, "a record keeps column names");
  const seen = readAnyCsv("Date,Account 99900012345678,Amount\n2026-10-01,x,-1.00\n2026-10-02,y,2.00", { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  if (seen.ok) assert.ok(!JSON.stringify(seen.layout).includes("9990001"));
});

// ---------------------------------------------------------------------------------------------
// 4. Saving when this device's copy cannot be written
// ---------------------------------------------------------------------------------------------

/**
 * Import.tsx's `keep`, from the line `await store.flush()` on: what the screen is told, given what happened. Written
 * out here from the source (the test below checks the source still says this), since the screen cannot be drawn on Node.
 */
/** What the screen says after saving: saving.ts's `afterSaving`, which the screen calls (since the fixes of findings 3 and 4). */
const sayAfter = (kept: boolean, synced: Awaited<ReturnType<Store["sync"]>> | null, pending: number, locked = false, keeps = true): string => afterSaving({ kept, synced, pending, locked, keeps }).sent;

test("(reads the source) the decision above is the screen's: `keep` says what saving.ts's afterSaving says, with this device's keeping", () => {
  const screen = src("web/app/ui/Import.tsx");
  const keep = screen.slice(screen.indexOf("const keep = async"), screen.indexOf("/** Done, and back"));
  assert.match(keep, /afterSaving\(\{ kept, synced, pending: store\.status\(\)\.pending, locked: remote\.locked, keeps: room\.cache === "ok" \}\)/);
});

/** A cache that can be made to refuse. */
class Refusing implements Cache {
  readonly inner = new MemoryCache();
  saves = 0;
  constructor(private readonly refuses: (n: number) => boolean) {}
  load() {
    return this.inner.load();
  }
  async save(vault: string, change: Parameters<Cache["save"]>[1]): Promise<void> {
    if (this.refuses(++this.saves)) throw new DOMException("refused", "QuotaExceededError");
    return this.inner.save(vault, change);
  }
  clear() {
    return this.inner.clear();
  }
}

/** What `keep` does after `save(...)`: flush, then sync, each caught as the screen catches them. */
async function afterSave(store: Store, remote: MemoryRemote | { offline: true }) {
  let kept = true;
  try {
    await store.flush();
  } catch {
    kept = false;
  }
  let synced: Awaited<ReturnType<Store["sync"]>> | null;
  try {
    synced = await store.sync("offline" in remote ? { pull: async () => Promise.reject(new Error("offline")), push: async () => Promise.reject(new Error("offline")) } : remote);
  } catch {
    synced = null;
  }
  return { kept, synced, pending: store.status().pending, said: sayAfter(kept, synced, store.status().pending) };
}
const addLines = (store: Store): void => {
  for (let i = 0; i < 4; i++) assert.equal(store.add("txn", "t/review-account", { id: newId(), account: "review-account", day: "2026-10-01", amount: -100 - i, description: `Invented line ${i}` }).ok, true);
};

test("a copy that cannot be written at all: the screen says it may not be saved, and nothing reached the server; the lines are only in the page's memory", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const store = await Store.open(vault, new Refusing(() => true));
  addLines(store);
  const out = await afterSave(store, remote);
  assert.deepEqual([out.kept, out.synced === null, out.said], [false, true, "savedUnsure"]);
  const server = await remote.pull(vault.id, 0);
  assert.deepEqual([server.ok, server.ok ? server.chunks.length : -1], [true, 0]);
  // and the copy holds nothing a later opening could send
  const again = await Store.open(vault, new Refusing(() => false));
  assert.equal(again.status().records, 0);
});

test("a copy that refuses once and then writes: if the sync sends everything, the screen says 'sent' and the server has the lines", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const cache = new Refusing((n) => n === 1);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, remote);
  assert.deepEqual([out.kept, out.said, out.pending], [false, "savedSent", 0]);
  const server = await remote.pull(vault.id, 0);
  assert.ok(server.ok && server.chunks.length >= 1);
  const reopened = await Store.open(vault, cache.inner);
  assert.equal(reopened.status().records, 4);
});

test("a copy that writes, with the server out of reach: never 'sent'; the lines are in the copy, and are found there after", async () => {
  const vault = await testVault();
  const cache = new Refusing(() => false);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, { offline: true });
  assert.deepEqual([out.kept, out.said], [true, "savedPending"]);
  assert.ok(out.pending > 0);
  assert.equal((await Store.open(vault, cache.inner)).status().records, 4);
});

test("finding 3: a copy that writes the first time and refuses the second, after the server took the lines: the screen says 'may not be saved' of lines that are saved on the device and on the server", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  // saves: 1 = the flush, 2 = the write before the push; 3 = the write after the server took the chunk
  const cache = new Refusing((n) => n >= 3);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, remote);
  const server = await remote.pull(vault.id, 0);
  const onServer = server.ok && server.chunks.length > 0;
  const onDevice = (await Store.open(vault, cache.inner)).status().records === 4;
  assert.ok(onServer && onDevice, "the case is not the one meant");
  assert.notEqual(out.said, "savedUnsure", "the lines are on the server and in the device's copy, and the screen says they may not be saved");
});

test("(reads the source) finding 4: the import screen never looks at whether this device keeps anything (`room.cache`), so in a window that keeps nothing it says 'saved on this device' of lines that go with the screen", () => {
  const screen = src("web/app/ui/Import.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  assert.match(screen, /room\.cache|\.cache === "none"/, "Import.tsx does not read room.cache: the Home screen says cacheNone, the import screen says nothing");
});

test("a window that keeps nothing: what 'saved on this device' means there (the copy is in memory, and a new opening starts empty)", async () => {
  const vault = await testVault();
  const store = await Store.open(vault, new MemoryCache());
  addLines(store);
  await store.flush();
  assert.equal(store.status().records, 4);
  // the screen goes, and room.ts's next opening makes a new MemoryCache: nothing is found
  assert.equal((await Store.open(vault, new MemoryCache())).status().records, 0);
});

// ---------------------------------------------------------------------------------------------
// 5. PDF.js's loader: one worker, ended with the screen, whatever the order
// ---------------------------------------------------------------------------------------------

type Listener = (event: { data?: unknown }) => void;
class Fake {
  private on = new Map<string, Set<Listener>>();
  addEventListener(type: string, listener: Listener): void {
    this.on.set(type, (this.on.get(type) ?? new Set()).add(listener));
  }
  removeEventListener(type: string, listener: Listener): void {
    this.on.get(type)?.delete(listener);
  }
  fire(type: string, event: { data?: unknown } = {}): void {
    for (const listener of [...(this.on.get(type) ?? [])]) listener(event);
  }
}
class FakeWorker extends Fake {
  static made: FakeWorker[] = [];
  terminated = false;
  constructor(readonly url: string) {
    super();
    FakeWorker.made.push(this);
  }
  terminate(): void {
    this.terminated = true;
  }
}
const fakeLib = { GlobalWorkerOptions: { workerPort: null as unknown }, getDocument: () => ({ promise: Promise.reject(new Error("not here")), destroy: async () => undefined }) };
const tags: Fake[] = [];
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
/** The browser's document and Worker, with the script that loads only when the test says so. */
function browser(): { fresh: () => Promise<typeof import("../src/web/pdfload")>; loadScript: (n?: number) => void; restore: () => void } {
  const g = globalThis as Record<string, unknown>;
  const was = ["document", "Worker", "PDF_SCRIPT", "PDF_WORKER", "MoneyLensPdf"].map((name) => [name, Object.getOwnPropertyDescriptor(g, name)] as const);
  g.document = { createElement: () => new Fake(), head: { append: (tag: Fake) => tags.push(tag) } };
  g.Worker = FakeWorker;
  g.PDF_SCRIPT = "/assets/pdf-AAAA1111.js";
  g.PDF_WORKER = "/assets/pdf-worker-BBBB2222.js";
  delete g.MoneyLensPdf;
  let n = 0;
  return {
    fresh: () => import(`../src/web/pdfload.ts?review=${Date.now()}-${n++}`) as Promise<typeof import("../src/web/pdfload")>,
    loadScript: (at = tags.length - 1) => {
      g.MoneyLensPdf = fakeLib;
      tags[at]!.fire("load");
    },
    restore: () => {
      for (const [name, descriptor] of was) {
        if (descriptor) Object.defineProperty(g, name, descriptor);
        else delete g[name];
      }
    },
  };
}

test("the loader in every order of start, end and 'up': one worker for any number of starts, none left running, none made for nobody", async () => {
  const b = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await b.fresh();
    const made = (): number => FakeWorker.made.length;
    // start, up, end
    const one = pdfReader();
    const two = pdfReader();
    b.loadScript();
    await settle();
    const w1 = FakeWorker.made.at(-1)!;
    w1.fire("message", { data: PDF_UP });
    assert.deepEqual(await Promise.all([one, two]), [fakeLib, fakeLib]);
    endPdfReader();
    assert.deepEqual([w1.terminated, fakeLib.GlobalWorkerOptions.workerPort], [true, null]);
    // start, end (worker coming up), up late: ended, refused, nothing loaded
    const three = pdfReader();
    await settle();
    const w2 = FakeWorker.made.at(-1)!;
    const refused = assert.rejects(three, /no-pdf-reader/);
    endPdfReader();
    w2.fire("message", { data: PDF_UP });
    await refused;
    assert.deepEqual([w2.terminated, fakeLib.GlobalWorkerOptions.workerPort], [true, null]);
    // end with nothing started, twice: nothing
    const before = made();
    endPdfReader();
    endPdfReader();
    assert.equal(made(), before);
    // start, end before the script is up: no worker is made at all
    const fourth = await b.fresh();
    delete (globalThis as Record<string, unknown>).MoneyLensPdf;
    const tagsBefore = tags.length;
    const four = fourth.pdfReader();
    const refusedAgain = assert.rejects(four, /no-pdf-reader/);
    fourth.endPdfReader();
    b.loadScript(tagsBefore);
    await refusedAgain;
    await settle();
    assert.equal(made(), before);
  } finally {
    b.restore();
  }
});

test("finding 5: a screen that ends while PDF.js's script is loading, and another that starts before the script is up, is refused for no reason: the second start joins the first, which gives up", async () => {
  const b = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await b.fresh();
    // screen one chose a PDF, then the person left; screen two (the person came back at once) chooses a PDF
    const first = pdfReader();
    first.catch(() => undefined);
    endPdfReader();
    const second = pdfReader();
    b.loadScript();
    await settle();
    // the second screen is alive and wants a reader: a worker should be coming up for it
    const worker = FakeWorker.made.at(-1);
    if (worker) worker.fire("message", { data: PDF_UP });
    await assert.doesNotReject(second, "the second screen was told that its browser cannot read PDFs");
    endPdfReader();
  } finally {
    b.restore();
  }
});
