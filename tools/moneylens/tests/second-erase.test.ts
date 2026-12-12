// Invented accounts. Seed pre-existing scheduled erasures and queued letters directly.
import { request, accountWays } from "./accounthelp";
import { queueMail } from "../src/server/mail";
import { askErase } from "../src/server/erase";
import type { Ask } from "../src/app/door";
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { act, signIn, type Answer } from "../src/server/account";
import type { Db } from "../src/server/chunks";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { ACTS_A_DAY, configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush, unpackPushed } from "../src/server/wire";
import { sqlite } from "./sqlremote";
import { workerModule } from "./workermod";

const A = "uinventedera1";
const T0 = Date.UTC(2026, 10, 28, 10, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_WRITES_PER_DAY: "10" })!;
type Store = ReturnType<typeof sqlite>;
const askerFor =
  (db: Store, hash: string) =>
  async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return request(db, { account: A, hash, action, body: bytes }, when, cfg);
  };
/** A session of the account, asking as the object asks `act`, and as a browser asks (`tab`). */
async function device(db: Store, at: number, label = "Firefox on Linux") {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  const ask = askerFor(db, hash);
  /** The same session as the app's code asks it, at the times `clock` gives. */
  const tab = (clock: { now: number }): Ask => async (action, body = {}) => {
    const answer = await ask(action, clock.now++, body);
    return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
  };
  return { session, hash, ask, tab };
}
const count = (db: Store, table: string): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).all()[0] as { n: number }).n);
function push(db: Store, d: { hash: string }, vault: string, at: number, blobs: Uint8Array[]): "ok" | string | number {
  const answer = act(db, { account: A, hash: d.hash, action: "sync/push", body: packPush(vault, blobs.map((blob) => ({ id: newId(), base: 0, blob }))) }, at, cfg);
  const read = answer.status === 200 ? unpackPushed(answer.bytes!) : null;
  return read ? (read.ok ? "ok" : read.why) : answer.status;
}
const blobs = (n: number, fill: number): Uint8Array[] => Array.from({ length: n }, () => new Uint8Array(64).fill(fill));

test("erasing and making again, over and over in a day, gives no more writes than one vault has", async () => {
  const db = sqlite();
  const maker = await device(db, T0);
  let vault = newId();
  assert.equal((await maker.ask("vault/start", T0 + 1, { vault, ways: accountWays() })).status, 200);
  let at = T0 + 2;
  let written = 0;
  // ten a day: four, erase, make, four, erase, make, then two and no more
  for (const n of [4, 4]) {
    assert.equal(push(db, maker, vault, at++, blobs(n, 1)), "ok");
    written += n;
    assert.equal((await maker.ask("vault/erase", at++, { vault })).status, 200);
    vault = newId();
    assert.equal((await maker.ask("vault/start", at++, { vault, ways: accountWays() })).status, 200);
  }
  assert.equal(written, 8);
  assert.equal(push(db, maker, vault, at++, blobs(3, 1)), "quota-writes");
  assert.equal(push(db, maker, vault, at++, blobs(2, 1)), "ok");
  assert.equal(push(db, maker, vault, at++, blobs(1, 1)), "quota-writes");
  // an erasing between that writes nothing hands on the full count, and the next day starts at nothing
  assert.equal((await maker.ask("vault/erase", at++, { vault })).status, 200);
  vault = newId();
  const last = accountWays();
  assert.equal((await maker.ask("vault/start", at++, { vault, ways: last })).status, 200);
  assert.equal(push(db, maker, vault, at++, blobs(1, 1)), "quota-writes");
  const tomorrow = await device(db, T0 + DAY);
  assert.equal((await tomorrow.ask("vault/open", T0 + DAY + 1, { vault })).status, 200);
  assert.equal(push(db, tomorrow, vault, T0 + DAY + 2, blobs(10, 1)), "ok");
  assert.equal(push(db, tomorrow, vault, T0 + DAY + 3, blobs(1, 1)), "quota-writes");
});


// ---------------------------------------------------------------------------------------------
// The object's alarm (worker.ts), on Node, with a stand-in for the platform's storage
// ---------------------------------------------------------------------------------------------

