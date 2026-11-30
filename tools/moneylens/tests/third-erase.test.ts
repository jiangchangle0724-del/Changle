/**
 * C13 review, third look at erasing a vault, at f63ce4b4 (erasing merged in #899): the reviewer's own tests, not the
 * author's, and not the two earlier reviewers' (tests/second-erase.test.ts). The reviewer is Claude Sonnet 5.5, a model
 * other than the author's, who has not seen the code reviewed before. The question asked: can a vault be erased that its
 * holder could have saved, by any route.
 *
 * The earlier looks asked what a stranger with only the mailbox can do inside MoneyLens. This one asks what keeps the
 * holder out that MoneyLens itself does, and what the seven days are measured against: the operator's gate, the
 * account's address changing, the exact moment of the due time, and the exact length of each hold. Every figure is
 * worked out here from the rules in assessment 1.9 and 1.11, not read off the server.
 *
 * Tests marked `todo` show a finding of the review and fail while it stands. The others pin what the review checked and
 * found right. Every id, label, passphrase and proof here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { act, proofsIn, signEveryoneOut, signIn, type Answer } from "../src/server/account";
import type { Db } from "../src/server/chunks";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush } from "../src/server/wire";
import { sqlite } from "./sqlremote";
import { workerModule } from "./workermod";

const A = "uinventedthird";
const T0 = Date.UTC(2026, 10, 28, 10, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;

type Store = ReturnType<typeof sqlite>;
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });
type Way = ReturnType<typeof way>;

const askerFor =
  (db: Store, hash: string) =>
  async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const proofs = await proofsIn(action, bytes);
    return proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, when, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
  };
async function device(db: Store, at: number, label = "Firefox on Linux") {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  return { session, hash, ask: askerFor(db, hash) };
}
const count = (db: Store, table: string): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).all()[0] as { n: number }).n);
const dump = (db: Store): string =>
  (db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as { name: string }[])
    .map(({ name }) => JSON.stringify(db.raw.prepare(`SELECT * FROM "${name}"`).all(), (_k, v: unknown) => (v instanceof Uint8Array ? Buffer.from(v).toString("hex") : v)))
    .join("\n");
function push(db: Store, hash: string, vault: string, at: number, fill: number): number {
  const blobs = Array.from({ length: 3 }, () => new Uint8Array(64).fill(fill));
  return act(db, { account: A, hash, action: "sync/push", body: packPush(vault, blobs.map((blob) => ({ id: newId(), base: 0, blob }))), proofs: [] }, at, cfg).status;
}
/** A vault made by its maker, who then locks it, with chunks of a marker byte in it. */
async function lockedVault(db: Store, fill = 0x5a) {
  const maker = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const ways: Way[] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await maker.ask("vault/start", T0 + 1, { vault, ways })).status, 200);
  assert.equal(push(db, maker.hash, vault, T0 + 2, fill), 200);
  assert.equal((await maker.ask("vault/lock", T0 + 3)).status, 200);
  return { maker, vault, ways };
}

// ---------------------------------------------------------------------------------------------
// The object's alarm and the operator's gate
// ---------------------------------------------------------------------------------------------

type Storage = { sql: Db["sql"]; transactionSync: Db["atomically"]; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; getAlarm(): Promise<number | null> };
type VaultObject = { fetch(request: Request): Promise<Response>; alarm(): Promise<void> };
const classes = workerModule() as Promise<{ VaultDO: new (ctx: { storage: Storage }, env: object) => VaultObject }>;

/** The object, with a stand-in for the platform's storage, and a setting (`env`) the test may change as the operator may. */
async function object() {
  const { VaultDO } = await classes;
  const db = sqlite();
  let current: number | null = null;
  const storage: Storage = { sql: db.sql, transactionSync: (work) => db.atomically(work), deleteAll: async () => undefined, getAlarm: async () => current, setAlarm: async (at) => void (current = at) };
  const env: Record<string, string> = { CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A };
  const vaultObject = new VaultDO({ storage }, env);
  const send = (hash: string, action: string, body: unknown = {}) => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    return vaultObject.fetch(new Request(`https://vault.internal/${action}`, { method: "POST", headers: { "x-ml-account": A, "x-ml-hash": hash, "Content-Length": String(bytes.length) }, body: bytes }));
  };
  return { db, env, send, alarm: () => current, lose: () => (current = null), fire: async () => ((current = null), vaultObject.alarm()) };
}

