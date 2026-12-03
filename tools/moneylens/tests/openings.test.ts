/**
 * The review of the erasing, finding 4 (docs/moneylens/reviews/erase.md): an opening of the vault by another device
 * stays in sight, and in the log, however much the owner uses the vault himself; and every line keeps the label of its
 * device, so that a device is named after it has signed out. The finding's own test is in second-erase.test.ts; these
 * hold each rule of the fix to its number. Every id, label and proof here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { deviceOf, listing, openedBy } from "../src/app/devices";
import type { Ask } from "../src/app/door";
import { newId } from "../src/core/ids";
import { act, proofsIn, signEveryoneOut, signIn, type Answer } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { sqlite } from "./sqlremote";

const A = "uinventedopen1";
const T0 = Date.UTC(2026, 10, 29, 9, 0, 0);
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
// (QUOTA_ACTS_PER_DAY raised: the vault is opened many times in a day here, to see the log held to its number)
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_ACTS_PER_DAY: "10000" })!;
/** As many openings as are kept (eight a day for twelve months), and as many by other sessions as are shown apart (eight a day for thirty days). */
const OPENINGS_KEPT = 8 * 366;
const OPENED_SHOWN = 8 * 30;

type Store = ReturnType<typeof sqlite>;
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });

/** A session of the account, asking as the object asks `act` (the proofs hashed first), and as the app asks (`tab`). */
async function device(db: Store, at: number, label: string) {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  const ask = async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const proofs = await proofsIn(action, bytes);
    return proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, when, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
  };
  const tab = (clock: { now: number }): Ask => async (action, body = {}) => {
    const answer = await ask(action, clock.now++, body);
    return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
  };
  return { session, ask, tab };
}
/** A vault made by a first session. */
async function withVault(db: Store) {
  const owner = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const ways = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await owner.ask("vault/start", T0 + 1, { vault, ways })).status, 200);
  return { owner, vault, ways };
}
const rows = (db: Store, sql: string): Record<string, unknown>[] => (db.raw.prepare(sql).all() as Record<string, unknown>[]).map((row) => ({ ...row }));
const count = (db: Store, where: string): number => Number(rows(db, `SELECT COUNT(*) AS n FROM events WHERE ${where}`)[0]!.n);
/** Lines written straight into the log, as many sessions' openings would leave them: `at` from `from`, a minute apart. */
function fill(db: Store, kind: string, lines: number, from: number, who: () => [string | null, string | null] = () => [newId(), "Firefox on Linux"]): void {
  const insert = db.raw.prepare(`INSERT INTO events (at, kind, session, label) VALUES (?, ?, ?, ?)`);
  for (let i = 0; i < lines; i++) insert.run(from + i * 60_000, kind, ...who());
}
type Shown = { at: number; kind: string; here: boolean; session: string | null; label: string | null };

test("each line keeps the label of the device it is about, so that the device is named after it has signed out; a line about no device keeps none", async () => {
  const db = sqlite();
  const { owner, ways } = await withVault(db);
  const intruder = await device(db, T0 + HOUR, "Chrome on Windows");
  assert.equal((await intruder.ask("vault/unlock", T0 + HOUR + 1, { id: ways[0]!.wrapper.id, proof: newToken() })).status, 422);
  assert.equal((await intruder.ask("vault/unlock", T0 + HOUR + 2, { id: ways[0]!.wrapper.id, proof: ways[0]!.proof })).status, 200);
  assert.equal((await intruder.ask("session/end", T0 + HOUR + 3)).status, 200);
  // what the server keeps: each line about a session, that session's label
  assert.deepEqual(
    rows(db, `SELECT kind, session, label FROM events ORDER BY n`).map((row) => [row.kind, row.session === owner.session ? "owner" : row.session === intruder.session ? "intruder" : row.session, row.label]),
    [
      ["sign-in", "owner", "Safari on iPhone"],
      ["vault-started", "owner", "Safari on iPhone"],
      ["sign-in", "intruder", "Chrome on Windows"],
      ["unlock-failed", "intruder", "Chrome on Windows"],
      ["unlocked", "intruder", "Chrome on Windows"],
      // (signed out: its session is gone from the list, and its line still names it)
      ["sign-out", "intruder", "Chrome on Windows"],
    ],
  );
  // what the owner is shown, from his phone: the intruder's lines by name, though it is no longer signed in
  const looking = await device(db, T0 + 2 * HOUR, "Safari on iPhone");
  const read = await listing(looking.tab({ now: T0 + 2 * HOUR + 1 }));
  assert.ok(read.ok);
  const theirs = read.lines.filter((line) => line.session === intruder.session);
  assert.deepEqual(theirs.map((line) => [line.kind, deviceOf(line, read.devices)]), [
    ["sign-out", { at: "gone", label: "Chrome on Windows" }],
    ["unlocked", { at: "gone", label: "Chrome on Windows" }],
    ["unlock-failed", { at: "gone", label: "Chrome on Windows" }],
    ["sign-in", { at: "gone", label: "Chrome on Windows" }],
  ]);
  assert.deepEqual(openedBy(read.lines, read.devices), [{ label: "Chrome on Windows", times: [T0 + HOUR + 2] }]);
  // a line about the account as a whole keeps no label
  signEveryoneOut(db, T0 + 3 * HOUR);
  assert.deepEqual(rows(db, `SELECT kind, session, label FROM events ORDER BY n DESC LIMIT 1`), [{ kind: "email-changed", session: null, label: null }]);
});