type Storage = { sql: Db["sql"]; transactionSync: Db["atomically"]; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; getAlarm(): Promise<number | null> };
type VaultObject = { fetch(request: Request): Promise<Response>; alarm(): Promise<void>; hold(until: number): void };
type Internal = { accountHeld(id: string, until: number): Promise<void> };
const classes = workerModule() as Promise<{ VaultDO: new (ctx: { storage: Storage }, env: object) => VaultObject; Internal: new (ctx: object, env: object) => Internal }>;

/** A stand-in for the accounts service's `mailErase` (item 6): every letter it was given, and whether it takes them. */
function postbox() {
  const letters: { account: string; what: string; facts: { asked: number; due: number; device: string } }[] = [];
  let refuse = false;
  let hang = false;
  let calls = 0;
  return {
    letters,
    refuse: (yes: boolean) => (refuse = yes),
    /** The service takes the call and never answers. */
    hang: (yes: boolean) => (hang = yes),
    calls: () => calls,
    mailErase: async (account: string, what: string, facts: { asked: number; due: number; device: string }) => {
      calls++;
      if (hang) return new Promise<boolean>(() => undefined);
      if (refuse) throw new Error("mail refused");
      letters.push({ account, what, facts });
      return true;
    },
  };
}

async function object() {
  const { VaultDO } = await classes;
  const db = sqlite();
  const post = postbox();
  /** Every time the alarm was set, and the one set now (null: none; the platform clears it when it runs). */
  const alarms: number[] = [];
  let current: number | null = null;
  let failAlarm = false;
  const storage: Storage = {
    sql: db.sql,
    transactionSync: (work) => db.atomically(work),
    deleteAll: async () => undefined,
    getAlarm: async () => current,
    setAlarm: async (at) => {
      if (failAlarm) throw new Error("alarm refused");
      alarms.push(at);
      current = at;
    },
  };
  const vaultObject = new VaultDO({ storage }, { CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, ACCOUNTS: post });
  const send = (hash: string, action: string, body: unknown = {}) => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return vaultObject.fetch(new Request(`https://vault.internal/${action}`, { method: "POST", headers: { "x-ml-account": A, "x-ml-hash": hash, "Content-Length": String(bytes.length) }, body: bytes }));
  };
  /** The platform runs the alarm: it is no longer set while it runs. */
  const fire = async (): Promise<void> => {
    current = null;
    await vaultObject.alarm();
  };
  return { db, alarms, now: () => current, vaultObject, send, fire, failAlarms: (yes: boolean) => (failAlarm = yes), loseAlarm: () => (current = null), post };
}

test("the main site's notice that it kept the account out (`Internal.accountHeld`, accounts-requests.md item 5) reaches the account's object and puts its erasing off; an account never here is answered and left as it is; an id or a time that is not one is thrown back, for the main site to try again", async () => {
  const realNow = Date.now;
  let clock = T0;
  Date.now = () => clock;
  try {
    const o = await object();
    const fresh = await object();
    const { Internal } = await classes;
    const asked: string[] = [];
    const internal = new Internal({}, {
      VAULTS: {
        idFromName: (id: string) => id,
        get: (id: string) => (asked.push(id), id === A ? o.vaultObject : fresh.vaultObject),
      },
    });
    // an account that never signed in here: answered without complaint, and nothing is made for it
    await internal.accountHeld("unevercame1", clock);
    assert.deepEqual(fresh.db.raw.prepare("SELECT name FROM sqlite_master").all(), []);
    // a vault, and an erasing asked for by a session that has not opened it
    const maker = await device(o.db, clock, "Safari on iPhone");
    const vault = newId();
    const ways = accountWays();
    assert.equal((await maker.ask("vault/start", clock, { vault, ways })).status, 200);
    const asker = await device(o.db, ++clock);
    askErase(o.db, vault, asker.session, clock);
    await o.send(asker.hash, "vault");
    assert.equal(pendingErase(o.db)!.due, clock + ERASE_DELAY);
    const events = (o.db.raw.prepare("SELECT COUNT(*) AS n FROM events").get() as { n: number }).n;
    // six sign-in codes asked for within the hour: kept out until the hour is up, so due seven days after that
    clock += MINUTE;
    await internal.accountHeld(A, clock + HOUR);
    assert.equal(pendingErase(o.db)!.due, clock + HOUR + ERASE_DELAY);
    // told twice, or late: no change
    await internal.accountHeld(A, clock + HOUR);
    await internal.accountHeld(A, clock - DAY);
    assert.equal(pendingErase(o.db)!.due, clock + HOUR + ERASE_DELAY);
    // nothing written, and the sessions still there: the vault reads as before
    assert.equal((o.db.raw.prepare("SELECT COUNT(*) AS n FROM events").get() as { n: number }).n, events);
    assert.equal((await o.send(maker.hash, "vault")).status, 200);
    // the alarm set for the old due time wakes, erases nothing, and is set again for the new one, within the hour as ever
    // (the review, finding 5)
    const held = pendingErase(o.db)!.due;
    clock = held - ERASE_DELAY + 7 * DAY - HOUR; // the old due time had come by now
    await o.fire();
    assert.equal(pendingErase(o.db)!.due, held);
    assert.equal(o.now(), clock + HOUR);
    // what is not an id or a time: thrown back, and nothing asked of any object
    const before = asked.length;
    for (const [id, until] of [["nope", clock], ["UAAAAAA1", clock], [A, -1], [A, 1.5], [A, Number.NaN], [A, "1"], [A, null]] as [string, number][]) {
      await assert.rejects(internal.accountHeld(id, until));
    }
    assert.equal(asked.length, before);
    assert.equal(pendingErase(o.db)!.due, held);
  } finally {
    Date.now = realNow;
  }
});

