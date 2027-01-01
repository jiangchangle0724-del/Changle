/**
 * The device's half of the inbox (assessment 1.33; the server's is src/server/inbox.ts): statements sent to MoneyLens
 * by email or from a phone's share sheet wait on the server, sealed to a key pair this device makes. Its private half
 * and the inbox's secret are a record in the vault (kind `inbox`), so every device that opens the vault can open
 * what waits; the server is given only the public half and the secret's SHA-256. A statement opened here is read as a
 * chosen file is (Import.tsx), and deleted from the server once it is saved.
 */
import type { Ask } from "./door";
import { BOOK } from "./ledger";
import { base64url, fromBase64url, newId } from "../core/ids";
import { inboxHash, isInboxToken, isPdf, newInboxToken, openDrop, PUBLIC_BYTES, type DropHead } from "../core/inbox-seal";
import type { Store } from "../vault/sync";
import type { Value } from "../vault/records";

/**
 * The record: the private key (PKCS #8) and its public half (raw), in base64url, and the secret. `deaf`: the cards and
 * accounts whose payments the person does not want written down, as their notices call them (heard.ts). `ear`: the second
 * secret, which a notice of a payment needs besides; absent while none are taken.
 */
export type InboxKey = { id: string; key: string; public: string; token: string; made: string; ear?: string; deaf?: string[] };
export type Drop = { id: string; at: number; size: number };
export type Failed = "offline" | "locked" | "busy" | "server";

const CURVE = { name: "ECDH", namedCurve: "P-256" } as const;

const isInboxKey = (v: Value): boolean => typeof v.key === "string" && typeof v.public === "string" && isInboxToken(v.token) && typeof v.made === "string"
  && fromBase64url(v.public as string)?.length === PUBLIC_BYTES;

/** The inbox's record, the newest if two devices made one each; null when it is off. */
export function inboxOf(store: Store): InboxKey | null {
  const all = store.list("inbox").filter(isInboxKey) as unknown as InboxKey[];
  return all.sort((a, b) => (a.made < b.made ? 1 : a.made > b.made ? -1 : a.id < b.id ? 1 : -1))[0] ?? null;
}

/**
 * The address statements are mailed to: `money+<secret>@` the site's own domain (the app's host without `money.`), which
 * Email Routing's subaddressing sends to the rule for `money@` and so to the Worker (runbooks.md, "The inbox's email").
 */
export const addressOf = (inbox: Pick<InboxKey, "token">, host: string): string => `money+${inbox.token}@${host.replace(/^money\./, "")}`;

const failed = (answer: Awaited<ReturnType<Ask>>): Failed =>
  answer === null ? "offline" : answer.status === 423 ? "locked" : answer.status === 429 ? "busy" : "server";

/**
 * Turns the inbox on (`fresh`: a new key pair as well), or gives it a new secret, keeping the key pair, so that what
 * waits can still be opened. The record is changed here first; the server is told after. Sync the store afterwards.
 */
export async function startInbox(ask: Ask, store: Store, fresh: boolean): Promise<"ok" | Failed> {
  const was = inboxOf(store);
  let record: Omit<InboxKey, "id">;
  if (was && !fresh) record = { key: was.key, public: was.public, token: newInboxToken(), made: new Date().toISOString() };
  else {
    const pair = (await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as CryptoKeyPair;
    const key = base64url(new Uint8Array((await crypto.subtle.exportKey("pkcs8", pair.privateKey)) as ArrayBuffer));
    const pub = base64url(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer));
    record = { key, public: pub, token: newInboxToken(), made: new Date().toISOString() };
  }
  const answer = await ask("inbox/start", { key: record.public, hash: await inboxHash(record.token) });
  if (answer?.status !== 200 || answer.json.ok !== true) return failed(answer);
  for (const old of store.list("inbox")) store.remove(old.id);
  // (the same key: the server goes on taking notices with the second secret; a new one: none until it is turned on again)
  return store.add("inbox", BOOK, { id: newId(), ...record, ...(was && !fresh && isInboxToken(was.ear) ? { ear: was.ear } : {}), ...(was && deafTo(was).length ? { deaf: deafTo(was) } : {}) }).ok ? "ok" : "server";
}

/**
 * Takes the phone's notices of payments from now on (`on`), with a secret made for them: the one in the address is in
 * every email sent to it, and what a notice says is written down without being looked at first. Or takes none, and lets
 * those waiting go. Sync the store afterwards.
 */
