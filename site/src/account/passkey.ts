/**
 * Keys behind a phone's own lock (面容, 指纹): the browser makes and uses them, the server checks them
 * (worker/passkeys.ts). The private half never leaves the phone, and a look-alike page gets no answer.
 */
import { api, ApiError } from "../lib/api";
import type { SelfUser } from "./AccountContext";

type Named = { type: "public-key"; id: string };
type MakeQuestion = Omit<PublicKeyCredentialCreationOptions, "challenge" | "user" | "excludeCredentials"> & { challenge: string; user: { id: string; name: string; displayName: string }; excludeCredentials: Named[] };
type UseQuestion = Omit<PublicKeyCredentialRequestOptions, "challenge" | "allowCredentials"> & { challenge: string; allowCredentials: Named[] };

/** Whether this browser can (WeChat's own can't). */
export const canUseKeys = () => typeof window.PublicKeyCredential === "function" && !!navigator.credentials;

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const text = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const list = (keys: Named[]) => keys.map((k) => ({ ...k, id: bytes(k.id) }));
const ask = <Q>(what: "add" | "use", ticket?: string) => api<Q>("/me/passkeys/ask", { body: { what, ticket, site: location.origin } });

/**
 * A new key on this phone. Refused with "fresh" (sign in again first), or "again" once there are keys:
 * use one first (`useKey(true)`), and hand over the ticket that comes back.
 */
export async function addKey(ticket?: string): Promise<SelfUser> {
  const q = await ask<MakeQuestion>("add", ticket);
  const made = (await navigator.credentials.create({
    publicKey: { ...q, challenge: bytes(q.challenge), user: { ...q.user, id: bytes(q.user.id) }, excludeCredentials: list(q.excludeCredentials) },
  })) as PublicKeyCredential;
  const r = made.response as AuthenticatorAttestationResponse;
  const spki = r.getPublicKey?.();
  if (!spki) throw new Error("old");
  const body = { ticket, id: text(made.rawId), client: text(r.clientDataJSON), auth: text(r.getAuthenticatorData()), spki: text(spki), alg: r.getPublicKeyAlgorithm() };
  return (await api<{ user: SelfUser }>("/me/passkeys/add", { body })).user;
}

/** A key used: the owner's rights open on this phone for a day. `change`: and a ticket to add a key or take one off, once. */
export async function useKey(change = false): Promise<{ user: SelfUser; ticket?: string }> {
  const q = await ask<UseQuestion>("use");
  const used = (await navigator.credentials.get({ publicKey: { ...q, challenge: bytes(q.challenge), allowCredentials: list(q.allowCredentials) } })) as PublicKeyCredential;
  const r = used.response as AuthenticatorAssertionResponse;
  const body = { change, id: text(used.rawId), client: text(r.clientDataJSON), auth: text(r.authenticatorData), signature: text(r.signature) };
  return api<{ user: SelfUser; ticket?: string }>("/me/passkeys/use", { body });
}

/** The server's own word for why not, "" when it was something else. */
export const refusal = (e: unknown) => (e instanceof ApiError ? e.code : "");

/** What to tell someone it didn't work for. */
export function keyTrouble(e: unknown, zh: boolean): string {
  const code = refusal(e);
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError" || name === "AbortError") return zh ? "取消了，或者等太久了。再点一次" : "Cancelled, or it took too long. Tap again";
  if (name === "InvalidStateError") return zh ? "这台手机已经有钥匙了" : "This phone already has a key";
  if (name === "NotSupportedError" || (e as Error)?.message === "old") return zh ? "这个浏览器太旧，换一个试试" : "This browser is too old. Try another";
  if (code === "refused") return zh ? "没认出来，再试一次" : "That key wasn't recognized. Try again";
  if (code === "full") return zh ? "最多放 6 把，先拿掉一把" : "Six keys at most. Take one off first";
  if (code === "slow-down") return zh ? "试得太多了，过十分钟再来" : "Too many tries. Come back in ten minutes";
  return zh ? "没成功，再试一次" : "That didn't go through. Try again";
}