// ---------------------------------------------------------------------------------------------
// The letters about an erasing (item 6, mail.ts): through the object, with a stand-in for the accounts service
// ---------------------------------------------------------------------------------------------


function scheduled(db: Store, vault: string, session: string, at: number, label = "Firefox on Linux") {
  askErase(db, vault, session, at);
  db.sql.exec("INSERT INTO events (at, kind, session, label) VALUES (?, 'erase-asked', ?, ?)", at, session, label);
  queueMail(db, "asked", at, at, label);
}

test("item 6: the alarm sends waiting letters and reports erasure at the actual time", async () => {
  const realNow = Date.now;
  let clock = T0;
  Date.now = () => clock;
  try {
    const o = await object();
    const maker = await device(o.db, clock, "Safari on iPhone");
    const vault = newId();
    assert.equal((await maker.ask("vault/start", clock, { vault, ways: accountWays() })).status, 200);
    const asker = await device(o.db, ++clock, "Chrome on Windows");
    const asked = ++clock;
    scheduled(o.db, vault, asker.session, asked, "Chrome on Windows");
    await o.fire();
    assert.deepEqual(o.post.letters, [{ account: A, what: "asked", facts: { asked, due: asked + ERASE_DELAY, device: "Chrome on Windows" } }]);
    clock += MINUTE;
    assert.equal(o.post.letters.length, 1);
    // woken every hour to the due time: erased, a letter that it was, and the alarm not set again
    for (let n = 0; o.now() !== null && n < 24 * 8; n++) {
      clock = Math.max(clock, o.now()!);
      await o.fire();
    }
    assert.equal(count(o.db, "vault"), 0);
    assert.deepEqual(o.post.letters.slice(1), [{ account: A, what: "erased", facts: { asked, due: asked + ERASE_DELAY, device: "Chrome on Windows" } }]);
    assert.equal(o.now(), null);
    assert.equal(count(o.db, "mail"), 0);
    // asked for again, its alarm lost, and done by the first request after it fell due, two hours late: the letter has
    // the time it was really done, and goes before that request is answered
    const again = await device(o.db, ++clock, "Chrome on Windows");
    const vault2 = newId();
    assert.equal((await again.ask("vault/start", clock, { vault: vault2, ways: accountWays() })).status, 200);
    const asked2 = ++clock;
    scheduled(o.db, vault2, again.session, asked2, "Chrome on Windows");
    await o.fire();
    o.loseAlarm();
    clock = asked2 + ERASE_DELAY + 2 * HOUR;
    const late = await device(o.db, clock, "Edge on Windows");
    await o.send(late.hash, "vault");
    assert.equal(count(o.db, "vault"), 0);
    assert.deepEqual(o.post.letters.slice(3), [{ account: A, what: "erased", facts: { asked: asked2, due: clock, device: "Chrome on Windows" } }]);
    assert.equal(count(o.db, "mail"), 0);
  } finally {
    Date.now = realNow;
  }
});

