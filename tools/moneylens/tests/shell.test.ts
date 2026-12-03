/**
 * The server's shell as plain functions (src/server/gate.ts, registry.ts, account.ts), on Node's
 * SQLite shaped like a Durable Object's storage (tests/sqlremote.ts). The same functions run on
 * Cloudflare's own runtime in tests/platform/server.test.ts.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { ACTIONS, act, isSetUp, proofsIn, sessionFor, SIGN_INS_PER_HOUR, signEveryoneOut, signIn, type Answer } from "../src/server/account";
import { chunkTables, lastDay, pushChunks, startVault, type Db } from "../src/server/chunks";
import { admits, configOf, gateOf, listed, QUOTA_BOUNDS, type Config, type Settings } from "../src/server/gate";
import { countAccounts, forgetAccount, noteAccount, registryTables, setStamp, stampOf } from "../src/server/registry";
import { labelOf } from "../src/server/request";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush, unpackPulled, unpackPushed } from "../src/server/wire";
import { LIMITS } from "../src/vault/sync";
import { sqlite } from "./sqlremote";

const ORIGIN = "https://money.changle.test";
const [A, B] = ["uaaaaaa1", "ubbbbbb2"];
const T0 = Date.UTC(2026, 10, 25, 20, 0, 0);
const MINUTE = 60_000;
/** Open to the owner unless said otherwise, with both of these tests' accounts written down: which of them is the owner's is the accounts service's word at sign-in. */
const config = (settings: Settings = {}): Config => configOf({ CONSENT: "off", ORIGIN, GATE: "owner", ALLOWED_ACCOUNTS: `${A},${B}`, ...settings })!;
const tables = (db: Db & { raw: { prepare(sql: string): { all(): unknown[] } } }): number => db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().length;
const json = (text: string): Uint8Array => new TextEncoder().encode(text);
const blob = (fill: number, length = 64): Uint8Array => new Uint8Array(length).fill(fill);

/** Signs a device in, as the Worker does once a code has been traded. */
async function enter(db: Db, account: string, now: number, cfg: Config, owner = true): Promise<{ token: string; hash: string; session: string; said: string }> {
  const token = newToken();
  const hash = (await hashOf(token))!;
  const session = newId();
  return { token, hash, session, said: signIn(db, { account, session, hash, label: "Chrome on Windows", owner }, now, cfg.gate) };
}
const ask = (db: Db, account: string, hash: string, action: string, now: number, cfg: Config, body: Uint8Array = new Uint8Array(0)): Answer => act(db, { account, hash, action, body }, now, cfg);
/** The same, for a request that carries proofs: they are hashed first, as the object does it (worker.ts), and a body whose proofs are no proofs goes no further. */
async function asking(db: Db, account: string, hash: string, action: string, now: number, cfg: Config, body: Uint8Array): Promise<Answer> {
  const proofs = await proofsIn(action, body);
  return proofs ? act(db, { account, hash, action, body, proofs }, now, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
}
/** A vault's two ways in as a device hands them over. Nothing in them opens anything: the server does not look inside. */
function waysFor(vault: string): { ways: { wrapper: { id: string; kind: string }; params: object; proof: string }[]; passphrase: { id: string; proof: string }; recovery: { id: string; proof: string } } {
  const one = (kind: "passphrase" | "recovery") => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });
  const [passphrase, recovery] = [one("passphrase"), one("recovery")];
  return { ways: [passphrase, recovery], passphrase: { id: passphrase.wrapper.id, proof: passphrase.proof }, recovery: { id: recovery.wrapper.id, proof: recovery.proof } };
}
/** Unlocks a session with a way in's proof, as a second device does. */
const unlocking = (db: Db, account: string, hash: string, now: number, cfg: Config, way: { id: string; proof: string }): Promise<Answer> => asking(db, account, hash, "vault/unlock", now, cfg, json(JSON.stringify(way)));
const why = (answer: Answer): [number, unknown] => [answer.status, answer.json?.why];

test("the gate: closed unless it is set open, and to whom", () => {
  assert.deepEqual(gateOf({}), { mode: "closed" });
  for (const GATE of ["closed", "open", "Owner", "OWNER", "", " owner", 1, true, null, ["owner"]]) assert.deepEqual(gateOf({ GATE }), { mode: "closed" });
  assert.deepEqual(gateOf({ GATE: "owner", ALLOWED_ACCOUNTS: A }), { mode: "owner", accounts: new Set([A]) });
  // (open to the owner with no id written down: nobody is on the list, so nobody is let in and no id reaches an object)
  assert.deepEqual(gateOf({ GATE: "owner" }), { mode: "owner", accounts: new Set() });
  // a list: ids apart by commas, spaces or lines; what is not an account's id is left out; no list is an empty list
  assert.deepEqual(gateOf({ GATE: "list", ALLOWED_ACCOUNTS: ` ${A},${B}\n  ucccccc3 ,, not-an-id, U1234567, u12 ` }), { mode: "list", accounts: new Set([A, B, "ucccccc3"]) });
  assert.deepEqual(gateOf({ GATE: "list" }), { mode: "list", accounts: new Set() });
  assert.deepEqual(gateOf({ GATE: "list", ALLOWED_ACCOUNTS: 7 }), { mode: "list", accounts: new Set() });
  const many = gateOf({ GATE: "list", ALLOWED_ACCOUNTS: Array.from({ length: 300 }, (_, i) => `u${String(i).padStart(6, "0")}`).join(",") });
  assert.ok(many.mode === "list" && many.accounts.size === 200);

  // who is let in
  assert.equal(admits({ mode: "closed" }, A, true), false);
  // the owner: on the list, and the accounts service says so. Neither alone is enough.
  const owner = gateOf({ GATE: "owner", ALLOWED_ACCOUNTS: A });
  assert.deepEqual([admits(owner, A, true), admits(owner, A, false), admits(owner, B, true), admits(owner, B, false)], [true, false, false, false]);
  assert.deepEqual([admits(gateOf({ GATE: "owner" }), A, true), admits(gateOf({ GATE: "owner", ALLOWED_ACCOUNTS: "" }), A, true)], [false, false]);
  // what the Worker asks before a request reaches an object: is the id on the list at all
  assert.deepEqual([listed(owner, A), listed(owner, B), listed({ mode: "closed" }, A), listed(gateOf({ GATE: "list", ALLOWED_ACCOUNTS: B }), B), listed(gateOf({ GATE: "list" }), A)], [true, false, false, true, false]);
  const list = gateOf({ GATE: "list", ALLOWED_ACCOUNTS: A });
  // (with a list, the list is all that counts: the owner is on it or is not let in)
  assert.deepEqual([admits(list, A, false), admits(list, A, true), admits(list, B, true), admits(list, B, false)], [true, true, false, false]);
});

