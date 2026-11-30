/**
 * Passkeys, as far as the browser goes (ARCH-7; assessment 1.21): making one for the vault, asking one for its secret,
 * and telling the browser of one the vault no longer has. Nothing here talks to the server; door.ts does that with
 * what these give back.
 *
 * A passkey's secret is the 32 bytes its PRF extension gives for this vault's words (vault/crypto.ts, `prfInput`). The
 * server is never shown them: what it sees is a proof made from them (vault/proof.ts), as for the passphrase. So the
 * server does not check WebAuthn's signature, and the challenge is random bytes made here: no part of what is decided
 * rests on the signature. The PRF's answer does, and only the passkey can give it, after the person is checked
 * (`userVerification: "required"`; the authenticator's PRF with checking is a different one from its PRF without).
 *
 * The browser is passed in (`Credentials`), so that the tests can stand in for it.
 */
import { labelOf } from "../core/label";
import { base64url, fromBase64url } from "../core/ids";
import { prfInput } from "../vault/crypto";

/** The two calls of the browser's `navigator.credentials` used here. */
export type Credentials = Pick<CredentialsContainer, "create" | "get">;

/** How long the browser may wait for the person, in milliseconds. */
const PATIENCE = 120_000;

/** The PRF extension's answer, as the browser reports it: whether the passkey has one, and its 32 bytes, when it gave them. */
type PrfOut = { enabled?: boolean; results?: { first?: BufferSource } };

const bytesOf = (source: BufferSource | undefined): Uint8Array | null => {
  if (source === undefined) return null;
  const bytes = source instanceof ArrayBuffer ? new Uint8Array(source) : new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  return bytes.length === 32 ? bytes.slice() : null;
};

const prfOf = (credential: PublicKeyCredential): PrfOut | undefined => {
  try {
    return (credential.getClientExtensionResults() as { prf?: PrfOut }).prf;
  } catch {
    return undefined;
  }
};

/** Why the browser gave nothing: the person said no or let it pass ("cancelled"), the passkey is there already ("exists"), or it cannot here. */
function whyOf(error: unknown): "cancelled" | "exists" | "unsupported" | "failed" {
  const name = typeof error === "object" && error !== null ? (error as { name?: unknown }).name : undefined;
  if (name === "NotAllowedError" || name === "AbortError") return "cancelled";
  if (name === "InvalidStateError") return "exists";
  if (name === "NotSupportedError" || name === "SecurityError") return "unsupported";
  return "failed";
}

const random = (): Uint8Array => crypto.getRandomValues(new Uint8Array(32));
const descriptors = (ids: readonly string[]): PublicKeyCredentialDescriptor[] =>
  ids.flatMap((id) => {
    const raw = fromBase64url(id);
    return raw ? [{ type: "public-key" as const, id: raw as BufferSource }] : [];
  });

/**
 * The name a passkey is given in the vault's list, so that its owner tells one from another: this device's browser and
 * system, in the same few words the list of devices uses ("Safari on iPhone").
 */
export const labelHere = (userAgent: string): string => labelOf(userAgent);

/**
 * Makes a passkey for the vault on this device, or on whatever the browser offers. `existing`: the vault's passkeys,
 * which the browser is asked not to make again ("exists": one of them is here already, synced from another device
 * perhaps). The PRF is asked for at once; `prf` is null when the browser made the passkey but gave no answer yet (then
 * `askPasskey`, once, gives it). "no-prf": the passkey cannot give one at all, and is of no use to the vault: the caller
 * tells the browser to forget it (`forgetPasskey`).
 */