/** An erasing asked for by a stranger session; the object's clock is `Date.now`, which the test sets. */
async function asked(clock: { at: number }) {
  const o = await object();
  const maker = await device(o.db, clock.at, "Safari on iPhone");
  const vault = newId();
  const ways: Way[] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await o.send(maker.hash, "vault/start", { vault, ways })).status, 200);
  assert.equal((await o.send(maker.hash, "vault/lock")).status, 200);
  const stranger = await device(o.db, ++clock.at);
  assert.equal((await o.send(stranger.hash, "vault/erase-later", { vault })).status, 200);
  return { o, vault, ways, due: pendingErase(o.db)!.due };
}

test("finding 1: while the operator's gate is shut, or does not let the account in, the seven days do not run: the alarm does not erase, and the first request after it opens does not erase before the holder's proof is looked at", async () => {
  const realNow = Date.now;
  const clock = { at: T0 };
  Date.now = () => clock.at;
  try {
    // (a) the gate is shut over the due time, and the alarm comes
    const a = await asked(clock);
    a.o.env.GATE = "closed";
    clock.at = a.due + 1000;
    await a.o.fire();
    assert.equal(count(a.o.db, "vault"), 1, "the alarm erased a vault nobody could open: the gate was shut");
    // (b) the alarm is lost; the gate opens again after the due time; the holder's very first request is a right proof
    clock.at = T0;
    const b = await asked(clock);
    b.o.env.GATE = "closed";
    clock.at = b.due + 1000;
    b.o.env.GATE = "list";
    const holder = await device(b.o.db, clock.at, "Safari on iPhone");
    const answer = await b.o.send(holder.hash, "vault/unlock", { id: b.ways[0]!.wrapper.id, proof: b.ways[0]!.proof });
    assert.deepEqual([answer.status, ((await answer.json()) as { erasing?: string }).erasing], [200, "called-off"], "the vault was erased before the right proof was looked at");
  } finally {
    Date.now = realNow;
  }
});

test("what the gate does with requests is as the earlier looks found: shut, no request reaches the vault, and nothing is erased by a request (the alarm is the only way in)", async () => {
  const realNow = Date.now;
  const clock = { at: T0 };
  Date.now = () => clock.at;
  try {
    const a = await asked(clock);
    const holder = await device(a.o.db, clock.at);
    a.o.env.GATE = "closed";
    clock.at = a.due + 1000;
    assert.equal((await a.o.send(holder.hash, "vault")).status, 403);
    assert.equal(count(a.o.db, "vault"), 1);
  } finally {
    Date.now = realNow;
  }
});

// ---------------------------------------------------------------------------------------------
// What else keeps the holder out, and what it puts off
// ---------------------------------------------------------------------------------------------

test("finding 2 (the earlier look's open obligation, tested): the account's address changing signs every session out and puts the erasing off by nothing", async () => {
  const db = sqlite();
  const { vault } = await lockedVault(db);
  const stranger = await device(db, T0 + 10);
  assert.equal((await stranger.ask("vault/erase-later", T0 + 11, { vault })).status, 200);
  const due = pendingErase(db)!.due;
  signEveryoneOut(db, T0 + 2 * DAY);
  assert.ok(pendingErase(db)!.due >= T0 + 2 * DAY + ERASE_DELAY, `still due at ${(pendingErase(db)!.due - due) / DAY} days after asking`);
});

test("how long each hold lasts, worked out from the rules and not from the server: ten wrong proofs in an hour, and thirty in a day", async () => {
  // ten wrong in an hour: every proof is turned away until the oldest of the ten is an hour old
  const hourly = sqlite();
  const a = await lockedVault(hourly);
  const stranger = await device(hourly, T0 + 10);
  const T = T0 + 20;
  assert.equal((await stranger.ask("vault/erase-later", T, { vault: a.vault })).status, 200);
  assert.equal(pendingErase(hourly)!.due, T + ERASE_DELAY);
  for (let i = 1; i <= 10; i++) assert.equal((await stranger.ask("vault/unlock", T + i * MINUTE, { id: a.ways[0]!.wrapper.id, proof: newToken() })).status, 422);
  // (the tenth fills the count; the first of the ten was at T + 1 minute, and the count frees an hour after it)
  assert.equal((await stranger.ask("vault/unlock", T + 11 * MINUTE, { id: a.ways[0]!.wrapper.id, proof: a.ways[0]!.proof })).status, 429);
  assert.equal(pendingErase(hourly)!.due, T + MINUTE + HOUR + ERASE_DELAY);
  // an hour on and a minute, the right proof is looked at, and calls the erasing off
  const holder = await device(hourly, T + MINUTE + HOUR, "Safari on iPhone");
  const right = await holder.ask("vault/unlock", T + MINUTE + HOUR + 1, { id: a.ways[0]!.wrapper.id, proof: a.ways[0]!.proof });
  assert.deepEqual([right.status, right.json!.erasing], [200, "called-off"]);

  // thirty in a day, three an hour, so that the hour's count never fills: the day's does, and frees a day after the first
  const daily = sqlite();
  const b = await lockedVault(daily);
  const other = await device(daily, T0 + 10);
  assert.equal((await other.ask("vault/erase-later", T, { vault: b.vault })).status, 200);
  const first = T + MINUTE;
  let n = 0;
  for (let h = 0; h < 10; h++)
    for (let k = 0; k < 3; k++) {
      const at = T + MINUTE + h * HOUR + k * 20 * MINUTE;
      assert.equal((await other.ask("vault/unlock", at, { id: b.ways[0]!.wrapper.id, proof: newToken() })).status, 422, `try ${++n}`);
    }
  assert.equal(pendingErase(daily)!.due, first + DAY + ERASE_DELAY);
});

