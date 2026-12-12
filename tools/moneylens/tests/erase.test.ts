import { askErase } from "../src/server/erase";
import { request, accountWays } from "./accounthelp";
/**
 * Erasing a vault on the server (src/server/erase.ts, and its actions in account.ts): at once by a session that has
 * the vault open, existing scheduled erasures, called off by a session that has it open; what goes and what stays;
 * the day's writes; the events that stay in sight; and an erasing that is due, done before anything is answered and
 * by the object's alarm. On Node's SQLite, as tests/ways.test.ts.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { act, dueErase, HELD_MOST, heldElsewhere, isSetUp, signIn, wakeErase, type Answer } from "../src/server/account";
import { eraseNow, erasing, keepVault, pendingOf } from "../src/app/erase";
import type { Ask } from "../src/app/door";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush, unpackPushed } from "../src/server/wire";
import { sqlite } from "./sqlremote";
import { workerModule } from "./workermod";

const A = "uaaaaaa1";
const T0 = Date.UTC(2026, 10, 27, 23, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_WRITES_PER_DAY: "10" })!;

type Db = ReturnType<typeof sqlite>;

/** A session of the account, and what it asks, as the object asks `act`: with the account key prepared. */
async function device(db: Db, now: number) {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label: "Chrome on Windows", owner: false }, now, cfg.gate), "ok");
  const ask = async (action: string, at: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return await request(db, { account: A, hash, action, body: bytes }, at, cfg);
  };
  return { session, hash, ask };
}
/** A database with a vault made by its first session, which holds it open; a second session that has not opened it. */
async function withVault() {
  const db = sqlite();
  const maker = await device(db, T0);
  const other = await device(db, T0 + 1);
  const vault = newId();
  const ways = accountWays();
  assert.equal((await maker.ask("vault/start", T0 + 2, { vault, ways })).status, 200);
  return { db, maker, other, vault, ways };
}
const count = (db: Db, table: string): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).all()[0] as { n: number }).n);
const lines = (db: Db): [string, string | null][] => (db.raw.prepare(`SELECT kind, session FROM events ORDER BY n`).all() as { kind: string; session: string | null }[]).map((row) => [row.kind, row.session]);
/** What a vault leaves in each table of it. */
const left = (db: Db) => ({ chunks: count(db, "chunks"), vault: count(db, "vault"), ways: count(db, "ways"), unlocked: count(db, "unlocked"), opened: count(db, "opened") });
const said = (answer: Answer): [number, unknown] => [answer.status, answer.json?.why];
/** Writes `n` chunks of the vault, as a device that has it open does. */
function write(db: Db, d: { hash: string }, vault: string, at: number, n: number): Answer {
  const writes = Array.from({ length: n }, () => ({ id: newId(), base: 0, blob: crypto.getRandomValues(new Uint8Array(64)) }));
  return act(db, { account: A, hash: d.hash, action: "sync/push", body: packPush(vault, writes) }, at, cfg);
}
/** Sessions end after thirty quiet minutes (sessions.ts): what is asked days later is asked by a device that signs in then. */
const later = (db: Db, at: number) => device(db, at);

