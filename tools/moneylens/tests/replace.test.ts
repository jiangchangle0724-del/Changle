/**
 * Replacing a way in (VAULT-7; ways.ts `replaceWay`, account.ts `vault/replace`): a new passphrase or a new recovery
 * code, for a session that holds the vault open and shows, in the same request, the proof of either of its ways in.
 * Every id, label and proof here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { ACTIONS, act, proofsIn, signIn, type Answer } from "../src/server/account";
import { ERASE_DELAY, pendingErase } from "../src/server/erase";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { TRIES_PER_HOUR } from "../src/server/ways";
import { sqlite } from "./sqlremote";

const A = "uinventedrepl1";
const T0 = Date.UTC(2026, 10, 29, 9, 0, 0);
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
type Store = ReturnType<typeof sqlite>;
type Way = ReturnType<typeof way>;
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });

/** A session of the account, asking as the object asks `act`: the proofs hashed first. */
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
/** A vault made by a first session, with its two ways in; that session opens it. */
async function withVault(db: Store) {
  const owner = await device(db, T0, "Safari on iPhone");
  const vault = newId();
  const [passphrase, recovery] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await owner.ask("vault/start", T0 + 1, { vault, ways: [passphrase, recovery] })).status, 200);
  assert.equal((await unlock(owner, passphrase, T0 + 2)).status, 200);
  return { owner, vault, passphrase, recovery };
}
const unlock = (d: Device, w: Way, at: number, proof = w.proof): Promise<Answer> => d.ask("vault/unlock", at, { id: w.wrapper.id, proof });
/** The request that replaces a way in: the way shown (`by`) with its proof, and the new one. */
const replacing = (d: Device, vault: string, by: Way, next: Way, at: number, proof = by.proof): Promise<Answer> =>
  d.ask("vault/replace", at, { vault, id: by.wrapper.id, proof, way: { wrapper: next.wrapper, params: next.params, proof: next.proof } });
const kinds = (db: Store): string[] => (db.raw.prepare(`SELECT kind FROM events ORDER BY at`).all() as { kind: string }[]).map((r) => r.kind);
const listed = async (d: Device, at: number) => ((await d.ask("sessions", at)).json!.sessions as { id: string; unlocked: boolean; opened: boolean; before: boolean }[]);

test("a new passphrase, shown with the passphrase: the old one opens nothing, the new one opens, and every other session's opening ends", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const phone = await device(db, T0 + 3, "Chrome on Android");
  assert.equal((await unlock(phone, recovery, T0 + 4)).status, 200);
  const next = way(vault, "passphrase");
  const done = await replacing(owner, vault, passphrase, next, T0 + 5);
  assert.deepEqual([done.status, done.json], [200, { ok: true }]);
  // (the old way is gone: not a wrong try, nothing to try)
  assert.equal((await unlock(owner, passphrase, T0 + 6)).status, 404);
  const opened = await unlock(owner, next, T0 + 7);
  assert.equal(opened.status, 200);
  assert.deepEqual(opened.json!.wrapper, next.wrapper);
  // the other session no longer holds the vault open: it has to show a proof again, and is listed as having opened it before
  assert.equal((await phone.ask("sync/pull", T0 + 8, { vault, since: 0 })).status, 423);
  const before = (await listed(owner, T0 + 9)).find((s) => s.id === phone.session)!;
  assert.deepEqual([before.unlocked, before.opened, before.before], [false, false, true]);
  // opened again, it is no longer "before"
  assert.equal((await unlock(phone, recovery, T0 + 10)).status, 200);
  const again = (await listed(owner, T0 + 11)).find((s) => s.id === phone.session)!;
  assert.deepEqual([again.unlocked, again.opened, again.before], [true, true, false]);
  // the session that replaced it still holds the vault open, and the change is a line of the log of its own kind
  assert.equal((await owner.ask("sync/pull", T0 + 12, { vault, since: 0 })).status, 200);
  assert.ok(kinds(db).includes("passphrase-changed"));
  assert.ok(!kinds(db).includes("recovery-changed"));
});

test("either way in may stand for the other: a lost code is replaced with the passphrase, a forgotten passphrase with the code", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const code = way(vault, "recovery");
  assert.equal((await replacing(owner, vault, passphrase, code, T0 + 5)).status, 200);
  assert.equal((await unlock(owner, recovery, T0 + 6)).status, 404);
  assert.equal((await unlock(owner, code, T0 + 7)).status, 200);
  const phrase = way(vault, "passphrase");
  assert.equal((await replacing(owner, vault, code, phrase, T0 + 8)).status, 200);
  assert.equal((await unlock(owner, passphrase, T0 + 9)).status, 404);
  assert.equal((await unlock(owner, phrase, T0 + 10)).status, 200);
  // (the code it was shown with stays: only the way of the new one's kind is replaced)
  assert.equal((await unlock(owner, code, T0 + 11)).status, 200);
  assert.deepEqual(kinds(db).filter((k) => k.endsWith("-changed")), ["recovery-changed", "passphrase-changed"]);
});