test("the settings: an origin or nothing, and quotas within bounds", () => {
  for (const bad of [undefined, "", "http://money.changle.test", "https://money.changle.test/", "https://money.changle.test/app", "https://MONEY.changle.test", "money.changle.test", "https://a b", 5]) assert.equal(configOf({ ORIGIN: bad, GATE: "owner" }), null);
  const plain = configOf({ ORIGIN })!;
  assert.deepEqual(plain, { origin: ORIGIN, home: "https://changle.ca", gate: { mode: "closed" }, limits: LIMITS, actsPerDay: 200, consent: true, closing: null });
  // (agreeing first is asked for unless the setting says "off" in those words: left out or mistyped, it asks)
  for (const [said, asked] of [["off", false], ["required", true], ["Off", true], ["of", true], [false, true], ["", true], [undefined, true]] as const) assert.equal(configOf({ ORIGIN, CONSENT: said })!.consent, asked);
  assert.equal(configOf({ ORIGIN: "https://127.0.0.1:8795" })!.origin, "https://127.0.0.1:8795");
  assert.equal(configOf({ ORIGIN, MAIN_SITE: "https://main.changle.test" })!.home, "https://main.changle.test");
  assert.equal(configOf({ ORIGIN, MAIN_SITE: "http://main.changle.test" })!.home, "https://changle.ca");
  // quotas: text or a number, a whole number within the bounds, or else the default
  const quota = (bytes: unknown, writes: unknown): number[] => {
    const { limits } = configOf({ ORIGIN, QUOTA_VAULT_BYTES: bytes, QUOTA_WRITES_PER_DAY: writes })!;
    return [limits.vaultBytes, limits.writesPerDay];
  };
  assert.deepEqual(quota("20971520", "500"), [20971520, 500]);
  assert.deepEqual(quota(20971520, 500), [20971520, 500]);
  assert.deepEqual(quota(QUOTA_BOUNDS.vaultBytes[0], QUOTA_BOUNDS.writesPerDay[0]), [1024 * 1024, 10]);
  assert.deepEqual(quota(QUOTA_BOUNDS.vaultBytes[1], QUOTA_BOUNDS.writesPerDay[1]), [100 * 1024 * 1024, 5000]);
  for (const [bytes, writes] of [[QUOTA_BOUNDS.vaultBytes[0] - 1, 9], [QUOTA_BOUNDS.vaultBytes[1] + 1, 5001], ["1e7", "3e2"], ["-5", "-5"], ["12.5", "12.5"], [" 20971520", "500 "], ["", ""], [null, undefined], [NaN, Infinity], ["0x100000", "１２３"]]) assert.deepEqual(quota(bytes, writes), [LIMITS.vaultBytes, LIMITS.writesPerDay], `${String(bytes)} ${String(writes)}`);
  // every other limit is the code's own
  assert.deepEqual({ ...configOf({ ORIGIN, QUOTA_VAULT_BYTES: "20971520" })!.limits, vaultBytes: 0 }, { ...LIMITS, vaultBytes: 0 });
});

test("a device's label is made of known words only", () => {
  const label = (ua: unknown): string => labelOf(ua);
  assert.equal(label("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36"), "Chrome on Windows");
  assert.equal(label("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0"), "Edge on Windows");
  assert.equal(label("Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1"), "Safari on iPhone");
  assert.equal(label("Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0 Mobile/15E148 Safari/604.1"), "Chrome on iPhone");
  assert.equal(label("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Safari/605.1.15"), "Safari on Mac");
  assert.equal(label("Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0"), "Firefox on Linux");
  assert.equal(label("Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36"), "Chrome on Android");
  assert.equal(label("curl/8.5.0"), "Browser");
  assert.equal(label("Chrome/1"), "Chrome");
  assert.equal(label("(Windows)"), "Windows");
  // nothing of the request's own text goes into a label, whatever it says
  for (const odd of [undefined, null, 7, "", "<script>alert(1)</script>", "A SAMPLE's phone ", "x".repeat(5000)]) assert.equal(label(odd), "Browser");
  assert.equal(label(`<b>${"y".repeat(600)} Chrome/1 Windows`), "Browser");
});

