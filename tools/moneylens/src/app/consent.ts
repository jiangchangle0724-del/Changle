/**
 * Agreeing to what MoneyLens asks (CON-1 to CON-6; assessment 1.22), as far as the server goes: what the account has
 * agreed to, and recording what the person just agreed to. The texts themselves are the app's (web/app/legal.ts); what
 * is sent of each is its item, its version and the SHA-256 of the bytes shown (src/core/consent.ts).
 */
import { CONSENT_ITEMS, isConsentLang, type ConsentItem, type ConsentLang } from "../core/consent";
import type { Ask } from "./door";

/** SHA-256 of a text's UTF-8 bytes, in hex: how the server knows which text was shown. */
export async function textHash(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text) as BufferSource));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export type Given = { item: ConsentItem; version: number; at: number; lang: ConsentLang };
export type Consents = { ok: true; given: Given[]; needed: ConsentItem[] } | { ok: false; why: "signed-out" | "busy" | "offline" | "server" };

const itemsIn = (x: unknown): ConsentItem[] => (Array.isArray(x) ? CONSENT_ITEMS.filter((item) => x.includes(item)) : []);

/** What the account has agreed to, the newest version of each, and what it has still to agree to. */
export async function consents(ask: Ask): Promise<Consents> {
  const answer = await ask("consents");
  if (!answer) return { ok: false, why: "offline" };
  if (answer.status === 401 || answer.status === 403) return { ok: false, why: "signed-out" };
  if (answer.status === 429) return { ok: false, why: "busy" };
  if (answer.status !== 200 || answer.json.ok !== true || !Array.isArray(answer.json.given)) return { ok: false, why: "server" };
  const given = (answer.json.given as unknown[]).flatMap((one): Given[] => {
    if (typeof one !== "object" || one === null) return [];
    const { item, version, at, lang } = one as Record<string, unknown>;
    return CONSENT_ITEMS.includes(item as ConsentItem) && typeof version === "number" && typeof at === "number" && isConsentLang(lang) ? [{ item: item as ConsentItem, version, at, lang }] : [];
  });
  return { ok: true, given, needed: itemsIn(answer.json.consent) };
}

/**
 * Records that the person agreed to these texts, as shown in `lang`, from this version of the app. "ok", with what is
 * still to agree to (nothing, unless the server knows a newer version than this app shows).
 */
export async function agree(ask: Ask, items: { item: ConsentItem; version: number; text: string }[], lang: ConsentLang, app: string): Promise<{ ok: true; needed: ConsentItem[] } | { ok: false; why: "signed-out" | "refused" | "busy" | "offline" | "server" }> {
  const sent = await Promise.all(items.map(async (one) => ({ item: one.item, version: one.version, hash: await textHash(one.text) })));
  const answer = await ask("consent", { items: sent, lang, app });
  if (!answer) return { ok: false, why: "offline" };
  if (answer.status === 401 || answer.status === 403) return { ok: false, why: "signed-out" };
  if (answer.status === 429) return { ok: false, why: "busy" };
  // (a text the server does not know: this app is older or newer than the server, and a reload settles it)
  if (answer.status === 400) return { ok: false, why: "refused" };
  if (answer.status !== 200 || answer.json.ok !== true) return { ok: false, why: "server" };
  return { ok: true, needed: itemsIn(answer.json.consent) };
}