test("a wrong proof is a wrong try: counted and noted as an unlocking's is, and nothing is replaced", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const next = way(vault, "passphrase");
  const wrong = await replacing(owner, vault, passphrase, next, T0 + 5, newToken());
  assert.equal(wrong.status, 422);
  assert.equal(wrong.json!.left, TRIES_PER_HOUR - 1);
  assert.ok(kinds(db).includes("unlock-failed"));
  assert.ok(!kinds(db).includes("passphrase-changed"));
  assert.equal((await unlock(owner, passphrase, T0 + 6)).status, 200);
  assert.equal((await unlock(owner, next, T0 + 7)).status, 404);
  // past the count, not even the right proof is looked at, and the answer says when to try again
  for (let i = 1; i < TRIES_PER_HOUR; i++) await replacing(owner, vault, passphrase, next, T0 + 10 + i, newToken());
  const full = await replacing(owner, vault, passphrase, next, T0 + 30);
  assert.equal(full.status, 429);
  assert.equal(full.json!.why, "too-many");
  assert.ok(typeof full.json!.again === "number" && full.json!.again > 0);
  assert.equal((await unlock(owner, next, T0 + 31)).status, 404);
});

const HOUR = 3_600_000;
const tries = (db: Store): number => (db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).get() as { n: number }).n;

test("a right proof is not a try: the count is as it was after a replacement (the review of the door)", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  assert.equal((await replacing(owner, vault, passphrase, way(vault, "passphrase"), T0 + 5, newToken())).status, 422);
  assert.equal(tries(db), 1);
  assert.equal((await replacing(owner, vault, recovery, way(vault, "recovery"), T0 + 6)).status, 200);
  assert.equal(tries(db), 1);
});

test("wrong proofs that fill the count hold a waiting erasing back, as an unlocking's do", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const other = await device(db, T0 + 3, "Firefox on Linux");
  const asked = T0 + 4;
  assert.equal((await other.ask("vault/erase-later", asked, { vault })).status, 200);
  const due = (): number => pendingErase(db)!.due;
  assert.equal(due(), asked + ERASE_DELAY);
  const next = way(vault, "passphrase");
  for (let i = 1; i < TRIES_PER_HOUR; i++) assert.equal((await replacing(owner, vault, passphrase, next, T0 + 10 + i, newToken())).status, 422);
  assert.equal(due(), asked + ERASE_DELAY);
  // the last try the hour allows fills the count: the erasing waits until seven days after the count frees
  assert.equal((await replacing(owner, vault, passphrase, next, T0 + 10 + TRIES_PER_HOUR, newToken())).status, 422);
  assert.equal(due(), T0 + 11 + HOUR + ERASE_DELAY);
});

test("a replacement's line is shown apart: however many lines come after it, it stays in the record (the review of the devices)", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const next = way(vault, "passphrase");
  assert.equal((await replacing(owner, vault, passphrase, next, T0 + 5)).status, 200);
  assert.equal((await replacing(owner, vault, next, way(vault, "recovery"), T0 + 6)).status, 200);
  // sixty sign-ins come after them (six minutes apart, within the hour's limit), more than the newest lines shown together
  let last = owner;
  for (let i = 1; i <= 60; i++) last = await device(db, T0 + i * 6 * 60_000, "Chrome on Windows");
  const shown = ((await last.ask("events", T0 + 61 * 6 * 60_000)).json!.events as { kind: string }[]).map((line) => line.kind);
  assert.ok(shown.filter((kind) => kind === "sign-in").length >= 50);
  assert.ok(shown.includes("passphrase-changed"));
  assert.ok(shown.includes("recovery-changed"));
});

test("a session that opened the vault and locked it is marked as having opened it before; opened again since, it is not, locked or not", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const phone = await device(db, T0 + 3, "Chrome on Android");
  assert.equal((await unlock(phone, recovery, T0 + 4)).status, 200);
  assert.equal((await phone.ask("vault/lock", T0 + 5)).status, 200);
  const next = way(vault, "passphrase");
  assert.equal((await replacing(owner, vault, passphrase, next, T0 + 6)).status, 200);
  const mark = async (at: number): Promise<boolean> => (await listed(owner, at)).find((s) => s.id === phone.session)!.before;
  assert.equal(await mark(T0 + 7), true);
  assert.equal((await unlock(phone, next, T0 + 8)).status, 200);
  assert.equal((await phone.ask("vault/lock", T0 + 9)).status, 200);
  assert.equal(await mark(T0 + 10), false);
});

test("the replacement is one of the actions the Worker routes", () => {
  assert.ok(ACTIONS.includes("vault/replace"));
});

