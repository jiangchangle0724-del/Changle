/**
 * The door's passkeys (src/app/door.ts: `proveFor`, `passkeyWay`, `add`, `removePasskey`, and `open` with a passkey's
 * secret), against the server's own code on Node's SQLite, with real keys, wrappers and proofs; and against answers
 * lost on the way back. What a browser does with a passkey is in tests/passkey.test.ts: here a passkey's secret is 32
 * bytes made up.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { add, draft, keep, open, passkeyWay, proveFor, removePasskey, standing, type Ask } from "../src/app/door";
import { act, proofsIn, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { openJson, sealJson, type Wrapper } from "../src/vault/crypto";
import { sqlite } from "./sqlremote";

const A = "uaaaaaa2";
const T0 = Date.UTC(2026, 10, 30, 4, 0, 0);
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
const PASSPHRASE = "seven tidal marmots in a canoe";
const prfOf = (seed: number): Uint8Array => Uint8Array.from({ length: 32 }, (_, i) => (i * 13 + seed) & 255);

function server() {
  const db = sqlite();
  let now = T0;
  const device = async (label = "Safari on iPhone"): Promise<Ask> => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label, owner: false }, now++, cfg.gate), "ok");
    return async (action, body = {}) => {
      const bytes = new TextEncoder().encode(JSON.stringify(body));
      const proofs = await proofsIn(action, bytes);
      const answer = proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, now++, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
      return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
    };
  };
  const tries = (): number => (db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).all()[0] as { n: number }).n;
  return { db, device, tries };
}
/** An answer lost on its way back, the first time `action` is asked: the server did it, the device hears nothing. */
const losing = (ask: Ask, action: string): Ask => {
  let lost = false;
  return async (name, body) => {
    const answer = await ask(name, body);
    if (name === action && !lost) {
      lost = true;
      return null;
    }
    return answer;
  };
};

async function withVault() {
  const s = server();
  const phone = await s.device();
  const made = await draft(PASSPHRASE);
  assert.ok(made.ok);
  assert.equal(await keep(phone, made.draft), "ok");
  const chunk = { id: newId(), type: "book" };
  const sealed = await sealJson(made.draft.vault, chunk, { note: "kept on the phone" });
  return { s, phone, vault: made.draft.vault.id, code: made.draft.recoveryCode, chunk, sealed };
}

test("a passkey added with the passphrase opens the vault on another device, and the list says which it is", async () => {
  const { s, phone, vault, chunk, sealed } = await withVault();
  const proved = await proveFor(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE });
  assert.ok(proved.ok);
  const prf = prfOf(1);
  const way = await passkeyWay(proved.proved, { prf, credential: "Y3JlZC1vbmU", label: "Safari on iPhone" });
  assert.ok(way.ok);
  // the new way's wrapper is a passkey's, for this vault, with what the list will show of it; its proof's parameters are fresh
  const wrapper: Wrapper = way.addition.way.wrapper;
  assert.deepEqual([wrapper.kind, wrapper.vault, wrapper.credential, wrapper.label], ["passkey", vault, "Y3JlZC1vbmU", "Safari on iPhone"]);
  assert.deepEqual([way.addition.way.params.kind, way.addition.shown.id], ["passkey", proved.proved.shown.id]);
  assert.deepEqual(await add(phone, way.addition), { ok: true });
  const stands = await standing(phone);
  assert.ok(stands.at === "vault");
  assert.deepEqual(
    stands.passkeys.map(({ id, credential, label }) => ({ id, credential, label })),
    [{ id: wrapper.id, credential: "Y3JlZC1vbmU", label: "Safari on iPhone" }],
  );
  assert.deepEqual(stands.kinds, ["passphrase", "recovery", "passkey"]);

  // a laptop opens it with the passkey's secret, and reads what the phone sealed
  const laptop = await s.device("Chrome on Windows");
  const opened = await open(laptop, vault, { kind: "passkey", prf: prfOf(1) }, wrapper.id);
  assert.ok(opened.ok && opened.vault.id === vault);
  assert.deepEqual(await openJson(opened.vault, chunk, sealed), { value: { note: "kept on the phone" } });
  assert.equal(opened.vault.key.extractable, false);
  // another passkey's bytes are a wrong try, and say how many more
  const tablet = await s.device("Safari on iPad");
  assert.deepEqual(await open(tablet, vault, { kind: "passkey", prf: prfOf(2) }, wrapper.id), { ok: false, why: "wrong-secret", left: 9 });
  assert.equal(s.tries(), 1);
  // the right bytes for a way in that is not a passkey's: the server is asked for a passkey and finds something else
  assert.deepEqual(await open(tablet, vault, { kind: "passkey", prf: prfOf(1) }, proved.proved.shown.id), { ok: false, why: "unsupported" });
  // the passphrase still opens it, as before
  assert.ok((await open(tablet, vault, { kind: "passphrase", passphrase: PASSPHRASE })).ok);
});