test("item 6: a letter the service does not take is kept, tried every hour by the alarm until it is taken; one about an erasing called off meanwhile goes no more", async () => {
  const realNow = Date.now;
  let clock = T0;
  Date.now = () => clock;
  try {
    const o = await object();
    const owner = await device(o.db, clock);
    const vault = newId();
    const ways = accountWays();
    assert.equal((await owner.ask("vault/start", clock, { vault, ways })).status, 200);
    const asker = await device(o.db, ++clock);
    o.post.refuse(true);
    const asked = ++clock;
    scheduled(o.db, vault, asker.session, asked);
    await o.fire();
    assert.deepEqual([o.post.letters.length, count(o.db, "mail"), o.now()], [0, 1, asked + HOUR]);
    // an hour on, still not taken: within the hour again
    clock = o.now()!;
    await o.fire();
    assert.deepEqual([o.post.letters.length, o.now()], [0, clock + HOUR]);
    // taken: with the due time as it stands
    o.post.refuse(false);
    clock = o.now()!;
    await o.fire();
    assert.deepEqual(o.post.letters, [{ account: A, what: "asked", facts: { asked, due: pendingErase(o.db)!.due, device: "Firefox on Linux" } }]);
    assert.equal(count(o.db, "mail"), 0);
    // called off by the owner, back (the sessions above have idled out); asked again, and not taken; called off again
    // before it is: never sent
    const back = await device(o.db, ++clock);
    assert.equal((await back.ask("vault/open", clock, { vault })).status, 200);
    assert.equal((await o.send(back.hash, "vault/erase-cancel", { vault })).status, 200);
    assert.equal(pendingErase(o.db), null);
    const again = await device(o.db, ++clock);
    o.post.refuse(true);
    clock += MINUTE;
    scheduled(o.db, vault, again.session, clock);
    await o.fire();
    assert.equal(count(o.db, "mail"), 1);
    clock += MINUTE;
    assert.equal((await o.send(back.hash, "vault/erase-cancel", { vault })).status, 200);
    o.post.refuse(false);
    clock = Math.max(clock, o.now() ?? clock);
    await o.fire();
    assert.equal(o.post.letters.length, 1);
    assert.equal(count(o.db, "mail"), 0);
  } finally {
    Date.now = realNow;
  }
});

test("item 6: a service that does not answer holds the alarm handler back five seconds at most; the erasing's alarm is set before the letter goes, and the letter is tried again within the hour", async (t) => {
  const realNow = Date.now;
  let clock = T0;
  Date.now = () => clock;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const o = await object();
    const owner = await device(o.db, clock);
    const vault = newId();
    assert.equal((await owner.ask("vault/start", clock, { vault, ways: accountWays() })).status, 200);
    const asker = await device(o.db, ++clock);
    o.post.hang(true);
    const asked = ++clock;
    scheduled(o.db, vault, asker.session, asked);
    const answer = o.fire();
    for (let i = 0; i < 100 && o.post.calls() === 0; i++) await new Promise((done) => setImmediate(done));
    assert.equal(o.post.calls(), 1);
    assert.deepEqual(o.alarms, [asked + HOUR], "the erasing's alarm, set before the letter went");
    t.mock.timers.tick(5_000);
    await answer;
    assert.equal(count(o.db, "mail"), 1);
    // the alarm, an hour on: the service answers this time
    o.post.hang(false);
    clock = o.now()!;
    await o.fire();
    assert.deepEqual(o.post.letters.map((letter) => letter.what), ["asked"]);
    assert.equal(count(o.db, "mail"), 0);
  } finally {
    Date.now = realNow;
  }
});

