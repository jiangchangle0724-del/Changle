import { act, signIn, type Answer } from "../src/server/account";
import { request, accountWays } from "./accounthelp";
/**
 * Erasing a vault on the server (src/server/erase.ts, and its actions in account.ts): at once by a session that has
 * the vault open,  what goes and what stays;
 * the day's writes and the events that stay in sight. On Node's SQLite, as tests/ways.test.ts.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import type { Ask } from "../src/app/door";
import { eraseExported, eraseNow, noteExport } from "../src/app/erase";
import { BOOK, groupOf } from "../src/app/ledger";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { HttpRemote } from "../src/web/remote";
import { idOf, testVault } from "./vaulthelp";
import { mailSent, mailToSend } from "../src/server/mail";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush, unpackPushed } from "../src/server/wire";
import { sqlite } from "./sqlremote";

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
    assert.deepEqual([seen.vault, seen.unlocked, seen.ways], [null, false, []]);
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

test("retired cancellation answers exactly as unknown, even with a full daily count", async () => {
  const { db, maker, vault } = await withVault();
  const full = { ...cfg, actsPerDay: 0 };
  for (const body of [{ vault }, {}, { vault: "invented-invalid" }]) {
    const ask = (action: string) => act(db, { account: A, hash: maker.hash, action, body: new TextEncoder().encode(JSON.stringify(body)) }, T0 + 5, full);
    assert.deepEqual(ask("vault/erase-cancel"), ask("vault/unknown"));
  }
  assert.equal((await maker.ask("vault/erase", T0 + 6, { vault })).status, 200);
  assert.deepEqual((await maker.ask("vault/erase-cancel", T0 + 7)).json, { ok: false, why: "no-such-thing" });
});

test("the app still reports immediate erasure outcomes", async () => {
  for (const [answer, expected] of [
    [{ status: 200, json: { ok: true } }, "ok"],
    [{ status: 404, json: { why: "no-vault" } }, "gone"],
    [{ status: 423, json: {} }, "locked"],
    [{ status: 409, json: {} }, "another"],
    [{ status: 401, json: {} }, "signed-out"],
    [{ status: 429, json: {} }, "busy"],
    [{ status: 500, json: {} }, "server"],
    [null, "offline"],
  ] as const) {
    const ask: Ask = async (action, body) => {
      assert.equal(action, "vault/erase");
      assert.deepEqual(body, { vault: "invented-vault" });
      return answer;
    };
    assert.equal(await eraseNow(ask, "invented-vault"), expected);
  }
});

test("legacy requested and cancelled history survives immediate erasure", async () => {
  const { db, maker, vault } = await withVault();
  for (const kind of ["erase-asked", "erase-cancelled"]) {
    db.sql.exec(`INSERT INTO events (at, kind, session, label) VALUES (?, ?, ?, ?)`, T0 + 3, kind, maker.session, "Chrome on Windows");
  }
  assert.equal((await maker.ask("vault/erase", T0 + 4, { vault })).status, 200);
  const events = (await maker.ask("events", T0 + 5)).json!.events as { kind: string }[];
  for (const kind of ["erase-asked", "erase-cancelled", "vault-erased"]) assert.ok(events.some(line => line.kind === kind));
});

// Invented vaults, chunks and devices. Start/erase crosses midnight: the mail cap is not a calendar day.
test("a fourth erasure in 24 hours still erases fully without a letter; after 24 hours a letter queues again", async () => {
  const db = sqlite();
  const first = T0 + 10;
  for (const [i, at] of [first, first + HOUR, first + 2 * HOUR, first + DAY - 1, first + DAY + 1].entries()) {
    const maker = await device(db, at - 2);
    const vault = newId();
    assert.equal((await maker.ask("vault/start", at - 1, { vault, ways: accountWays() })).status, 200);
    assert.equal(write(db, maker, vault, at - 1, 1).status, 200);
    const before = { events: count(db, "events"), sessions: count(db, "sessions"), account: count(db, "account") };
    assert.deepEqual((await maker.ask("vault/erase", at, { vault })).json, { ok: true });
    assert.deepEqual(left(db), { chunks: 0, vault: 0, ways: 0, unlocked: 0, opened: 0 });
    assert.equal(count(db, "spent"), 1, "write allowance is still carried");
    assert.deepEqual({ events: count(db, "events"), sessions: count(db, "sessions"), account: count(db, "account") }, { ...before, events: before.events + 1 });
    assert.deepEqual(lines(db).at(-1), ["vault-erased", maker.session]);
    const letters = mailToSend(db, at);
    assert.equal(letters.length, i === 3 ? 0 : 1);
    if (i !== 3) {
      assert.equal(letters[0]!.facts.asked, at);
      mailSent(db, "erased", at);
    }
  }
});

test("a mail queue write failure never stops erasure or its history, and rolls back its mail count", async () => {
  const { db, maker, vault } = await withVault();
  // Invented broken mail storage, after the mail and count would both have been written.
  db.sql.exec(`CREATE TABLE mail_erased (asked INTEGER PRIMARY KEY, at INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TRIGGER refuse_mail_count AFTER INSERT ON mail_erased BEGIN SELECT RAISE(ABORT, 'invented mail failure'); END`);
  assert.equal(write(db, maker, vault, T0 + 3, 2).status, 200);
  assert.deepEqual((await maker.ask("vault/erase", T0 + 4, { vault })).json, { ok: true });
  assert.deepEqual(left(db), { chunks: 0, vault: 0, ways: 0, unlocked: 0, opened: 0 });
  assert.equal(count(db, "spent"), 1);
  assert.deepEqual(lines(db).at(-1), ["vault-erased", maker.session]);
  assert.deepEqual(mailToSend(db, T0 + 4), []);
  assert.equal(count(db, "mail_erased"), 0);
});

/** Two devices with the same vault open, each with its records, on one server; `line` writes one down and sends it. */
async function twoDevices() {
  const db = sqlite(), open = await testVault(), roomy = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_WRITES_PER_DAY: "1000", QUOTA_ACTS_PER_DAY: "50" })!;
  let at = T0;
  const make = async () => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Chrome on Windows", owner: false }, at++, roomy.gate), "ok");
    const run = async (action: string, body: Uint8Array): Promise<Answer> => (action.startsWith("sync/") ? act(db, { account: A, hash, action, body }, at++, roomy) : request(db, { account: A, hash, action, body }, at++, roomy));
    const ask: Ask = async (action, body) => { const answer = await run(action, new TextEncoder().encode(JSON.stringify(body ?? {}))); return { status: answer.status, json: (answer.json ?? {}) as Record<string, unknown> }; };
    /** What happens between a sync's answer and what is done with it; `down`: the line is. */
    const net = { down: false, after: null as null | (() => Promise<void>) };
    const remote = () => new HttpRemote((async (path: string, init: RequestInit) => {
      if (net.down) throw new TypeError("invented: no network");
      const answer = await run(path.replace("/api/", ""), typeof init.body === "string" ? new TextEncoder().encode(init.body) : (init.body as Uint8Array));
      const { after } = net;
      net.after = null;
      await after?.();
      return new Response((answer.bytes ?? JSON.stringify(answer.json ?? {})) as BodyInit, { status: answer.status });
    }) as unknown as typeof fetch);
    const store = await Store.open(open, new MemoryCache());
    const line = async (n: number, account = idOf(1)): Promise<void> => {
      assert.ok((await store.sync(remote())).ok);
      assert.ok(store.add("txn", groupOf(account), { id: idOf(n), account, posted: "2026-11-02", description: `INVENTED SHOP ${n}`, amount: -100 - n }).ok);
      assert.ok((await store.sync(remote())).ok);
    };
    return { ask, net, remote, store, line, run };
  };
  const mine = await make(), other = await make();
  assert.equal((await mine.ask("vault/start", { vault: open.id, ways: accountWays() }))?.status, 200);
  // (the second one opened the vault too: a session that has not may not sync)
  assert.equal((await other.ask("vault/open", { vault: open.id }))?.status, 200);
  mine.store.add("account", BOOK, { id: idOf(1), name: "Invented", kind: "chequing", currency: "CAD" });
  await mine.line(10);
  return { db, open, mine, other };
}

