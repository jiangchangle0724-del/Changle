// All records, accounts and secrets in these tests are invented. Keys are generated per run, never fixtures.
import assert from "node:assert/strict";
import test from "node:test";
import { draft, draftAccount, keep, open, standing, type Ask } from "../src/app/door";
import { newId } from "../src/core/ids";
import { act, prepareAccountKey, proofsIn, signIn, type Asked } from "../src/server/account";
import { vaultHeld } from "../src/server/chunks";
import { pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { registryTables, serverKey } from "../src/server/registry";
import { endSession, hashOf, newToken } from "../src/server/sessions";
import { accountWay, openAccountWay } from "../src/server/ways";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { HttpRemote } from "../src/web/remote";
import { sqlite } from "./sqlremote";

const A = "uinventeda1", B = "uinventedb2";
const T = Date.UTC(2026, 11, 3, 20);
const bytesOf = (body: unknown) => new TextEncoder().encode(JSON.stringify(body));
const encoded = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

async function fixture(actsPerDay = 300) {
  const registry = sqlite();
  registryTables(registry);
  const raw = serverKey(registry);
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  raw.fill(0);
  const config = { ...configOf({ ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: `${A},${B}`, CONSENT: "off" })!, actsPerDay };
  const db = sqlite();
  const device = async (account = A) => {
    const session = newId(), hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account, session, hash, label: "Invented device", owner: false }, T, config.gate), "ok");
    const prepare = async (action: string, body: unknown = {}): Promise<Asked> => {
      const asked = { account, hash, action, body: bytesOf(body) };
      return { ...asked, proofs: (await proofsIn(action, asked.body)) ?? undefined, accountKey: await prepareAccountKey(db, asked, async () => key) };
    };
    const send = async (action: string, body: unknown = {}, now = T + 1) => act(db, await prepare(action, body), now, config);
    const ask: Ask = async (action, body = {}) => {
      const answer = await send(action, body);
      return { status: answer.status, json: answer.json ?? {} };
    };
    const remote = new HttpRemote(async (input, init) => {
      const action = String(input).split("/api/")[1]!;
      const body = typeof init?.body === "string" ? new TextEncoder().encode(init.body) : new Uint8Array(init?.body as Uint8Array);
      const answer = act(db, { account, hash, action, body }, T + 1, config);
      return new Response(answer.bytes ? new Uint8Array(answer.bytes) : JSON.stringify(answer.json), { status: answer.status });
    });
    return { session, hash, ask, send, prepare, remote };
  };
  return { registry, db, key, config, device };
}

function containsNoVaultKey(db: ReturnType<typeof sqlite>, raw: Uint8Array) {
  const needle = Buffer.from(raw);
  for (const row of db.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table'").toArray()) {
    const name = String(row.name).replaceAll('"', '""');
    for (const record of db.sql.exec(`SELECT * FROM "${name}"`).toArray()) for (const value of Object.values(record)) {
      const bytes = value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(String(value));
      assert.equal(bytes.includes(needle), false, "stored raw vault key");
      for (const text of [needle.toString("hex"), needle.toString("base64"), needle.toString("base64url")]) assert.equal(bytes.includes(Buffer.from(text)), false, "stored encoded vault key");
    }
  }
}