test("SEC-15: only successful account actions count, cancellation remains available, and the count resets the next day", async () => {
  const db = sqlite();
  const owner = await device(db, T0);
  const vault = newId();
  const ways = accountWays();
  let at = T0 + 1;
  assert.equal((await owner.ask("vault/start", at++, { vault, ways })).status, 200);
  const stranger = await device(db, at++);
  for (let i = 0; i < 12; i++) assert.equal((await stranger.ask("vault/erase", at++, { vault })).status, 423);
  const again = await device(db, at++);
  for (let i = 1; i < ACTS_A_DAY; i++) {
    assert.equal((await again.ask("vault/open", at++, { vault })).status, 200, `unlock ${i}`);
    assert.equal((await again.ask("vault/lock", at++)).status, 200);
  }
  const over = await again.ask("vault/open", at++, { vault });
  assert.deepEqual([over.status, over.json?.why], [429, "slow-down"]);
  assert.equal((await again.ask("vault/lock", at++)).status, 200);
  assert.equal((await again.ask("vault", at++)).status, 200);
  askErase(db, vault, stranger.session, at++);
  assert.equal((await owner.ask("vault/erase-cancel", at++, { vault })).status, 200);
  assert.equal(pendingErase(db), null);
  // a clock set back a day hands out no second count (a session made under that clock, so that it is one there)
  const earlier = await device(db, at - DAY);
  const back1 = await earlier.ask("vault/open", at - DAY + 1, { vault });
  assert.deepEqual([back1.status, back1.json?.why], [429, "slow-down"]);
  // the next day (in UTC), counted afresh
  const tomorrow = Date.UTC(2026, 10, 29, 0, 1);
  const back = await device(db, tomorrow);
  assert.equal((await back.ask("vault/open", tomorrow + 1, { vault })).status, 200);
  assert.equal((await back.ask("session/end", tomorrow + 2)).status, 200);
});

test("SEC-15, the second look at the fixes, finding 1: a vault started again where one is held writes nothing and spends nothing of the owner's count", async () => {
  const db = sqlite();
  const owner = await device(db, T0);
  const vault = newId();
  const ways = accountWays();
  assert.equal((await owner.ask("vault/start", T0 + 1, { vault, ways })).status, 200);
  // anyone signed in can read the vault's id, and start it again, as often as the requests allow
  const stranger = await device(db, T0 + 2, "Chrome on Windows");
  for (let i = 0; i < ACTS_A_DAY + 5; i++) assert.equal((await stranger.ask("vault/start", T0 + 3 + i, { vault, ways: accountWays() })).status, 200);
  assert.equal((await owner.ask("vault/open", T0 + 1_000, { vault })).status, 200);
});

test("erasure clears the account way and chunks while leaving unused tables alone", async () => {
  const db = sqlite();
  for (const table of ["tries", "known"]) {
    db.raw.exec(`CREATE TABLE ${table} (marker TEXT); INSERT INTO ${table} VALUES ('invented')`);
  }
  const maker = await device(db, T0);
  const vault = newId();
  assert.equal((await maker.ask("vault/start", T0 + 1, { vault, ways: accountWays() })).status, 200);
  assert.equal(push(db, maker, vault, T0 + 2, blobs(3, 0x5a)), "ok");
  const way = db.raw.prepare("SELECT id, wrapper FROM ways").get()!;
  const markers = [vault, String(way.id), JSON.parse(String(way.wrapper)).sealed as string, "5a".repeat(64)];
  const dump = () => db.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table'").toArray()
    .map(({ name }) => JSON.stringify(db.raw.prepare(`SELECT * FROM "${name}"`).all(), (_, value) =>
      value instanceof Uint8Array ? Buffer.from(value).toString("hex") : value)).join("\n");
  const before = dump();
  assert.ok(markers.every(marker => before.includes(marker)));
  const other = await device(db, T0 + 10);
  assert.equal((await other.ask("vault/open", T0 + 11, { vault })).status, 200);
  assert.equal((await other.ask("vault/erase", T0 + 12, { vault })).status, 200);
  const after = dump();
  assert.ok(markers.every(marker => !after.includes(marker)));
  for (const table of ["vault", "chunks", "ways", "unlocked", "erasing"]) assert.equal(count(db, table), 0);
  for (const table of ["tries", "known"]) assert.equal(db.raw.prepare(`SELECT marker FROM ${table}`).get()?.marker, "invented");
});
