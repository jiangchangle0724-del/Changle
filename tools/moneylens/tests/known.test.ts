// C35: every identity, secret and wrapper here is invented. No financial data or network.
import assert from "node:assert/strict";
import test from "node:test";
import { add, draft, keep, open, passkeyWay, prepareReplace, proveFor, removePasskey, replace, type Ask } from "../src/app/door";
import { base64url, newId } from "../src/core/ids";
import { act, proofsIn, signIn, type Answer } from "../src/server/account";
import { ERASE_DELAY, eraseVault, pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { turnedAwayUntil, tryUnlock } from "../src/server/ways";
import { sqlite } from "./sqlremote";

const A = "uknowninvented1";
const T0 = Date.UTC(2026, 11, 3);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
const bytes = (body: unknown) => new TextEncoder().encode(JSON.stringify(body));
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind }, params: { v: 1, kind }, proof: newToken() });

async function fixture() {
  const db = sqlite();
  const vault = newId();
  const session = newId();
  const hash = (await hashOf(newToken()))!;
  let now = T0;
  assert.equal(signIn(db, { account: A, session, hash, label: "Chrome on Windows", owner: false }, now, cfg.gate), "ok");
  const ask = async (action: string, body: unknown = {}, config = cfg): Promise<Answer> => {
    const encoded = bytes(body);
    const proofs = await proofsIn(action, encoded);
    assert.ok(proofs);
    return act(db, { account: A, hash, action, body: encoded, proofs }, now++, config);
  };
  const phrase = way(vault, "passphrase");
  const recovery = way(vault, "recovery");
  assert.equal((await ask("vault/start", { vault, ways: [phrase, recovery] })).status, 200);
  const unlock = (known?: unknown, proof = phrase.proof, id: unknown = phrase.wrapper.id) => ask("vault/unlock", { id, proof, known });
  const token = async () => {
    const answer = await unlock();
    assert.equal(answer.status, 200);
    assert.match(String(answer.json?.known), /^[A-Za-z0-9_-]{43}$/);
    return String(answer.json!.known);
  };
  return { db, vault, session, ask, unlock, phrase, recovery, token, at: () => now, set: (time: number) => (now = time) };
}

test("strangers cannot spend a known device's ten hourly tries, nor can that device spend theirs", async () => {
  const s = await fixture();
  try {
    const known = await s.token();
    const other = await s.token();
    const wrong = newToken();
    for (let i = 0; i < 10; i++) assert.equal((await s.unlock(undefined, wrong)).json?.left, 9 - i);
    assert.equal((await s.unlock(newToken())).json?.why, "too-many");
    assert.equal((await s.unlock(known)).status, 200);
    for (let i = 0; i < 10; i++) assert.equal((await s.unlock(known, wrong)).json?.left, 9 - i);
    assert.equal((await s.unlock(known)).json?.why, "too-many");
    assert.equal((await s.unlock(other)).status, 200);
    assert.equal((await s.unlock()).json?.why, "too-many");
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries WHERE known = ''`).get()!.n, 10);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries WHERE known = ?`).get(await hashOf(known))!.n, 10);
  } finally { s.db.raw.close(); }
});

test("thirty daily tries belong to each count, across all ways in, with the same rolling boundaries", async () => {
  const s = await fixture();
  try {
    const known = await s.token();
    const knownHash = (await hashOf(known))!;
    const verifier = (await hashOf(s.phrase.proof))!;
    const wrong = (await hashOf(newToken()))!;
    for (let hour = 0; hour < 3; hour++) {
      for (let i = 0; i < 10; i++) {
        const id = i % 2 ? s.recovery.wrapper.id : s.phrase.wrapper.id;
        assert.equal(tryUnlock(s.db, id, wrong, s.session, T0 + hour * HOUR + i, knownHash).ok, false);
      }
    }
    assert.deepEqual(tryUnlock(s.db, s.phrase.wrapper.id, verifier, s.session, T0 + 3 * HOUR, knownHash), { ok: false, why: "too-many", again: DAY - 3 * HOUR });
    assert.equal(tryUnlock(s.db, s.phrase.wrapper.id, verifier, s.session, T0 + 3 * HOUR).ok, true);
    assert.equal(tryUnlock(s.db, s.phrase.wrapper.id, verifier, s.session, T0 + DAY, knownHash).ok, true);
  } finally { s.db.raw.close(); }
});