test("the registry notes each account once", () => {
  const db = sqlite();
  registryTables(db);
  assert.equal(countAccounts(db), 0);
  assert.deepEqual([noteAccount(db, A, T0), noteAccount(db, B, T0 + 5), noteAccount(db, A, T0 + 9)], [true, true, true]);
  assert.equal(countAccounts(db), 2);
  // the day an account first signed in stays that day
  assert.deepEqual(db.raw.prepare(`SELECT id, first FROM accounts ORDER BY id`).all().map((row) => ({ ...(row as object) })), [{ id: A, first: T0 }, { id: B, first: T0 + 5 }]);
  for (const odd of ["", "A", "u12", "not an id", 5, null, undefined, `${A}'--`]) assert.equal(noteAccount(db, odd, T0), false);
  for (const when of [-1, 1.5, NaN, Infinity]) assert.equal(noteAccount(db, "uddddddd4", when), false);
  assert.equal(countAccounts(db), 2);
  forgetAccount(db, A);
  forgetAccount(db, "uzzzzzz9");
  forgetAccount(db, 7);
  assert.equal(countAccounts(db), 1);
});

test("signing in: the gate is asked, and whoever is not let in leaves nothing behind", async () => {
  // closed: nobody, the owner included
  const shut = sqlite();
  assert.equal((await enter(shut, A, T0, config({ GATE: "closed" }))).said, "not-admitted");
  assert.deepEqual([isSetUp(shut), tables(shut)], [false, 0]);
  // open to the owner: the account the accounts service calls the owner's, and no other
  const db = sqlite();
  assert.equal((await enter(db, B, T0, config(), false)).said, "not-admitted");
  assert.equal(tables(db), 0);
  // and only when its id is the one written down: the owner's word alone does not open a database
  for (const written of [B, "", undefined]) assert.equal((await enter(db, A, T0, config({ ALLOWED_ACCOUNTS: written }))).said, "not-admitted", String(written));
  assert.equal(tables(db), 0);
  const first = await enter(db, A, T0, config());
  assert.equal(first.said, "ok");
  assert.ok(isSetUp(db));
  // a database is one account's: another account's sign-in is refused there, whoever it is
  assert.equal((await enter(db, B, T0, config())).said, "refused");
  assert.equal((await enter(db, B, T0, config({ GATE: "list", ALLOWED_ACCOUNTS: B }), false)).said, "refused");
  // open to a list: the accounts on it
  const listed = config({ GATE: "list", ALLOWED_ACCOUNTS: B });
  const other = sqlite();
  assert.equal((await enter(other, A, T0, listed)).said, "not-admitted");
  assert.equal(tables(other), 0);
  assert.equal((await enter(other, B, T0, listed, false)).said, "ok");
  // what is handed over has to be an account, a session id, a hash and a label
  const blank = sqlite();
  const hash = (await hashOf(newToken()))!;
  for (const made of [
    { account: "not an id", session: newId(), hash, label: "x", owner: true },
    { account: A, session: "short", hash, label: "x", owner: true },
    { account: A, session: newId(), hash: "nope", label: "x", owner: true },
    { account: A, session: newId(), hash, label: "x\ny", owner: true },
    { account: A, session: newId(), hash, label: "x", owner: "yes" as unknown as boolean },
  ])
    assert.equal(signIn(blank, made, T0, config().gate), "refused");
  for (const when of [-1, 1.5, NaN]) assert.equal(signIn(blank, { account: A, session: newId(), hash, label: "x", owner: true }, when, config().gate), "refused");
  // (an account that was let in and then handed a bad session has nothing here: no session, and no tables either)
  assert.deepEqual([isSetUp(blank), tables(blank)], [false, 0]);
  assert.equal(why(ask(blank, A, hash, "sessions", T0, config()))[0], 401);
});

/** Everything a database holds, as text: its tables, and every row of each. */
function everything(db: Db & { raw: { prepare(sql: string): { all(): unknown[] } } }): string {
  const names = (db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all() as { name: string }[]).map((row) => row.name);
  return JSON.stringify(names.map((name) => [name, db.raw.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all()]));
}

/** The same database, whose nth statement that writes fails. `fired` says whether it got that far. */
function failingAt(db: Db, n: number): { db: Db; fired: () => boolean } {
  let writes = 0;
  let fired = false;
  return {
    fired: () => fired,
    db: {
      atomically: (work) => db.atomically(work),
      sql: {
        exec: (query, ...args) => {
          if (/^\s*(INSERT|UPDATE|DELETE|CREATE)\b/i.test(query) && ++writes === n) {
            fired = true;
            throw new Error("injected");
          }
          return db.sql.exec(query, ...args);
        },
      },
    },
  };
}

test("signing in is all of it or none of it: whichever write fails, the database is as it was (the review of #814, finding 2)", async () => {
  const cfg = config();
  for (const devices of [0, 1, 8]) {
    let n = 1;
    for (; ; n++) {
      const db = sqlite();
      for (let i = 0; i < devices; i++) assert.equal((await enter(db, A, T0 + i, cfg)).said, "ok");
      const before = everything(db);
      const broken = failingAt(db, n);
      const made = { account: A, session: newId(), hash: (await hashOf(newToken()))!, label: "Chrome on Windows", owner: true };
      if (n > 40) assert.fail("a sign-in does not write this much");
      let said: string | undefined;
      try {
        said = signIn(broken.db, made, T0 + 100, cfg.gate);
      } catch (error) {
        assert.equal((error as Error).message, "injected");
      }
      if (!broken.fired()) {
        // (past its last write: it went through)
        assert.equal(said, "ok");
        break;
      }
      assert.equal(said, undefined, `write ${n} failed and the sign-in said ${said}`);
      // no table that was not there, no session nobody was given, and every device that was signed in still is
      assert.equal(everything(db), before, `${devices} devices, write ${n}`);
    }
    // the first sign-in makes the tables and the account's row; the ninth pushes the oldest out; all of them write the session, the owner's mark and the event
    assert.ok(n > (devices === 0 ? 8 : devices === 8 ? 5 : 4), `${devices} devices: ${n - 1} writes`);
  }
});