test("erased at once by a session that has the vault open: the vault and all that went with it go, and nothing else", async () => {
  const { db, maker, other, vault, ways } = await withVault();
  assert.equal((await write(db, maker, vault, T0 + 3, 3)).status, 200);
  assert.equal((await other.ask("vault/open", T0 + 5, { vault })).status, 200);
  assert.equal((await other.ask("vault/lock", T0 + 6)).status, 200);
  assert.deepEqual(left(db), { chunks: 3, vault: 1, ways: 1, unlocked: 1, opened: 2 });

  // what is not an erasing of this vault by a session that has it open does nothing
  assert.deepEqual(said(await other.ask("vault/erase", T0 + 7, { vault: newId() })), [409, "another-vault"]);
  for (const body of [{}, { vault: "no" }, { vault: 7 }, { vault: null }, []]) assert.deepEqual(said(await maker.ask("vault/erase", T0 + 8, body)), [400, "bad-request"], JSON.stringify(body));
  assert.deepEqual(said(await maker.ask("vault/erase", T0 + 9, { vault: newId() })), [409, "another-vault"]);
  assert.deepEqual(left(db), { chunks: 3, vault: 1, ways: 1, unlocked: 1, opened: 2 });

  const before = { sessions: count(db, "sessions"), events: count(db, "events"), account: count(db, "account") };
  assert.deepEqual((await maker.ask("vault/erase", T0 + 10, { vault })).json, { ok: true });
  assert.deepEqual(left(db), { chunks: 0, vault: 0, ways: 0, unlocked: 0, opened: 0 });
  // the sessions, the account and the events stay, with one line more: the vault erased, by that session
  assert.deepEqual({ sessions: count(db, "sessions"), events: count(db, "events"), account: count(db, "account") }, { ...before, events: before.events + 1 });
  assert.deepEqual(lines(db).at(-1), ["vault-erased", maker.session]);
  // there is no vault: none is shown, nobody holds one open, sync is for nobody, and erasing it again is erasing nothing
  for (const d of [maker, other]) {
    const seen = (await d.ask("vault", T0 + 11)).json!;
    assert.deepEqual([seen.vault, seen.unlocked, seen.ways, seen.erasing], [null, false, [], null]);
    assert.deepEqual(said(await d.ask("sync/pull", T0 + 12, { vault, since: 0 })), [423, "locked"]);
  }
  assert.deepEqual(said(await maker.ask("vault/erase", T0 + 13, { vault })), [404, "no-vault"]);
  // and a new vault can be made, by any device, with ways in of its own
  const again = newId();
  assert.equal((await other.ask("vault/start", T0 + 14, { vault: again, ways: accountWays() })).status, 200);
  assert.deepEqual([(await maker.ask("vault", T0 + 15)).json!.vault, left(db).ways], [again, 1]);
});

test("a vault made the same day goes on from the day's writes of the one erased: erasing is no way to more writes in a day (LIM-1)", async () => {
  const { db, maker, vault } = await withVault();
  const pushed = (answer: Answer) => {
    const read = answer.status === 200 ? unpackPushed(answer.bytes!) : null;
    return read ? (read.ok ? "ok" : read.why) : answer.status;
  };
  assert.equal(pushed(write(db, maker, vault, T0 + 3, 8)), "ok");
  assert.equal((await maker.ask("vault/erase", T0 + 4, { vault })).status, 200);
  assert.equal(count(db, "spent"), 1);
  const again = newId();
  const againWays = accountWays();
  assert.equal((await maker.ask("vault/start", T0 + 5, { vault: again, ways: againWays })).status, 200);
  assert.equal(count(db, "spent"), 0);
  // ten a day: eight were written today, so three more are too many and two are not
  assert.equal(pushed(write(db, maker, again, T0 + 6, 3)), "quota-writes");
  assert.equal(pushed(write(db, maker, again, T0 + 7, 2)), "ok");
  assert.equal(pushed(write(db, maker, again, T0 + 8, 1)), "quota-writes");
  // a day later the count starts again
  const tomorrow = await later(db, T0 + DAY + HOUR);
  assert.equal((await tomorrow.ask("vault/open", T0 + DAY + HOUR + 1, { vault: again })).status, 200);
  assert.equal(pushed(write(db, tomorrow, again, T0 + DAY + HOUR + 2, 10)), "ok");
  // a vault that wrote nothing hands nothing on, and a new vault without one before it starts at nothing
  const fresh = await withVault();
  assert.equal((await fresh.maker.ask("vault/erase", T0 + 3, { vault: fresh.vault })).status, 200);
  assert.equal(count(fresh.db, "spent"), 0);
});

test("the alarm: erases what is due without a session, says when to wake again, and does nothing where nothing is", async () => {
  // a database nobody signed in to has nothing to do and makes no tables
  const blank = sqlite();
  assert.equal(dueErase(blank, T0), null);
  assert.equal(count(blank, "sqlite_master"), 0);
  const { db, other, vault } = await withVault();
  assert.equal(dueErase(db, T0 + 3), null);
  askErase(db, vault, other.session, T0 + 4);
  // woken early, it says when to wake; at the time, it erases; and after that there is nothing to wake for
  assert.equal(dueErase(db, T0 + 5), T0 + 4 + ERASE_DELAY);
  assert.equal(left(db).vault, 1);
  assert.equal(dueErase(db, T0 + 4 + ERASE_DELAY), null);
  assert.deepEqual([left(db).vault, lines(db).at(-1)], [0, ["vault-erased", null]]);
  assert.equal(dueErase(db, T0 + 5 + ERASE_DELAY), null);
  assert.equal(lines(db).filter(([kind]) => kind === "vault-erased").length, 1);
  // not a time: nothing
  assert.equal(dueErase(db, Number.NaN), null);
});

