/**
 * Replacing a way in from the app (src/app/door.ts, `prepareReplace` and `replace`; VAULT-7): against the server's own
 * code on Node's SQLite with real keys, wrappers and proofs; and what each answer means, a lost one included. The
 * passphrases are invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { draft, keep, open, prepareReplace, replace, type Ask, type Replacement } from "../src/app/door";
import { act, proofsIn, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { sqlite } from "./sqlremote";

const A = "uaaaaaa2";
const T0 = Date.UTC(2026, 10, 29, 21, 0, 0);
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;
const PASSPHRASE = "seven tidal marmots in a canoe";
const NEXT = "copper kettles hum beneath winter bridges";

function server() {
  const db = sqlite();
  let now = T0;
  const asked: string[] = [];
  const device = async (): Promise<Ask> => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Chrome on Windows", owner: false }, now++, cfg.gate), "ok");
    return async (action, body = {}) => {
      asked.push(action);
      const bytes = new TextEncoder().encode(JSON.stringify(body));
      const proofs = await proofsIn(action, bytes);
      const answer = proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, now++, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
      return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
    };
  };
  return { db, device, asked };
}
/** A vault made and kept by one device, which holds it open. */
async function withVault() {
  const s = server();
  const phone = await s.device();
  const made = await draft(PASSPHRASE);
  assert.ok(made.ok);
  assert.equal(await keep(phone, made.draft), "ok");
  return { s, phone, vault: made.draft.vault.id, code: made.draft.recoveryCode };
}

test("a new passphrase: made here from the old one, sent with its proof; the new one opens the same vault, the old one nothing", async () => {
  const { s, phone, vault } = await withVault();
  // too weak: refused here, and nothing is asked
  s.asked.length = 0;
  const weak = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE }, { kind: "passphrase", passphrase: "short" });
  assert.deepEqual(weak, { ok: false, why: "too-short" });
  assert.deepEqual(s.asked, []);
  const prepared = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE }, { kind: "passphrase", passphrase: NEXT });
  assert.ok(prepared.ok);
  // (the old way's proof is shown to have its wrapper; nothing is replaced yet)
  assert.deepEqual(s.asked, ["vault/way", "vault/unlock"]);
  assert.equal(prepared.replacement.recoveryCode, undefined);
  assert.equal(prepared.replacement.way.wrapper.vault, vault);
  assert.ok((await open(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE })).ok);
  assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
  const laptop = await s.device();
  const opened = await open(laptop, vault, { kind: "passphrase", passphrase: NEXT });
  assert.ok(opened.ok && opened.vault.id === vault);
  const old = await open(laptop, vault, { kind: "passphrase", passphrase: PASSPHRASE });
  assert.ok(!old.ok && old.why === "wrong-secret", JSON.stringify(old));
});

test("a new recovery code: made here and shown before it is sent; the passphrase may stand for a lost code, and the old code opens nothing after", async () => {
  const { s, phone, vault, code } = await withVault();
  const prepared = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE }, { kind: "recovery" });
  assert.ok(prepared.ok);
  const fresh = prepared.replacement.recoveryCode!;
  assert.match(fresh, /^[0-9A-Z]{4}(-[0-9A-Z]{2,4})+$/);
  assert.notEqual(fresh, code);
  // until it is sent, the old code still opens
  const laptop = await s.device();
  assert.ok((await open(laptop, vault, { kind: "recovery", code })).ok);
  assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
  const tablet = await s.device();
  assert.ok((await open(tablet, vault, { kind: "recovery", code: fresh })).ok);
  const old = await open(tablet, vault, { kind: "recovery", code });
  assert.ok(!old.ok && old.why === "wrong-secret");
});

test("a wrong secret to prove with is a wrong try, and nothing is made", async () => {
  const { s, phone, vault } = await withVault();
  const tries = () => (s.db.raw.prepare(`SELECT COUNT(*) AS n FROM tries`).all()[0] as { n: number }).n;
  const wrong = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: "not the passphrase at all" }, { kind: "passphrase", passphrase: NEXT });
  assert.ok(!wrong.ok && wrong.why === "wrong-secret");
  assert.equal(tries(), 1);
});