test("D1′: Registry creates exactly one server key and every vault/Registry table keeps the vault key encrypted", async () => {
  const f = await fixture(), d = await f.device();
  const first = serverKey(f.registry), again = serverKey(f.registry);
  assert.deepEqual(first, again);
  assert.equal(f.registry.sql.exec("SELECT * FROM server_key").toArray().length, 1);
  const raw = crypto.getRandomValues(new Uint8Array(32)), vault = newId();
  const result = await d.send("vault/start", { vault, ways: [{ kind: "account", key: encoded(raw) }] });
  assert.deepEqual(result.json, { ok: true, vault });
  const seen = await standing(d.ask);
  assert.ok(seen.at === "vault" && seen.kinds.includes("account"));
  const ways = (await d.send("vault")).json!.ways as unknown[];
  assert.deepEqual(Object.keys(ways[0] as object).sort(), ["id", "kind", "made"]);
  containsNoVaultKey(f.db, raw);
  containsNoVaultKey(f.registry, raw);
  const row = accountWay(f.db, A, vault)!;
  const sealed = JSON.parse(row.wrapper) as { iv: string; sealed: string };
  assert.equal(Buffer.from(sealed.iv, "base64url").length, 12);
  assert.equal(Buffer.from(sealed.sealed, "base64url").length, 48);
  assert.equal((await d.send("vault/open", { vault })).json!.key, encoded(raw));
  await assert.rejects(openAccountWay({ ...row, account: B }, f.key));
  await assert.rejects(openAccountWay({ ...row, vault: newId() }, f.key));
  const tampered = { ...sealed, sealed: sealed.sealed.slice(0, -2) + "AA" };
  await assert.rejects(openAccountWay({ ...row, wrapper: JSON.stringify(tampered) }, f.key));
  first.fill(0); again.fill(0); raw.fill(0);
});

test("D1′: only one account way with a canonical base64 32-byte key can start a new vault", async () => {
  const f = await fixture(), d = await f.device();
  for (const key of [null, 123, "", encoded(new Uint8Array(31)), encoded(new Uint8Array(33)), "!".repeat(44), "A".repeat(43) + "B", encoded(new Uint8Array(32)).slice(0, -2) + "B="]) {
    assert.equal((await d.send("vault/start", { vault: newId(), ways: [{ kind: "account", key }] })).status, 400);
    assert.equal(vaultHeld(f.db), null);
  }
  const made = await draftAccount();
  const raw = crypto.getRandomValues(new Uint8Array(32));
  for (const ways of [[], [{ kind: "account", key: encoded(raw) }, { kind: "account", key: encoded(raw) }]]) {
    assert.equal((await d.send("vault/start", { vault: made.vault.id, ways })).status, 400);
    assert.equal(vaultHeld(f.db), null);
  }
});

test("D1′: opening unlocks only the asking session, counts daily writes, and never cancels an erasing", async () => {
  const f = await fixture(3), maker = await f.device(), other = await f.device();
  const made = await draftAccount();
  assert.equal(await keep(maker.ask, made), "ok");
  assert.equal((await other.send("vault/erase", { vault: made.vault.id })).status, 423);
  assert.equal((await other.send("vault/erase-later", { vault: made.vault.id })).status, 200);
  const pending = pendingErase(f.db);
  assert.equal((await other.send("vault/open", { vault: made.vault.id })).status, 200);
  assert.deepEqual(pendingErase(f.db), pending);
  await maker.send("vault/lock");
  assert.equal((await maker.send("vault")).json!.unlocked, false);
  assert.equal((await other.send("vault")).json!.unlocked, true);
  assert.equal((await other.send("vault/open", { vault: made.vault.id })).status, 200);
  assert.equal((await other.send("vault/open", { vault: made.vault.id })).status, 429);
  assert.equal(f.db.sql.exec("SELECT n FROM acts").toArray()[0]!.n, 3);
  assert.equal(f.db.sql.exec("SELECT COUNT(*) AS n FROM events WHERE kind = 'unlocked'").toArray()[0]!.n, 1);
});

test("D1′: expired, signed-out, other-account and gated requests cannot open, even after decryption was prepared", async () => {
  const f = await fixture(), maker = await f.device(), other = await f.device();
  const made = await draftAccount();
  assert.equal(await keep(maker.ask, made), "ok");
  const prepared = await other.prepare("vault/open", { vault: made.vault.id });
  assert.equal(act(f.db, { ...prepared, account: B }, T + 2, f.config).status, 401);
  assert.equal(act(f.db, { ...prepared, hash: (await hashOf(newToken()))! }, T + 2, f.config).status, 401);
  assert.equal(act(f.db, prepared, T + 2, { ...f.config, gate: { mode: "closed" } }).status, 403);
  endSession(f.db, other.session);
  assert.equal(act(f.db, prepared, T + 3, f.config).status, 401);
  assert.equal((await maker.send("vault/open", { vault: made.vault.id }, T + 31 * 60_000)).status, 401);
});