test("an erasing asked for a vault this database no longer holds is let go of, and erases nothing", async () => {
  const { db, other, vault } = await withVault();
  askErase(db, vault, other.session, T0 + 3);
  // (nothing the server does gets here; a database restored or changed by hand can)
  db.raw.prepare(`UPDATE erasing SET vault = ?`).run(newId());
  const due = await later(db, T0 + 3 + ERASE_DELAY);
  assert.equal((await due.ask("sessions", T0 + 3 + ERASE_DELAY + 1)).status, 200);
  assert.deepEqual([pendingErase(db), left(db).vault, lines(db).at(-1)], [null, 1, ["sign-in", due.session]]);
  // a row that is not one is an error, and nothing is done on it: every request is answered that it cannot be served
  // (the object turns the error into "unavailable", worker.ts), as for any part of a database that cannot be read
  db.raw.prepare(`INSERT INTO erasing (one, vault, asked, due, session) VALUES (1, ?, ?, ?, NULL)`).run(vault, T0 + 9, T0 + 8);
  assert.throws(() => pendingErase(db), /erasing row/);
  // (a session that is no text: a number would be made text by the column, a blob is not)
  db.raw.prepare(`UPDATE erasing SET due = ?, session = X'00'`).run(T0 + 10);
  assert.throws(() => pendingErase(db), /erasing row/);
  db.raw.prepare(`UPDATE erasing SET session = NULL`).run();
  assert.deepEqual(pendingErase(db), { vault, asked: T0 + 9, due: T0 + 10, session: null });
  db.raw.prepare(`UPDATE erasing SET due = ?`).run(T0 + 8);
  await assert.rejects(due.ask("sessions", T0 + 3 + ERASE_DELAY + 2), /erasing row/);
  assert.equal(left(db).vault, 1);
  // A vault whose own row cannot be read: what reads the vault fails as before, and nothing else does. The check for an
  // erasing that is due reads the vault only when one is due.
  db.raw.prepare(`DELETE FROM erasing`).run();
  db.raw.prepare(`UPDATE vault SET seq = -5`).run();
  await assert.rejects(due.ask("vault", T0 + 3 + ERASE_DELAY + 3), /vault row/);
  for (const action of ["sessions", "events"]) assert.equal((await due.ask(action, T0 + 3 + ERASE_DELAY + 4)).status, 200, action);
  assert.equal((await due.ask("session/end", T0 + 3 + ERASE_DELAY + 5)).status, 200);
});

const canned =
  (answers: Record<string, { status: number; json?: Record<string, unknown> } | null>): Ask =>
  async (action) => {
    const answer = answers[action];
    return answer === undefined ? { status: 404, json: { ok: false, why: "no-such-thing" } } : answer && { status: answer.status, json: answer.json ?? {} };
  };