test("tokens are issued only after a right unlock, returned once, and only their SHA-256 is stored", async () => {
  const s = await fixture();
  try {
    assert.equal((await s.unlock(undefined, newToken())).json?.known, undefined);
    assert.equal((await s.unlock(undefined, s.phrase.proof, newId())).json?.known, undefined);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM known`).get()!.n, 0);
    const token = await s.token();
    const before = s.at();
    const again = await s.unlock(token);
    assert.equal(again.json?.known, undefined);
    const rows = s.db.raw.prepare(`SELECT * FROM known`).all();
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.hash, await hashOf(token));
    assert.equal(rows[0]!.seen, before);
    assert.ok(!JSON.stringify(rows).includes(token));
    // A well-shaped token that was never issued still uses strangers' tries.
    assert.equal((await s.unlock(newToken(), newToken())).json?.left, 8);
    assert.equal((await s.unlock(token, newToken())).json?.left, 9);
    for (const odd of ["", "a".repeat(42), "!".repeat(43), 1, null, {}]) {
      assert.equal((await s.unlock(odd, newToken())).status, 422);
    }
  } finally { s.db.raw.close(); }
});

test("proofsIn appends only the token hash, with an empty slot for absent or odd tokens", async () => {
  const proof = newToken();
  const known = newToken();
  const expected = (await hashOf(proof))!;
  for (const action of ["vault/unlock", "vault/replace", "vault/add", "vault/remove"]) {
    const shown = action === "vault/replace" || action === "vault/add" ? [expected, expected] : [expected];
    for (const value of [known, undefined, "odd", null, 3, {}]) {
      assert.deepEqual(await proofsIn(action, bytes({ proof, way: { proof }, known: value })), [...shown, value === known ? await hashOf(known) : ""]);
    }
  }
  assert.deepEqual(await proofsIn("vault/start", bytes({ ways: [{ proof }], known })), [expected]);
});

test("a known device wrong or turned away writes nothing more than its tries: only a right proof marks it seen (Claude's review)", async () => {
  const s = await fixture();
  try {
    const token = await s.token();
    const other = await s.token();
    const seen = async (one: string) => s.db.raw.prepare(`SELECT seen FROM known WHERE hash = ?`).get(await hashOf(one))!.seen;
    const issued = await seen(token);
    for (let i = 0; i < 10; i++) assert.equal((await s.unlock(token, newToken())).status, 422);
    for (let i = 0; i < 5; i++) assert.equal((await s.unlock(token)).json?.why, "too-many");
    assert.equal(await seen(token), issued);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).get()!.n, 10);
    const at = s.at();
    assert.equal((await s.unlock(other)).status, 200);
    assert.equal(await seen(other), at);
  } finally { s.db.raw.close(); }
});

test("at most sixteen tokens survive, evicting the least recently seen, including ties", async () => {
  const s = await fixture();
  try {
    const tokens: string[] = [];
    for (let i = 0; i < 16; i++) tokens.push(await s.token());
    await s.unlock(tokens[0]);
    const latest = await s.token();
    const hashes = s.db.raw.prepare(`SELECT hash FROM known`).all().map(row => row.hash);
    assert.equal(hashes.length, 16);
    assert.ok(hashes.includes(await hashOf(tokens[0])));
    assert.ok(!hashes.includes(await hashOf(tokens[1])));
    assert.ok(hashes.includes(await hashOf(latest)));
    for (let i = 0; i < 10; i++) assert.equal((await s.unlock(undefined, newToken())).status, 422);
    assert.equal((await s.unlock(tokens[1])).json?.why, "too-many");
    assert.equal((await s.unlock(tokens[0])).status, 200);
    // Simultaneous timestamps still retain the newly issued token.
    s.db.raw.exec(`DELETE FROM tries`);
    for (let i = 0; i < 18; i++) {
      s.set(T0 + 1000);
      const token = await s.token();
      assert.ok(s.db.raw.prepare(`SELECT hash FROM known WHERE hash = ?`).get(await hashOf(token)));
    }
  } finally { s.db.raw.close(); }
});

test("waits stay separate and an erasing is held until the latest full count frees", async () => {
  const s = await fixture();
  try {
    const token = await s.token();
    for (let i = 0; i < 5; i++) {
      await s.unlock(undefined, newToken());
      await s.unlock(token, newToken());
    }
    assert.equal(turnedAwayUntil(s.db, s.at()), null);
    for (let i = 0; i < 5; i++) await s.unlock(undefined, newToken());
    s.set(T0 + 1000);
    for (let i = 0; i < 5; i++) await s.unlock(token, newToken());
    const first = s.db.raw.prepare(`SELECT MIN(at) AS at FROM tries WHERE known = ?`).get(await hashOf(token))!.at as number;
    const wait = first + HOUR;
    assert.equal(turnedAwayUntil(s.db, s.at()), wait);
    assert.equal((await s.ask("vault/erase-later", { vault: s.vault })).status, 200);
    assert.equal(pendingErase(s.db)!.due, wait + ERASE_DELAY);
    assert.equal(turnedAwayUntil(s.db, wait), null);
  } finally { s.db.raw.close(); }
});

test("replacement, passkey changes and right-proof write quotas still apply to known devices; erasing forgets them", async () => {
  const s = await fixture();
  try {
    const known = await s.token();
    // Saturate only strangers. All three mutation routes must use the known count.
    for (let i = 0; i < 10; i++) await s.unlock(undefined, newToken());
    const replacement = way(s.vault, "passphrase");
    assert.equal((await s.ask("vault/replace", { vault: s.vault, id: s.recovery.wrapper.id, proof: s.recovery.proof, way: replacement, known })).status, 200);
    const nextRecovery = way(s.vault, "recovery");
    assert.equal((await s.ask("vault/replace", { vault: s.vault, id: replacement.wrapper.id, proof: replacement.proof, way: nextRecovery, known })).status, 200);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM known`).get()!.n, 1);
    const passkey = way(s.vault, "passkey");
    Object.assign(passkey.wrapper, { credential: base64url(new Uint8Array([1, 2, 3])) });
    assert.equal((await s.ask("vault/add", { vault: s.vault, id: replacement.wrapper.id, proof: replacement.proof, way: passkey, known })).status, 200);
    assert.equal((await s.unlock(known, passkey.proof, passkey.wrapper.id)).status, 200);
    assert.equal((await s.ask("vault/remove", { vault: s.vault, id: replacement.wrapper.id, proof: replacement.proof, remove: passkey.wrapper.id, known })).status, 200);
    const n = s.db.raw.prepare(`SELECT n FROM acts`).get()!.n as number;
    assert.ok(n >= 7);
    const limited = { ...cfg, actsPerDay: n + 1 };
    assert.equal((await s.ask("vault/unlock", { id: replacement.wrapper.id, proof: replacement.proof, known }, limited)).status, 200);
    assert.equal((await s.ask("vault/unlock", { id: replacement.wrapper.id, proof: replacement.proof, known }, limited)).json?.why, "slow-down");
    assert.equal((await s.ask("vault/erase", { vault: s.vault })).status, 200);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM known`).get()!.n, 0);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).get()!.n, 0);
  } finally { s.db.raw.close(); }
});

test("an old database adds the count column on use, retaining old tries as strangers'", async () => {
  const s = await fixture();
  try {
    const token = await s.token();
    s.db.raw.exec(`DROP TABLE tries; CREATE TABLE tries (n INTEGER PRIMARY KEY, at INTEGER NOT NULL)`);
    for (let i = 0; i < 10; i++) s.db.raw.prepare(`INSERT INTO tries (at) VALUES (?)`).run(T0);
    assert.equal((await s.unlock()).json?.why, "too-many");
    assert.equal((await s.unlock(token)).status, 200);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries WHERE known = ''`).get()!.n, 10);
    assert.ok(s.db.raw.prepare(`PRAGMA table_info(tries)`).all().some(row => row.name === "known" && row.notnull === 1 && row.dflt_value === "''"));
    // Migration is also available before any proof, when an erasing reads the waits.
    s.db.raw.exec(`ALTER TABLE tries DROP COLUMN known`);
    assert.equal(turnedAwayUntil(s.db, T0), T0 + HOUR);
    eraseVault(s.db);
    assert.equal(s.db.raw.prepare(`SELECT COUNT(*) AS n FROM known`).get()!.n, 0);
  } finally { s.db.raw.close(); }
});