test("the server erases a vault only as far as the device had read it, where the device says how far", async () => {
  const { db, maker, vault } = await withVault();
  assert.equal(write(db, maker, vault, T0 + 10, 3).status, 200);
  for (const seen of [-1, 1.5, "3", null, {}]) assert.deepEqual(said(await maker.ask("vault/erase", T0 + 11, { vault, seen })), [400, "bad-request"], String(seen));
  const before = left(db);
  for (const seen of [0, 2, 4]) assert.deepEqual(said(await maker.ask("vault/erase", T0 + 12, { vault, seen })), [409, "written-since"]);
  assert.deepEqual(left(db), before, "nothing is erased");
  assert.equal((await maker.ask("vault/erase", T0 + 13, { vault, seen: 3 })).status, 200);
  assert.equal(count(db, "vault"), 0);
});

test("a vault that was exported is erased only if that is all of it; else nothing goes, and it is said (the reviews of #1856)", async () => {
  const { db, open, mine, other } = await twoDevices();
  const erase = () => eraseExported(mine.ask, open, mine.store, mine.remote());
  noteExport(open, mine.store, "transactions")();
  // the line is down: it cannot be known
  mine.net.down = true;
  assert.equal(await erase(), "unsure");
  mine.net.down = false;
  // another device wrote before the last look at the server
  await other.line(20);
  assert.equal(await erase(), "newer");
  // or after it was answered, and before the erasure
  noteExport(open, mine.store, "transactions")();
  mine.net.after = () => other.line(21);
  assert.equal(await erase(), "newer");
  // or while the phone's own sheet still held the file: what was exported is what it was made with
  const given = noteExport(open, mine.store, "transactions");
  await other.line(22);
  assert.ok((await mine.store.sync(mine.remote())).ok);
  given();
  assert.equal(await erase(), "newer");
  // a line whose account is not there cannot be written into an export at all
  const lost = async (add: boolean): Promise<void> => {
    assert.ok((add ? other.store.add("txn", groupOf(idOf(9)), { id: idOf(30), account: idOf(9), posted: "2026-11-03", description: "INVENTED", amount: -1 }) : other.store.remove(idOf(30))).ok);
    assert.ok((await other.store.sync(other.remote())).ok);
  };
  await lost(true);
  assert.equal(await erase(), "unsure");
  await lost(false);
  // nor can it be known without this device's copy of the vault
  assert.equal(await eraseExported(mine.ask, open, null, mine.remote()), "unsure");
  assert.equal(count(db, "vault"), 1, "nothing was erased by any of these");
  // what an export does not hold is no reason, even in the last moment: it is looked at again, and goes
  assert.ok((await mine.store.sync(mine.remote())).ok);
  noteExport(open, mine.store, "transactions")();
  mine.net.after = async () => {
    assert.ok(other.store.add("export", BOOK, { id: newId(), what: "settings", made: "2026-11-02T10:00:00Z" }).ok);
    assert.ok((await other.store.sync(other.remote())).ok);
  };
  assert.equal(await erase(), "ok");
  assert.equal(count(db, "vault"), 0);
});

test("a vault nothing was exported from is erased at once, whatever other devices wrote", async () => {
  const { db, open, mine, other } = await twoDevices();
  await other.line(20);
  assert.equal(await eraseExported(mine.ask, open, mine.store, mine.remote()), "ok");
  assert.equal(count(db, "vault"), 0);
});

test("a vault that is written to all the time is not erased behind an export's back, nor looked at for ever", async () => {
  const { db, open, mine, other } = await twoDevices();
  noteExport(open, mine.store, "settings")(); // (no line of it changes what the settings hold)
  let n = 40, looks = 0;
  const again = async (): Promise<void> => { looks++; await other.line(n++); mine.net.after = again; };
  mine.net.after = again;
  assert.equal(await eraseExported(mine.ask, open, mine.store, mine.remote()), "unsure");
  assert.ok(looks >= 4 && looks < 20, String(looks));
  assert.equal(count(db, "vault"), 1);
  mine.net.after = null;
  assert.equal(await eraseExported(mine.ask, open, mine.store, mine.remote()), "ok");
});
