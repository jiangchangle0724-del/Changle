import type { OpenVault } from "../vault/crypto";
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
  | { at: "vault"; vault: string; kinds: string[]; unlocked: boolean; consent: ConsentItem[]; closing: number | null }
  | { at: "trouble"; why: "offline" | "server" | "busy" };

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
  return { at: "vault", vault, kinds, unlocked: unlocked === true, consent, closing };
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
 * Has the server keep a drafted vault. Sending the same draft again is safe: the server answers a vault it already
 * holds as it answered the first time. "another": this account already has another vault (made on another device
 * since this page was opened): this draft is to be dropped, and that vault opened.
 */
export async function keep(ask: Ask, made: AccountDraft): Promise<"ok" | "another" | "consent" | "signed-out" | "busy" | "offline" | "server"> {
  const bytes = accountDrafts.get(made);
  const discard = (): void => { bytes?.fill(0); accountDrafts.delete(made); };
  const ways = bytes ? [{ kind: "account", key: btoa(String.fromCharCode(...bytes)) }] : null;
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

export type Opened =
  | { ok: true; vault: OpenVault }
  | { ok: false; why: "no-way" | "busy" | "signed-out" | "offline" | "server" };

export async function open(ask: Ask, vault: string): Promise<Opened> {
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