test("the recovery code may stand for adding one; adding the same again is settled from the list, and an answer lost is found done", async () => {
  const { phone, vault, code } = await withVault();
  const proved = await proveFor(phone, vault, { kind: "recovery", code });
  assert.ok(proved.ok);
  const way = await passkeyWay(proved.proved, { prf: prfOf(3), credential: "Y3JlZC10d28" });
  assert.ok(way.ok);
  // the answer is lost: the device asks whether the vault lists the new way, and it does
  assert.deepEqual(await add(losing(phone, "vault/add"), way.addition), { ok: true });
  // sent again: its id is taken now, and the list says it is there
  assert.deepEqual(await add(phone, way.addition), { ok: true });
  // the same passkey made into another way (the whole thing done twice): taken
  const twice = await passkeyWay(proved.proved, { prf: prfOf(3), credential: "Y3JlZC10d28" });
  assert.ok(twice.ok);
  assert.deepEqual(await add(phone, twice.addition), { ok: false, why: "taken" });
  const stands = await standing(phone);
  assert.ok(stands.at === "vault" && stands.passkeys.length === 1 && stands.passkeys[0]!.label === null);
});

test("taking a passkey away: it opens nothing after, the other devices are locked, and an answer lost is found done", async () => {
  const { s, phone, vault } = await withVault();
  const proved = await proveFor(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE });
  assert.ok(proved.ok);
  const way = await passkeyWay(proved.proved, { prf: prfOf(4), credential: "Y3JlZC10aHJlZQ" });
  assert.ok(way.ok && (await add(phone, way.addition)).ok);
  const id = way.addition.way.wrapper.id;
  const laptop = await s.device("Chrome on Windows");
  assert.ok((await open(laptop, vault, { kind: "passkey", prf: prfOf(4) }, id)).ok);
  // a wrong passphrase: a wrong try, and nothing taken away
  assert.deepEqual(await removePasskey(phone, vault, { kind: "passphrase", passphrase: "seven tidal marmots in a kayak" }, id), { ok: false, why: "wrong-secret", left: 9 });
  // the right one, its answer lost: the list says the passkey is gone, so it is done
  assert.deepEqual(await removePasskey(losing(phone, "vault/remove"), vault, { kind: "passphrase", passphrase: PASSPHRASE }, id), { ok: true });
  // asked again: it is not there, which is what was asked; the server's word for it is enough, without the list
  const unlisted: Ask = async (action, body) => (action === "vault" ? null : phone(action, body));
  assert.deepEqual(await removePasskey(unlisted, vault, { kind: "passphrase", passphrase: PASSPHRASE }, id), { ok: true });
  assert.deepEqual(await open(laptop, vault, { kind: "passkey", prf: prfOf(4) }, id), { ok: false, why: "no-way" });
  // the laptop was locked by the change: it shows a proof again to read anything
  assert.equal((await laptop("sync/pull", { vault, since: 0 }))?.status, 423);
  const stands = await standing(phone);
  assert.ok(stands.at === "vault" && stands.passkeys.length === 0 && stands.unlocked);
});