export async function makePasskey(
  credentials: Credentials,
  ask: { vault: string; rpId: string; existing: readonly string[]; name: string },
): Promise<{ ok: true; credential: string; prf: Uint8Array | null } | { ok: false; why: "cancelled" | "exists" | "no-prf" | "unsupported" | "failed"; credential?: string }> {
  const publicKey: PublicKeyCredentialCreationOptions & { hints?: string[] } = {
    rp: { id: ask.rpId, name: "MoneyLens" },
    // (the vault's id, which names nobody: one passkey of a vault for each place passkeys are kept, the same again replacing it)
    user: { id: new TextEncoder().encode(ask.vault) as BufferSource, name: ask.name, displayName: ask.name },
    challenge: random() as BufferSource,
    pubKeyCredParams: [
      { type: "public-key", alg: -7 },
      { type: "public-key", alg: -257 },
    ],
    timeout: PATIENCE,
    attestation: "none",
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    excludeCredentials: descriptors(ask.existing),
    hints: ["client-device"],
    extensions: { prf: { eval: { first: prfInput(ask.vault) as BufferSource } } } as AuthenticationExtensionsClientInputs,
  };
  let made: Credential | null;
  try {
    made = await credentials.create({ publicKey });
  } catch (error) {
    return { ok: false, why: whyOf(error) };
  }
  if (typeof made !== "object" || made === null || !("rawId" in made)) return { ok: false, why: "failed" };
  const credential = base64url(new Uint8Array((made as PublicKeyCredential).rawId));
  const prf = prfOf(made as PublicKeyCredential);
  const first = bytesOf(prf?.results?.first);
  if (first) return { ok: true, credential, prf: first };
  return prf?.enabled === true ? { ok: true, credential, prf: null } : { ok: false, why: "no-prf", credential };
}

/**
 * Asks one of the vault's passkeys for its secret: the browser lets the person pick among `ids` (those of them it has)
 * and checks them. `credential`: which one answered. "no-prf": it answered without its PRF (a browser, or a phone used
 * through another device, that does not pass it on); nothing is to be shown to the server then.
 */
export async function askPasskey(
  credentials: Credentials,
  ask: { vault: string; rpId: string; ids: readonly string[] },
): Promise<{ ok: true; credential: string; prf: Uint8Array } | { ok: false; why: "cancelled" | "no-prf" | "unsupported" | "failed" }> {
  const allowCredentials = descriptors(ask.ids);
  if (allowCredentials.length === 0) return { ok: false, why: "failed" };
  let got: Credential | null;
  try {
    got = await credentials.get({
      publicKey: { challenge: random() as BufferSource, rpId: ask.rpId, allowCredentials, userVerification: "required", timeout: PATIENCE, extensions: { prf: { eval: { first: prfInput(ask.vault) as BufferSource } } } as AuthenticationExtensionsClientInputs },
    });
  } catch (error) {
    const why = whyOf(error);
    return { ok: false, why: why === "exists" ? "failed" : why };
  }
  if (typeof got !== "object" || got === null || !("rawId" in got)) return { ok: false, why: "failed" };
  const credential = base64url(new Uint8Array((got as PublicKeyCredential).rawId));
  if (!ask.ids.includes(credential)) return { ok: false, why: "failed" };
  const prf = bytesOf(prfOf(got as PublicKeyCredential)?.results?.first);
  return prf ? { ok: true, credential, prf } : { ok: false, why: "no-prf" };
}

/**
 * Tells the browser that the vault no longer has this passkey, so that where it keeps passkeys it can drop it (WebAuthn's
 * signals). Best effort: a browser without them keeps it, and it opens nothing.
 */
export async function forgetPasskey(rpId: string, credential: string): Promise<void> {
  const signal = (globalThis.PublicKeyCredential as unknown as { signalUnknownCredential?: (it: { rpId: string; credentialId: string }) => Promise<void> } | undefined)?.signalUnknownCredential;
  if (typeof signal !== "function") return;
  try {
    await signal.call(globalThis.PublicKeyCredential, { rpId, credentialId: credential });
  } catch {
    // (nothing to do: it opens nothing either way)
  }
}

/**
 * Whether passkeys can be made here at all: "no" without WebAuthn, or where the browser says it has no PRF; "yes" where
 * it says it has; "maybe" where it does not say (making one finds out).
 */
export async function passkeysHere(): Promise<"yes" | "maybe" | "no"> {
  const kind = (globalThis as { PublicKeyCredential?: { getClientCapabilities?: () => Promise<Record<string, boolean>> } }).PublicKeyCredential;
  if (kind === undefined || typeof navigator === "undefined" || !navigator.credentials) return "no";
  try {
    const said = typeof kind.getClientCapabilities === "function" ? await kind.getClientCapabilities() : null;
    const prf = said?.["extension:prf"];
    return prf === true ? "yes" : prf === false ? "no" : "maybe";
  } catch {
    return "maybe";
  }
}