test("the app's side, against answers that are not what they should be: each is trouble, never a date or a vault", async () => {
  const V = newId();
  const pending = { asked: T0, due: T0 + ERASE_DELAY, session: V, here: false };
  const vaultSays = (json: Record<string, unknown>) => canned({ vault: { status: 200, json: { ok: true, ...json } } });
  assert.deepEqual(await erasing(vaultSays({ vault: V, erasing: pending })), { ok: true, vault: V, pending });
  assert.deepEqual(await erasing(vaultSays({ vault: V, erasing: { ...pending, session: null } })), { ok: true, vault: V, pending: { ...pending, session: null } });
  for (const json of [
    { vault: V },
    { vault: "a vault", erasing: null },
    { vault: 7, erasing: null },
    { vault: undefined, erasing: null },
    { vault: null, erasing: pending },
    { vault: V, erasing: {} },
    { vault: V, erasing: "soon" },
    { vault: V, erasing: [] },
    { vault: V, erasing: { ...pending, asked: undefined } },
    { vault: V, erasing: { ...pending, due: "next week" } },
    { vault: V, erasing: { ...pending, due: T0 - 1 } },
    { vault: V, erasing: { ...pending, asked: -1 } },
    { vault: V, erasing: { ...pending, due: 1.5 } },
    { vault: V, erasing: { ...pending, here: "no" } },
    { vault: V, erasing: { ...pending, session: "someone" } },
    { vault: V, erasing: { ...pending, session: 7 } },
    { vault: V, erasing: { ...pending, session: null, here: true } },
  ])
    assert.deepEqual(await erasing(vaultSays(json)), { ok: false, why: "server" }, JSON.stringify(json));
  // (the same date the same day is one: asked for and due at once is still an erasing)
  assert.deepEqual(pendingOf({ ...pending, due: T0 }), { ...pending, due: T0 });
  for (const [answer, why] of [
    [null, "offline"],
    [{ status: 401, json: {} }, "signed-out"],
    [{ status: 403, json: {} }, "signed-out"],
    [{ status: 429, json: {} }, "busy"],
    [{ status: 500, json: {} }, "server"],
    [{ status: 200, json: { ok: false } }, "server"],
  ] as const)
    assert.deepEqual(await erasing(canned({ vault: answer })), { ok: false, why }, JSON.stringify(answer));

  // erasing at once: only what says so is so
  for (const [answer, said] of [
    [{ status: 200, json: { ok: true } }, "ok"],
    [{ status: 200, json: {} }, "server"],
    [{ status: 404, json: { ok: false, why: "no-vault" } }, "gone"],
    [{ status: 404, json: { ok: false, why: "no-such-thing" } }, "server"],
    [{ status: 423, json: { ok: false, why: "locked" } }, "locked"],
    [{ status: 409, json: { ok: false, why: "another-vault" } }, "another"],
    [{ status: 401, json: {} }, "signed-out"],
    [{ status: 429, json: {} }, "busy"],
    [null, "offline"],
  ] as const)
    assert.equal(await eraseNow(canned({ "vault/erase": answer }), V), said, JSON.stringify(answer));
  // asking for it later: the answer is the erasing, or it is not taken
  for (const [answer, said] of [
    [{ status: 200, json: { ok: true } }, "ok"],
    [{ status: 200, json: {} }, "server"],
    [{ status: 404, json: { ok: false, why: "no-erase" } }, "none"],
    [{ status: 404, json: { ok: false, why: "no-vault" } }, "gone"],
    [{ status: 404, json: { ok: false, why: "no-such-thing" } }, "server"],
    [{ status: 409, json: { ok: false, why: "another-vault" } }, "another"],
    [{ status: 423, json: {} }, "locked"],
    [{ status: 401, json: {} }, "signed-out"],
    [{ status: 500, json: {} }, "server"],
    [null, "offline"],
  ] as const)
    assert.equal(await keepVault(canned({ "vault/erase-cancel": answer }), newId()), said, JSON.stringify(answer));
});

