// 手机推送, sent (src/engine/push.ts says what): Web Push as the browsers take it.
//   - The Worker's own key pair (VAPID, RFC 8292) is made the first time it's needed and kept in
//     the database (push_keys, migrations/0023_push.sql): nothing to set on Cloudflare. Only its
//     public half leaves the Worker (GET /tuan/api/push): phones subscribe with it, and each push
//     is signed with the private half, so a push service takes it as ours.
//   - Each message is encrypted for its phone alone (RFC 8291, one aes128gcm record), so the push
//     service carries it unread.
//   - A phone its push service says is gone (404, 410) is let go, wherever it was kept.
// The tests send to a stand-in push service instead (the PUSH_SINK binding: vitest.config.ts),
// which only they have; with it, its host (push.test) is the one more a phone may give.
import { morningNow, quietDay } from "../engine/morning";
import { backMessage, giftMessage, GOODS_PER_PHONE, keptMessage, morningMessage, opensMessage, orderMessage, ORDERS_PER_PHONE, PUSH_SENDS_MAX, readLang, reviewAskMessage, visitAskMessage, SHOPS_PER_PHONE, shopNewsMessage, SUBS_PER_ACCOUNT, SUBS_PER_ORDER, type PushLang, type PushMessage, type PushSub, type ShopNewsNow } from "../engine/push";
import { OPENS_EARLY_MS, OPENS_PER_PHONE, OPENS_PHONES_PER_RUN } from "../engine/opens";
import type { OfferBook } from "../engine/types";
import { lineIn } from "../engine/words";
import { missed } from "./faults";
import { backTomorrow, loadBook, lookGoods, markGiftsTold, markReviewsAsked, markSlotsTold, markVisitsAsked, membersOf, opensDue, ordersOf, promoPhones, reviewsDue, slotsSoon, untoldGifts, visitsDue } from "./store";
import { vancouverDay } from "../engine/time";
import { demoGoods } from "./demo";
import { markMornings, morningsDue, morningsOf } from "./morning";
import { wordsOn } from "./words";

/** The record size this sends with: every message here is one record, well under it. */
const RECORD_SIZE = 4096;
/** How long a push service keeps a message for a phone that's off: a day. */
const TTL_S = 86_400;
/** Who's sending, for a push service that wants to say something about it (RFC 8292 "sub"). */
const SENDER = "https://changle.ca/tuan";
/** The stand-in push service's host, in the tests only. */
export const TEST_PUSH_HOST = "push.test";

const enc = new TextEncoder();

export function b64u(bytes: Uint8Array | ArrayBuffer): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = "";
  for (const byte of view) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(text: string): Uint8Array {
  const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const join = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

/**
 * RFC 8291: `plain` for one phone (its public key and secret), as one aes128gcm record: the salt,
 * the record size, this message's own public key, then the record. A new key pair and salt for each
 * message; `fixed` gives them, for the tests only (the RFC's own example).
 */
export async function encrypt(plain: Uint8Array, phone: Pick<PushSub, "p256dh" | "auth">, fixed?: { salt: Uint8Array; keys: CryptoKeyPair }): Promise<Uint8Array> {
  const theirs = unb64u(phone.p256dh);
  const keys = fixed?.keys ?? ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const ours = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer);
  const them = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  // (the Workers types call the field "$public"; the runtime, as every browser, reads "public")
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: them } as unknown as SubtleCryptoDeriveKeyAlgorithm, keys.privateKey, 256));
  const ikm = await hkdf(unb64u(phone.auth), shared, join(enc.encode("WebPush: info\0"), theirs, ours), 32);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // (the one record is the last: its padding starts with 2)
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(plain, Uint8Array.of(2))));
  const head = new Uint8Array(16 + 4 + 1 + ours.length);
  head.set(salt, 0);
  new DataView(head.buffer).setUint32(16, RECORD_SIZE);
  head[20] = ours.length;
  head.set(ours, 21);
  return join(head, sealed);
}

export interface PushKeys {
  /** the public key, as a phone subscribes with it: the uncompressed point, base64url */
  publicKey: string;
  privateJwk: JsonWebKey;
}

