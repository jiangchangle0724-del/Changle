/**
 * Passkeys on the server (ARCH-7, VAULT-7; assessment 1.21; ways.ts `addWay`, `removeWay`; account.ts `vault/add`,
 * `vault/remove`): added and taken away by a session that holds the vault open and shows, in the same request, the proof
 * of the passphrase or of the recovery code, never of a passkey. Every id, credential, label and proof here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { ACTIONS, act, proofsIn, signIn, type Answer } from "../src/server/account";
import { pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { PASSKEYS_MOST } from "../src/server/ways";
import { sqlite } from "./sqlremote";

const A = "uinventedpkey1";
const T0 = Date.UTC(2026, 10, 30, 3, 0, 0);
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
type Store = ReturnType<typeof sqlite>;
type Way = { wrapper: Record<string, unknown>; params: Record<string, unknown>; proof: string };
const way = (vault: string, kind: string, more: Record<string, unknown> = {}): Way => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA", ...more }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });
const passkey = (vault: string, credential = newToken(), label: string | undefined = "Safari on iPhone"): Way => way(vault, "passkey", { credential, ...(label === undefined ? {} : { label }) });

async function device(db: Store, at: number, label: string) {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label, owner: false }, at, cfg.gate), "ok");
  const ask = async (action: string, when: number, body: unknown = {}): Promise<Answer> => {
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const proofs = await proofsIn(action, bytes);
    return proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, when, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
  };
  return { session, ask };
}
type Device = Awaited<ReturnType<typeof device>>;
async function withVault(db: Store) {
  const owner = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const [passphrase, recovery] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await owner.ask("vault/start", T0 + 1, { vault, ways: [passphrase, recovery] })).status, 200);
  return { owner, vault, passphrase, recovery };
}
const unlock = (d: Device, w: Way, at: number, proof = w.proof): Promise<Answer> => d.ask("vault/unlock", at, { id: w.wrapper.id, proof });
const adding = (d: Device, vault: string, by: Way, next: Way, at: number, proof = by.proof): Promise<Answer> => d.ask("vault/add", at, { vault, id: by.wrapper.id, proof, way: { wrapper: next.wrapper, params: next.params, proof: next.proof } });
const removing = (d: Device, vault: string, by: Way, gone: Way, at: number, proof = by.proof): Promise<Answer> => d.ask("vault/remove", at, { vault, id: by.wrapper.id, proof, remove: gone.wrapper.id });
const kinds = (db: Store): string[] => (db.raw.prepare(`SELECT kind FROM events ORDER BY n`).all() as { kind: string }[]).map((r) => r.kind);
const tries = (db: Store): number => (db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).all()[0] as { n: number }).n;
const listedWays = async (d: Device, at: number) => (await d.ask("vault", at)).json!.ways as Record<string, unknown>[];

test("a passkey added with the passphrase's proof is listed with its credential and label, opens the vault, and is a line shown apart", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const key = passkey(vault, "Y3JlZGVudGlhbC1vbmU");
  assert.deepEqual([(await adding(owner, vault, passphrase, key, T0 + 2)).status], [200]);
  const listed = (await listedWays(owner, T0 + 3)).find((one) => one.id === key.wrapper.id)!;
  assert.deepEqual(listed, { id: key.wrapper.id, kind: "passkey", made: T0 + 2, credential: "Y3JlZGVudGlhbC1vbmU", label: "Safari on iPhone" });
  // (the passkey's proof's parameters by its id; by its kind, nothing: a vault has any number of passkeys)
  const params = await owner.ask("vault/way", T0 + 4, { id: key.wrapper.id });
  assert.deepEqual([params.status, params.json!.kind, params.json!.params], [200, "passkey", key.params]);
  assert.equal((await owner.ask("vault/way", T0 + 5, { kind: "passkey" })).status, 404);
  // another device opens the vault with it: the wrapper is the answer
  const laptop = await device(db, T0 + 6, "Chrome on Windows");
  const opened = await unlock(laptop, key, T0 + 7);
  assert.deepEqual([opened.status, opened.json!.wrapper], [200, key.wrapper]);
  assert.equal((await laptop.ask("sync/pull", T0 + 8, { vault, since: 0 })).status, 200);
  // a wrong proof for it is a wrong try, as any
  const phone = await device(db, T0 + 9, "Chrome on Android");
  assert.equal((await unlock(phone, key, T0 + 10, newToken())).status, 422);
  assert.equal(tries(db), 1);
  // the line, shown apart: however many lines come after it, it stays in what is shown
  for (let i = 0; i < 60; i++) await owner.ask("vault/lock", T0 + 11 + i);
  for (let i = 0; i < 60; i++) assert.equal((await unlock(owner, passphrase, T0 + 100 + i)).status, 200);
  const shown = ((await owner.ask("events", T0 + 200)).json!.events as { kind: string }[]).map((line) => line.kind);
  assert.ok(shown.includes("passkey-added"));
});

test("the recovery code may stand for adding one too; a passkey never stands for a change, and costs no try when it is offered", async () => {
  const db = sqlite();
  const { owner, vault, recovery } = await withVault(db);
  const first = passkey(vault);
  assert.equal((await adding(owner, vault, recovery, first, T0 + 2)).status, 200);
  const second = passkey(vault);
  const refused = await adding(owner, vault, first, second, T0 + 3);
  assert.deepEqual([refused.status, refused.json!.why], [404, "no-way"]);
  assert.equal((await removing(owner, vault, first, first, T0 + 4)).status, 404);
  assert.equal(tries(db), 0);
  assert.equal((await listedWays(owner, T0 + 5)).filter((one) => one.kind === "passkey").length, 1);
});

test("a wrong proof is a wrong try: counted and noted as an unlocking's is, and nothing is added or taken away; a right one is not counted", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const key = passkey(vault);
  const wrong = await adding(owner, vault, passphrase, key, T0 + 2, newToken());
  assert.deepEqual([wrong.status, wrong.json!.why, wrong.json!.left], [422, "wrong-secret", 9]);
  assert.equal(tries(db), 1);
  assert.equal((await listedWays(owner, T0 + 3)).length, 2);
  assert.equal(kinds(db).filter((kind) => kind === "unlock-failed").length, 1);
  assert.equal((await adding(owner, vault, passphrase, key, T0 + 4)).status, 200);
  assert.equal(tries(db), 1);
  assert.equal((await removing(owner, vault, passphrase, key, T0 + 5, newToken())).status, 422);
  assert.equal(tries(db), 2);
  assert.equal((await listedWays(owner, T0 + 6)).length, 3);
  assert.ok(!kinds(db).includes("passkey-removed"));
});

test("a way that does not fit is refused before the proof is looked at, and costs no try: not a passkey, no credential, a long label, another vault's, a taken id", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const long = (n: number): string => "A".repeat(n);
  const badly: Way[] = [
    way(vault, "passphrase"),
    way(vault, "recovery"),
    way(vault, "passkey"),
    passkey(vault, "not base64url!"),
    passkey(vault, long(1401)),
    passkey(vault, undefined, "x".repeat(61)),
    passkey(vault, undefined, "🔑".repeat(61)),
    way(vault, "passkey", { credential: newToken(), label: 12345 }),
    way(vault, "passkey", { credential: newToken(), label: ["Safari on iPhone"] }),
    // (not base64url that decodes: five characters are no whole bytes)
    passkey(vault, "AAAAA"),
    // (too long as a whole, its credential and label within bounds)
    way(vault, "passkey", { credential: newToken(), padding: "p".repeat(2048) }),
    passkey(newId()),
    { ...passkey(vault), wrapper: { ...passkey(vault).wrapper, id: passphrase.wrapper.id } },
    { ...passkey(vault), params: { v: 1, kind: "recovery", salt: "cHJvb2Y" } },
  ];
  for (const [i, bad] of badly.entries()) {
    const answer = await adding(owner, vault, passphrase, bad, T0 + 2 + i, newToken());
    assert.deepEqual([answer.status, answer.json!.why], [400, "bad-way"], `way ${i}`);
  }
  assert.equal(tries(db), 0);
  // a long credential that a passkey may have fits, and so does a label of sixty characters of any script
  assert.equal((await adding(owner, vault, recovery, passkey(vault, long(1400)), T0 + 20)).status, 200);
  assert.equal((await adding(owner, vault, recovery, passkey(vault, undefined, "钥".repeat(60)), T0 + 21)).status, 200);
});

test("the same credential again is refused as taken, and past ten passkeys as full, both before the proof", async () => {
  // (ten, as the screens say)
  assert.equal(PASSKEYS_MOST, 10);
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const key = passkey(vault, "c2FtZS1jcmVkZW50aWFs");
  assert.equal((await adding(owner, vault, passphrase, key, T0 + 2)).status, 200);
  const again = await adding(owner, vault, passphrase, passkey(vault, "c2FtZS1jcmVkZW50aWFs"), T0 + 3, newToken());
  assert.deepEqual([again.status, again.json!.why], [409, "taken"]);
  for (let i = 1; i < PASSKEYS_MOST; i++) assert.equal((await adding(owner, vault, passphrase, passkey(vault), T0 + 3 + i)).status, 200);
  const full = await adding(owner, vault, passphrase, passkey(vault), T0 + 20, newToken());
  assert.deepEqual([full.status, full.json!.why], [409, "full"]);
  assert.equal(tries(db), 0);
  // (the same request sent twice: the second finds its id taken, and the device settles it from the list: door.ts)
  const db2 = sqlite();
  const two = await withVault(db2);
  const once = passkey(two.vault);
  assert.equal((await adding(two.owner, two.vault, two.passphrase, once, T0 + 2)).status, 200);
  assert.deepEqual((await adding(two.owner, two.vault, two.passphrase, once, T0 + 3)).status, 400);
});

test("taking a passkey away: it opens nothing after, every other session's opening ends and is noted as before the change, and it is a line", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const key = passkey(vault);
  assert.equal((await adding(owner, vault, passphrase, key, T0 + 2)).status, 200);
  const phone = await device(db, T0 + 3, "Safari on iPhone");
  assert.equal((await unlock(phone, key, T0 + 4)).status, 200);
  const done = await removing(owner, vault, recovery, key, T0 + 5);
  assert.deepEqual([done.status, done.json], [200, { ok: true }]);
  assert.equal((await listedWays(owner, T0 + 6)).some((one) => one.id === key.wrapper.id), false);
  // (gone: nothing to try, not a wrong try)
  assert.equal((await unlock(phone, key, T0 + 7)).status, 404);
  assert.equal(tries(db), 0);
  // the phone no longer holds the vault open, and is listed as having opened it before
  assert.equal((await phone.ask("sync/pull", T0 + 8, { vault, since: 0 })).status, 423);
  const listed = ((await owner.ask("sessions", T0 + 9)).json!.sessions as { id: string; unlocked: boolean; before: boolean }[]).find((one) => one.id === phone.session)!;
  assert.deepEqual([listed.unlocked, listed.before], [false, true]);
  // the session that took it away holds the vault open
  assert.equal((await owner.ask("sync/pull", T0 + 10, { vault, since: 0 })).status, 200);
  assert.ok(kinds(db).includes("passkey-removed"));
  // taking away one that is not there, or one of the two a vault starts with: not a passkey, and nothing changes
  for (const gone of [key, passphrase, recovery]) assert.deepEqual([(await removing(owner, vault, passphrase, gone, T0 + 11)).json!.why], ["no-passkey"]);
  assert.equal((await listedWays(owner, T0 + 12)).length, 2);
  assert.equal(tries(db), 0);
});

test("adding changes nothing for the other sessions: what they proved with is as it was", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const laptop = await device(db, T0 + 2, "Chrome on Windows");
  assert.equal((await unlock(laptop, recovery, T0 + 3)).status, 200);
  assert.equal((await adding(owner, vault, passphrase, passkey(vault), T0 + 4)).status, 200);
  assert.equal((await laptop.ask("sync/pull", T0 + 5, { vault, since: 0 })).status, 200);
});

test("only a session that holds this vault open may add or take away a passkey; another vault, or none, is said", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const stranger = await device(db, T0 + 2, "Firefox on Linux");
  const key = passkey(vault);
  assert.deepEqual([(await adding(stranger, vault, passphrase, key, T0 + 3)).status], [423]);
  assert.deepEqual([(await removing(stranger, vault, passphrase, key, T0 + 4)).status], [423]);
  await owner.ask("vault/lock", T0 + 5);
  assert.equal((await adding(owner, vault, passphrase, key, T0 + 6)).status, 423);
  assert.equal((await unlock(owner, passphrase, T0 + 7)).status, 200);
  const other = await adding(owner, newId(), passphrase, key, T0 + 8);
  assert.deepEqual([other.status, other.json!.why], [409, "another-vault"]);
  assert.equal((await owner.ask("vault/add", T0 + 9, { vault: "nope", id: passphrase.wrapper.id, proof: passphrase.proof, way: key })).status, 400);
  assert.equal(tries(db), 0);
  const empty = sqlite();
  const nobody = await device(empty, T0, "Safari on Mac");
  assert.deepEqual([(await adding(nobody, newId(), passphrase, key, T0 + 1)).json!.why], ["no-vault"]);
});

test("the requests' proofs are hashed before they are acted on; one missing, and the request is refused", async () => {
  const vault = newId();
  const by = way(vault, "passphrase");
  const key = passkey(vault);
  const bytes = (body: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(body));
  assert.equal((await proofsIn("vault/add", bytes({ vault, id: by.wrapper.id, proof: by.proof, way: key })))?.length, 3);
  assert.equal(await proofsIn("vault/add", bytes({ vault, id: by.wrapper.id, proof: by.proof, way: { ...key, proof: undefined } })), null);
  assert.equal((await proofsIn("vault/remove", bytes({ vault, id: by.wrapper.id, proof: by.proof, remove: key.wrapper.id })))?.length, 2);
  assert.equal(await proofsIn("vault/remove", bytes({ vault, id: by.wrapper.id, remove: key.wrapper.id })), null);
  assert.ok(ACTIONS.includes("vault/add") && ACTIONS.includes("vault/remove"));
});

test("a passkey is never made through the two other doors: not with a new vault, not as a replacement", async () => {
  const db = sqlite();
  const owner = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const [passphrase, recovery] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await owner.ask("vault/start", T0 + 1, { vault, ways: [passphrase, recovery, passkey(vault)] })).status, 400);
  assert.equal((await owner.ask("vault/start", T0 + 2, { vault, ways: [passphrase, recovery] })).status, 200);
  const replaced = await owner.ask("vault/replace", T0 + 3, { vault, id: passphrase.wrapper.id, proof: passphrase.proof, way: passkey(vault) });
  assert.deepEqual([replaced.status, replaced.json!.why], [400, "bad-way"]);
  assert.equal((await listedWays(owner, T0 + 4)).length, 2);
});

test("a right proof calls off an erasing asked for, as an unlocking's does; erasing the vault takes its passkeys with it", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const tablet = await device(db, T0 + 2, "Safari on iPad");
  assert.equal((await tablet.ask("vault/erase-later", T0 + 3, { vault })).status, 200);
  assert.ok(pendingErase(db));
  const added = await adding(owner, vault, passphrase, passkey(vault), T0 + 4);
  assert.deepEqual([added.status, added.json], [200, { ok: true, erasing: "called-off" }]);
  assert.equal(pendingErase(db), null);
  assert.equal((await owner.ask("vault/erase", T0 + 5, { vault, confirm: "erase" })).status, 200);
  assert.equal((db.raw.prepare(`SELECT COUNT(*) AS n FROM ways`).all()[0] as { n: number }).n, 0);
});