test("the events are read by kind, and let go of by time, through indexes made where they are needed on a database made before them", async () => {
  const { db, maker } = await withVault();
  const indexed = (): boolean => (db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND name IN ('events_by_kind', 'events_by_at')`).all() as unknown[]).length === 2;
  assert.ok(indexed());
  // a database as the code before this left it: the events answer, and the next sign-in, make them
  db.raw.exec(`DROP INDEX events_by_kind; DROP INDEX events_by_at`);
  assert.equal((await maker.ask("events", T0 + 3)).status, 200);
  assert.ok(indexed());
  db.raw.exec(`DROP INDEX events_by_kind; DROP INDEX events_by_at`);
  await device(db, T0 + 4);
  assert.ok(indexed());
  // and what each line written does goes through them: no statement reads the whole log (the review of this slice, finding 5b)
  const plan = (sql: string, ...args: (string | number)[]): string => (db.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args) as { detail: string }[]).map((row) => row.detail).join(" | ");
  assert.match(plan(`SELECT n FROM events WHERE kind = ? ORDER BY n DESC LIMIT 10`, "unlocked"), /events_by_kind/);
  assert.match(plan(`DELETE FROM events WHERE at < ?`, T0), /events_by_at/);
  const capped = plan(`DELETE FROM events WHERE kind = ? AND n <= (SELECT n FROM events WHERE kind = ? ORDER BY n DESC LIMIT 1 OFFSET ?)`, "sign-in", "sign-in", 500);
  assert.match(capped, /events_by_kind/);
  assert.doesNotMatch(capped, /SCAN events(?! USING)/);
  assert.match(plan(`SELECT at FROM events WHERE +kind = 'sign-in' AND at > ? ORDER BY at DESC LIMIT ?`, T0, 12), /USING INDEX events_by_at/);
});

test("the object's alarm is set once for an erasing, not at every read of the vault; put off, it is set again at the next read; and a refused alarm fails nothing (the review of this slice, finding 5a)", async () => {
  type VaultObject = { fetch(request: Request): Promise<Response>; alarm(): Promise<void> };
  const { VaultDO } = (await workerModule()) as { VaultDO: new (ctx: unknown, env: object) => VaultObject };
  const db = sqlite();
  let alarm: number | null = null;
  let refuse = false;
  const set: number[] = [];
  const storage = {
    sql: db.sql,
    transactionSync: <T>(work: () => T): T => db.atomically(work),
    deleteAll: async () => undefined,
    getAlarm: async () => alarm,
    setAlarm: async (at: number) => {
      if (refuse) throw new Error("alarm refused");
      set.push(at);
      alarm = at;
    },
  };
  const object = new VaultDO({ storage }, { CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A });
  const enter = async (): Promise<string> => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Chrome on Windows", owner: false }, Date.now(), cfg.gate), "ok");
    return hash;
  };
  const send = async (hash: string, action: string, body: unknown = {}): Promise<{ status: number; json: Record<string, unknown> }> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const answer = await object.fetch(new Request(`https://vault.internal/${action}`, { method: "POST", headers: { "x-ml-account": A, "x-ml-hash": hash, "Content-Length": String(bytes.length) }, body: bytes }));
    return { status: answer.status, json: (await answer.json()) as Record<string, unknown> };
  };
  const [maker, other] = [await enter(), await enter()];
  const vault = newId();
  const ways = accountWays();
  assert.equal((await request(db, { account: A, hash: maker, action: "vault/start", body: new TextEncoder().encode(JSON.stringify({vault, ways})) }, Date.now(), cfg)).status, 200);
  assert.deepEqual(set, []);
  // asked for: set once, within the hour (the object looks at the gate every hour while an erasing is pending); read
  // again and again, not set again
  askErase(db, vault, newId(), Date.now());
  await send(other, "vault");
  assert.equal(set.length, 1);
  assert.ok(set[0]! > Date.now() && set[0]! <= Date.now() + HOUR);
  for (let i = 0; i < 5; i++) assert.equal((await send(other, "vault")).status, 200);
  assert.equal(set.length, 1);
  // woken (the platform clears an alarm that fires), it sets itself again for the hour after; nothing is erased
  alarm = null;
  await object.alarm();
  assert.equal(set.length, 2);
  assert.ok(set[1]! > Date.now() && set[1]! <= Date.now() + HOUR);
  assert.equal(count(db, "vault"), 1);
  // lost (none set): the next read sets one again
  alarm = null;
  await send(other, "vault");
  assert.equal(set.length, 3);
  // set for later than the hour (as an object set it, for the due time, before it woke every hour): the next read
  // brings it to within the hour
  alarm = Date.now() + 3 * DAY;
  await send(other, "vault");
  assert.equal(set.length, 4);
  assert.ok(set[3]! > Date.now() && set[3]! <= Date.now() + HOUR);
  // an alarm that cannot be set is no failure of the request
  alarm = null;
  refuse = true;
  const read = await send(other, "vault");
  assert.deepEqual([read.status, read.json.vault], [200, vault]);
});

test("the alarm while the gate keeps the account out (shut, or the account not on the list, or no setting to read): nothing is erased, the erasing is put off and looked at within the hour; let in again, it falls due seven days after it was last kept out, less an hour at most", async () => {
  const { db, other, vault } = await withVault();
  const shut = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "closed" })!.gate;
  const without = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: "ubbbbbb2" })!.gate;
  // nothing asked for: nothing to wake for, whatever the gate
  assert.deepEqual([wakeErase(db, T0 + 3, shut), wakeErase(db, T0 + 3, cfg.gate)], [null, null]);
  askErase(db, vault, other.session, T0 + 4);
  const due = T0 + 4 + ERASE_DELAY;
  // let in, before the time: the object wakes within the hour to look at the gate again, and at the due time if sooner
  assert.equal(wakeErase(db, T0 + 5, cfg.gate), T0 + 5 + HOUR);
  assert.equal(wakeErase(db, due - 10, cfg.gate), due);
  // kept out over the due time, each way: each wake puts the erasing off to seven days on, and wakes within the hour
  let at = due - HOUR;
  for (const gate of [shut, without, null]) {
    assert.equal(wakeErase(db, at, gate), at + HOUR);
    assert.deepEqual([pendingErase(db)!.due, left(db).vault], [at + ERASE_DELAY, 1]);
    at += HOUR;
  }
  // let in again: due seven days after the last wake that found it kept out, and erased then (the hourly wakes between)
  const last = at - HOUR;
  assert.equal(wakeErase(db, at, cfg.gate), at + HOUR);
  assert.equal(wakeErase(db, last + ERASE_DELAY - 1, cfg.gate), last + ERASE_DELAY);
  assert.equal(left(db).vault, 1);
  assert.equal(wakeErase(db, last + ERASE_DELAY, cfg.gate), null);
  assert.equal(left(db).vault, 0);
  // and with nothing asked for, nothing to wake for, shut or not
  assert.equal(wakeErase(db, last + ERASE_DELAY + 1, shut), null);
  assert.equal(wakeErase(db, Number.NaN, shut), null);
});


