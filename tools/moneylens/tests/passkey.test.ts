/**
 * What the app asks of the browser for a passkey (src/app/passkey.ts), with a stand-in for `navigator.credentials`:
 * what it is asked, and what each kind of answer comes to. Real WebAuthn, with a virtual authenticator in Chrome, is in
 * scripts/check-app.ts. Every credential here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { base64url, fromBase64url, newId } from "../src/core/ids";
import { askPasskey, forgetPasskey, labelHere, makePasskey, passkeysHere, type Credentials } from "../src/app/passkey";
import { prfInput } from "../src/vault/crypto";

const VAULT = newId();
const RP = "money.changle.test";
const CRED = base64url(Uint8Array.from({ length: 20 }, (_, i) => i + 1));
const PRF = Uint8Array.from({ length: 32 }, (_, i) => 200 - i);
const text = (bytes: BufferSource): string => new TextDecoder().decode(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
const raw = (bytes: BufferSource): Uint8Array => (bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));

/** A credential as the browser hands one back: its id, and the PRF extension's report. */
const credential = (id: string, prf: unknown) => ({ rawId: fromBase64url(id)!.buffer, getClientExtensionResults: () => (prf === undefined ? {} : { prf }) });
/** A browser that answers once, and remembers what it was asked. */
function browser(answer: { made?: unknown; got?: unknown; error?: string }) {
  const asked: { create?: CredentialCreationOptions; get?: CredentialRequestOptions } = {};
  const fail = (): never => {
    throw Object.assign(new Error(answer.error), { name: answer.error });
  };
  const credentials = {
    create: async (options: CredentialCreationOptions) => ((asked.create = options), answer.error ? fail() : answer.made),
    get: async (options: CredentialRequestOptions) => ((asked.get = options), answer.error ? fail() : answer.got),
  } as unknown as Credentials;
  return { credentials, asked };
}

test("making a passkey: what the browser is asked, and the PRF's answer when it gives one at once", async () => {
  const { credentials, asked } = browser({ made: credential(CRED, { enabled: true, results: { first: PRF.buffer } }) });
  const made = await makePasskey(credentials, { vault: VAULT, rpId: RP, existing: [CRED, "not base64url!"], name: "MoneyLens vault" });
  assert.deepEqual(made, { ok: true, credential: CRED, prf: PRF });
  const options = asked.create!.publicKey!;
  assert.equal(options.rp.id, RP);
  // (the vault's id, which names nobody, is the user's handle; the person is checked, and nothing is attested)
  assert.equal(text(options.user.id), VAULT);
  assert.deepEqual([options.user.name, options.authenticatorSelection?.userVerification, options.attestation], ["MoneyLens vault", "required", "none"]);
  assert.equal(raw(options.challenge).length, 32);
  // the vault's passkeys are not made again; what is not an id is left out
  assert.deepEqual(options.excludeCredentials!.map((one) => base64url(raw(one.id))), [CRED]);
  const prf = (options.extensions as { prf: { eval: { first: BufferSource } } }).prf;
  assert.deepEqual(raw(prf.eval.first), prfInput(VAULT));
  assert.equal(text(prf.eval.first), `moneylens/v1/prf/${VAULT}`);
});

test("making a passkey: one with a PRF but no answer yet, one without a PRF, and the browser's refusals", async () => {
  assert.deepEqual(await makePasskey(browser({ made: credential(CRED, { enabled: true }) }).credentials, { vault: VAULT, rpId: RP, existing: [], name: "x" }), { ok: true, credential: CRED, prf: null });
  // no PRF: of no use to the vault, and the caller is given its id to have the browser forget it
  for (const report of [undefined, { enabled: false }, {}]) assert.deepEqual(await makePasskey(browser({ made: credential(CRED, report) }).credentials, { vault: VAULT, rpId: RP, existing: [], name: "x" }), { ok: false, why: "no-prf", credential: CRED });
  // an answer of the wrong length is not one
  assert.deepEqual(await makePasskey(browser({ made: credential(CRED, { enabled: false, results: { first: new Uint8Array(16).buffer } }) }).credentials, { vault: VAULT, rpId: RP, existing: [], name: "x" }), { ok: false, why: "no-prf", credential: CRED });
  for (const [error, why] of [
    ["NotAllowedError", "cancelled"],
    ["AbortError", "cancelled"],
    ["InvalidStateError", "exists"],
    ["NotSupportedError", "unsupported"],
    ["SecurityError", "unsupported"],
    ["UnknownError", "failed"],
  ] as const) {
    assert.deepEqual(await makePasskey(browser({ error }).credentials, { vault: VAULT, rpId: RP, existing: [], name: "x" }), { ok: false, why });
  }
  assert.deepEqual(await makePasskey(browser({ made: null }).credentials, { vault: VAULT, rpId: RP, existing: [], name: "x" }), { ok: false, why: "failed" });
});

test("asking a passkey: the vault's passkeys are offered, the person is checked, and the answer is the PRF's 32 bytes", async () => {
  const other = base64url(new Uint8Array(16).fill(9));
  const { credentials, asked } = browser({ got: credential(CRED, { results: { first: PRF } }) });
  const got = await askPasskey(credentials, { vault: VAULT, rpId: RP, ids: [other, CRED] });
  assert.deepEqual(got, { ok: true, credential: CRED, prf: PRF });
  // (a copy: what the caller zeroes is its own)
  assert.ok(got.ok && got.prf !== PRF);
  const options = asked.get!.publicKey!;
  assert.deepEqual([options.rpId, options.userVerification], [RP, "required"]);
  assert.deepEqual(options.allowCredentials!.map((one) => base64url(raw(one.id))), [other, CRED]);
  assert.deepEqual(raw((options.extensions as { prf: { eval: { first: BufferSource } } }).prf.eval.first), prfInput(VAULT));
  // no PRF's answer (a browser, or a phone used through another device, that does not pass it on): nothing to show
  assert.deepEqual(await askPasskey(browser({ got: credential(CRED, {}) }).credentials, { vault: VAULT, rpId: RP, ids: [CRED] }), { ok: false, why: "no-prf" });
  // a credential that was not asked for is not taken
  assert.deepEqual(await askPasskey(browser({ got: credential(other, { results: { first: PRF } }) }).credentials, { vault: VAULT, rpId: RP, ids: [CRED] }), { ok: false, why: "failed" });
  assert.deepEqual(await askPasskey(browser({ error: "NotAllowedError" }).credentials, { vault: VAULT, rpId: RP, ids: [CRED] }), { ok: false, why: "cancelled" });
  // nothing to ask for, nothing asked
  const none = browser({ got: credential(CRED, { results: { first: PRF } }) });
  assert.deepEqual(await askPasskey(none.credentials, { vault: VAULT, rpId: RP, ids: ["not base64url!"] }), { ok: false, why: "failed" });
  assert.equal(none.asked.get, undefined);
});

test("the browser is told of a passkey taken away where it can be, and nothing breaks where it cannot; whether passkeys can be made here", async () => {
  const told: unknown[] = [];
  const kept = (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential;
  try {
    delete (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential;
    await forgetPasskey(RP, CRED);
    assert.equal(await passkeysHere(), "no");
    (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential = { signalUnknownCredential: async (it: unknown) => void told.push(it) };
    await forgetPasskey(RP, CRED);
    assert.deepEqual(told, [{ rpId: RP, credentialId: CRED }]);
    (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential = {
      signalUnknownCredential: async () => {
        throw new Error("no");
      },
    };
    await forgetPasskey(RP, CRED);
  } finally {
    (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential = kept;
  }
  assert.equal(labelHere("Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"), "Safari on iPhone");
});