test("a sign-in that is refused writes nothing, the ninth device's included", async () => {
  const cfg = config();
  const db = sqlite();
  const eight: { hash: string; session: string }[] = [];
  for (let i = 0; i < 8; i++) eight.push(await enter(db, A, T0 + i, cfg));
  const before = everything(db);
  const hash = (await hashOf(newToken()))!;
  for (const made of [
    // a session id already in use, a token already in use, and what is not a session at all
    { account: A, session: eight[3]!.session, hash, label: "x", owner: true },
    { account: A, session: newId(), hash: eight[5]!.hash, label: "x", owner: true },
    { account: A, session: newId(), hash, label: "x\ny", owner: true },
    { account: A, session: "short", hash, label: "x", owner: true },
  ]) {
    assert.equal(signIn(db, made, T0 + 50, cfg.gate), "refused");
    assert.equal(everything(db), before);
  }
  // (the same holds for the answers that were already given before anything is written)
  assert.equal(signIn(db, { account: B, session: newId(), hash, label: "x", owner: true }, T0 + 50, cfg.gate), "refused");
  assert.equal(signIn(db, { account: A, session: newId(), hash, label: "x", owner: false }, T0 + 50, cfg.gate), "not-admitted");
  assert.equal(everything(db), before);
  // and a ninth that goes through pushes out the one that has been quiet longest, and only that one
  assert.equal(signIn(db, { account: A, session: newId(), hash, label: "x", owner: true }, T0 + 50, cfg.gate), "ok");
  for (const [i, device] of eight.entries()) assert.equal(why(ask(db, A, device.hash, "sessions", T0 + 51, cfg))[0], i === 0 ? 401 : 200);
});

test("the registry's stamp: empty at first, and each new one takes the place of the last", () => {
  const db = sqlite();
  registryTables(db);
  assert.equal(stampOf(db), "");
  const [first, second] = [newId(), newId()];
  setStamp(db, first);
  assert.equal(stampOf(db), first);
  setStamp(db, second);
  assert.equal(stampOf(db), second);
  assert.equal(db.raw.prepare(`SELECT COUNT(*) AS n FROM fence`).all().length, 1);
  assert.equal((db.raw.prepare(`SELECT COUNT(*) AS n FROM fence`).all()[0] as { n: number }).n, 1);
  // what is not an id is no stamp, and says so: a notice whose stamp was not set must not go on
  for (const odd of ["", "short", 5, null, undefined, `${first}x`, first.slice(0, -1), { toString: () => first }]) assert.throws(() => setStamp(db, odd), /stamp/);
  assert.equal(stampOf(db), second);
  // the tables can be asked for again without losing it, and it is about no account
  registryTables(db);
  assert.equal(stampOf(db), second);
  assert.equal(countAccounts(db), 0);
  // a stamp that was stored as something else reads as none
  db.raw.prepare(`UPDATE fence SET stamp = 5`).all();
  assert.equal(typeof stampOf(db), "string");
});

test("signing in: a dozen an hour for one account, and the owner's mark is the latest sign-in's", async () => {
  const db = sqlite();
  const cfg = config();
  for (let i = 0; i < SIGN_INS_PER_HOUR; i++) assert.equal((await enter(db, A, T0 + i * MINUTE, cfg)).said, "ok");
  assert.equal((await enter(db, A, T0 + 30 * MINUTE, cfg)).said, "too-many");
  assert.equal((await enter(db, A, T0 + 60 * MINUTE - 1, cfg)).said, "too-many");
  // an hour after the first of them, there is room for one again
  const later = await enter(db, A, T0 + 60 * MINUTE, cfg);
  assert.equal(later.said, "ok");
  assert.equal((await enter(db, A, T0 + 60 * MINUTE + 1, cfg)).said, "too-many");
  // a clock set back does not make room
  assert.equal((await enter(db, A, T0 - 24 * 60 * MINUTE, cfg)).said, "too-many");
  // being refused for that ends no session and writes nothing
  assert.equal(why(ask(db, A, later.hash, "sessions", T0 + 61 * MINUTE, cfg))[0], 200);

  // The owner's mark: an account let in from the list, later found to be the owner's, and then not.
  const listed = config({ GATE: "list", ALLOWED_ACCOUNTS: B });
  const mine = sqlite();
  const asMember = await enter(mine, B, T0, listed, false);
  assert.equal(asMember.said, "ok");
  // with the gate turned to the owner alone, a session opened by someone the accounts service did not call the owner gets nothing
  assert.deepEqual(why(ask(mine, B, asMember.hash, "sessions", T0 + 1, config())), [403, "not-admitted"]);
  const asOwner = await enter(mine, B, T0 + 2, config(), true);
  assert.equal(why(ask(mine, B, asOwner.hash, "sessions", T0 + 3, config()))[0], 200);
  assert.equal(why(ask(mine, B, asMember.hash, "sessions", T0 + 3, config()))[0], 200);
  await enter(mine, B, T0 + 4, listed, false);
  assert.deepEqual(why(ask(mine, B, asOwner.hash, "sessions", T0 + 5, config())), [403, "not-admitted"]);
});