test("a database made before lines kept their label: the label is added where it is needed, once; lines written before have none, and are read as before", async () => {
  const db = sqlite();
  const { owner } = await withVault(db);
  const columns = (): string[] => rows(db, `SELECT name FROM pragma_table_info('events')`).map((row) => String(row.name));
  /** The log as the code before this left it: no label, and a line written then. */
  const before = (at: number): void => {
    db.raw.exec(`ALTER TABLE events DROP COLUMN label`);
    assert.deepEqual(columns(), ["n", "at", "kind", "session"]);
    db.raw.prepare(`INSERT INTO events (at, kind, session) VALUES (?, 'unlocked', ?)`).run(at, newId());
  };
  // the events answer adds it, once, however often it is asked
  before(T0 + 2);
  for (let i = 0; i < 3; i++) {
    const answer = await owner.ask("events", T0 + 3 + i);
    assert.equal(answer.status, 200);
    const shown = answer.json!.events as Shown[];
    // (dropping the column took the labels of the lines before with it: the code before this kept none)
    assert.deepEqual(shown.map((line) => [line.kind, line.label]), [["unlocked", null], ["vault-started", null], ["sign-in", null]]);
  }
  assert.deepEqual(columns(), ["n", "at", "kind", "session", "label"]);
  // and so does the next line written, if that comes first; lines written since keep theirs
  before(T0 + 10);
  const comer = await device(db, T0 + 11, "Edge on Windows");
  assert.deepEqual(columns(), ["n", "at", "kind", "session", "label"]);
  assert.deepEqual(rows(db, `SELECT kind, label FROM events ORDER BY n DESC LIMIT 2`), [
    { kind: "sign-in", label: "Edge on Windows" },
    { kind: "unlocked", label: null },
  ]);
  const read = await listing(comer.tab({ now: T0 + 12 }));
  assert.ok(read.ok);
  // (the two openings written before: their devices are not known)
  assert.deepEqual(openedBy(read.lines, read.devices), [{ label: null, times: [T0 + 10, T0 + 2] }]);
});

test("openings are kept to a number of their own, eight a day for the twelve months: the next one lets go of the oldest, and of nothing else", async () => {
  const db = sqlite();
  const { ways } = await withVault(db);
  // two days' worth of a year's openings by many sessions, and six hundred sign-outs
  fill(db, "unlocked", OPENINGS_KEPT, T0 + HOUR);
  fill(db, "sign-out", 600, T0 + HOUR);
  const oldest = (): number => Number(rows(db, `SELECT MIN(at) AS at FROM events WHERE kind = 'unlocked'`)[0]!.at);
  assert.equal(oldest(), T0 + HOUR);
  // one more opening: as many are kept as before, the oldest gone; the sign-outs stay as they were
  const opener = await device(db, T0 + 300 * DAY, "Safari on iPhone");
  assert.equal((await opener.ask("vault/unlock", T0 + 300 * DAY + 1, { id: ways[0]!.wrapper.id, proof: ways[0]!.proof })).status, 200);
  assert.deepEqual([count(db, "kind = 'unlocked'"), oldest(), count(db, "kind = 'sign-out'")], [OPENINGS_KEPT, T0 + HOUR + 60_000, 600]);
  // every other kind is still held to five hundred
  assert.equal((await opener.ask("session/end", T0 + 300 * DAY + 2)).status, 200);
  assert.deepEqual([count(db, "kind = 'sign-out'"), count(db, "kind = 'unlocked'")], [500, OPENINGS_KEPT]);
  // and twelve months still hold for openings: those older than a year (366 days) before the newest line go
  const later = await device(db, T0 + 367 * DAY, "Safari on iPhone");
  assert.equal((await later.ask("vault/unlock", T0 + 367 * DAY + 1, { id: ways[0]!.wrapper.id, proof: ways[0]!.proof })).status, 200);
  assert.equal(oldest(), T0 + DAY + 60_000);
});