export async function setHearing(ask: Ask, store: Store, on: boolean): Promise<"ok" | Failed> {
  const inbox = inboxOf(store);
  if (!inbox) return "server";
  const ear = on ? newInboxToken() : undefined, answer = await ask("inbox/hear", { hash: ear === undefined ? null : await inboxHash(ear) });
  if (answer?.status !== 200 || answer.json.ok !== true) return failed(answer);
  return store.change(inbox.id, { ear }).ok ? "ok" : "server";
}
/** What a Shortcut sends with each notice, as its `secret`; null while none are taken. */
export const hearingWith = (inbox: InboxKey | null): string | null => (inbox && isInboxToken(inbox.ear) ? `${inbox.token}.${inbox.ear}` : null);

/** The sources nobody wants written down. */
export const deafTo = (inbox: InboxKey | null): string[] => (Array.isArray(inbox?.deaf) ? inbox.deaf.filter((key) => typeof key === "string") : []);
/** One more of them, or (`heard`) one fewer. Sync the store afterwards. */
export function setDeaf(store: Store, key: string, heard = false): boolean {
  const inbox = inboxOf(store);
  if (!inbox) return false;
  const next = [...new Set([...deafTo(inbox).filter((one) => one !== key), ...(heard ? [] : [key])])].slice(-50);
  return store.change(inbox.id, { deaf: next.length ? next : undefined }).ok;
}

/** Turns the inbox off: what waits is deleted on the server, and the record here. Sync the store afterwards. */
export async function stopInbox(ask: Ask, store: Store): Promise<"ok" | Failed> {
  const answer = await ask("inbox/stop", {});
  if (answer?.status !== 200 || answer.json.ok !== true) return failed(answer);
  for (const old of store.list("inbox")) store.remove(old.id);
  return "ok";
}

/**
 * What a waiting statement is called on the Import screen: as it came, or by what it is where it came without a name (a
 * Shortcut sends none). What it holds is for the reader to find; only a zip has to be called one, to be opened first.
 */
export function nameOf(head: Pick<DropHead, "name">, file: Uint8Array): string {
  const packed = file[0] === 0x50 && file[1] === 0x4b, oldExcel = file[0] === 0xd0 && file[1] === 0xcf;
  if (head.name && (!packed || /\.(?:zip|xlsx)$/i.test(head.name))) return head.name;
  return `${head.name || "statement"}${packed ? ".zip" : isPdf(file) ? ".pdf" : oldExcel ? ".xls" : ".csv"}`;
}

const isDrop = (x: unknown): x is Drop => typeof x === "object" && x !== null && typeof (x as Drop).id === "string"
  && Number.isSafeInteger((x as Drop).at) && Number.isSafeInteger((x as Drop).size);

/** Whether the server's inbox is on, whether it takes a phone's notices too, and what waits there. */
export async function listDrops(ask: Ask): Promise<{ on: boolean; hears: boolean; drops: Drop[] } | Failed> {
  const answer = await ask("inbox", {});
  if (answer?.status !== 200 || answer.json.ok !== true) return failed(answer);
  const drops = Array.isArray(answer.json.drops) ? answer.json.drops.filter(isDrop) : [];
  return { on: answer.json.on === true, hears: answer.json.hears === true, drops };
}

export async function deleteDrops(ask: Ask, ids: string[]): Promise<"ok" | Failed> {
  const answer = await ask("inbox/delete", { ids });
  return answer?.status === 200 && answer.json.ok === true ? "ok" : failed(answer);
}

/** What opens what was sealed to this inbox; null where its record cannot be read. */
export async function openerOf(inbox: InboxKey): Promise<((id: string, sealed: Uint8Array) => ReturnType<typeof openDrop>) | null> {
  const pkcs8 = fromBase64url(inbox.key), pub = fromBase64url(inbox.public);
  if (!pkcs8 || !pub) return null;
  try {
    const key = await crypto.subtle.importKey("pkcs8", new Uint8Array(pkcs8), CURVE, false, ["deriveBits"]);
    return (id, sealed) => openDrop(key, pub, id, sealed);
  } catch {
    return null;
  }
}

/** One waiting statement, opened: what came with it and the file. Null when it cannot be fetched or does not open. */
export async function openWaiting(inbox: InboxKey, id: string, fetcher: typeof fetch = (input, init) => fetch(input, init)): Promise<{ head: DropHead; file: Uint8Array } | null> {
  let sealed: Uint8Array;
  try {
    const answer = await fetcher("/api/inbox/get", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), credentials: "same-origin", cache: "no-store" });
    if (answer.status !== 200) return null;
    sealed = new Uint8Array(await answer.arrayBuffer());
  } catch {
    return null;
  }
  return (await openerOf(inbox))?.(id, sealed) ?? null;
}
