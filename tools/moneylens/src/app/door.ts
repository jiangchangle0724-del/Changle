/**
 * The door: everything between "a browser opens the app" and "the vault is open", as plain
 * functions over one way of asking the server (`Ask`). No screen is in here and no storage; the
 * screens (web/app) call these and say what came back.
 *
 * In order: finishing a sign-in (the handoff code in the address, traded for a session);
 * asking where things stand (signed out, no vault yet, a vault that is locked); making a vault
 * (here on the device, then kept on the server with its two ways in); opening one (the proof,
 * then the wrapper: assessment 1.9), by the passphrase, the recovery code or a passkey; locking;
 * replacing a way in: a new passphrase or a new recovery code (VAULT-7), made here and sent with
 * the proof of a way that may stand for it; and adding and taking away passkeys (ARCH-7, 1.21),
 * each with the proof of the passphrase or the code. What the browser does with a passkey is in
 * passkey.ts; what comes here is its secret.
 *
 * What comes from the server is checked before it is used, every time: a proof's parameters
 * before a proof is made from them (`isProofParams`: a server asking for a cheap proof is asking
 * for a cheap way to test guesses), and a wrapper before the secret is tried on it. A wrapper is
 * never kept: it is used once, here, and dropped.
 */
import { createVault, isWrapper, rewrap, unlock, type OpenVault, type Secret, type Wrapper } from "../vault/crypto";
import { weakness, type Weak } from "../vault/passphrase";
import { isProofParams, newProof, proofOf, type ProofParams } from "../vault/proof";
import { CONSENT_ITEMS, type ConsentItem } from "../core/consent";
import { isId, newId } from "../core/ids";

/**
 * One request to the server's /api: what came back, or null when nothing did (no network, no answer in time, an
 * answer that was not one). `parting` is for a request made as the page goes away: the browser is asked to send it
 * even so, and nobody waits for the answer.
 */
export type Ask = (action: string, body?: unknown, parting?: boolean) => Promise<{ status: number; json: Record<string, unknown> } | null>;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** How long a request may take before it counts as no answer. Shorter than the store's own patience (README, "The store"). */
export const ASK_MS = 20_000;