test("D1′: erased and replaced vaults cannot release a prepared key; due erasing runs before account opening", async () => {
  const f = await fixture(), d = await f.device();
  const made = await draftAccount();
  assert.equal(await keep(d.ask, made), "ok");
  const prepared = await d.prepare("vault/open", { vault: made.vault.id });
  assert.equal((await d.send("vault/erase", { vault: made.vault.id })).status, 200);
  assert.equal(act(f.db, prepared, T + 2, f.config).status, 404);
  assert.equal((await d.send("vault/open", { vault: made.vault.id })).status, 404);
  // Reuse the old id with a different key: ciphertext snapshot, not only id, must match.
  const fresh = crypto.getRandomValues(new Uint8Array(32));
  assert.equal((await d.send("vault/start", { vault: made.vault.id, ways: [{ kind: "account", key: encoded(fresh) }] })).status, 200);
  assert.equal(act(f.db, prepared, T + 3, f.config).status, 409);
  const nowPrepared = await d.prepare("vault/open", { vault: made.vault.id });
  await d.send("vault/erase-later", { vault: made.vault.id });
  f.db.sql.exec("UPDATE erasing SET due = ?", T + 4);
  assert.equal(act(f.db, nowPrepared, T + 5, f.config).status, 404);
});

test("D1′: a signed-in session may erase a legacy vault without opening it; no account key is released", async () => {
  const f = await fixture(), maker = await f.device(), other = await f.device();
  const old = await draft("invented copper kettles under summer trees");
  assert.ok(old.ok);
  assert.equal(await keep(maker.ask, old.draft), "ok");
  const vault = old.draft.vault.id;
  assert.deepEqual((await other.send("vault/open", { vault })).json, { ok: false, why: "old-vault" });
  assert.equal((await other.send("vault/erase", { vault })).status, 200);
  assert.equal(vaultHeld(f.db), null);
  assert.equal(f.db.sql.exec("SELECT kind FROM events ORDER BY n DESC LIMIT 1").toArray()[0]!.kind, "vault-erased");
});

test("D1′: device creation, sync and reopening through the server preserve records and nonexportable keys", async () => {
  const f = await fixture(), first = await f.device();
  const made = await draftAccount();
  assert.equal(made.vault.key.extractable, false);
  assert.equal(await keep(first.ask, made), "ok");
  const original = await Store.open(made.vault, new MemoryCache());
  const id = newId();
  assert.deepEqual(original.add("rule", "book", { id, words: "INVENTED MAPLE SHOP" }), { ok: true });
  await original.flush();
  assert.ok((await original.sync(first.remote)).ok);
  const second = await f.device();
  const opened = await open(second.ask, made.vault.id);
  assert.ok(opened.ok);
  assert.equal(opened.vault.key.extractable, false);
  await assert.rejects(crypto.subtle.exportKey("raw", opened.vault.key));
  const restored = await Store.open(opened.vault, new MemoryCache());
  assert.ok((await restored.sync(second.remote)).ok);
  assert.deepEqual(restored.get(id), original.get(id));
});

test("D1′: device rejects malformed account-opening replies and sends the expected vault id", async () => {
  const vault = newId();
  for (const key of [null, 7, "", encoded(new Uint8Array(31)), encoded(new Uint8Array(33)), "A".repeat(42) + "B="]) {
    const ask: Ask = async (action, body) => {
      assert.equal(action, "vault/open");
      assert.deepEqual(body, { vault });
      return { status: 200, json: { ok: true, key } };
    };
    assert.deepEqual(await open(ask, vault), { ok: false, why: "server" });
  }
  for (const [status, why] of [[401, "signed-out"], [403, "signed-out"], [404, "no-way"], [409, "no-way"], [429, "busy"]] as const) {
    assert.deepEqual(await open(async () => ({ status, json: {} }), vault), { ok: false, why });
  }
});
