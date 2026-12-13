// C42. Invented accounts, ephemeral keys and local storage only.
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { newId } from "../src/core/ids";
import { act, heldElsewhere, prepareAccountKey, signIn, SIGN_INS_PER_HOUR, wakeErase, type Answer } from "../src/server/account";
import { vaultHeld } from "../src/server/chunks";
import { askErase, ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { registryTables, serverKey } from "../src/server/registry";
import { endSession, hashOf, newToken } from "../src/server/sessions";
import { isUnlocked, openAccountWay, sealAccountWay } from "../src/server/ways";
import { accountWays } from "./accounthelp";
import { sqlite } from "./sqlremote";
import { workerModule } from "./workermod";

const account = "uinventeda1", origin = "https://money.changle.test";
const env = { ORIGIN: origin, GATE: "list", ALLOWED_ACCOUNTS: account, CONSENT: "off" };
const config = configOf(env)!;
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const generated = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
const worker = workerModule() as Promise<{
  VaultDO: new (ctx: unknown, bindings: unknown) => { fetch(r: Request): Promise<Response>; serverKey(): Promise<CryptoKey> };
  Internal: { prototype: object };
}>;

async function setup() {
  const db = sqlite(), vault = newId(), now = Date.now(), server = generated();
  async function login() {
    const session = newId(), hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account, session, hash, label: "Invented", owner: false }, now, config.gate), "ok");
    return { session, hash };
  }
  const maker = await login(), reader = await login();
  async function prepare(action: string, body: unknown = { vault }, hash = reader.hash) {
    const asked = { account, action, hash, body: bytes(body) };
    const changes = () => db.raw.prepare("SELECT total_changes() AS n").get()!.n;
    const before = changes();
    const accountKey = await prepareAccountKey(db, asked, () => server);
    assert.equal(changes(), before);
    return { ...asked, accountKey };
  }
  const run = async (action: string, body = { vault }, hash = reader.hash) =>
    act(db, await prepare(action, body, hash), now, config);
  const ways = accountWays();
  const start = async () => {
    const answer = act(db, await prepare("vault/start", { vault, ways }, maker.hash), now, config);
    assert.deepEqual(answer.json, { ok: true, vault });
  };
  return { db, now, vault, reader, maker, login, prepare, run, ways, start };
}

function refused(answer: Answer, status: number) {
  assert.equal(answer.status, status);
  assert.deepEqual(Object.keys(answer.json!).sort(), ["ok", "why"]);
  assert.equal(answer.bytes, undefined);
}

test("Registry makes one random row, VaultDO imports once after acceptance and clears the RPC copy", async (t) => {
  const { VaultDO, Internal } = await worker;
  assert.deepEqual(Object.getOwnPropertyNames(Internal.prototype).sort(), ["accountChanged", "accountGone", "accountHeld", "constructor", "count"]);
  const f = await setup(), registry = sqlite();
  registryTables(registry);
  const random = t.mock.method(crypto, "getRandomValues");
  let copy: Uint8Array | undefined;
  const rpc = t.mock.fn(() => copy = serverKey(registry));
  const storage = { sql: f.db.sql, transactionSync: f.db.atomically };
  const object = new VaultDO({ storage }, { ...env, REGISTRY: { idFromName: String, get: () => ({ serverKey: rpc }) } });
  const send = (hash: string) => object.fetch(new Request(origin + "/vault/start", {
    method: "POST", headers: { "x-ml-account": account, "x-ml-hash": hash },
    body: JSON.stringify({ vault: f.vault, ways: f.ways }),
  }));
  assert.equal((await send("")).status, 401);
  assert.equal(rpc.mock.callCount(), 0);
  assert.equal((await send(f.maker.hash)).status, 200);
  const key = await object.serverKey();
  assert.equal(key.extractable, false);
  assert.equal(key.algorithm.name, "AES-GCM");
  assert.equal(rpc.mock.callCount(), 1);
  assert.ok(copy?.every(b => !b));
  const kept = serverKey(registry);
  assert.equal(kept.length, 32);
  assert.ok(Buffer.from(kept).equals(serverKey(registry)));
  assert.equal(random.mock.calls.filter(c => c.arguments[0]?.byteLength === 32).length, 1);
  assert.equal(registry.sql.exec("SELECT one FROM server_key").toArray().length, 1);
  assert.equal(f.db.sql.exec("SELECT name FROM sqlite_master WHERE name='server_key'").toArray().length, 0);
  kept.fill(0);
});