test("a new way that does not fit is refused before the proof is looked at, and costs no try", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const elsewhere = way(newId(), "passphrase");
  const unlike = way(vault, "passphrase");
  unlike.params.kind = "recovery";
  const taken = way(vault, "passphrase");
  taken.wrapper.id = recovery.wrapper.id;
  const unknownKind = way(vault, "passkey");
  for (const bad of [elsewhere, unlike, taken, unknownKind]) {
    const answer = await replacing(owner, vault, passphrase, bad, T0 + 5, newToken());
    assert.deepEqual([answer.status, answer.json!.why], [400, "bad-way"]);
  }
  // (none of the four, each with a wrong proof, was counted: the next wrong try is the first)
  assert.equal((await replacing(owner, vault, passphrase, way(vault, "passphrase"), T0 + 6, newToken())).json!.left, TRIES_PER_HOUR - 1);
  // a way shown that is not there is not a guess either
  const missing = await owner.ask("vault/replace", T0 + 7, { vault, id: newId(), proof: newToken(), way: way(vault, "passphrase") });
  assert.deepEqual([missing.status, missing.json!.why], [404, "no-way"]);
  assert.equal(kinds(db).filter((k) => k === "unlock-failed").length, 1);
});

test("only a session that holds this vault open may replace a way in", async () => {
  const db = sqlite();
  const none = await device(db, T0, "Edge on Windows");
  const early = await none.ask("vault/replace", T0 + 1, { vault: newId(), id: newId(), proof: newToken(), way: way(newId(), "passphrase") });
  assert.deepEqual([early.status, early.json!.why], [404, "no-vault"]);
  const { owner, vault, passphrase } = await withVault(db);
  const locked = await device(db, T0 + 3, "Firefox on Linux");
  assert.deepEqual([(await replacing(locked, vault, passphrase, way(vault, "passphrase"), T0 + 4)).status], [423]);
  const other = await replacing(owner, newId(), passphrase, way(vault, "passphrase"), T0 + 5);
  assert.deepEqual([other.status, other.json!.why], [409, "another-vault"]);
  assert.equal((await owner.ask("vault/replace", T0 + 6, { vault })).status, 400);
  assert.equal((await owner.ask("vault/lock", T0 + 7)).status, 200);
  assert.equal((await replacing(owner, vault, passphrase, way(vault, "passphrase"), T0 + 8)).status, 423);
  assert.ok(!kinds(db).some((k) => k.endsWith("-changed")));
});

test("the request's two proofs are hashed before it is acted on; one missing, and it is refused", async () => {
  const body = (proof: unknown, next: unknown) => new TextEncoder().encode(JSON.stringify({ vault: newId(), id: newId(), proof, way: { wrapper: {}, params: {}, proof: next } }));
  const [a, b] = [newToken(), newToken()];
  assert.deepEqual(await proofsIn("vault/replace", body(a, b)), [await hashOf(a), await hashOf(b), ""]);
  assert.equal(await proofsIn("vault/replace", body(a, undefined)), null);
  assert.equal(await proofsIn("vault/replace", body(undefined, b)), null);
  assert.equal(await proofsIn("vault/replace", body(a, "short")), null);
});

test("a right proof calls off an erasing asked for, as an unlocking's does", async () => {
  const db = sqlite();
  const { owner, vault, passphrase } = await withVault(db);
  const away = await device(db, T0 + 3, "Safari on Mac");
  assert.equal((await away.ask("vault/erase-later", T0 + 4, { vault })).status, 200);
  const done = await replacing(owner, vault, passphrase, way(vault, "passphrase"), T0 + 5);
  assert.deepEqual([done.status, done.json], [200, { ok: true, erasing: "called-off" }]);
  assert.ok(kinds(db).includes("erase-cancelled"));
  assert.equal((await owner.ask("vault/erase-cancel", T0 + 6, { vault })).status, 404);
});

test("erasing the vault forgets which sessions had opened it before a way in was replaced", async () => {
  const db = sqlite();
  const { owner, vault, passphrase, recovery } = await withVault(db);
  const phone = await device(db, T0 + 3, "Chrome on Android");
  assert.equal((await unlock(phone, recovery, T0 + 4)).status, 200);
  assert.equal((await replacing(owner, vault, passphrase, way(vault, "passphrase"), T0 + 5)).status, 200);
  assert.equal((await listed(owner, T0 + 6)).find((s) => s.id === phone.session)!.before, true);
  assert.equal((await owner.ask("vault/erase", T0 + 7, { vault })).status, 200);
  assert.equal((db.raw.prepare(`SELECT COUNT(*) AS n FROM opened_before`).get() as { n: number }).n, 0);
  assert.ok((await listed(owner, T0 + 8)).every((s) => !s.before));
});