/** `Ask` over `fetch`, to this origin's own /api, with the session's cookie, which the browser sends and this code never sees. */
export function askOver(fetcher: typeof fetch = (input, init) => fetch(input, init), base = "/api", patience = ASK_MS): Ask {
  return async (action, body = {}, parting = false) => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), patience);
    try {
      const answer = await fetcher(`${base}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store", redirect: "error", keepalive: parting, signal: stop.signal });
      const json: unknown = await answer.json().catch(() => null);
      return { status: answer.status, json: isRecord(json) ? json : {} };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

// ---------------------------------------------------------------------------------------------
// Signing in
// ---------------------------------------------------------------------------------------------

/** The handoff code the main site sent the browser back with, in the address's fragment (`#h=<code>`), or null. */
export function codeIn(fragment: string): string | null {
  const found = /^#h=([A-Za-z0-9_-]{20,128})$/.exec(fragment);
  return found ? found[1]! : null;
}

/**
 * How a sign-in ended. "code": the code did not trade (used, out of time, or not this browser's: the sign-in starts
 * over). "try-again": the server turned it away for a reason that has passed (assessment 1.8). "offline": no answer.
 */
export type Entered = "ok" | "code" | "not-admitted" | "closed" | "too-many" | "slow-down" | "try-again" | "offline" | "server";

/** Trades the handoff code for a session. The session is a cookie this code never sees. */
export async function enter(ask: Ask, code: string): Promise<Entered> {
  const answer = await ask("session", { code });
  if (!answer) return "offline";
  if (answer.status === 200 && answer.json.ok === true) return "ok";
  if (answer.status === 401 || answer.status === 400) return "code";
  if (answer.status === 403) return answer.json.why === "not-admitted" ? "not-admitted" : answer.json.why === "closed" ? "closed" : "server";
  // ("slow-down": too many requests from this address in a minute; anything else: this account's dozen sign-ins an hour)
  if (answer.status === 429) return answer.json.why === "slow-down" ? "slow-down" : "too-many";
  if (answer.status === 503 && answer.json.why === "try-again") return "try-again";
  return "server";
}

// ---------------------------------------------------------------------------------------------
// Where things stand
// ---------------------------------------------------------------------------------------------

export type Standing =
  | { at: "signed-out"; why: "no-session" | "not-admitted" | "closed" }
  | { at: "no-vault"; consent: ConsentItem[]; closing: number | null }
  | { at: "vault"; vault: string; kinds: string[]; passkeys: Passkey[]; unlocked: boolean; consent: ConsentItem[]; closing: number | null }
  | { at: "trouble"; why: "offline" | "server" | "busy" };

/** A passkey of the vault, as any signed-in device is told of it: its way in's id, its credential's id, its label, when it was added. */
export type Passkey = { id: string; credential: string; label: string | null; made: number };

/** The passkeys in the server's list of the ways in: those that are whole, the rest left out. */
function passkeysIn(ways: unknown[]): Passkey[] {
  return ways.flatMap((way) => {
    if (!isRecord(way) || way.kind !== "passkey" || typeof way.id !== "string" || typeof way.credential !== "string" || !/^[A-Za-z0-9_-]{1,1400}$/.test(way.credential)) return [];
    const label = typeof way.label === "string" && way.label.length <= 120 ? way.label : null;
    return [{ id: way.id, credential: way.credential, label, made: typeof way.made === "number" ? way.made : 0 }];
  });
}

/** Asks the server where this browser stands: signed in or not, and whether there is a vault. */
export async function standing(ask: Ask): Promise<Standing> {
  const answer = await ask("vault");
  if (!answer) return { at: "trouble", why: "offline" };
  if (answer.status === 401) return { at: "signed-out", why: "no-session" };
  if (answer.status === 403) return answer.json.why === "not-admitted" || answer.json.why === "closed" ? { at: "signed-out", why: answer.json.why } : { at: "trouble", why: "server" };
  // (too many requests from this address in a minute: nothing is wrong with the server, and in a minute it can be asked again)
  if (answer.status === 429) return { at: "trouble", why: "busy" };
  if (answer.status !== 200 || answer.json.ok !== true) return { at: "trouble", why: "server" };
  const { vault, ways, unlocked } = answer.json;
  // (what the account has still to agree to: CON-1, 1.22; a server that does not say is taken as asking for nothing)
  const consent = Array.isArray(answer.json.consent) ? CONSENT_ITEMS.filter((item) => (answer.json.consent as unknown[]).includes(item)) : [];
  // (MoneyLens is closing, from when: ADM-5; a server that does not say is not closing)
  const closing = typeof answer.json.closing === "number" && Number.isSafeInteger(answer.json.closing) && answer.json.closing > 0 ? answer.json.closing : null;
  if (vault === null) return { at: "no-vault", consent, closing };
  if (typeof vault !== "string" || !Array.isArray(ways)) return { at: "trouble", why: "server" };
  const kinds = ways.map((way: unknown) => (isRecord(way) && typeof way.kind === "string" ? way.kind : "")).filter(Boolean);
  return { at: "vault", vault, kinds, passkeys: passkeysIn(ways), unlocked: unlocked === true, consent, closing };
}

// ---------------------------------------------------------------------------------------------
// Making a vault
// ---------------------------------------------------------------------------------------------

/** D1′: no personally held secret. Raw bytes survive only while this in-memory draft awaits a reply. */
export type AccountDraft = { vault: OpenVault };
const accountDrafts = new WeakMap<AccountDraft, Uint8Array<ArrayBuffer>>();

export async function draftAccount(): Promise<AccountDraft> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  try {
    const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
    const made = { vault: { id: newId(), key } };
    accountDrafts.set(made, bytes);
    return made;
  } catch (error) {
    bytes.fill(0);
    throw error;
  }
}

/**
 * A vault that exists on this device only: its key, its two wrappers with a proof for each, and the recovery code.
 * The screen shows the code and has the person keep it before the vault is sent to the server (`keep`), so that a
 * vault the server holds is always one whose recovery code somebody was shown.
 */
export type Draft = {
  vault: OpenVault;
  recoveryCode: string;
  ways: { wrapper: Wrapper; params: ProofParams; proof: string }[];
};

/** Makes a vault here, from a passphrase. Nothing is sent. A passphrase that is too weak makes none (VAULT-7). */
export async function draft(passphrase: string): Promise<{ ok: true; draft: Draft } | { ok: false; why: Weak }> {
  const created = await createVault(passphrase);
  if (!created.ok) return created;
  const secrets: Secret[] = [
    { kind: "passphrase", passphrase },
    { kind: "recovery", code: created.recoveryCode },
  ];
  const ways: Draft["ways"] = [];
  for (const [i, wrapper] of created.wrappers.entries()) {
    const proved = await newProof(created.vault.id, secrets[i]!);
    if (!proved || wrapper.kind !== secrets[i]!.kind) throw new Error("door: a new vault's ways in could not be made");
    ways.push({ wrapper, ...proved });
  }
  return { ok: true, draft: { vault: created.vault, recoveryCode: created.recoveryCode, ways } };
}

/**
 * Has the server keep a drafted vault. Sending the same draft again is safe: the server answers a vault it already
 * holds as it answered the first time. "another": this account already has another vault (made on another device
 * since this page was opened): this draft is to be dropped, and that vault opened.
 */
export async function keep(ask: Ask, made: Draft | AccountDraft): Promise<"ok" | "another" | "consent" | "signed-out" | "busy" | "offline" | "server"> {
  const bytes = accountDrafts.get(made);
  const discard = (): void => { bytes?.fill(0); accountDrafts.delete(made); };
  const ways = "ways" in made ? made.ways : bytes ? [{ kind: "account", key: btoa(String.fromCharCode(...bytes)) }] : null;
  if (!ways) return "server";
  const answer = await ask("vault/start", { vault: made.vault.id, ways });
  if (!answer) return "offline";
  if (answer.status === 200 && answer.json.ok === true && answer.json.vault === made.vault.id) {
    discard();
    return "ok";
  }
  if (answer.status === 409) { discard(); return "another"; }
  // (the account has not agreed to what MoneyLens asks, or to a newer version of it: asked first, then made again)
  if (answer.status === 428) { discard(); return "consent"; }
  if (answer.status === 401 || answer.status === 403) { discard(); return "signed-out"; }
  // (too many requests from this address in a minute: nothing was kept, and nothing is wrong with the server)
  if (answer.status === 429) return "busy";
  return "server";
}

// ---------------------------------------------------------------------------------------------
// Opening a vault
// ---------------------------------------------------------------------------------------------

/**
 * How opening went. Opened, `calledOff`: an erasing was asked for, and showing the proof called it off (the server
 * does that, erase.ts); the person is to be told.
 *
 * - "wrong-secret": the server says the proof was wrong, so the passphrase or the code was. `left`: how many more
 *   may be wrong before a wait.
 * - "too-many": too many wrong ones for this account; `again` is how long to wait, in milliseconds.
 * - "no-secret": what was typed is not a secret of that kind at all (a recovery code with a symbol missing).
 * - "no-way": the vault has no way in of that kind.
 * - "unsupported": what the server sent is not something this version can use (a newer format, or parameters
 *   outside what is accepted). The secret may well be right. Nothing was shown to the server.
 * - "changed": the proof was right and the wrapper that came back does not open under the same secret, or is not
 *   this vault's. The ways in were altered where they are stored. Never to be shown as a wrong passphrase.
 * - "busy": too many requests from this address in a minute. Nothing was tried; in a minute it can be.
 */
export type Opened =
  | { ok: true; vault: OpenVault; calledOff?: true }
  | { ok: false; why: "wrong-secret"; left: number | null }
  | { ok: false; why: "too-many"; again: number }
  | { ok: false; why: "no-secret" | "no-way" | "unsupported" | "changed" | "busy" | "signed-out" | "offline" | "server" };

/** A proof shown and taken: the way in's id, the proof, the wrapper that came back (checked as a wrapper, of the secret's kind, not yet opened). */
type Shown = { ok: true; id: string; proof: string; wrapper: Wrapper; calledOff: boolean } | Exclude<Opened, { ok: true }>;

/** Storage may be disabled, unavailable or empty: that device simply asks as a stranger. */
function knownFor(vault: string): { known?: string } {
  try {
    const known = localStorage.getItem(`moneylens.known.${vault}`);
    return typeof known === "string" && /^[A-Za-z0-9_-]{43}$/.test(known) ? { known } : {};
  } catch {
    return {};
  }
}

/**
 * Asks for the proof's parameters of the secret's way in, and shows the proof: the server gives back the wrapper, and
 * counts the session as unlocked. A passkey's way in is named by its id (`passkey`), the others by their kind.
 */
async function showProof(ask: Ask, vault: string, secret: Secret, passkey?: string): Promise<Shown> {
  if (secret.kind === "passkey" ? passkey === undefined : passkey !== undefined) return { ok: false, why: "no-way" };
  const way = await ask("vault/way", secret.kind === "passkey" ? { id: passkey } : { kind: secret.kind });
  if (!way) return { ok: false, why: "offline" };
  if (way.status === 401 || way.status === 403) return { ok: false, why: "signed-out" };
  if (way.status === 404) return { ok: false, why: "no-way" };
  if (way.status === 429) return { ok: false, why: "busy" };
  if (way.status !== 200 || typeof way.json.id !== "string" || (passkey !== undefined && way.json.id !== passkey)) return { ok: false, why: "server" };
  const params = way.json.params;
  if (!isProofParams(params) || params.kind !== secret.kind) return { ok: false, why: "unsupported" };
  const proof = await proofOf(vault, params, secret);
  if (proof === null) return { ok: false, why: "no-secret" };

  const shown = await ask("vault/unlock", { id: way.json.id, proof, ...knownFor(vault) });
  if (!shown) return { ok: false, why: "offline" };
  if (shown.status === 401 || shown.status === 403) return { ok: false, why: "signed-out" };
  if (shown.status === 422) return { ok: false, why: "wrong-secret", left: typeof shown.json.left === "number" ? shown.json.left : null };
  // (too many requests from this address is not too many wrong tries: nothing was tried)
  if (shown.status === 429 && shown.json.why === "slow-down") return { ok: false, why: "busy" };
  if (shown.status === 429) return { ok: false, why: "too-many", again: typeof shown.json.again === "number" && shown.json.again > 0 ? shown.json.again : 60_000 };
  if (shown.status === 404) return { ok: false, why: "no-way" };
  if (shown.status !== 200) return { ok: false, why: "server" };
  const wrapper = shown.json.wrapper;
  if (!isWrapper(wrapper)) return { ok: false, why: "unsupported" };
  if (wrapper.kind !== secret.kind) return { ok: false, why: "changed" };
  try {
    if (typeof shown.json.known === "string" && /^[A-Za-z0-9_-]{43}$/.test(shown.json.known)) localStorage.setItem(`moneylens.known.${vault}`, shown.json.known);
  } catch {
    // The proof still opened the vault when storage is unavailable.
  }
  return { ok: true, id: way.json.id, proof, wrapper, calledOff: shown.json.erasing === "called-off" };
}

/**
 * Opens the vault with one of its secrets: asks for the proof's parameters, shows the proof, and opens the wrapper that
 * comes back. A passkey's secret comes with the id of its way in (`passkey`).
 */
export async function open(ask: Ask, vault: string, secret?: Secret, passkey?: string): Promise<Opened> {
  if (!secret) return openAccount(ask, vault);
  const shown = await showProof(ask, vault, secret, passkey);
  if (!shown.ok) return shown;
  const opened = await unlock(shown.wrapper, secret, vault);
  if (opened.ok) return shown.calledOff ? { ...opened, calledOff: true } : opened;
  return { ok: false, why: opened.why === "unsupported" ? "unsupported" : "changed" };
}

/** Account sign-in opens this exact vault. The imported key cannot be exported or persisted by this code. */
async function openAccount(ask: Ask, vault: string): Promise<Opened> {
  if (!isId(vault)) return { ok: false, why: "server" };
  const answer = await ask("vault/open", { vault });
  if (!answer) return { ok: false, why: "offline" };
  if (answer.status === 401 || answer.status === 403) return { ok: false, why: "signed-out" };
  if (answer.status === 429) return { ok: false, why: "busy" };
  if (answer.status === 404 || answer.status === 409) return { ok: false, why: "no-way" };
  if (answer.status !== 200 || answer.json.ok !== true || typeof answer.json.key !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(answer.json.key)) return { ok: false, why: "server" };
  const raw = Uint8Array.from(atob(answer.json.key), (c) => c.charCodeAt(0));
  try {
    if (raw.length !== 32 || btoa(String.fromCharCode(...raw)) !== answer.json.key) return { ok: false, why: "server" };
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    return { ok: true, vault: { id: vault, key } };
  } finally {
    raw.fill(0);
  }
}

// ---------------------------------------------------------------------------------------------
// Replacing a way in (VAULT-7): a new passphrase, a new recovery code
// ---------------------------------------------------------------------------------------------

/**
 * A new way in, made on this device and proven to open the vault, waiting to be sent (`replace`): the way the person
 * proved with (`shown`: its id and the proof), and the new one (its wrapper, its proof's fresh parameters and the
 * proof). For a new recovery code, the code, to be shown and written down before it is sent: once the server has the
 * new one, the old code opens nothing.
 */
export type Replacement = { vault: string; shown: { id: string; proof: string }; way: { wrapper: Wrapper; params: ProofParams; proof: string }; recoveryCode?: string };

export type Prepared = { ok: true; replacement: Replacement } | { ok: false; why: Weak } | Exclude<Opened, { ok: true }>;

/**
 * Makes a new way in here: shows the server the proof of the way the person proves with (`by`: the passphrase, or the
 * recovery code), which gives back its wrapper as opening does, and wraps the same vault key under the new secret
 * (`rewrap`): a new passphrase, or a new recovery code made here. Its proof is made with fresh parameters. Nothing is
 * replaced yet, and nothing of the new secret has left the device. A new passphrase too weak is refused before
 * anything is asked (VAULT-7).
 */
export async function prepareReplace(ask: Ask, vault: string, by: Secret, to: { kind: "passphrase"; passphrase: string } | { kind: "recovery" }): Promise<Prepared> {
  if (to.kind === "passphrase") {
    const weak = weakness(to.passphrase);
    if (weak) return { ok: false, why: weak };
  }
  const shown = await showProof(ask, vault, by);
  if (!shown.ok) return shown;
  // (a wrapper for another vault, or one that does not open under the secret the server took the proof of, was changed where it is kept)
  if (shown.wrapper.vault !== vault) return { ok: false, why: "changed" };
  const made = await rewrap(shown.wrapper, by, to);
  if (!made.ok) return { ok: false, why: made.why === "wrong-secret" ? "changed" : made.why === "unsupported" ? "unsupported" : made.why };
  const secret: Secret = to.kind === "passphrase" ? { kind: "passphrase", passphrase: to.passphrase } : { kind: "recovery", code: made.recoveryCode! };
  const proved = await newProof(vault, secret);
  // (it can always be made for a secret made or checked here; if not, nothing has been sent, and nothing is replaced)
  if (!proved) return { ok: false, why: "server" };
  return { ok: true, replacement: { vault, shown: { id: shown.id, proof: shown.proof }, way: { wrapper: made.wrapper, ...proved }, ...(made.recoveryCode ? { recoveryCode: made.recoveryCode } : {}) } };
}

/**
 * How a replacement went. `calledOff`: an erasing was asked for, and the proof called it off. "wrong-secret", "too-many"
 * and "busy" as for opening. "locked": this session no longer holds the vault open (it locked, or another session
 * replaced a way in first): nothing was replaced, and the vault is to be opened again. "gone": the vault is gone.
 * "another": the account holds another vault now. "changed": the way proved with is no longer there, and the new one is
 * not either: a way in was replaced from elsewhere meanwhile. "unknown": no answer came, or one that could hide this
 * replacement done before, and asking where the ways in stand did not settle it: sending the same replacement again
 * does (`replace`). "offline" and "server": it was not done, and the same replacement may be sent again.
 */
export type ReplaceResult =
  | { ok: true; calledOff?: true }
  | { ok: false; why: "wrong-secret"; left: number | null }
  | { ok: false; why: "too-many"; again: number }
  | { ok: false; why: "locked" | "gone" | "another" | "changed" | "signed-out" | "busy" | "unknown" | "offline" | "server" };

/**
 * Has the server replace the way in with the new one made here. An answer may hide this same replacement done before,
 * by a send whose answer was lost: the way proved with is gone then (404, when it was of the new one's kind) or the new
 * one's id is taken (400, when it was the other kind), and an error or no answer says nothing either way. For those it
 * asks which way in of the new one's kind the vault holds now: the new one, and it is done; another, and it is not.
 * Sending the same replacement again is safe, then: done once, it is not done twice.
 */
export async function replace(ask: Ask, made: Replacement): Promise<ReplaceResult> {
  const answer = await ask("vault/replace", { vault: made.vault, id: made.shown.id, proof: made.shown.proof, way: made.way, ...knownFor(made.vault) });
  /** Which way in of the new one's kind the vault holds now: this one, another, or not known (no answer). */
  const inPlace = async (): Promise<"ours" | "other" | "unknown"> => {
    const now = await ask("vault/way", { kind: made.way.wrapper.kind });
    if (now === null || now.status !== 200 || typeof now.json.id !== "string") return "unknown";
    return now.json.id === made.way.wrapper.id ? "ours" : "other";
  };
  if (answer) {
    if (answer.status === 200 && answer.json.ok === true) return answer.json.erasing === "called-off" ? { ok: true, calledOff: true } : { ok: true };
    if (answer.status === 401 || answer.status === 403) return { ok: false, why: "signed-out" };
    if (answer.status === 422) return { ok: false, why: "wrong-secret", left: typeof answer.json.left === "number" ? answer.json.left : null };
    if (answer.status === 429 && answer.json.why === "slow-down") return { ok: false, why: "busy" };
    if (answer.status === 429) return { ok: false, why: "too-many", again: typeof answer.json.again === "number" && answer.json.again > 0 ? answer.json.again : 60_000 };
    if (answer.status === 423) {
      // (locked here: by a change made on another device since, or by this same replacement done before, its answer lost)
      const now = await inPlace();
      return now === "ours" ? { ok: true } : { ok: false, why: now === "unknown" ? "unknown" : "locked" };
    }
    if (answer.status === 409) return { ok: false, why: "another" };
    if (answer.status === 404 && answer.json.why === "no-vault") return { ok: false, why: "gone" };
  }
  const now = await inPlace();
  if (now === "ours") return { ok: true };
  if (now === "unknown") return { ok: false, why: "unknown" };
  // (the vault holds another way in of that kind: this replacement was not done)
  if (answer === null) return { ok: false, why: "offline" };
  if (answer.status >= 500) return { ok: false, why: "server" };
  return { ok: false, why: answer.status === 404 ? "changed" : "server" };
}

// ---------------------------------------------------------------------------------------------
// Passkeys (ARCH-7; assessment 1.21): added and taken away with the proof of the passphrase or the code
// ---------------------------------------------------------------------------------------------

/**
 * The passphrase or the recovery code, just proved to the server, held for the next step of adding a passkey: the way
 * in's id and its proof (shown again with the new passkey: a right proof is not a try), and its wrapper, which the new
 * passkey's is made from. Dropped once the passkey is added, or when the person goes back.
 */
export type Proved = { vault: string; by: Secret; shown: { id: string; proof: string }; wrapper: Wrapper };

/** Proves the passphrase or the code (`by`), as opening does, and holds what came back for adding a passkey. */
export async function proveFor(ask: Ask, vault: string, by: Secret): Promise<{ ok: true; proved: Proved } | Exclude<Opened, { ok: true }>> {
  if (by.kind === "passkey") return { ok: false, why: "no-way" };
  const shown = await showProof(ask, vault, by);
  if (!shown.ok) return shown;
  if (shown.wrapper.vault !== vault) return { ok: false, why: "changed" };
  return { ok: true, proved: { vault, by, shown: { id: shown.id, proof: shown.proof }, wrapper: shown.wrapper } };
}

/** A passkey's way in, made here from the way proved and the passkey's secret, waiting to be sent (`add`). */
export type Addition = { vault: string; shown: { id: string; proof: string }; way: { wrapper: Wrapper; params: ProofParams; proof: string } };

/**
 * Wraps the vault key under the passkey's secret (`rewrap`, from the wrapper of the way proved) and makes the new way's
 * proof with fresh parameters. Nothing is sent. "changed": the wrapper does not open under the secret the server took
 * the proof of.
 */
export async function passkeyWay(proved: Proved, passkey: { prf: Uint8Array; credential: string; label?: string }): Promise<{ ok: true; addition: Addition } | { ok: false; why: "changed" | "unsupported" | "server" }> {
  const made = await rewrap(proved.wrapper, proved.by, { kind: "passkey", prf: passkey.prf, credential: passkey.credential, ...(passkey.label ? { label: passkey.label } : {}) });
  if (!made.ok) return { ok: false, why: made.why === "unsupported" ? "unsupported" : "changed" };
  const proof = await newProof(proved.vault, { kind: "passkey", prf: passkey.prf });
  if (!proof) return { ok: false, why: "server" };
  return { ok: true, addition: { vault: proved.vault, shown: proved.shown, way: { wrapper: made.wrapper, ...proof } } };
}

/**
 * How a change to the passkeys went. "wrong-secret", "too-many", "busy", "locked", "gone", "another", "unknown", "offline"
 * and "server" as for a replacement. "taken": the vault has that passkey already. "full": it has as many as it may.
 * "changed": the way proved with is no longer there (replaced from elsewhere meanwhile).
 */
export type PasskeyResult =
  | { ok: true; calledOff?: true }
  | { ok: false; why: "wrong-secret"; left: number | null }
  | { ok: false; why: "too-many"; again: number }
  | { ok: false; why: "locked" | "gone" | "another" | "taken" | "full" | "changed" | "no-secret" | "unsupported" | "signed-out" | "busy" | "unknown" | "offline" | "server" };

/** Is there a way in with this id among the vault's ways in now? Null when the server did not say. */
async function listed(ask: Ask, id: string): Promise<boolean | null> {
  const now = await ask("vault");
  if (now === null || now.status !== 200 || !Array.isArray(now.json.ways)) return null;
  return now.json.ways.some((way: unknown) => isRecord(way) && way.id === id);
}

/** What the answers to a change of the ways in that both kinds of change share say, or null for those each reads itself. */
function sharedAnswer(answer: { status: number; json: Record<string, unknown> }): PasskeyResult | null {
  if (answer.status === 200 && answer.json.ok === true) return answer.json.erasing === "called-off" ? { ok: true, calledOff: true } : { ok: true };
  if (answer.status === 401 || answer.status === 403) return { ok: false, why: "signed-out" };
  if (answer.status === 422) return { ok: false, why: "wrong-secret", left: typeof answer.json.left === "number" ? answer.json.left : null };
  if (answer.status === 429 && answer.json.why === "slow-down") return { ok: false, why: "busy" };
  if (answer.status === 429) return { ok: false, why: "too-many", again: typeof answer.json.again === "number" && answer.json.again > 0 ? answer.json.again : 60_000 };
  if (answer.status === 423) return { ok: false, why: "locked" };
  if (answer.status === 409 && answer.json.why === "another-vault") return { ok: false, why: "another" };
  if (answer.status === 404 && answer.json.why === "no-vault") return { ok: false, why: "gone" };
  if (answer.status === 404 && answer.json.why === "no-way") return { ok: false, why: "changed" };
  return null;
}

/**
 * Has the server add the passkey made here. An answer may hide this same addition done before, by a send whose answer
 * was lost: the new way's id is taken then, or the way proved with was replaced since. For those, and for no answer, it
 * asks whether the vault lists the new way: it does, and it is done. Sending the same addition again is safe.
 */
export async function add(ask: Ask, made: Addition): Promise<PasskeyResult> {
  const answer = await ask("vault/add", { vault: made.vault, id: made.shown.id, proof: made.shown.proof, way: made.way, ...knownFor(made.vault) });
  const shared = answer && sharedAnswer(answer);
  if (shared && shared.ok) return shared;
  // (locked, or the way proved with gone: by a change elsewhere, or after this addition was done and its answer lost)
  if (shared && shared.why !== "locked" && shared.why !== "changed") return shared;
  if (answer && answer.status === 409 && answer.json.why === "full") return { ok: false, why: "full" };
  // (locked, changed, taken, refused, or no answer: done before, its answer lost, or not done)
  const there = await listed(ask, made.way.wrapper.id);
  if (there === true) return { ok: true };
  if (there === null) return { ok: false, why: "unknown" };
  if (shared) return shared;
  if (answer === null) return { ok: false, why: "offline" };
  if (answer.status === 409 && answer.json.why === "taken") return { ok: false, why: "taken" };
  return { ok: false, why: "server" };
}

/**
 * Has the server take a passkey away (`passkey`: its way in's id), with the proof of the passphrase or the code (`by`),
 * made here from the parameters the server gives for it; nothing else is asked first, so a wrong secret is a wrong try,
 * as for a replacement. A passkey that is not there any more is gone, which is what was asked; so is one whose answer
 * was lost, once the list says so.
 */
export async function removePasskey(ask: Ask, vault: string, by: Secret, passkey: string): Promise<PasskeyResult> {
  if (by.kind === "passkey") return { ok: false, why: "no-secret" };
  const way = await ask("vault/way", { kind: by.kind });
  if (!way) return { ok: false, why: "offline" };
  if (way.status === 401 || way.status === 403) return { ok: false, why: "signed-out" };
  if (way.status === 404) return { ok: false, why: "changed" };
  if (way.status === 429) return { ok: false, why: "busy" };
  if (way.status !== 200 || typeof way.json.id !== "string") return { ok: false, why: "server" };
  const params = way.json.params;
  if (!isProofParams(params) || params.kind !== by.kind) return { ok: false, why: "unsupported" };
  const proof = await proofOf(vault, params, by);
  if (proof === null) return { ok: false, why: "no-secret" };
  const answer = await ask("vault/remove", { vault, id: way.json.id, proof, remove: passkey, ...knownFor(vault) });
  const shared = answer && sharedAnswer(answer);
  if (shared && (shared.ok || shared.why !== "locked")) return shared;
  if (answer && answer.status === 404 && answer.json.why === "no-passkey") return { ok: true };
  const there = await listed(ask, passkey);
  if (there === false) return { ok: true };
  if (there === null) return { ok: false, why: "unknown" };
  if (shared) return shared;
  return { ok: false, why: answer === null ? "offline" : "server" };
}

/** Tells the server this session has locked its vault. Best effort: the key is dropped here whatever the answer. */
export async function lock(ask: Ask, parting = false): Promise<void> {
  await ask("vault/lock", {}, parting);
}

/**
 * Signs this browser out. True when the server says the session is over for this browser: it ended it now, there was
 * none (401), or the account is no longer let in (403 "not-admitted", which takes the cookie away, or "closed").
 * False when nothing says so (no answer, or one that was not about that): the session may still be there, and the
 * screen must not say otherwise.
 */
export async function leave(ask: Ask): Promise<boolean> {
  const answer = await ask("session/end");
  if (answer === null) return false;
  if (answer.status === 200 || answer.status === 401) return true;
  return answer.status === 403 && (answer.json.why === "not-admitted" || answer.json.why === "closed");
}