test("what the server sends back is checked: a wrapper of another vault, or a wrapper that does not open, never makes a passkey", async () => {
  const { phone, vault } = await withVault();
  const proved = await proveFor(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE });
  assert.ok(proved.ok);
  // a passkey's secret does not prove a change, and nothing is asked for it
  let asked = 0;
  const counting: Ask = async (action, body) => (asked++, phone(action, body));
  assert.deepEqual(await proveFor(counting, vault, { kind: "passkey", prf: prfOf(5) }), { ok: false, why: "no-way" });
  assert.deepEqual(await removePasskey(counting, vault, { kind: "passkey", prf: prfOf(5) }, newId()), { ok: false, why: "no-secret" });
  assert.equal(asked, 0);
  // a server that answers for another way in than the passkey asked for is not believed
  const elsewhere: Ask = async (action, body) => {
    const answer = await phone(action, body);
    return answer && action === "vault/way" && answer.status === 200 ? { ...answer, json: { ...answer.json, id: newId() } } : answer;
  };
  assert.deepEqual(await open(elsewhere, vault, { kind: "passkey", prf: prfOf(5) }, proved.proved.shown.id), { ok: false, why: "server" });
  // the wrapper altered where it is kept: wrapped under another key
  const altered = { ...proved.proved, wrapper: { ...proved.proved.wrapper, wrapped: proved.proved.wrapper.wrapped.replace(/^./, (c) => (c === "A" ? "B" : "A")) } };
  assert.deepEqual(await passkeyWay(altered, { prf: prfOf(5), credential: "Y3JlZA" }), { ok: false, why: "changed" });
  // held for a secret it was not proved with: the same
  assert.deepEqual(await passkeyWay({ ...proved.proved, by: { kind: "passphrase", passphrase: "seven tidal marmots in a kayak" } }, { prf: prfOf(5), credential: "Y3JlZA" }), { ok: false, why: "changed" });
  // a server that hands back a wrapper of another vault for the proof
  const other: Ask = async (action, body) => {
    const answer = await phone(action, body);
    return answer && action === "vault/unlock" && answer.status === 200 ? { ...answer, json: { ...answer.json, wrapper: { ...(answer.json.wrapper as object), vault: newId() } } } : answer;
  };
  assert.deepEqual(await proveFor(other, vault, { kind: "passphrase", passphrase: PASSPHRASE }), { ok: false, why: "changed" });
});

test("the answers to adding and taking away, each read for what it says", async () => {
  const { phone, vault } = await withVault();
  const proved = await proveFor(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE });
  assert.ok(proved.ok);
  const way = await passkeyWay(proved.proved, { prf: prfOf(6), credential: "Y3JlZC1zaXg" });
  assert.ok(way.ok);
  const answering =
    (answers: Record<string, { status: number; json: Record<string, unknown> } | null>): Ask =>
    async (action) =>
      action in answers ? answers[action]! : { status: 404, json: { ok: false, why: "no-such-thing" } };
  const listing = (ids: string[]) => ({ status: 200, json: { ok: true, vault, unlocked: true, ways: ids.map((id) => ({ id, kind: "passkey", credential: "Y3JlZA", made: 1 })) } });
  const mine = way.addition.way.wrapper.id;
  for (const [answer, list, said] of [
    [{ status: 200, json: { ok: true, erasing: "called-off" } }, null, { ok: true, calledOff: true }],
    [{ status: 401, json: { ok: false } }, null, { ok: false, why: "signed-out" }],
    [{ status: 422, json: { ok: false, why: "wrong-secret", left: 2 } }, null, { ok: false, why: "wrong-secret", left: 2 }],
    [{ status: 429, json: { ok: false, why: "too-many", again: 5000 } }, null, { ok: false, why: "too-many", again: 5000 }],
    [{ status: 429, json: { ok: false, why: "slow-down" } }, null, { ok: false, why: "busy" }],
    [{ status: 409, json: { ok: false, why: "another-vault" } }, null, { ok: false, why: "another" }],
    [{ status: 409, json: { ok: false, why: "full" } }, null, { ok: false, why: "full" }],
    [{ status: 404, json: { ok: false, why: "no-vault" } }, null, { ok: false, why: "gone" }],
    // the way proved with is gone: replaced elsewhere, or after this addition was done and its answer lost; the list settles it
    [{ status: 404, json: { ok: false, why: "no-way" } }, listing([]), { ok: false, why: "changed" }],
    [{ status: 404, json: { ok: false, why: "no-way" } }, listing([mine]), { ok: true }],
    // locked here: by a change elsewhere, or after this addition was done and its answer lost; the list settles it
    [{ status: 423, json: { ok: false, why: "locked" } }, listing([mine]), { ok: true }],
    [{ status: 423, json: { ok: false, why: "locked" } }, listing([]), { ok: false, why: "locked" }],
    [{ status: 423, json: { ok: false, why: "locked" } }, null, { ok: false, why: "unknown" }],
    [{ status: 409, json: { ok: false, why: "taken" } }, listing([]), { ok: false, why: "taken" }],
    [null, listing([]), { ok: false, why: "offline" }],
    [null, null, { ok: false, why: "unknown" }],
    [{ status: 500, json: { ok: false } }, listing([]), { ok: false, why: "server" }],
  ] as const) {
    assert.deepEqual(await add(answering({ "vault/add": answer as never, vault: list as never }), way.addition), said, JSON.stringify(answer));
  }
});