test("at the due time, to the millisecond: a right proof one millisecond before calls it off; at the due time any other request finds the vault gone, a wrong proof too", async () => {
  // (since the fix of finding 1, a right proof is looked at before a due erasing is done, and calls it off while it is
  // not yet done; the alarm does it at the due time, and so does any other request: 1.11)
  for (const [offset, how, ends] of [[-1, "right", "called-off"], [0, "wrong", "gone"], [0, "other", "gone"], [0, "right", "called-off"]] as const) {
    const db = sqlite();
    const { vault, ways } = await lockedVault(db);
    const stranger = await device(db, T0 + 10);
    assert.equal((await stranger.ask("vault/erase-later", T0 + 11, { vault })).status, 200);
    const due = T0 + 11 + ERASE_DELAY;
    // (a session cannot be made older than the clock: the holder signs in just before)
    const holder = await device(db, due - 5000, "Safari on iPhone");
    const answer =
      how === "other"
        ? await holder.ask("vault", due + offset)
        : await holder.ask("vault/unlock", due + offset, { id: ways[0]!.wrapper.id, proof: how === "right" ? ways[0]!.proof : newToken() });
    if (ends === "called-off") assert.deepEqual([answer.status, answer.json!.erasing, count(db, "vault")], [200, "called-off", 1], `${how} at ${offset}`);
    else assert.deepEqual([answer.status === 200 ? answer.json!.vault ?? null : answer.status, count(db, "vault"), count(db, "chunks")], [how === "other" ? null : 404, 0, 0], `${how} at ${offset}`);
  }
});

// ---------------------------------------------------------------------------------------------
// What outlives a vault
// ---------------------------------------------------------------------------------------------

test("after an erasing nothing of the vault is left in the database but a day and a count: not its id, its ways' ids or wrappers, the proofs' hashes, or a byte of its chunks", async () => {
  const db = sqlite();
  const { maker, vault, ways } = await lockedVault(db, 0x5a);
  const verifiers = await Promise.all(ways.map((w) => hashOf(w.proof)));
  const before = dump(db);
  for (const marker of [vault, ways[0]!.wrapper.id, ways[1]!.wrapper.id, "d3JhcHBlZA", "5a5a5a5a", ...(verifiers as string[])]) assert.ok(before.includes(marker), `(the marker ${marker} is in the database to begin with)`);
  const unlocker = await device(db, T0 + 10, "Safari on iPhone");
  assert.equal((await unlocker.ask("vault/unlock", T0 + 11, { id: ways[0]!.wrapper.id, proof: ways[0]!.proof })).status, 200);
  assert.equal((await unlocker.ask("vault/erase", T0 + 12, { vault })).status, 200);
  const after = dump(db);
  for (const marker of [vault, ways[0]!.wrapper.id, ways[1]!.wrapper.id, "d3JhcHBlZA", "c2FsdA", "5a5a5a5a", ...(verifiers as string[]), maker.session.slice(0, 0) + ways[0]!.proof, ways[1]!.proof]) assert.ok(!after.includes(marker), `the marker ${marker} outlived the vault`);
  assert.deepEqual([count(db, "vault"), count(db, "chunks"), count(db, "ways"), count(db, "tries"), count(db, "unlocked"), count(db, "erasing")], [0, 0, 0, 0, 0, 0]);
});