test("a request gets what its own session allows, in its own database, and nothing else (T-1, T-3, T-23)", async () => {
  const cfg = config({ GATE: "list", ALLOWED_ACCOUNTS: `${A},${B}` });
  const [dbA, dbB] = [sqlite(), sqlite()];
  const a = await enter(dbA, A, T0, cfg, false);
  const b = await enter(dbB, B, T0, cfg, false);
  const now = T0 + MINUTE;
  for (const action of ACTIONS) {
    // nobody ever signed in here: nothing, and no table is made
    const empty = sqlite();
    assert.deepEqual(why(ask(empty, A, a.hash, action, now, cfg)), [401, "signed-out"], action);
    assert.equal(tables(empty), 0);
    // another person's token in this database; this person's token in another's; a token that is none; the right token under another's name
    assert.deepEqual(why(ask(dbA, A, b.hash, action, now, cfg)), [401, "signed-out"], action);
    assert.deepEqual(why(ask(dbB, B, a.hash, action, now, cfg)), [401, "signed-out"], action);
    assert.deepEqual(why(ask(dbA, A, "x", action, now, cfg)), [401, "signed-out"], action);
    assert.deepEqual(why(ask(dbA, B, a.hash, action, now, cfg)), [401, "signed-out"], action);
    // the gate shut, or open to others
    assert.deepEqual(why(ask(dbA, A, a.hash, action, now, config({ GATE: "closed" }))), [403, "closed"], action);
    assert.deepEqual(why(ask(dbA, A, a.hash, action, now, config({ GATE: "list", ALLOWED_ACCOUNTS: B }))), [403, "not-admitted"], action);
    assert.deepEqual(why(ask(dbA, A, a.hash, action, now, config())), [403, "not-admitted"], action);
    // a time that is no time
    assert.deepEqual(why(ask(dbA, A, a.hash, action, NaN, cfg)), [500, "unavailable"], action);
  }
  // every refusal for want of a session says to clear the cookie
  assert.equal(ask(dbA, A, b.hash, "sessions", now, cfg).signedOut, true);
  assert.equal(ask(dbA, A, a.hash, "sessions", now, config()).signedOut, true);
  // what is not one of the things to ask for
  for (const action of ["", "session", "sync", "sync/pull/", "admin", "../sessions", "SESSIONS"]) assert.deepEqual(why(ask(dbA, A, a.hash, action, now, cfg)), [404, "no-such-thing"], action);
  // a session that ran out: thirty minutes unused
  assert.deepEqual(why(ask(dbA, A, a.hash, "sessions", T0 + 31 * MINUTE, cfg)), [401, "signed-out"]);
  assert.deepEqual(why(ask(dbA, A, a.hash, "sessions", now, cfg)), [401, "signed-out"]);
  // the check before a body is read answers as `act` does, and for a good session gives the session
  const fresh = await enter(dbA, A, now, cfg, false);
  const found = sessionFor(dbA, { account: A, hash: fresh.hash }, now, cfg.gate);
  assert.ok(!("status" in found) && found.id === fresh.session);
  assert.deepEqual(why(sessionFor(dbA, { account: A, hash: b.hash }, now, cfg.gate) as Answer), [401, "signed-out"]);
});