test("the main site kept the account out (accounts-requests.md, item 5): an erasing asked for falls due seven days after it; a time past still counts, a hold never brings one on, writes nothing else, and an account never set up here is left as it is", async () => {
  // never set up: nothing is made, not even a table
  const empty = sqlite();
  assert.equal(heldElsewhere(empty, T0, T0), false);
  assert.equal(isSetUp(empty), false);
  assert.deepEqual(empty.raw.prepare("SELECT name FROM sqlite_master").all(), []);
  // set up, with nothing asked: nothing to put off
  const { db, other, vault } = await withVault();
  assert.equal(heldElsewhere(db, T0 + HOUR, T0 + 3), false);
  assert.equal(pendingErase(db), null);
  // asked, then kept out for an hour: due seven days after that hour
  askErase(db, vault, other.session, T0 + 4);
  const events = count(db, "events");
  assert.equal(heldElsewhere(db, T0 + 4 + HOUR, T0 + 5), true);
  assert.equal(pendingErase(db)!.due, T0 + 4 + HOUR + ERASE_DELAY);
  // the same hold again, one that ended sooner, or one long past (a notice that came late): never brought on
  for (const until of [T0 + 4 + HOUR, T0 + 4, T0 - 30 * DAY]) assert.equal(heldElsewhere(db, until, T0 + 6), false);
  assert.equal(pendingErase(db)!.due, T0 + 4 + HOUR + ERASE_DELAY);
  // a phone signed out a day later, told at that moment: seven days from then
  assert.equal(heldElsewhere(db, T0 + DAY, T0 + DAY), true);
  assert.equal(pendingErase(db)!.due, T0 + DAY + ERASE_DELAY);
  // a time further off than the main site ever holds anyone is taken as two days from now
  assert.equal(heldElsewhere(db, Number.MAX_SAFE_INTEGER, T0 + DAY), true);
  assert.equal(pendingErase(db)!.due, T0 + DAY + HELD_MOST + ERASE_DELAY);
  assert.equal(HELD_MOST, 2 * DAY);
  // nothing else changes: no line written, both sessions still signed in, the vault as it was
  assert.equal(count(db, "events"), events);
  assert.equal(count(db, "sessions"), 2);
  assert.equal(left(db).vault, 1);
  // a time that is not one is thrown back, and changes nothing
  for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 2, "1" as unknown as number]) assert.throws(() => heldElsewhere(db, bad, T0 + DAY));
  assert.throws(() => heldElsewhere(db, T0, -1));
  // nor a clock so far on that the due time could not be read back: thrown back, the row as it was (the review, finding 1)
  assert.throws(() => heldElsewhere(db, Number.MAX_SAFE_INTEGER - DAY, Number.MAX_SAFE_INTEGER - DAY));
  assert.equal(pendingErase(db)!.due, T0 + DAY + HELD_MOST + ERASE_DELAY);
  // the bound itself: a time two days off is taken at its word, a millisecond more is two days
  const edge = T0 + 2 * DAY;
  assert.equal(heldElsewhere(db, edge + HELD_MOST, edge), true);
  assert.equal(pendingErase(db)!.due, edge + HELD_MOST + ERASE_DELAY);
  assert.equal(heldElsewhere(db, edge + HELD_MOST + 1, edge), false);
  assert.equal(pendingErase(db)!.due, edge + HELD_MOST + ERASE_DELAY);
  // when it is due at last, it is erased then, and not a millisecond before
  const due = edge + HELD_MOST + ERASE_DELAY;
  const reader = await later(db, due - 10 * MINUTE);
  assert.equal((await reader.ask("vault", due - 1)).json!.vault, vault);
  assert.deepEqual(said(await reader.ask("sync/pull", due, { vault, since: 0 })), [423, "locked"]);
  assert.equal(left(db).vault, 0);
  // a hold that comes after the erasing was done is too late, and does nothing: the protection is as quick as the notice
  assert.equal(heldElsewhere(db, due + 1, due + 1), false);
});