test("canonical device key, independent GCM reading, fresh IVs and cleared plaintext buffers", async (t) => {
  const server = await generated(), vault = newId(), key = accountWays()[0]!.key;
  const encrypt = t.mock.method(crypto.subtle, "encrypt");
  const seal = () => sealAccountWay(account, vault, key, server);
  const one = (await seal())!, two = (await seal())!;
  for (const call of encrypt.mock.calls) assert.ok((call.arguments[2] as Uint8Array).every(b => !b));
  const { iv, sealed } = JSON.parse(one.wrapper);
  assert.notEqual(iv, JSON.parse(two.wrapper).iv);
  assert.equal(Buffer.from(iv, "base64url").length, 12);
  assert.equal(Buffer.from(sealed, "base64url").length, 48);
  await assert.rejects(openAccountWay({ ...one, vault: newId() }, server));
  const damaged = Buffer.from(sealed, "base64url");
  damaged[0] = damaged[0]! ^ 1;
  await assert.rejects(openAccountWay({ ...one, wrapper: JSON.stringify({ iv, sealed: damaged.toString("base64url") }) }, server));
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(iv, "base64url"),
    additionalData: bytes(["moneylens/account/v1", account, vault]) }, server, Buffer.from(sealed, "base64url"));
  assert.ok(Buffer.from(clear).toString("base64") === key);
  new Uint8Array(clear).fill(0);
  const decrypt = t.mock.method(crypto.subtle, "decrypt");
  assert.ok((await openAccountWay(one, server)).key === key);
  assert.ok(new Uint8Array(await decrypt.mock.calls[0]!.result!).every(b => !b));
});

test("start accepts exactly one account way and canonical padded base64 of 32 bytes", async () => {
  const f = await setup(), way = f.ways[0]!;
  for (const ways of [[], [way, way], [{ ...way, kind: "passphrase" }],
    ...[31, 33].map(n => [{ ...way, key: Buffer.alloc(n).toString("base64") }]),
    [{ ...way, key: way.key.slice(0, -1) }], [{ ...way, key: "A".repeat(42) + "B=" }]]) {
    refused(act(f.db, await f.prepare("vault/start", { vault: f.vault, ways }), f.now, config), 400);
    assert.equal(vaultHeld(f.db), null);
  }
  await f.start();
});

test("synchronous commit rechecks identity, gate, session, vault and each snapshot field independently", async () => {
  const f = await setup();
  await f.start();
  const asked = await f.prepare("vault/open");
  const commit = (request = asked) => act(f.db, request, f.now, config);
  refused(commit({ ...asked, account: "uinventedb2" }), 401);
  refused(act(f.db, asked, f.now, { ...config, gate: { mode: "closed" } }), 403);
  refused(commit({ ...asked, body: bytes({ vault: newId() }) }), 409);
  for (const change of [{ id: newId() }, { wrapper: "{}" }]) {
    refused(commit({ ...asked, accountKey: { ...asked.accountKey!, ...change } }), 409);
  }
  assert.ok(!isUnlocked(f.db, f.reader.session));
  endSession(f.db, f.reader.session);
  refused(commit(), 401);
});

test("idle expiry independently ends eligibility after preparation", async () => {
  const f = await setup();
  await f.start();
  refused(act(f.db, await f.prepare("vault/open"), f.now + 31 * 60000, config), 401);
});

test("only the opener unlocks, with one event and a charged write, and erase invalidates prepared reads", async () => {
  const f = await setup();
  await f.start();
  const other = await f.login();
  refused(await f.run("vault/erase"), 423);
  const asked = await f.prepare("vault/open");
  assert.ok(act(f.db, asked, f.now, config).json?.key === f.ways[0]!.key);
  assert.ok(isUnlocked(f.db, f.reader.session) && !isUnlocked(f.db, other.session));
  assert.deepEqual(f.db.sql.exec("SELECT session FROM events WHERE kind='unlocked'").toArray().map(r => r.session), [f.reader.session]);
  assert.equal(f.db.sql.exec("SELECT n FROM acts").toArray()[0]!.n, 2);
  refused(act(f.db, asked, f.now, { ...config, actsPerDay: 2 }), 429);
  for (const action of ["vault", "sessions", "events"]) {
    assert.ok(!JSON.stringify(await f.run(action)).includes(f.ways[0]!.key));
  }
  assert.equal((await f.run("vault/erase")).status, 200);
  refused(act(f.db, asked, f.now, config), 404);
  await f.start();
  refused(act(f.db, asked, f.now, config), 409);
});