test("the openings by other sessions shown apart are the newest 240, whatever came after them; the asking session's own is not among them, and takes none of their places", async () => {
  const db = sqlite();
  const { ways } = await withVault(db);
  // three hundred openings by other sessions, then the session that looks opens the vault twenty times (one line, at its
  // latest), then a hundred sign-outs
  fill(db, "unlocked", 300, T0 + 2 * HOUR, () => [newId(), "Chrome on Windows"]);
  const looking = await device(db, T0 + DAY, "Safari on iPhone");
  for (let i = 1; i <= 20; i++) assert.equal((await looking.ask("vault/unlock", T0 + DAY + i, { id: ways[0]!.wrapper.id, proof: ways[0]!.proof })).status, 200);
  fill(db, "sign-out", 100, T0 + DAY + 100);
  const shown = (await looking.ask("events", T0 + DAY + 10 * 60_000)).json!.events as Shown[];
  const others = shown.filter((line) => line.kind === "unlocked" && !line.here);
  assert.equal(others.length, OPENED_SHOWN);
  // the newest of the three hundred, each with its device
  assert.deepEqual([others[0]!.at, others.at(-1)!.at], [T0 + 2 * HOUR + 299 * 60_000, T0 + 2 * HOUR + (300 - OPENED_SHOWN) * 60_000]);
  assert.ok(others.every((line) => line.label === "Chrome on Windows"));
  // (its own opening is not kept in sight for it: it is its own, and the newest fifty lines are sign-outs)
  assert.equal(shown.filter((line) => line.here && line.kind === "unlocked").length, 0);
  assert.equal(count(db, "kind = 'unlocked'"), 301);
  // seen from another device, the looker's opening is the newest by others, at its latest, and the rest fill the 240
  const another = await device(db, T0 + DAY + 11 * 60_000, "Firefox on Linux");
  const fromThere = ((await another.ask("events", T0 + DAY + 11 * 60_000 + 1)).json!.events as Shown[]).filter((line) => line.kind === "unlocked" && !line.here);
  assert.equal(fromThere.length, OPENED_SHOWN);
  assert.deepEqual([fromThere[0]!.label, fromThere[0]!.at, fromThere[1]!.label], ["Safari on iPhone", T0 + DAY + 20, "Chrome on Windows"]);
  // and the app takes all of it
  const read = await listing(another.tab({ now: T0 + DAY + 11 * 60_000 + 2 }));
  assert.ok(read.ok);
  assert.deepEqual(openedBy(read.lines, read.devices).map((one) => [one.label, one.times.length]), [
    ["Safari on iPhone", 1],
    ["Chrome on Windows", OPENED_SHOWN - 1],
  ]);
});

test("a session that opens the vault over and over is one line, at its latest opening: however often it shows the passphrase, it pushes no other session's opening out of sight (the second-model review of finding 4)", async () => {
  const db = sqlite();
  const { ways } = await withVault(db);
  const proof = { id: ways[0]!.wrapper.id, proof: ways[0]!.proof };
  // another device opens the vault once
  const other = await device(db, T0 + HOUR, "Chrome on Windows");
  assert.equal((await other.ask("vault/unlock", T0 + HOUR + 1, proof)).status, 200);
  // a session that says it is the owner's phone shows the passphrase three hundred times in a minute, locking between
  // some of them: as many as one address may send
  const flood = await device(db, T0 + HOUR + 2, "Safari on iPhone");
  for (let i = 0; i < 300; i++) {
    if (i % 3 === 0) assert.equal((await flood.ask("vault/lock", T0 + HOUR + 3 + 2 * i)).status, 200);
    assert.equal((await flood.ask("vault/unlock", T0 + HOUR + 4 + 2 * i, proof)).status, 200);
  }
  const last = T0 + HOUR + 4 + 2 * 299;
  assert.deepEqual(
    rows(db, `SELECT session, at FROM events WHERE kind = 'unlocked' ORDER BY n`).map((row) => [row.session === other.session ? "other" : row.session === flood.session ? "flood" : row.session, row.at]),
    [
      ["other", T0 + HOUR + 1],
      ["flood", last],
    ],
  );
  // a third device is shown both, each by its name
  const looking = await device(db, last + 1, "Firefox on Linux");
  const read = await listing(looking.tab({ now: last + 2 }));
  assert.ok(read.ok);
  assert.deepEqual(openedBy(read.lines, read.devices), [
    { label: "Safari on iPhone", times: [last] },
    { label: "Chrome on Windows", times: [T0 + HOUR + 1] },
  ]);
  // and so is the flooding session itself, of the other one
  const fromFlood = ((await flood.ask("events", last + 3)).json!.events as Shown[]).filter((line) => line.kind === "unlocked" && !line.here);
  assert.deepEqual(fromFlood.map((line) => [line.session, line.label]), [[other.session, "Chrome on Windows"]]);
});