test("sent twice, the same replacement is done once: the second answer is settled by asking which way is in place", async () => {
  // same kind: the way proved with is gone after the first (404), and the new one is the one in place
  {
    const { phone, vault } = await withVault();
    const prepared = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE }, { kind: "passphrase", passphrase: NEXT });
    assert.ok(prepared.ok);
    assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
    assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
  }
  // the other kind: the new one's id is taken after the first (400), and it is the one in place
  {
    const { phone, vault } = await withVault();
    const prepared = await prepareReplace(phone, vault, { kind: "passphrase", passphrase: PASSPHRASE }, { kind: "recovery" });
    assert.ok(prepared.ok);
    assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
    assert.deepEqual(await replace(phone, prepared.replacement), { ok: true });
  }
});

/** A replacement as sent: its parts invented, for the answers below. */
const made = (): Replacement => ({
  vault: newId(),
  shown: { id: newId(), proof: newToken() },
  way: { wrapper: { v: 1, id: "new-way-id", vault: "v", kind: "passphrase" } as unknown as Replacement["way"]["wrapper"], params: { v: 1, kind: "passphrase" } as unknown as Replacement["way"]["params"], proof: newToken() },
});
/** A server that answers the replacement with `first` and the question about the ways with `then`. */
const answering = (first: { status: number; json?: Record<string, unknown> } | null, then: { status: number; json?: Record<string, unknown> } | null): Ask => async (action) => {
  const answer = action === "vault/replace" ? first : action === "vault/way" ? then : null;
  return answer && { status: answer.status, json: answer.json ?? {} };
};
const ours = { status: 200, json: { id: "new-way-id", params: {} } };
const theirs = { status: 200, json: { id: "the-old-way", params: {} } };

test("what each answer to a replacement means", async () => {
  const cases: [Parameters<typeof answering>[0], Parameters<typeof answering>[1], unknown][] = [
    [{ status: 200, json: { ok: true } }, null, { ok: true }],
    [{ status: 200, json: { ok: true, erasing: "called-off" } }, null, { ok: true, calledOff: true }],
    [{ status: 401 }, null, { ok: false, why: "signed-out" }],
    [{ status: 403, json: { why: "not-admitted" } }, null, { ok: false, why: "signed-out" }],
    [{ status: 422, json: { left: 4 } }, null, { ok: false, why: "wrong-secret", left: 4 }],
    [{ status: 429, json: { why: "slow-down" } }, null, { ok: false, why: "busy" }],
    [{ status: 429, json: { why: "too-many", again: 5000 } }, null, { ok: false, why: "too-many", again: 5000 }],
    // locked here: by another device's change since (another way in of the kind), or by this same one done before
    [{ status: 423 }, theirs, { ok: false, why: "locked" }],
    [{ status: 423 }, ours, { ok: true }],
    [{ status: 423 }, null, { ok: false, why: "unknown" }],
    [{ status: 409 }, null, { ok: false, why: "another" }],
    [{ status: 404, json: { why: "no-vault" } }, null, { ok: false, why: "gone" }],
    // an answer that may hide this same replacement done before: settled by the way in place now
    [null, ours, { ok: true }],
    [null, theirs, { ok: false, why: "offline" }],
    [null, null, { ok: false, why: "unknown" }],
    [{ status: 500 }, ours, { ok: true }],
    [{ status: 500 }, theirs, { ok: false, why: "server" }],
    [{ status: 404, json: { why: "no-way" } }, ours, { ok: true }],
    [{ status: 404, json: { why: "no-way" } }, theirs, { ok: false, why: "changed" }],
    [{ status: 404, json: { why: "no-way" } }, null, { ok: false, why: "unknown" }],
    [{ status: 400, json: { why: "bad-way" } }, ours, { ok: true }],
    [{ status: 400, json: { why: "bad-way" } }, theirs, { ok: false, why: "server" }],
    [{ status: 500 }, { status: 404 }, { ok: false, why: "unknown" }],
  ];
  for (const [first, then, want] of cases) assert.deepEqual(await replace(answering(first, then), made()), want, JSON.stringify([first, then]));
});