test("sessions: the list, signing out here, there and everywhere else", async () => {
  const cfg = config();
  const db = sqlite();
  const one = await enter(db, A, T0, cfg);
  const two = await enter(db, A, T0 + 1000, cfg);
  const three = await enter(db, A, T0 + 2000, cfg);
  const now = T0 + 5000;
  const listed = ask(db, A, two.hash, "sessions", now, cfg);
  assert.deepEqual(listed.json, {
    ok: true,
    sessions: [
      { id: three.session, made: T0 + 2000, seen: T0 + 2000, label: "Chrome on Windows", here: false, unlocked: false, opened: false, before: false },
      { id: two.session, made: T0 + 1000, seen: T0 + 1000, label: "Chrome on Windows", here: true, unlocked: false, opened: false, before: false },
      { id: one.session, made: T0, seen: T0, label: "Chrome on Windows", here: false, unlocked: false, opened: false, before: false },
    ],
  });
  // one device signs another out
  assert.deepEqual(ask(db, A, two.hash, "sessions/end", now, cfg, json(JSON.stringify({ id: one.session }))), { status: 200, json: { ok: true, ended: 1 } });
  assert.deepEqual(why(ask(db, A, one.hash, "sessions", now, cfg)), [401, "signed-out"]);
  // a session that is not there, an id that is none, no body, a body that is not JSON
  for (const body of [JSON.stringify({ id: one.session }), JSON.stringify({ id: newId() }), JSON.stringify({ id: 5 }), JSON.stringify({}), "", "{", "[]", JSON.stringify({ others: "yes" }), `{"id":"${"x".repeat(5000)}"}`, `{"others":true,"pad":"${"x".repeat(5000)}"}`]) assert.deepEqual(why(ask(db, A, two.hash, "sessions/end", now, cfg, json(body))), [404, "no-session"], body);
  // everywhere else: this one stays
  assert.deepEqual(ask(db, A, two.hash, "sessions/end", now, cfg, json(`{"others":true}`)), { status: 200, json: { ok: true, ended: 1 } });
  assert.deepEqual(ask(db, A, two.hash, "sessions/end", now, cfg, json(`{"others":true}`)), { status: 200, json: { ok: true, ended: 0 } });
  assert.deepEqual(why(ask(db, A, three.hash, "sessions", now, cfg)), [401, "signed-out"]);
  // signing itself out by its id clears its cookie, as signing out does
  const four = await enter(db, A, now, cfg);
  assert.deepEqual(ask(db, A, four.hash, "sessions/end", now, cfg, json(JSON.stringify({ id: four.session }))), { status: 200, json: { ok: true, ended: 1 }, signedOut: true });
  assert.deepEqual(ask(db, A, two.hash, "session/end", now, cfg), { status: 200, json: { ok: true }, signedOut: true });
  assert.deepEqual(why(ask(db, A, two.hash, "sessions", now, cfg)), [401, "signed-out"]);

  // what happened, newest first, with nothing but the kind, the time, the session that did it, whether that is this
  // one, and the label of its device (kept with the line since the review of the erasing, finding 4)
  const last = await enter(db, A, now + 1, cfg);
  const label = "Chrome on Windows";
  assert.deepEqual(ask(db, A, last.hash, "events", now + 2, cfg).json, {
    ok: true,
    events: [
      { at: now + 1, kind: "sign-in", here: true, session: last.session, label },
      { at: now, kind: "sign-out", here: false, session: two.session, label },
      { at: now, kind: "session-ended", here: false, session: four.session, label },
      { at: now, kind: "sign-in", here: false, session: four.session, label },
      { at: now, kind: "sessions-ended", here: false, session: two.session, label },
      { at: now, kind: "session-ended", here: false, session: two.session, label },
      { at: T0 + 2000, kind: "sign-in", here: false, session: three.session, label },
      { at: T0 + 1000, kind: "sign-in", here: false, session: two.session, label },
      { at: T0, kind: "sign-in", here: false, session: one.session, label },
    ],
    wrong: 0,
  });
  // the email address changed: everyone signs in again, and it is noted once
  signEveryoneOut(db, now + 3);
  signEveryoneOut(db, now + 4);
  assert.deepEqual(why(ask(db, A, last.hash, "sessions", now + 5, cfg)), [401, "signed-out"]);
  const again = await enter(db, A, now + 6, cfg);
  // (a line that is about no session says so)
  assert.deepEqual((ask(db, A, again.hash, "events", now + 7, cfg).json!.events as { kind: string; session: string | null }[]).slice(0, 3).map((e) => [e.kind, e.session]), [["sign-in", again.session], ["email-changed", null], ["sign-in", last.session]]);
  // where nobody ever signed in, there is nothing to do and nothing is made
  const empty = sqlite();
  signEveryoneOut(empty, now);
  assert.equal(tables(empty), 0);
});