test("door remembers tokens per vault and sends them on all four requests; broken storage is harmless", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = new Map<string, string>();
  const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => { storage.set(key, value); } };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: local });
  const s = await fixture();
  try {
    // Use real wrappers and proofs on the app path, with an invented recovery secret.
    eraseVault(s.db);
    const made = await draft("seven tidal marmots in a canoe");
    assert.ok(made.ok);
    const vault = made.draft.vault.id;
    const sent: { action: string; body: unknown }[] = [];
    const ask: Ask = async (action, body = {}) => {
      sent.push({ action, body });
      const answer = await s.ask(action, body);
      return { status: answer.status, json: answer.json ?? {} };
    };
    assert.equal(await keep(ask, made.draft), "ok");
    const by = { kind: "recovery" as const, code: made.draft.recoveryCode };
    storage.set(`moneylens.known.${newId()}`, newToken());
    assert.ok((await open(ask, vault, by)).ok);
    assert.equal((sent.find(one => one.action === "vault/unlock")!.body as Record<string, unknown>).known, undefined);
    const token = storage.get(`moneylens.known.${vault}`)!;
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.ok((await open(ask, vault, by)).ok);
    const prepared = await prepareReplace(ask, vault, by, { kind: "passphrase", passphrase: "copper kettles hum beneath winter bridges" });
    assert.ok(prepared.ok);
    assert.ok((await replace(ask, prepared.replacement)).ok);
    const proved = await proveFor(ask, vault, by);
    assert.ok(proved.ok);
    const passkey = await passkeyWay(proved.proved, { prf: crypto.getRandomValues(new Uint8Array(32)), credential: "AQID" });
    assert.ok(passkey.ok);
    assert.ok((await add(ask, passkey.addition)).ok);
    assert.ok((await removePasskey(ask, vault, by, passkey.addition.way.wrapper.id)).ok);
    for (const action of ["vault/unlock", "vault/replace", "vault/add", "vault/remove"]) assert.equal((sent.filter(one => one.action === action).at(-1)!.body as Record<string, unknown>).known, token);
    assert.equal(storage.get(`moneylens.known.${vault}`), token);
    const broken = () => { throw new Error("storage disabled"); };
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: broken, setItem: broken } });
    assert.ok((await open(ask, vault, by)).ok);
    assert.equal((sent.filter(one => one.action === "vault/unlock").at(-1)!.body as Record<string, unknown>).known, undefined);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: broken });
    assert.ok((await open(ask, vault, by)).ok);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else Reflect.deleteProperty(globalThis, "localStorage");
    s.db.raw.close();
  }
});