test("corrupt storage returns only unavailable and logs only the error class", async (t) => {
  const f = await setup();
  await f.start();
  const { VaultDO } = await worker;
  const object = new VaultDO({ storage: { sql: f.db.sql, transactionSync: f.db.atomically } },
    { ...env, REGISTRY: { idFromName: String, get: () => ({ serverKey: () => crypto.getRandomValues(new Uint8Array(32)) }) } });
  const log = t.mock.method(console, "error", () => {});
  f.db.sql.exec("UPDATE ways SET wrapper = ?", "{");
  const reply = await object.fetch(new Request(origin + "/vault/open", { method: "POST",
    headers: { "x-ml-account": account, "x-ml-hash": f.reader.hash }, body: JSON.stringify({ vault: f.vault }) }));
  assert.equal(reply.status, 500);
  assert.deepEqual(await reply.json(), { ok: false, why: "unavailable" });
  assert.deepEqual(log.mock.calls.map(c => c.arguments), [["moneylens: vault failed", "SyntaxError"]]);
  assert.ok(!isUnlocked(f.db, f.reader.session));
});

test("pending erase survives opening, waits through sign-in limits and holds, then settles on alarm", async () => {
  const f = await setup();
  await f.start();
  askErase(f.db, f.vault, f.maker.session, f.now);
  assert.equal((await f.run("vault/open")).status, 200);
  const due = () => pendingErase(f.db)!.due;
  assert.equal(due(), f.now + ERASE_DELAY);
  for (let i = 2; i < SIGN_INS_PER_HOUR; i++) await f.login();
  assert.equal(due(), f.now + 3600000 + ERASE_DELAY);
  heldElsewhere(f.db, f.now + 7200000, f.now);
  assert.equal(due(), f.now + 7200000 + ERASE_DELAY);
  wakeErase(f.db, due() - 1, config.gate);
  assert.equal(vaultHeld(f.db), f.vault);
  wakeErase(f.db, due(), config.gate);
  assert.equal(vaultHeld(f.db), null);
  assert.equal(pendingErase(f.db), null);
});

test("only an open session can cancel, and a due erase precedes a prepared open", async () => {
  const f = await setup();
  await f.start();
  askErase(f.db, f.vault, f.maker.session, f.now);
  refused(await f.run("vault/erase-cancel"), 423);
  assert.equal((await f.run("vault/erase-cancel", { vault: f.vault }, f.maker.hash)).status, 200);
  assert.equal(pendingErase(f.db), null);
  askErase(f.db, f.vault, f.reader.session, f.now);
  const asked = await f.prepare("vault/open");
  f.db.sql.exec("UPDATE erasing SET due = ?", f.now + 1);
  refused(act(f.db, asked, f.now + 1, config), 404);
});

// Finding 1: the security assessment's 1.24 named this answer old-vault; C39 folded it into another-vault, the answer
// the screens already take as "no way in" (1.25). The test says what the server answers now.
test("a vault with no account way answers another-vault (1.25; 1.24 said old-vault)", async () => {
  const f = await setup();
  await f.start();
  f.db.sql.exec("DELETE FROM ways");
  const reply = await f.run("vault/open");
  refused(reply, 409);
  refused(await f.run("vault/erase"), 423);
  assert.equal(reply.json!.ok, false);
  assert.equal(reply.json!.why, "another-vault");
});

test("local workerd: retired actions and serverKey match the unknown route", async () => {
  const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
    import worker from "./src/server/worker.ts";
    const limiter = { limit: async () => ({ success: true }) };
    export default { fetch(r, env) { return worker.fetch(r, { ...env, ASKS: limiter, TRADES: limiter }); } };
  ` }, bundle: true, format: "esm", external: ["cloudflare:workers"], write: false });
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: bundle.outputFiles[0]!.text, bindings: env, compatibilityDate: "2025-09-01" }));
  try {
    const call = async (path: string) => {
      const r = await mf.dispatchFetch(origin + "/api/" + path, { method: "POST", headers: { Origin: origin }, body: "{}" });
      return [r.status, [...r.headers], await r.text()];
    };
    const unknown = await call("vault/unknown");
    assert.equal(unknown[0], 404);
    assert.equal((await call("vault/open"))[0], 401);
    for (const name of ["way", "unlock", "replace", "add", "remove", "erase-later", "serverKey"]) {
      assert.deepEqual(await call("vault/" + name), unknown);
    }
    assert.deepEqual(await call("serverKey"), unknown);
  } finally {
    await mf.dispose();
  }
});