/** This Worker's key pair, made and kept the first time it's asked for (two at once: the one that went in). */
export async function pushKeys(db: D1Database, now: number): Promise<PushKeys> {
  const read = () => db.prepare("SELECT public_key, private_jwk FROM push_keys WHERE id = 1").first<{ public_key: string; private_jwk: string }>();
  let row = await read();
  if (!row) {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const publicKey = b64u((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
    const privateJwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
    await db.prepare("INSERT OR IGNORE INTO push_keys (id, public_key, private_jwk, created_at) VALUES (1, ?, ?, ?)").bind(publicKey, JSON.stringify(privateJwk), now).run();
    row = await read();
    if (!row) throw new Error("push keys");
  }
  return { publicKey: row.public_key, privateJwk: JSON.parse(row.private_jwk) as JsonWebKey };
}

/** RFC 8292: this Worker vouches for a push, to one push service, for twelve hours. */
export async function vapid(endpoint: string, keys: PushKeys, now: number): Promise<string> {
  const part = (data: unknown) => b64u(enc.encode(JSON.stringify(data)));
  const signed = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SENDER })}`;
  const key = await crypto.subtle.importKey("jwk", keys.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(signed));
  return `vapid t=${signed}.${b64u(signature)}, k=${keys.publicKey}`;
}

// ---------- a button on a notification ----------

/** What a merchant's phone may do from a new order's notification: confirm that order, as that account, for three days. */
export interface Act {
  code: string;
  email: string;
  lang: PushLang;
}
const ACT_MS = 3 * 24 * 3600 * 1000;
/** The key that signs a pass: made from this Worker's own private key, so there's nothing more to keep. */
async function actKey(keys: PushKeys): Promise<CryptoKey> {
  const raw = await hkdf(new Uint8Array(0), unb64u(keys.privateJwk.d ?? ""), enc.encode("tuan push act"), 32);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** The pass a new order's notification carries to its merchant's phone, encrypted for that phone alone (it rides in the push). */
export async function actPass(keys: PushKeys, act: Act, now: number): Promise<string> {
  const said = b64u(enc.encode(JSON.stringify({ c: act.code, m: act.email, l: act.lang, e: now + ACT_MS })));
  return `${said}.${b64u(await crypto.subtle.sign("HMAC", await actKey(keys), enc.encode(said)))}`;
}

/** A pass, if it's one this Worker made and it still holds. */
export async function readActPass(keys: PushKeys, pass: unknown, now: number): Promise<Act | null> {
  if (typeof pass !== "string" || pass.length > 600) return null;
  const [said, signature, more] = pass.split(".");
  if (!said || !signature || more !== undefined) return null;
  try {
    if (!(await crypto.subtle.verify("HMAC", await actKey(keys), unb64u(signature), enc.encode(said)))) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64u(said))) as { c?: unknown; m?: unknown; l?: unknown; e?: unknown };
    if (typeof data.c !== "string" || typeof data.m !== "string" || typeof data.e !== "number" || data.e < now) return null;
    return { code: data.c, email: data.m, lang: readLang(data.l) };
  } catch {
    return null;
  }
}

// ---------- the phones that asked ----------

export type PushKind = "merchant" | "order" | "good" | "shop" | "offer";
export interface KeptSub extends PushSub {
  lang: PushLang;
  /** the account's email, the order's code, or (开团提醒) the group buy's id */
  ref: string;
}

/** The stand-in push service, in the tests only. */
const sinkOf = (env: Env): Fetcher | undefined => (env as Env & { PUSH_SINK?: Fetcher }).PUSH_SINK;
/** The one more host a phone may give: the stand-in's, where there is one. */
export const testHostOf = (env: Env): string | undefined => (sinkOf(env) ? TEST_PUSH_HOST : undefined);

/** A phone asks to be told of an account's new orders, or of an order: kept (again, with its keys and language as now), the oldest beyond the limits let go. `morning`: whether an account's hears each morning too (T119; not said: as it was, and yes to begin with). */
export async function keepSub(db: D1Database, kind: PushKind, ref: string, sub: PushSub, lang: PushLang, now: number, morning?: boolean): Promise<void> {
  await db.batch([
    db
      .prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (kind, ref, endpoint) DO UPDATE SET p256dh = ?4, auth = ?5, lang = ?6, created_at = ?7")
      .bind(kind, ref, sub.endpoint, sub.p256dh, sub.auth, lang, now),
    // (a browser that subscribed anew gave new keys: wherever else this phone is kept too)
    db.prepare("UPDATE push_subs SET p256dh = ?2, auth = ?3 WHERE endpoint = ?1").bind(sub.endpoint, sub.p256dh, sub.auth),
    ...(morning === undefined ? [] : [db.prepare("UPDATE push_subs SET morning = ?4 WHERE kind = ?1 AND ref = ?2 AND endpoint = ?3").bind(kind, ref, sub.endpoint, morning ? 1 : 0)]),
    db
      .prepare("DELETE FROM push_subs WHERE kind = ?1 AND ref = ?2 AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE kind = ?1 AND ref = ?2 ORDER BY created_at DESC LIMIT ?3)")
      .bind(kind, ref, kind === "order" ? SUBS_PER_ORDER : SUBS_PER_ACCOUNT),
    db
      .prepare("DELETE FROM push_subs WHERE kind = 'order' AND endpoint = ?1 AND ref NOT IN (SELECT ref FROM push_subs WHERE kind = 'order' AND endpoint = ?1 ORDER BY created_at DESC LIMIT ?2)")
      .bind(sub.endpoint, ORDERS_PER_PHONE),
  ]);
}

/** A phone asks to be told of a good it kept: as the good stands now (its price, whether it can be had), the baseline for what's news. */
export async function keepGoodSub(db: D1Database, ref: string, sub: PushSub, lang: PushLang, price: number, had: boolean, now: number): Promise<void> {
  await db.batch([
    db
      .prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at, price, had) VALUES ('good', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (kind, ref, endpoint) DO UPDATE SET p256dh = ?3, auth = ?4, lang = ?5, created_at = ?6, price = ?7, had = ?8")
      .bind(ref, sub.endpoint, sub.p256dh, sub.auth, lang, now, price, had ? 1 : 0),
    db.prepare("UPDATE push_subs SET p256dh = ?2, auth = ?3 WHERE endpoint = ?1").bind(sub.endpoint, sub.p256dh, sub.auth),
    db
      .prepare("DELETE FROM push_subs WHERE kind = 'good' AND endpoint = ?1 AND ref NOT IN (SELECT ref FROM push_subs WHERE kind = 'good' AND endpoint = ?1 ORDER BY created_at DESC LIMIT ?2)")
      .bind(sub.endpoint, GOODS_PER_PHONE),
  ]);
}

/** A phone asks to be told of a shop it kept (上新提醒): what's new there from now on; asked again, from where it was (what it wasn't told yet still is). */
export async function keepShopSub(db: D1Database, slug: string, sub: PushSub, lang: PushLang, now: number): Promise<void> {
  await db.batch([
    db
      .prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at, since) VALUES ('shop', ?1, ?2, ?3, ?4, ?5, ?6, ?6) ON CONFLICT (kind, ref, endpoint) DO UPDATE SET p256dh = ?3, auth = ?4, lang = ?5, created_at = ?6")
      .bind(slug, sub.endpoint, sub.p256dh, sub.auth, lang, now),
    db.prepare("UPDATE push_subs SET p256dh = ?2, auth = ?3 WHERE endpoint = ?1").bind(sub.endpoint, sub.p256dh, sub.auth),
    db
      .prepare("DELETE FROM push_subs WHERE kind = 'shop' AND endpoint = ?1 AND ref NOT IN (SELECT ref FROM push_subs WHERE kind = 'shop' AND endpoint = ?1 ORDER BY created_at DESC LIMIT ?2)")
      .bind(sub.endpoint, SHOPS_PER_PHONE),
  ]);
}

/** A phone asks to be told when a group buy put up ahead opens (开团提醒我): once, at its opening; the oldest asks beyond the limit let go. */
export async function keepOpenSub(db: D1Database, offerId: string, sub: PushSub, lang: PushLang, now: number): Promise<void> {
  await db.batch([
    db
      .prepare("INSERT INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at) VALUES ('offer', ?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (kind, ref, endpoint) DO UPDATE SET p256dh = ?3, auth = ?4, lang = ?5, created_at = ?6")
      .bind(offerId, sub.endpoint, sub.p256dh, sub.auth, lang, now),
    db.prepare("UPDATE push_subs SET p256dh = ?2, auth = ?3 WHERE endpoint = ?1").bind(sub.endpoint, sub.p256dh, sub.auth),
    db
      .prepare("DELETE FROM push_subs WHERE kind = 'offer' AND endpoint = ?1 AND ref NOT IN (SELECT ref FROM push_subs WHERE kind = 'offer' AND endpoint = ?1 ORDER BY created_at DESC LIMIT ?2)")
      .bind(sub.endpoint, OPENS_PER_PHONE),
  ]);
}

export async function dropSub(db: D1Database, kind: PushKind, ref: string, endpoint: string): Promise<void> {
  await db.prepare("DELETE FROM push_subs WHERE kind = ? AND ref = ? AND endpoint = ?").bind(kind, ref, endpoint).run();
}

/** The phones kept for these accounts or orders; `mornings`: only those that hear in the morning too (T119). */
export async function subsOf(db: D1Database, kind: PushKind, refs: readonly string[], mornings = false): Promise<KeptSub[]> {
  if (!refs.length) return [];
  const marks = refs.map((_, at) => `?${at + 2}`).join(", ");
  const { results } = await db
    .prepare(`SELECT ref, endpoint, p256dh, auth, lang FROM push_subs WHERE kind = ?1 AND ref IN (${marks})${mornings ? " AND morning = 1" : ""} ORDER BY created_at DESC`)
    .bind(kind, ...refs)
    .all<{ ref: string; endpoint: string; p256dh: string; auth: string; lang: string }>();
  return results.map((row) => ({ ...row, lang: row.lang === "en" ? "en" : "zh" }));
}

/** Snapshot the waiting phones in the same transaction as the first announcement.
 * Editing the note never refills the queue, even if two announcements race. */
export async function announceArrival(db: D1Database, offerId: string, note: string | null, now: number): Promise<boolean> {
  const [queued] = await db.batch([
    note === null
      ? db.prepare("DELETE FROM arrival_pushes WHERE offer_id = ?").bind(offerId)
      : db.prepare(`INSERT INTO arrival_pushes(offer_id, code, endpoint, due)
          SELECT o.offer_id, o.code, s.endpoint, ? FROM orders o
          JOIN offers f ON f.id = o.offer_id
          JOIN push_subs s ON s.kind = 'order' AND s.ref = o.code
          WHERE o.offer_id = ? AND f.arrived_at IS NULL AND o.status != 'cancelled' AND o.picked_at IS NULL`).bind(now, offerId),
    db.prepare("UPDATE offers SET arrived_at = ?, arrived_note = ? WHERE id = ?").bind(note === null ? null : now, note ?? "", offerId),
  ]);
  return note !== null && queued.meta.changes > 0;
}

type Arrival = { id: number; code: string; endpoint: string };
type Send = { sub: KeptSub; message: PushMessage };

/** Claim one offer's batch atomically. A failed attempt or interrupted run becomes due
 * again on a later tick. IDs never recur, even if an arrival is withdrawn and reissued. */
export async function tellArrived(env: Env, now: number, offerId?: string, limit = PUSH_SENDS_MAX): Promise<number> {
  const db = env.DB;
  if (limit <= 0) return 0;
  const id = offerId ?? await db.prepare("SELECT offer_id FROM arrival_pushes WHERE due <= ? ORDER BY due, id LIMIT 1").bind(now).first<string>("offer_id");
  if (!id) return 0;
  const { results } = await db.prepare(`UPDATE arrival_pushes SET due = ?
    WHERE id IN (SELECT id FROM arrival_pushes WHERE offer_id = ? AND due <= ? ORDER BY due, id LIMIT ?)
    RETURNING id, code, endpoint`).bind(now + 10 * 60_000, id, now, limit).all<Arrival>();
  if (!results.length) return 0;
  const book = await loadBook(db, id);
  if (!book?.offer.arrived) return 0;
  const orders = new Map((await ordersOf(db, id)).map((order) => [order.code, order]));
  const subs = await subsOf(db, "order", [...new Set(results.map((row) => row.code))]);
  const sends: (Send & { id: number })[] = [];
  for (const row of results) {
    const order = orders.get(row.code);
    const sub = subs.find((one) => one.ref === row.code && one.endpoint === row.endpoint);
    if (sub && order && order.status !== "cancelled" && order.pickedAt === null) {
      sends.push({ id: row.id, sub, message: orderMessage("arrived", sub.lang, book, order) });
    }
  }
  // One phone may be waiting for several orders. Each has its own link and notification tag.
  const retry = await deliver(env, sends, now, false);
  const done = results.filter((row) => !retry.has(row.id));
  if (done.length) await db.prepare(`DELETE FROM arrival_pushes WHERE id IN (${done.map(() => "?").join(",")})`).bind(...done.map((row) => row.id)).run();
  return sends.length;
}

/**
 * Each phone its own message (one phone once, whatever it was kept for), PUSH_SENDS_MAX at most;
 * best effort: a push that fails is noted and passed by, and a phone its service says is gone is
 * let go. `urgent`: a new order, which a merchant should hear of at once.
 */
export async function sendPushes(env: Env, sends: readonly Send[], now: number, urgent = false): Promise<void> {
  const once = [...new Map(sends.map((send) => [send.sub.endpoint, send])).values()].slice(0, PUSH_SENDS_MAX);
  if (sends.length > PUSH_SENDS_MAX) missed("push: more phones than one go takes", "", sends.length);
  await deliver(env, once, now, urgent);
}

/**
 * 商家的话 in a notification (T103): the shop's and the goods' names in it in its reader's language, where there's a
 * translation (src/server/words.ts). What a shop's own people are told stays as the shop wrote it, as in 商家后台.
 */
async function inTheirs<T extends Send>(db: D1Database, sends: readonly T[]): Promise<readonly T[]> {
  const buyers = sends.filter(({ message }) => !message.u.startsWith("/tuan/my"));
  const wanted = new Set<string>();
  for (const { sub, message } of buyers) for (const line of [message.t, message.b]) lineIn(line, sub.lang, (text) => void wanted.add(text));
  if (!wanted.size) return sends;
  const words = await wordsOn(db, [...wanted]).catch(() => null);
  if (!words) return sends;
  const say = (line: string, lang: PushLang) => lineIn(line, lang, (text) => (Object.hasOwn(words, text) ? words[text] : undefined));
  return sends.map((send) => (send.message.u.startsWith("/tuan/my") ? send : { ...send, message: { ...send.message, t: say(send.message.t, send.sub.lang), b: say(send.message.b, send.sub.lang) } }));
}

async function deliver(env: Env, made: readonly (Send & { id?: number })[], now: number, urgent: boolean): Promise<Set<number>> {
  const retry = new Set<number>();
  if (!made.length) return retry;
  const sends = await inTheirs(env.DB, made);
  const keys = await pushKeys(env.DB, now);
  const sink = sinkOf(env);
  const gone: string[] = [];
  await Promise.all(
    sends.map(async ({ sub, message, id }) => {
      try {
        const body = await encrypt(enc.encode(JSON.stringify(message)), sub);
        const init: RequestInit = {
          method: "POST",
          headers: { authorization: await vapid(sub.endpoint, keys, now), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(TTL_S), urgency: urgent ? "high" : "normal" },
          body,
        };
        const res = sink ? await sink.fetch(sub.endpoint, init) : await fetch(sub.endpoint, init);
        if (res.status === 404 || res.status === 410) gone.push(sub.endpoint);
        else if (!res.ok) {
          if (id !== undefined) retry.add(id);
          missed(`push ${res.status} ${new URL(sub.endpoint).host}`);
        }
      } catch (e) {
        if (id !== undefined) retry.add(id);
        missed("push", e);
      }
    }),
  );
  // (a phone that's gone hears nothing any more, and stands in nobody's way: 到货告诉我, 有位告诉我)
  if (gone.length) await env.DB.batch(["push_subs", "waits", "seat_waits"].map((table) => env.DB.prepare(`DELETE FROM ${table} WHERE endpoint IN (${gone.map(() => "?").join(", ")})`).bind(...gone)));
  return retry;
}

// ---------- 预约提醒: a buyer's booked time is near ----------

/** Phones told of a booked time near in one run of the timer (the run shares its requests with the mail and the kept goods). */
const SLOT_PHONES_PER_RUN = 10;
/** Orders looked at in one run. */
const SLOT_ORDERS_MAX = 40;

/**
 * Each run of the timer (every ten minutes, night or day: it's the buyer's own time): the orders
 * whose booked time starts within the hour, booked well before it (src/engine/slots.ts REMIND_MS,
 * REMIND_BOOKED_MS), standing and not handed over. Each is told once to the phones that asked to
 * hear of it ("快到你约的取货时间了 · 温哥华西区 · 11:00–11:30"); one no phone asked of is marked told
 * too. One whose phones don't fit this run waits for the next.
 */
export async function remindSlots(env: Env, now: number): Promise<number> {
  const orders = await slotsSoon(env.DB, now, SLOT_ORDERS_MAX);
  if (!orders.length) return 0;
  const subs = await subsOf(env.DB, "order", orders.map((order) => order.code));
  const books = new Map<string, OfferBook | null>();
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const told: string[] = [];
  for (const order of orders) {
    const phones = subs.filter((sub) => sub.ref === order.code);
    if (phones.length) {
      if (sends.length + phones.length > SLOT_PHONES_PER_RUN) continue;
      if (!books.has(order.offerId)) books.set(order.offerId, await loadBook(env.DB, order.offerId));
      const book = books.get(order.offerId);
      if (book) for (const sub of phones) sends.push({ sub, message: orderMessage("soon", sub.lang, book, order) });
    }
    told.push(order.code);
  }
  // (marked first: a run cut short tells no one twice)
  await markSlotsTold(env.DB, told, now);
  await sendPushes(env, sends, now);
  return sends.length;
}

// ---------- 开团提醒: a group buy put up ahead opens ----------

/** Openings looked at in one run. */
const OPENS_LOOKED_MAX = 10;

/**
 * Each run of the timer (every ten minutes, night or day: it's the time the buyer asked about), and
 * at once when a merchant opens one early: the group buys put up ahead whose time has come, or comes
 * within minutes (src/engine/opens.ts OPENS_EARLY_MS: the run nearest the opening). The phones that
 * asked are told ("开团了：…") and let go, a run's worth at a time, each phone one word a run; a group
 * buy with phones still to tell waits for the next run, one with none left is marked told. Asks left
 * behind by group buys that closed go with them. How many phones this run told.
 */
export async function remindOpens(env: Env, now: number): Promise<number> {
  const db = env.DB;
  const due = await opensDue(db, now, OPENS_EARLY_MS, OPENS_LOOKED_MAX);
  if (!due.length) return 0;
  // (the first to ask, first)
  const subs = (await subsOf(db, "offer", due.map((one) => one.id))).reverse();
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const later: D1PreparedStatement[] = [];
  const done: string[] = [];
  for (const offer of due) {
    const phones = subs.filter((sub) => sub.ref === offer.id);
    const told = phones.filter((sub) => {
      if (sends.length >= OPENS_PHONES_PER_RUN || sends.some((send) => send.sub.endpoint === sub.endpoint)) return false;
      sends.push({ sub, message: opensMessage(sub.lang, offer, offer.shop, now) });
      return true;
    });
    if (told.length) later.push(db.prepare(`DELETE FROM push_subs WHERE kind = 'offer' AND ref = ?1 AND endpoint IN (${told.map((_, at) => `?${at + 2}`).join(", ")})`).bind(offer.id, ...told.map((sub) => sub.endpoint)));
    if (told.length === phones.length) done.push(offer.id);
  }
  if (done.length) later.push(db.prepare(`UPDATE offers SET opens_told = 1 WHERE id IN (${done.map(() => "?").join(", ")})`).bind(...done));
  later.push(db.prepare("DELETE FROM push_subs WHERE kind = 'offer' AND ref IN (SELECT id FROM offers WHERE closes_at <= ?)").bind(now));
  // (marked first: a run cut short tells no one twice)
  await db.batch(later);
  await sendPushes(env, sends, now, true);
  return sends.length;
}

// ---------- 休息几天 (T112): a shop is open again tomorrow ----------

/** Shops told in the one run a day that tells them, and the accounts told of each. */
const BACK_SHOPS_MAX = 8;
const BACK_MEMBERS = 3;

/**
 * Once a day, at four in the afternoon (src/server/worker.ts scheduled): the shops whose days off end today. The phones of
 * whoever runs one hear that it takes orders again tomorrow, in time to take one more day. How many phones that was.
 */
export async function remindBack(env: Env, now: number): Promise<number> {
  const shops = await backTomorrow(env.DB, now, BACK_SHOPS_MAX);
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  for (const shop of shops) for (const sub of await subsOf(env.DB, "merchant", await membersOf(env.DB, shop.id, BACK_MEMBERS))) sends.push({ sub, message: backMessage(sub.lang, shop) });
  await sendPushes(env, sends, now);
  return sends.length;
}

// ---------- 早上一条 (T119): what's due today ----------

/** Accounts looked at in one run of the timer, and the phones told in it. */
const MORNING_ACCOUNTS = 6;
const MORNING_PHONES = 20;

/**
 * Each run between eight and ten in the morning: a few accounts whose phones hear of new orders, each told once a day what's
 * due at its shops, or nothing on a day with nothing in it (src/engine/morning.ts). How many phones that was.
 */
export async function tellMornings(env: Env, now: number): Promise<number> {
  if (!morningNow(now)) return 0;
  const today = vancouverDay(now);
  const emails = await morningsDue(env.DB, today, MORNING_ACCOUNTS);
  if (!emails.length) return 0;
  const [days, subs] = [await morningsOf(env.DB, emails, now), await subsOf(env.DB, "merchant", emails, true)];
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const told: string[] = [];
  for (const email of emails) {
    const day = days.get(email);
    const phones = day && !quietDay(day) ? subs.filter((sub) => sub.ref === email) : [];
    if (phones.length && sends.length + phones.length > MORNING_PHONES) continue;
    for (const sub of phones) sends.push({ sub, message: morningMessage(sub.lang, day!) });
    told.push(email);
  }
  // (marked first: a run cut short tells no one twice)
  await markMornings(env.DB, told, today);
  await sendPushes(env, sends, now);
  return sends.length;
}

// ---------- 评价提醒: an order in its buyer's hands a few hours ----------

/** Orders looked at in one run of the timer, and phones asked. */
const REVIEW_ORDERS_MAX = 40;
export const REVIEW_PHONES_PER_RUN = 10;

/**
 * Each run of the timer by day: the orders in their buyers' hands three hours or more (up to three
 * days), with no review, the longest held first. The phones that follow each are asked once
 * ("这一单怎么样？"); an order no phone follows is marked too. One whose phones don't fit this run
 * waits for the next. How many were asked.
 */
export async function askReviews(env: Env, now: number): Promise<number> {
  const orders = await reviewsDue(env.DB, now, REVIEW_ORDERS_MAX);
  if (!orders.length) return 0;
  const subs = await subsOf(env.DB, "order", orders.map((order) => order.code));
  const books = new Map<string, OfferBook | null>();
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const asked: string[] = [];
  for (const order of orders) {
    const phones = subs.filter((sub) => sub.ref === order.code);
    if (phones.length) {
      if (sends.length + phones.length > REVIEW_PHONES_PER_RUN) continue;
      if (!books.has(order.offerId)) books.set(order.offerId, await loadBook(env.DB, order.offerId));
      const book = books.get(order.offerId);
      if (book) for (const sub of phones) sends.push({ sub, message: reviewAskMessage(sub.lang, book, order) });
    }
    asked.push(order.code);
  }
  // (marked first: a run cut short asks no one twice)
  await markReviewsAsked(env.DB, asked, now);
  await sendPushes(env, sends, now);
  return sends.length;
}

/** …and visits (T100): a time booked and over, something made to order and in their hands, asked about the same way, `most` phones a run. */
export async function askVisits(env: Env, now: number, most: number): Promise<void> {
  const over = most > 0 ? await visitsDue(env.DB, now, REVIEW_ORDERS_MAX) : [];
  if (!over.length) return;
  const subs = await subsOf(env.DB, "order", over.map((one) => one.visit));
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const asked: typeof over = [];
  for (const one of over) {
    const phones = subs.filter((sub) => sub.ref === one.visit);
    if (phones.length && sends.length + phones.length > most) continue;
    for (const sub of phones) sends.push({ sub, message: visitAskMessage(sub.lang, one.visit, one) });
    asked.push(one);
  }
  await markVisitsAsked(env.DB, asked, now);
  await sendPushes(env, sends, now);
}

// ---------- 商家发券: a shop sent a number a coupon ----------

/** Phones told of a coupon in one run of the timer, coupons looked at, and how long one stays worth telling of. */
const GIFT_PHONES_PER_RUN = 10;
const GIFTS_LOOKED_MAX = 100;
const GIFT_TELL_WITHIN = 3 * 86_400_000;

/**
 * Each run of the timer by day: the coupons sent lately that no phone was told of, the oldest first.
 * Only phones that opted into this shop's offers for that number are told once ("大米团 送你一张券");
 * a number with none is marked too. A coupon whose phones don't fit this run waits for the next.
 */
export async function tellGifts(env: Env, now: number): Promise<void> {
  const gifts = await untoldGifts(env.DB, now - GIFT_TELL_WITHIN, GIFTS_LOOKED_MAX);
  if (!gifts.length) return;
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const told: string[] = [];
  for (const gift of gifts) {
    const phones = await promoPhones(env.DB, gift.shopId, gift.phoneKey);
    if (phones.length && sends.length + phones.length > GIFT_PHONES_PER_RUN) continue;
    for (const sub of phones) sends.push({ sub, message: giftMessage(sub.lang, gift) });
    told.push(gift.id);
  }
  // (marked first: a run cut short tells no one twice)
  await markGiftsTold(env.DB, told, now);
  await sendPushes(env, sends, now);
}

// ---------- 收藏提醒: the goods phones kept ----------

/** Phones told of their kept goods in one run of the timer (the run shares its requests with the mail). */
export const KEEPERS_PER_RUN = 10;
/** Phones' kept goods looked at in one run, the longest unlooked first (so the timer goes round them all). */
const KEPT_LOOKED_MAX = 80;

/**
 * Each run of the timer (every ten minutes): the goods phones kept, as they stand now. A phone is
 * told of one that can be had and costs less than it was last told of (a sale's price counts), or
 * that can be had again after it couldn't; then that's what it was told. A good that can't be had
 * just now is noted, silently; one that's gone (not public any more) lets its phones go.
 */
export async function tellKeepers(env: Env, now: number, most = KEEPERS_PER_RUN): Promise<void> {
  if (most <= 0) return;
  const db = env.DB;
  const { results } = await db
    .prepare("SELECT rowid AS at, ref, endpoint, p256dh, auth, lang, price, had FROM push_subs WHERE kind = 'good' ORDER BY looked_at, created_at LIMIT ?")
    .bind(KEPT_LOOKED_MAX)
    .all<{ at: number; ref: string; endpoint: string; p256dh: string; auth: string; lang: string; price: number | null; had: number }>();
  if (!results.length) return;
  await db.prepare(`UPDATE push_subs SET looked_at = ? WHERE rowid IN (${results.map(() => "?").join(", ")})`).bind(now, ...results.map((row) => row.at)).run();
  const wanted = [...new Set(results.map((row) => row.ref))].map((ref) => ({ offerId: ref.split(":")[0], itemId: ref.split(":")[1] ?? "" }));
  const [looked, demo] = await Promise.all([lookGoods(db, wanted, now), demoGoods(db, wanted.map((good) => good.itemId))]);
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const marks: D1PreparedStatement[] = [];
  for (const row of results) {
    const good = looked.get(row.ref);
    // (a 示例店's goods have no news; the phone keeps them)
    if (good && demo.has(good.itemId)) continue;
    if (!good) {
      marks.push(db.prepare("DELETE FROM push_subs WHERE kind = 'good' AND ref = ? AND endpoint = ?").bind(row.ref, row.endpoint));
      continue;
    }
    const was = row.price ?? good.price;
    const news = !good.left ? null : !row.had ? "back" : good.price < was ? "cheaper" : null;
    // (one word a phone a run: a second good's news for it waits for the next run)
    if (news && sends.length < most && !sends.some((send) => send.sub.endpoint === row.endpoint)) {
      const lang: PushLang = row.lang === "en" ? "en" : "zh";
      sends.push({ sub: { ref: row.ref, endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth, lang }, message: keptMessage(news, lang, good, was, now) });
      marks.push(db.prepare("UPDATE push_subs SET price = ?, had = 1 WHERE kind = 'good' AND ref = ? AND endpoint = ?").bind(Math.min(was, good.price), row.ref, row.endpoint));
    } else if (news) {
      // (more news than one run tells: the next run tells it, the longest waiting first)
      marks.push(db.prepare("UPDATE push_subs SET looked_at = 0 WHERE kind = 'good' AND ref = ? AND endpoint = ?").bind(row.ref, row.endpoint));
    } else if (row.had !== (good.left ? 1 : 0)) {
      // (it can't be had just now, or can again at no less than it was: noted, nothing said)
      marks.push(db.prepare("UPDATE push_subs SET had = ? WHERE kind = 'good' AND ref = ? AND endpoint = ?").bind(good.left ? 1 : 0, row.ref, row.endpoint));
    }
  }
  if (marks.length) await db.batch(marks);
  await sendPushes(env, sends, now);
}

// ---------- 上新提醒: the shops phones kept ----------

/**
 * Each run of the timer (by day: engine/push.ts byDay), after the kept goods: the shops phones kept,
 * the longest unlooked first. A phone is told once of what's new at one since it was last told (a
 * group buy opened that still takes orders; goods of the shop's own added that can be had), one shop
 * a phone a run; then from just after the newest of it. A shop that's gone lets its phones go; one
 * not live just now says nothing.
 */
export async function tellShopKeepers(env: Env, now: number): Promise<void> {
  const db = env.DB;
  const { results } = await db
    .prepare("SELECT rowid AS at, ref, endpoint, p256dh, auth, lang, since FROM push_subs WHERE kind = 'shop' ORDER BY looked_at, created_at LIMIT ?")
    .bind(KEPT_LOOKED_MAX)
    .all<{ at: number; ref: string; endpoint: string; p256dh: string; auth: string; lang: string; since: number }>();
  if (!results.length) return;
  await db.prepare(`UPDATE push_subs SET looked_at = ? WHERE rowid IN (${results.map(() => "?").join(", ")})`).bind(now, ...results.map((row) => row.at)).run();
  const slugs = [...new Set(results.map((row) => row.ref))];
  const marks = slugs.map(() => "?").join(", ");
  const since = Math.min(...results.map((row) => row.since));
  const [shops, offers, goods] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT slug, name, status FROM shops WHERE slug IN (${marks})`).bind(...slugs),
    db
      .prepare(
        `SELECT s.slug, f.id, f.title, f.created_at, f.opens_at FROM offers f JOIN shops s ON s.id = f.shop_id
         WHERE s.slug IN (${marks}) AND s.status = 'live' AND s.demo = 0 AND f.kind = 'group' AND f.status = 'open' AND f.closes_at > ? AND f.created_at >= ?
         ORDER BY f.created_at DESC LIMIT 100`,
      )
      .bind(...slugs, now, since),
    db
      .prepare(
        `SELECT s.slug, i.offer_id, i.id, i.name, i.created_at FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id
         WHERE s.slug IN (${marks}) AND s.status = 'live' AND s.demo = 0 AND f.kind = 'store' AND f.status = 'open' AND i.created_at >= ? AND (i.stock IS NULL OR i.stock - i.sold >= i.least)
         ORDER BY i.created_at DESC, i.pos LIMIT 300`,
      )
      .bind(...slugs, since),
  ]);
  const shopOf = new Map(shops.results.map((row) => [String(row.slug), row]));
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const later: D1PreparedStatement[] = [];
  for (const row of results) {
    const shop = shopOf.get(row.ref);
    if (!shop) {
      later.push(db.prepare("DELETE FROM push_subs WHERE kind = 'shop' AND ref = ? AND endpoint = ?").bind(row.ref, row.endpoint));
      continue;
    }
    const opened = offers.results.filter((one) => one.slug === row.ref && Number(one.created_at) >= row.since);
    const added = goods.results.filter((one) => one.slug === row.ref && Number(one.created_at) >= row.since);
    if (!opened.length && !added.length) continue;
    // (one word a phone a run: a second shop's news for it waits for the next run, the longest waiting first)
    if (sends.length >= KEEPERS_PER_RUN || sends.some((send) => send.sub.endpoint === row.endpoint)) {
      later.push(db.prepare("UPDATE push_subs SET looked_at = 0 WHERE kind = 'shop' AND ref = ? AND endpoint = ?").bind(row.ref, row.endpoint));
      continue;
    }
    const lang: PushLang = row.lang === "en" ? "en" : "zh";
    const news: ShopNewsNow = {
      slug: row.ref,
      name: String(shop.name),
      // (定时开团: one put up ahead is said as that, with when it opens)
      offers: opened.map((one) => ({ id: String(one.id), title: String(one.title), opensAt: typeof one.opens_at === "number" && one.opens_at > now ? one.opens_at : null })),
      goods: added.map((one) => ({ offerId: String(one.offer_id), itemId: String(one.id), name: String(one.name) })),
    };
    sends.push({ sub: { ref: row.ref, endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth, lang }, message: shopNewsMessage(lang, news) });
    const newest = Math.max(...[...opened, ...added].map((one) => Number(one.created_at)));
    later.push(db.prepare("UPDATE push_subs SET since = ? WHERE kind = 'shop' AND ref = ? AND endpoint = ?").bind(newest + 1, row.ref, row.endpoint));
  }
  if (later.length) await db.batch(later);
  await sendPushes(env, sends, now);
}