test("the events log keeps twelve months and five hundred lines of each kind: a line pushes out only lines of its own kind", async () => {
  const cfg = config();
  const db = sqlite();
  const DAY = 24 * 60 * MINUTE;
  await enter(db, A, T0, cfg);
  const fill = (from: number, lines: number, kind = "sign-out"): void => {
    const insert = db.raw.prepare(`INSERT INTO events (at, kind, session) VALUES (?, ?, NULL)`);
    for (let i = 1; i <= lines; i++) insert.run(from + i, kind);
  };
  const count = (where = "1"): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM events WHERE ${where}`).all()[0] as { n: number }).n);
  const oldest = (where: string): number => Number((db.raw.prepare(`SELECT MIN(at) AS at FROM events WHERE ${where}`).all()[0] as { at: number }).at);
  // seven hundred sign-outs and thirty wrong proofs: a sign-in is a line of another kind, and lets go of none of them
  fill(T0, 700);
  fill(T0 + 1000, 30, "unlock-failed");
  const one = await enter(db, A, T0 + DAY, cfg);
  assert.deepEqual([count("kind = 'sign-out'"), count("kind = 'unlock-failed'"), count("kind = 'sign-in'")], [700, 30, 2]);
  // a sign-out is of that kind: the newest five hundred of it are kept, its own among them, and the thirty wrong proofs
  // stay (the review of the door, finding 2)
  assert.equal(ask(db, A, one.hash, "session/end", T0 + DAY + 1, cfg).status, 200);
  assert.deepEqual([count("kind = 'sign-out'"), oldest("kind = 'sign-out'"), count("kind = 'unlock-failed'")], [500, T0 + 202, 30]);
  // seven hundred sign-ins, and a line of a kind this code does not know: the next sign-in keeps five hundred sign-ins
  // and lets go of nothing else; the unknown kind keeps its twelve months
  fill(T0 + DAY + 10, 700, "sign-in");
  fill(T0 + DAY + 1000, 600, "from-a-later-version");
  // (two hours later: seven hundred sign-ins within the hour would be too many for this one to be let in)
  await enter(db, A, T0 + DAY + 120 * MINUTE, cfg);
  assert.deepEqual(
    [count("kind = 'sign-in'"), oldest("kind = 'sign-in'"), count("kind = 'sign-out'"), count("kind = 'unlock-failed'"), count("kind = 'from-a-later-version'")],
    [500, T0 + DAY + 212, 500, 30, 600],
  );
  // and one more than twelve months later keeps nothing older than that, of any kind
  const later = await enter(db, A, T0 + 368 * DAY, cfg);
  assert.equal(count(), 1);
  // what is shown is the newest fifty
  fill(T0 + 368 * DAY, 80);
  const shown = ask(db, A, later.hash, "events", T0 + 368 * DAY + 1, cfg).json!.events as { at: number }[];
  assert.deepEqual([shown.length, shown[0]!.at, shown[49]!.at], [50, T0 + 368 * DAY + 80, T0 + 368 * DAY + 31]);
});

test("the newest wrong proofs are shown whatever came after them, once each, with how many there were in the last day (the review of the door, finding 2)", async () => {
  const cfg = config();
  const db = sqlite();
  const DAY = 24 * 60 * MINUTE;
  const first = await enter(db, A, T0, cfg);
  const fill = (from: number, lines: number, kind = "sign-out"): void => {
    const insert = db.raw.prepare(`INSERT INTO events (at, kind, session) VALUES (?, ?, NULL)`);
    for (let i = 1; i <= lines; i++) insert.run(from + i, kind);
  };
  type Shown = { events: { at: number; kind: string }[]; wrong: number };
  const events = (hash: string, now: number): Shown => ask(db, A, hash, "events", now, cfg).json as Shown;
  // nothing wrong yet
  assert.deepEqual([events(first.hash, T0 + 1).events.length, events(first.hash, T0 + 1).wrong], [1, 0]);
  // forty wrong proofs, then two hundred other lines: the newest fifty lines are all other lines, and after them come
  // the thirty newest wrong proofs, newest first. The ten oldest wrong ones are not shown; all forty are counted.
  fill(T0 + 1000, 40, "unlock-failed");
  fill(T0 + 2000, 200);
  const hidden = events(first.hash, T0 + 3000);
  assert.equal(hidden.events.length, 80);
  assert.deepEqual([...new Set(hidden.events.slice(0, 50).map((e) => e.kind))], ["sign-out"]);
  assert.deepEqual([hidden.events[0]!.at, hidden.events[49]!.at], [T0 + 2200, T0 + 2151]);
  assert.deepEqual([...new Set(hidden.events.slice(50).map((e) => e.kind))], ["unlock-failed"]);
  assert.deepEqual(hidden.events.slice(50).map((e) => e.at), Array.from({ length: 30 }, (_, i) => T0 + 1040 - i));
  assert.equal(hidden.wrong, 40);
  // five more wrong proofs now: they are among the newest fifty, and no line is shown twice
  fill(T0 + 4000, 5, "unlock-failed");
  const mixed = events(first.hash, T0 + 5000);
  assert.equal(mixed.events.length, 75);
  assert.deepEqual(mixed.events.slice(0, 5).map((e) => [e.kind, e.at]), [5, 4, 3, 2, 1].map((i) => ["unlock-failed", T0 + 4000 + i]));
  assert.equal(new Set(mixed.events.map((e) => `${e.kind} ${e.at}`)).size, 75);
  assert.deepEqual(mixed.events.map((e) => e.at), [...mixed.events.map((e) => e.at)].sort((a, b) => b - a));
  assert.equal(mixed.events.filter((e) => e.kind === "unlock-failed").length, 30);
  assert.equal(mixed.wrong, 45);
  // the count is of the last day, to the millisecond: a wrong proof a day old to the moment is not in it, one a moment newer is
  const next = await enter(db, A, T0 + DAY + 1000, cfg);
  assert.equal(events(next.hash, T0 + DAY + 1001).wrong, 44);
  assert.equal(events(next.hash, T0 + DAY + 1002).wrong, 43);
  assert.equal(events(next.hash, T0 + DAY + 4005).wrong, 0);
  // and they are still shown when nothing wrong happened that day
  assert.equal(events(next.hash, T0 + DAY + 4005).events.filter((e) => e.kind === "unlock-failed").length, 30);
});

test("the vault and its chunks: started once, and synced through the frames", async () => {
  const cfg = config({ QUOTA_WRITES_PER_DAY: "10" });
  const db = sqlite();
  const me = await enter(db, A, T0, cfg);
  const now = T0 + 1000;
  const [vault, other] = [newId(), newId()];
  assert.deepEqual(ask(db, A, me.hash, "vault", now, cfg).json, { ok: true, vault: null, unlocked: false, ways: [], erasing: null, limits: { vaultBytes: LIMITS.vaultBytes, writesPerDay: 10 }, consent: [], closing: null });
  const made = waysFor(vault);
  const start = (id: unknown, ways: unknown = made.ways): Promise<Answer> => asking(db, A, me.hash, "vault/start", now, cfg, json(JSON.stringify({ vault: id, ways })));
  for (const body of ["", "{}", "[]", `{"vault":5}`, `{"vault":"short"}`, JSON.stringify({ vault })]) assert.deepEqual(why(await asking(db, A, me.hash, "vault/start", now, cfg, json(body))), [400, "bad-request"], body);
  assert.deepEqual(await start(vault), { status: 200, json: { ok: true, vault } });
  // the same vault again is the same answer; another is not taken (replacing a vault is a reset, and not done here)
  assert.deepEqual(await start(vault), { status: 200, json: { ok: true, vault } });
  assert.deepEqual(why(await start(other, waysFor(other).ways)), [409, "another-vault"]);
  assert.deepEqual(why(ask(db, A, me.hash, "vault/start", now, cfg, json("{}"))), [400, "bad-request"]);
  assert.equal(ask(db, A, me.hash, "vault", now, cfg).json!.vault, vault);
  // started once, noted once
  assert.equal((ask(db, A, me.hash, "events", now, cfg).json!.events as { kind: string }[]).filter((e) => e.kind === "vault-started").length, 1);

  // a push and a pull, as frames
  const [c1, c2] = [newId(), newId()];
  const pushed = ask(db, A, me.hash, "sync/push", now, cfg, packPush(vault, [{ id: c1, base: 0, blob: blob(1) }, { id: c2, base: 0, blob: blob(2, 200) }]));
  assert.deepEqual([pushed.status, unpackPushed(pushed.bytes!)], [200, { ok: true, versions: [{ id: c1, version: 1 }, { id: c2, version: 2 }] }]);
  const pulled = ask(db, A, me.hash, "sync/pull", now, cfg, json(JSON.stringify({ vault, since: 0 })));
  const page = unpackPulled(pulled.bytes!);
  assert.ok(page?.ok);
  assert.deepEqual(page.chunks, [{ id: c1, version: 1, blob: blob(1) }, { id: c2, version: 2, blob: blob(2, 200) }]);
  assert.deepEqual([page.cursor, page.more], [2, false]);
  // the refusals of the store come back as its own words, in a frame
  assert.deepEqual(unpackPulled(ask(db, A, me.hash, "sync/pull", now, cfg, json(JSON.stringify({ vault: other, since: 0 }))).bytes!), { ok: false, why: "wrong-vault" });
  assert.deepEqual(unpackPulled(ask(db, A, me.hash, "sync/pull", now, cfg, json(JSON.stringify({ vault, since: -1 }))).bytes!), { ok: false, why: "bad-request" });
  assert.deepEqual(unpackPushed(ask(db, A, me.hash, "sync/push", now, cfg, packPush(other, [{ id: c1, base: 0, blob: blob(1) }])).bytes!), { ok: false, why: "wrong-vault" });
  const stale = unpackPushed(ask(db, A, me.hash, "sync/push", now, cfg, packPush(vault, [{ id: c1, base: 0, blob: blob(3) }])).bytes!);
  assert.deepEqual(stale, { ok: false, why: "stale", chunks: [{ id: c1, version: 1, blob: blob(1) }] });
  // what is no frame, and no JSON, is refused before the store sees it
  for (const body of [new Uint8Array(0), json("{}"), packPush(vault, []).subarray(0, 5)]) assert.deepEqual(why(ask(db, A, me.hash, "sync/push", now, cfg, body)), [400, "bad-request"]);
  for (const body of ["", "nope", "[]"]) assert.deepEqual(why(ask(db, A, me.hash, "sync/pull", now, cfg, json(body))), [400, "bad-request"]);

  // The day's writes (T-14): ten here, two used. The day is the server's, and a clock set back is not another day.
  const eight = Array.from({ length: 8 }, (_, i) => ({ id: newId(), base: 0, blob: blob(10 + i) }));
  assert.equal(unpackPushed(ask(db, A, me.hash, "sync/push", now, cfg, packPush(vault, eight)).bytes!)!.ok, true);
  const more = (when: number): unknown => unpackPushed(ask(db, A, me.hash, "sync/push", when, cfg, packPush(vault, [{ id: newId(), base: 0, blob: blob(99) }])).bytes!);
  assert.deepEqual(more(now + 1), { ok: false, why: "quota-writes" });
  const yesterday = now - 24 * 60 * MINUTE;
  const back = await enter(db, A, yesterday, cfg);
  assert.equal((await unlocking(db, A, back.hash, yesterday, cfg, made.passphrase)).status, 200);
  assert.deepEqual(unpackPushed(ask(db, A, back.hash, "sync/push", yesterday + 1, cfg, packPush(vault, [{ id: newId(), base: 0, blob: blob(98) }])).bytes!), { ok: false, why: "quota-writes" });
  assert.equal(lastDay(db), "2026-11-25");
  // the next day there is room again
  const tomorrow = now + 24 * 60 * MINUTE;
  const next = await enter(db, A, tomorrow, cfg);
  assert.equal((await unlocking(db, A, next.hash, tomorrow, cfg, made.recovery)).status, 200);
  assert.equal((unpackPushed(ask(db, A, next.hash, "sync/push", tomorrow + 1, cfg, packPush(vault, [{ id: newId(), base: 0, blob: blob(97) }])).bytes!) as { ok: boolean }).ok, true);
  assert.equal(lastDay(db), "2026-11-26");
});

test("a vault's row that holds nonsense is an error, and nothing is done on it", () => {
  const db = sqlite();
  chunkTables(db);
  const vault = newId();
  assert.equal(lastDay(db), "");
  startVault(db, vault);
  const write = [{ id: newId(), base: 0, blob: blob(1) }];
  for (const damage of [`seq = 'many'`, `seq = -1`, `seq = 1.5`, `written = 'none'`, `written = -3`, `day = 'today'`, `day = 20261125`]) {
    db.raw.exec(`UPDATE vault SET seq = 0, written = 0, day = '', id = '${vault}'`);
    db.raw.exec(`UPDATE vault SET ${damage}`);
    assert.throws(() => pushChunks(db, vault, write, LIMITS, "2026-11-25"), /vault row/, damage);
    assert.throws(() => lastDay(db), /vault row/, damage);
    assert.equal(db.raw.prepare(`SELECT COUNT(*) AS n FROM chunks`).all().length && Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM chunks`).all()[0] as { n: number }).n), 0, damage);
  }
  // version numbers that would pass what can be counted with: no writing
  db.raw.exec(`UPDATE vault SET seq = ${Number.MAX_SAFE_INTEGER}, written = 0, day = '', id = '${vault}'`);
  assert.throws(() => pushChunks(db, vault, write, LIMITS, "2026-11-25"), /version count/);
  assert.equal(Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM chunks`).all()[0] as { n: number }).n), 0);
  db.raw.exec(`UPDATE vault SET seq = ${Number.MAX_SAFE_INTEGER - 1}`);
  assert.deepEqual(pushChunks(db, vault, write, LIMITS, "2026-11-25"), { ok: true, versions: [{ id: write[0]!.id, version: Number.MAX_SAFE_INTEGER }] });
});
