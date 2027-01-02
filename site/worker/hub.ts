/**
 * The Hub: one Durable Object (SQLite) for everything that isn't a single table:
 * the wishlist, accounts (email codes, profiles, avatars), friends, chat and game history.
 * Phones talk to it through the Worker's /api routes (one `call` per request) and keep one
 * live socket open while signed in, for chat and friend requests as they happen.
 */
import { DurableObject } from "cloudflare:workers";
import Stripe from "stripe";
import { cleanChoices, type Choices } from "../src/shared/draw";
import { cleanScene } from "../src/shared/dramaScene";
import { checkLook } from "../src/shared/figureLook";
import { BOOK_BYTES, mergeBooks, readBook } from "../src/shared/priceBook";
import { COPY_LIMIT, COPY_MAX, emptyCopy, type CopyEdit, type CopyMap } from "../src/shared/copy";
import { giveCode, googleTables, printOf, take, tie, TIE, tieOf, tiedTo, untie, waitForMail, type Claims } from "./googleIn";
import { goneTables, heldUntil, nextDue, noteGone, noteHeld, sendGone } from "./goneNotices";
import { accountsThere, appsUsed, forgetHandoffs, giveHandoff, handoffTables, passFor, passHolder, redeemHandoff } from "./handoffCodes";
import { afterPause, cancelByLink, cancelPending, confirmEmail, dropEmail, EMAIL_RE, emailTables, forgetEmail, makeEmail, nextPending, pendingOf, postponeDue, recentOld, startEmail, takeDue } from "./emailChange";
import { eraseArgs, eraseFull, eraseSent, eraseTables, forgetErase, noteErase, type EraseFacts, type EraseWhat } from "./eraseMail";
import { askDelete, cancelDelete, cancelDeleteByLink, cancelDeleteOfGoneSession, deletePendingOf, deletesAfterPause, deleteTables, dueDeletes, nextDelete, postponeDeletes, putOffDelete } from "./deleteWait";
import { mailTables, nextMail, queueMail, sendMail, type Mail } from "./mailOut";
import { ALL, cleanNotice, esc, mailDay, mailsADay, nextTurn, NOTICES_A_DAY, renderNotice, SELF, tomorrow, usedUp, type Sent, type Went } from "./notice";
import { ask as askPasskey, check as checkPasskey, didOf, FRESH, hasKeys, holds, keep as keepPasskey, keysOf, lastNotes, LOCAL_PAGES, logTable, note, passkeyTables, remove as removePasskey, RP_ID, ticket, UNLOCKED_FOR, use as usePasskey } from "./passkeys";
import { sfAdmin, sfPublic, sfSchema } from "./straightface";
import { wishNews, wishRoute, wishTables, type Desk } from "./wishes";
import { aiCards, aiLine, aiReport, aiSchema, closeCall, flagCard, gate, openCall, type AiEnv, type Answer, type Off } from "./ai";
import { aiPrompts } from "./aiPrompts";
import { aiSongs } from "./aiSongs";
import { aiWheel } from "./aiWheel";
import { aiAwards } from "./aiAwards";
import { openFree, purseOf, type Free, type FreeOff } from "./aiFree";
import { aiGloss } from "./aiGloss";
import { aiWords } from "./aiWords";
import { eventReport, eventSchema, recordEvent } from "./events";
import { keepStep, readStep, stepSchema } from "./steps";
import { oopsFixed, oopsLately, oopsReport, oopsSchema, recordOops } from "./oops";
import { caught, letIn, ring, shutNow, SHUT_MOST, trapTables, type Hit } from "./traps";
import { cameBy, dropAsk, friendAskTables, markOf, noteAsk, reaches, waitingFor, whoIsAt } from "./friendAsks";
import { reachOf, telKey, type Reach } from "../src/shared/reach";
import { lastPlace, netTyped, noteSeen, othersOn, SEEN_EVERY, seenOf, seenTables, sweepSeen, type From, type How } from "./seenFrom";
import { forgetPhones, gateTables, knowPhone, knowsPhone, opensAt, pass, share, shut, type Gate } from "./signGates";
import { grant, lifeLeft, listMembers, memberOf, memberSchema, revoke, standingOf, useTool } from "./membership";
import { isPlan, modeOf, Pay, siteOf, stripeSchema } from "./stripe";
import { isCounted, type Standing, type UseResult } from "../src/shared/member";
import { tableIn } from "../src/shared/calls";
import { checkToy, type Toy } from "../src/shared/toy";
import { hideToy, keepToy, seatToy, showToy, toyOf, toyPicture, toyTables } from "./toys";
import { doorsFrom, isDoor, STANDING, type Doors } from "../src/shared/doors";
import { GIFT_AFTER, isAge, isBirthday, isBirthMonth, monthNow } from "../src/shared/profile";

/** The tables (Room objects), reached by code: the hub asks one to let someone go, or to close. */
type RoomRpc = { adminKick(pid: string, ban: boolean): Promise<boolean>; pauseAll(keepUid: string): Promise<void> };

export type HubEnv = AiEnv & {
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  ADMIN_EMAILS?: string;
  /** where a reply to the "your email changed" mail goes; without it, the first of ADMIN_EMAILS */
  CONTACT_EMAIL?: string;
  /** the owner: the back office, and the only one let in while the site is paused */
  MASTER_EMAIL?: string;
  /** "1": the owner lost every passkey, so his sign-in opens the back office again until he has added a new one (passkeys.ts) */
  PASSKEYS_OFF?: string;
  DEV_SHOW_CODES?: string;
  /** how many mails Resend may send in a day, all together (100 on its free plan): signGates.ts shares them out */
  MAILS_A_DAY?: string;
  /** local runs only: where mail is posted instead of Resend (scripts/fake_mail.mjs) */
  DEV_MAIL_URL?: string;
  ROOMS?: DurableObjectNamespace;
  /** the DJ booth's Lyria test: hours a month, all tables together (default 20) */
  DJ_LYRIA_HOURS?: string;
  /** 两清 (tools/split), its Internal entrypoint: told when an account is deleted, it lets go of that account's receipt photos and ledgers */
  SPLIT?: { accountGone(account: string): Promise<unknown> };
  /** MoneyLens (tools/moneylens), its Internal entrypoint, once it's bound (after its first deploy): told the same, it deletes that account's records and keys */
  MONEY?: { accountGone(account: string): Promise<unknown>; accountChanged(account: string): Promise<unknown>; accountHeld(account: string, until: number): Promise<unknown> };
  /** 温村好物 (tools/tuan) and 玩什么 (tools/events), their Internal entrypoints: told the same, the orders of that account are nobody's any more, and the events it kept go */
  TUAN?: { accountGone(account: string): Promise<unknown> };
  GO?: { accountGone(account: string): Promise<unknown> };
  /** Stripe's secret key (a secret in Cloudflare): sk_ or rk_, test or live. Without it nothing can be bought (worker/stripe.ts) */
  STRIPE_SECRET_KEY?: string;
  /** local runs only: the signing secret `stripe listen` prints (the deployed hub makes and keeps its own) */
  STRIPE_WEBHOOK_SECRET?: string;
  /** "on": Stripe adds tax at checkout (once registered for GST and PST; prices already include it) */
  STRIPE_TAX?: string;
  /** tests only: a stand-in for Stripe's client */
  STRIPE_CLIENT?: unknown;
};

/** `phone`: the cookie of a phone signing in, by which an account knows it again; `place`: where that is, for the owner's own alarm (both index.ts) */
/** `from`: what kind of phone is asking and roughly where it is, with somebody signed in on it or signing in (seenFrom.ts). */
export type Call = { method: string; path: string; token: string; device: string; ip: string; body?: unknown; bytes?: ArrayBuffer; type?: string; phone?: string; place?: string; from?: From };
export type Reply = { status: number; json?: unknown; bytes?: ArrayBuffer; type?: string; cache?: string };

export type GameRecord = { game: string; room: string; started: number; ended: number; players: { pid: string; uid?: string; name: string; drinks: number }[] };
/** `fg`: their figure cut out for the games' stages (its version), 0 for none. */
export type Who = { uid: string; name: string; av: number; ac: number; fg: number; fr?: string };
/** What a table tells the hub about itself, so the back office can see who is playing where. */
export type RoomReport = { code: string; game: string; screens: number; seats: { pid: string; name: string; on: boolean; uid?: string }[] };
/** May this phone sit down? `block` says why not. `owner`: one of the site owner's accounts. */
export type Admit = { who: Who | null; block?: "paused" | "banned"; owner?: boolean };

const CODE_TTL = 10 * 60_000;
/** Lines the traps write in a day, at most (traps.ts). */
const TRAPS_A_DAY = 2000;
// (an hour: the sign-up form now includes drawing an avatar)
const TICKET_TTL = 60 * 60_000;
/** how many accounts the back office lists at a time */
const PEOPLE_A_PAGE = 40;
/** how far back the back office shows email changes, and may put an address back (`/admin/email/revert`) */
const REVERT_WITHIN = 30 * 86_400_000;
/**
 * AI avatars are a member's (Steve, Dec 22, 2026: 所有 AI 做的都是会员才有的功能; a toy everyone dresses
 * for free). This many drawings a month: more than anyone wants, and a lid on what one account can
 * cost. Per network and for everyone together there is a daily ceiling too (the bill's). The owner
 * and admins draw freely.
 */
export const DRAWS_PER_MONTH = 20;
const DRAWS_PER_IP = 40;
const DRAWS_PER_DAY = 400;
/** 趁热打铁's messages through the server in a day, all tables together (wireMeter): well under half of what the site has. */
const WIRES_DAY = 800_000;
/** Signed in stays signed in: a session lasts five years past the last time it was used. */
const SESSION_TTL = 5 * 365 * 86400_000;
const GENDERS = ["female", "male", "nonbinary", "private"];
const HANDLE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** 戏精大赏 scenes players send in: a few a day each, and not too many waiting at once. */
const SCENES_PER_DAY = 5;
const SCENES_WAITING = 10;

type Limit = { n: number; until: number };
type Row = Record<string, SqlStorageValue>;
type LiveRoom = { code: string; game: string; screens: number; at: number; seats: { pid: string; name: string; on: boolean; uid?: string }[] };
/** `perks`: rewards on the account ("wish": a game they wished for went live: a gold frame, limited outfits). */
/** `age`: a band, "" from before it was asked; `birthday`: "03-07" or "", and since when (src/shared/profile.ts) */
type U = { id: string; email: string; name: string; phone: string; city: string; gender: string; bio: string; av: number; ac: number; handle: string; created_at: number; last_seen: number; banned: boolean; perks: string[]; age: string; birthday: string; birthdayAt: number; /** friends may find them by their address or number */ findable: boolean };

function asUser(r: Row): U {
  return {
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    phone: String(r.phone),
    city: String(r.city),
    gender: String(r.gender),
    bio: String(r.bio ?? ""),
    // (a face taken off leaves its number behind, below zero: the next one never wears an old one's, which phones keep for good)
    av: Math.max(0, Number(r.av)),
    ac: Number(r.ac),
    handle: String(r.handle),
    created_at: Number(r.created_at),
    last_seen: Number(r.last_seen ?? 0),
    banned: Number(r.banned ?? 0) === 1,
    perks: String(r.perks ?? "")
      .split(",")
      .filter(Boolean),
    age: String(r.age ?? ""),
    birthday: String(r.birthday ?? ""),
    birthdayAt: Number(r.birthday_at ?? 0),
    findable: Number(r.findable ?? 1) === 1,
  };
}

const ok = (json: unknown): Reply => ({ status: 200, json });
/** an address in a mail to someone else's mailbox: the first letter, then the domain */
const masked = (email: string) => {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
};
/** a day and time, Vancouver time, as a mail says it */
const when = (at: number, lang: "zh" | "en") =>
  new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", { timeZone: "America/Vancouver", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
const err = (status: number, error: string): Reply => ({ status, json: { error } });
/** what a phone asks its live line to speak, its session the name after it (src/account/AccountContext.tsx) */
const LIVE_PROTOCOL = "changle";
/** what went wrong with Stripe, in a word the back office can show (never the message, which can quote a key) */
const stripeWhy = (e: unknown) => {
  const t = (e as { type?: string } | null)?.type ?? "";
  if (t === "StripeAuthenticationError") return "stripe-key";
  if (t === "StripePermissionError") return "stripe-permission";
  if (t === "StripeRateLimitError") return "stripe-busy";
  if (t === "StripeConnectionError" || t === "StripeAPIError") return "stripe-down";
  if (t === "StripeInvalidRequestError") return "stripe-request";
  return "stripe";
};

export class Hub extends DurableObject<HubEnv> {
  private sql: SqlStorage;
  private limits = new Map<string, Limit>();
  private shut?: Map<string, number>;
  private pepper = "";
  /** the whole site paused by the owner (kept in meta; read once) */
  private paused = false;
  /** which phones a signed-in person used lately, noted at most hourly */
  private seenDevice = new Map<string, number>();
  /** when each account was last written down on a phone, in a place (noteFrom) */
  private seenFrom = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: HubEnv) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.migrate();
      // (notices waiting with no alarm, or a later one, say the hub stopped before setting it: wake in time for them)
      const due = this.dueAt();
      if (due != null) {
        const at = Math.max(due, Date.now() + 1000);
        const set = await ctx.storage.getAlarm();
        if (set == null || set > at) await ctx.storage.setAlarm(at);
      }
    });
  }

  private migrate() {
    const q = (s: string) => this.sql.exec(s);
    q(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`);
    wishTables(this.sql);
    q(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL,
      gender TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', av INTEGER NOT NULL DEFAULT 0, ac INTEGER NOT NULL DEFAULT 0,
      handle TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL)`);
    q(`CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, updated_at INTEGER NOT NULL)`);
    // the anime figure an AI drew for someone (whole, and the round crop their avatar shows), kept
    // while a photo is the avatar so switching back is one tap; `shown` is which of the two is up
    q(`CREATE TABLE IF NOT EXISTS figures (user_id TEXT PRIMARY KEY, mime TEXT NOT NULL, full BLOB NOT NULL, round BLOB NOT NULL, choices TEXT NOT NULL, shown INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)`);
    // the 3D figure's look (/me/figure): a few dozen numbers, as src/shared/figureLook.ts checks them
    q(`CREATE TABLE IF NOT EXISTS looks (user_id TEXT PRIMARY KEY, look TEXT NOT NULL, updated_at INTEGER NOT NULL)`);
    // 记价本 (/tools/price): what the things someone buys have cost, as src/shared/priceBook.ts checks it
    q(`CREATE TABLE IF NOT EXISTS price_books (user_id TEXT PRIMARY KEY, book TEXT NOT NULL, updated_at INTEGER NOT NULL)`);
    // codes that take a signed-in account to an app on its own domain (handoffCodes.ts), and the
    // apps still to be told an account is gone (goneNotices.ts)
    // everyone's 公仔: what it wears and its portraits (toys.ts)
    toyTables(this.sql);
    handoffTables(this.sql);
    goneTables(this.sql);
    emailTables(this.sql);
    deleteTables(this.sql);
    eraseTables(this.sql);
    mailTables(this.sql);
    // AI drawings counted per day (k: e:<email>, ip:<address>, all)
    q(`CREATE TABLE IF NOT EXISTS draws (k TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)`);
    // notices sent for other Workers, counted per day (k: the app; worker/notice.ts)
    q(`CREATE TABLE IF NOT EXISTS mails (k TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)`);
    // sign-in codes waiting to be typed back, each under the asking of its own (`ask`, which only the page
    // that asked is given): someone else asking for codes to the same address, or typing wrong ones,
    // spends their own and not hers. `known`: asked on a phone the account knows (signGates.ts); `alone`:
    // by a page from before Dec 22, which types the code back without saying which asking it's from
    q(`CREATE TABLE IF NOT EXISTS asks (ask TEXT PRIMARY KEY, email TEXT NOT NULL, hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, sent_at INTEGER NOT NULL, known INTEGER NOT NULL DEFAULT 0, alone INTEGER NOT NULL DEFAULT 0)`);
    q(`CREATE INDEX IF NOT EXISTS asks_email ON asks (email, sent_at)`);
    // (what they were kept in till Dec 22, one an address: the last of those expire here)
    q(`CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, sent_at INTEGER NOT NULL)`);
    this.sql.exec(`DELETE FROM codes WHERE expires < ?`, Date.now());
    q(`CREATE TABLE IF NOT EXISTS tickets (hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL)`);
    // `google`: the Google account it's for, tied to the new account (googleIn.ts)
    if (!this.sql.exec(`PRAGMA table_info(tickets)`).toArray().some((r) => r.name === "google")) q(`ALTER TABLE tickets ADD COLUMN google TEXT NOT NULL DEFAULT ''`);
    q(`CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, last_used INTEGER NOT NULL, expires INTEGER NOT NULL)`);
    q(`CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`);
    // `strong`: until when a passkey has opened the owner's rights on that phone (passkeys.ts)
    if (!this.sql.exec(`PRAGMA table_info(sessions)`).toArray().some((r) => r.name === "strong")) q(`ALTER TABLE sessions ADD COLUMN strong INTEGER NOT NULL DEFAULT 0`);
    passkeyTables(this.sql);
    logTable(this.sql);
    trapTables(this.sql);
    q(`CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, by TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (a, b))`);
    q(`CREATE INDEX IF NOT EXISTS friends_b ON friends (b)`);
    q(`CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, from_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, read_at INTEGER)`);
    q(`CREATE INDEX IF NOT EXISTS messages_pair ON messages (a, b, id)`);
    q(`CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, game TEXT NOT NULL, mode TEXT NOT NULL, room TEXT NOT NULL DEFAULT '', players TEXT NOT NULL, drinks INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`);
    q(`CREATE INDEX IF NOT EXISTS history_user ON history (user_id, id)`);
    // (who was at a table that finished a game: everyone's line about it has the same room and moment)
    q(`CREATE INDEX IF NOT EXISTS history_table ON history (room, created_at)`);
    q(`CREATE TABLE IF NOT EXISTS blocks (user_id TEXT NOT NULL, blocked TEXT NOT NULL, PRIMARY KEY (user_id, blocked))`);
    // the owner's back office: who is banned (k: e:<email> or d:<phone id>), the phones each
    // account used, and every table with people at it right now
    const ucols = this.sql.exec(`PRAGMA table_info(users)`).toArray().map((c) => String(c.name));
    if (!ucols.includes("banned")) q(`ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0`);
    // rewards on an account, comma-separated (see U.perks)
    if (!ucols.includes("perks")) q(`ALTER TABLE users ADD COLUMN perks TEXT NOT NULL DEFAULT ''`);
    if (!ucols.includes("age")) q(`ALTER TABLE users ADD COLUMN age TEXT NOT NULL DEFAULT ''`);
    if (!ucols.includes("birthday")) q(`ALTER TABLE users ADD COLUMN birthday TEXT NOT NULL DEFAULT ''`);
    if (!ucols.includes("birthday_at")) q(`ALTER TABLE users ADD COLUMN birthday_at INTEGER NOT NULL DEFAULT 0`);
    // asked to be friends by their address or number (friendAsks.ts)
    friendAskTables(this.sql);
    // a birthday month's free membership, one a year (giftOf)
    q(`CREATE TABLE IF NOT EXISTS birthday_gifts (user_id TEXT NOT NULL, year TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, year))`);
    googleTables(this.sql);
    q(`CREATE TABLE IF NOT EXISTS bans (k TEXT PRIMARY KEY, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL)`);
    q(`CREATE TABLE IF NOT EXISTS devices (user_id TEXT NOT NULL, device TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, device))`);
    q(`CREATE TABLE IF NOT EXISTS rooms_live (code TEXT PRIMARY KEY, game TEXT NOT NULL, seats TEXT NOT NULL, screens INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)`);
    // AI avatars this month, per person (k: e:<email>): drawings so far, and whether one was chosen
    q(`CREATE TABLE IF NOT EXISTS months (k TEXT PRIMARY KEY, month TEXT NOT NULL, n INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)`);
    // 戏精大赏 scenes players wrote for everyone: 'new' waits for the owner, 'live' is played at
    // every table, 'no' was turned down. `body` is the tidied scene; `name` the writer when sent
    q(`CREATE TABLE IF NOT EXISTS scenes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, name TEXT NOT NULL, lang TEXT NOT NULL,
      level TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at INTEGER NOT NULL, decided_at INTEGER)`);
    q(`CREATE INDEX IF NOT EXISTS scenes_status ON scenes (status, id)`);
    q(`CREATE INDEX IF NOT EXISTS scenes_user ON scenes (user_id, id)`);
    // 一本正经: how each card plays, and the cards players flag (worker/straightface.ts)
    sfSchema(q);
    eventSchema(this.sql);
    stepSchema(this.sql);
    oopsSchema(this.sql);
    aiSchema(q);
    // what signing in counts while the hub sleeps, and the phones an account knows (worker/signGates.ts)
    gateTables(this.sql);
    // the phones and places an account is used from, for 90 days (worker/seenFrom.ts)
    seenTables(this.sql);
    sweepSeen(this.sql);
    // members and the free uses of the counted tools (worker/membership.ts, docs/membership.md)
    memberSchema(q);
    // what was paid with Stripe, and what setting it up made there (worker/stripe.ts)
    stripeSchema(q);
    // the owner's edits to the site's words: by language and the exact text they replace (src/shared/copy.ts)
    q(`CREATE TABLE IF NOT EXISTS copy (lang TEXT NOT NULL, orig TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (lang, orig))`);
    // the figure lifted off its backdrop, for the games' stages, and a version that changes with it
    const fcols = this.sql.exec(`PRAGMA table_info(figures)`).toArray().map((c) => String(c.name));
    if (!fcols.includes("cut")) q(`ALTER TABLE figures ADD COLUMN cut BLOB`);
    if (!fcols.includes("cut_mime")) q(`ALTER TABLE figures ADD COLUMN cut_mime TEXT NOT NULL DEFAULT ''`);
    if (!fcols.includes("ver")) q(`ALTER TABLE figures ADD COLUMN ver INTEGER NOT NULL DEFAULT 0`);
    this.paused = this.sql.exec(`SELECT v FROM meta WHERE k = 'paused'`).toArray()[0]?.v === "1";

    const p = this.sql.exec(`SELECT v FROM meta WHERE k = 'pepper'`).toArray();
    if (p.length) this.pepper = String(p[0].v);
    else {
      this.pepper = randomToken(24);
      this.sql.exec(`INSERT INTO meta (k, v) VALUES ('pepper', ?)`, this.pepper);
    }
  }

  /** a small fixed-window limiter: n actions per window per key */
  /** whether `key` has used up its allowance (`allow`'s), without counting this one */
  private spent(key: string, max: number) {
    const l = this.limits.get(key);
    return !!l && l.until >= Date.now() && l.n >= max;
  }

  private allow(key: string, max: number, windowMs: number) {
    const now = Date.now();
    const l = this.limits.get(key);
    if (!l || l.until < now) {
      this.limits.set(key, { n: 1, until: now + windowMs });
      if (this.limits.size > 5000) for (const [k, v] of this.limits) if (v.until < now) this.limits.delete(k);
      return true;
    }
    if (l.n >= max) return false;
    l.n++;
    return true;
  }

  private one(query: string, ...args: SqlStorageValue[]): Row | null {
    const rows = this.sql.exec(query, ...args).toArray();
    return rows.length ? (rows[0] as Row) : null;
  }

  /* ================= the router ================= */

  async call(c: Call): Promise<Reply> {
    try {
      return await this.route(c);
    } catch (e) {
      console.error("hub", c.method, c.path, e);
      return err(500, "server");
    }
  }

  private async route(c: Call): Promise<Reply> {
    const { method: m, path } = c;
    const b = (c.body ?? {}) as Record<string, unknown>;
    if (path === "/ev" && m === "POST") return recordEvent(this.sql, c.ip, b);
    if (path === "/oops" && m === "POST") return recordOops(this.sql, c.ip, b);
    // 打碟 · 教她踩拍子: where a song's beats fall, from a big screen whose table tapped them
    if (path === "/step" && m === "POST") return !this.allow(`step:${c.ip}`, 60, 3600_000) ? err(429, "slow") : keepStep(this.sql, b, Date.now()) ? ok({ ok: true }) : err(400, "step");
    const me = c.token ? await this.session(c.token) : null;
    // `owner`: it's his account (let in while the site is paused, no limits on the AI). `master`: and
    // his rights are open on this phone (see `unlocked`): nobody else's data or pages without that
    const owner = !!me && this.isMaster(me);
    const master = owner && (await this.unlocked(me, c.token));
    // signing in, the pictures of people's faces, and cancelling a waiting email change or deletion
    // (so a pause or a banned phone can't keep an owner from it) stay open; the rest is shut to a
    // banned phone, and to everyone but the owner while the site is paused
    const open = path.startsWith("/auth/") || ["/email/cancel", "/me/email/cancel", "/delete/cancel", "/me/delete/cancel"].includes(path) || /^\/(avatar|figure)\/u[a-z0-9]{6,20}(\/(cut|seat))?$/.test(path);
    if (!owner && !open) {
      if (c.device && this.isBanned(`d:${c.device}`)) return err(403, "banned");
      if (this.paused) return err(503, "paused");
    }
    if (path === "/ai/prompts" && m === "POST") return aiPrompts(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/flag" && m === "POST") return flagCard(this.sql, c.device, b, Date.now());
    if (path === "/ai/status" && m === "GET") return aiCards(this.sql, this.env, me?.id, owner, c.device, null, Date.now());
    if (path === "/ai/cards" && m === "POST") return aiCards(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/line" && m === "POST") return aiLine(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/songs" && m === "POST") return aiSongs(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/wheel" && m === "POST") return aiWheel(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/awards" && m === "POST") return aiAwards(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/words" && m === "POST") return aiWords(this.sql, this.env, me?.id, owner, c.device, b, Date.now());
    if (path === "/ai/gloss" && m === "POST") return aiGloss(this.sql, this.env, me?.id, owner, c.device, b, Date.now(), (k, n) => this.allow(`gloss:${k === "phone" ? c.device || c.ip : c.ip}`, n, 86400_000));
    if (me && c.device) this.noteDevice(me.id, c.device);
    if (me) this.noteFrom(me.id, c);

    // ---- wishlist ----
    if (path === "/wishes" || path.startsWith("/wishes/")) return wishRoute(this.wishDesk(), c, { device: c.device, ip: c.ip, uid: me?.id ?? "", admin: !!me && this.isAdmin(me), locked: owner && !master }, b);

    // ---- sign in ----
    if (path === "/auth/code" && m === "POST") return this.sendCode(b, c);
    if (path === "/auth/verify" && m === "POST") return this.verify(b, c);
    if (path === "/auth/google" && m === "POST") return this.googleIn(b, c);
    if (path === "/auth/signup" && m === "POST") return this.signup(String(b.ticket ?? ""), b, c);
    // a deletion waiting its 7 days, cancelled by the link mailed to the account's address, and a
    // change waiting its three days, by the one mailed to the address the account has now (only a
    // link that matches nothing counts toward the limit: 20 an hour from one IP)
    if ((path === "/delete/cancel" || path === "/email/cancel") && m === "POST") {
      const key = `cancel:${c.ip}`;
      if (this.spent(key, 20)) return err(429, "slow-down");
      const who = path === "/delete/cancel" ? await cancelDeleteByLink(this.sql, b.token) : await cancelByLink(this.sql, b.token);
      if (!who) {
        this.allow(key, 20, 3600_000);
        return err(400, "link");
      }
      this.push(who, { t: "me" });
      return ok({ cancelled: true });
    }
    if (path === "/auth/logout" && m === "POST") {
      if (c.token) {
        const h = await sha(c.token);
        const s = this.one(`SELECT user_id FROM sessions WHERE hash = ?`, h);
        this.sql.exec(`DELETE FROM sessions WHERE hash = ?`, h);
        // (and a handoff code from the last minute, not yet traded)
        if (s) forgetHandoffs(this.sql, String(s.user_id), false);
      }
      return ok({ ok: true });
    }

    // ---- public ----
    let mm = /^\/avatar\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "GET") {
      const toy = toyPicture(this.sql, mm[1], "round");
      if (toy) return { status: 200, bytes: toy.bytes, type: toy.mime, cache: "public, max-age=31536000, immutable" };
      const r = this.one(`SELECT mime, data FROM avatars WHERE user_id = ?`, mm[1]);
      if (!r) return err(404, "none");
      const data = r.data as ArrayBuffer;
      return { status: 200, bytes: data, type: String(r.mime), cache: "public, max-age=31536000, immutable" };
    }

    mm = /^\/figure\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "GET") {
      const toy = toyPicture(this.sql, mm[1], "full");
      if (toy) return { status: 200, bytes: toy.bytes, type: toy.mime, cache: "public, max-age=31536000, immutable" };
      const r = this.one(`SELECT mime, full FROM figures WHERE user_id = ? AND shown = 1`, mm[1]);
      if (!r) return err(404, "none");
      return { status: 200, bytes: r.full as ArrayBuffer, type: String(r.mime), cache: "public, max-age=31536000, immutable" };
    }
    // the figure alone, see-through around it: what the games put on their stages
    mm = /^\/figure\/(u[a-z0-9]{6,20})\/cut$/.exec(path);
    if (mm && m === "GET") {
      const toy = toyPicture(this.sql, mm[1], "cut");
      if (toy) return { status: 200, bytes: toy.bytes, type: toy.mime, cache: "public, max-age=31536000, immutable" };
      const r = this.one(`SELECT cut, cut_mime FROM figures WHERE user_id = ? AND shown = 1 AND cut IS NOT NULL`, mm[1]);
      if (!r) return err(404, "none");
      return { status: 200, bytes: r.cut as ArrayBuffer, type: String(r.cut_mime) || "image/png", cache: "public, max-age=31536000, immutable" };
    }

    // their 公仔 at a table, in every mood
    mm = /^\/figure\/(u[a-z0-9]{6,20})\/seat$/.exec(path);
    if (mm && m === "GET") {
      const toy = toyPicture(this.sql, mm[1], "seat");
      return toy ? { status: 200, bytes: toy.bytes, type: toy.mime, cache: "public, max-age=31536000, immutable" } : err(404, "none");
    }

    // who someone is, for whoever has their link (the friend code's QR): the name and face they'd see at
    // a table anyway. An id is 12 random letters, so there's no walking through them
    mm = /^\/hello\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "GET") {
      if (!this.allow(`hello:${c.ip}`, 240, 3600_000)) return err(429, "slow-down");
      const u = this.userById(mm[1]);
      if (!u) return err(404, "none");
      return ok({ user: { id: u.id, name: u.name, av: u.av, ac: u.ac, ...this.faceOf(u.id) } });
    }

    // ---- 戏精大赏's public library: approved scenes, in the table's language ----
    if (path === "/scenes" && m === "GET") return ok({ scenes: this.liveScenes(String(b.lang ?? ""), Number(b.n ?? 12)) });

    // ---- 一本正经: a round played, the cards' numbers, a card flagged (worker/straightface.ts) ----
    const sf = sfPublic(path, m, b, { sql: this.sql, allow: (k, n, w) => this.allow(k, n, w), device: c.device, ip: c.ip, uid: me?.id ?? null });
    if (sf) return sf;

    // ---- membership: what's for sale, open to anyone (the member page, src/member/) ----
    if (path === "/member" && m === "GET") return ok({ lifeLeft: lifeLeft(this.sql), pay: this.payOpen(me) });

    // ---- a code that takes this account to an app on its own domain (MoneyLens) ----
    if (path === "/handoff" && m === "POST") {
      const h = await sha(c.token);
      const r = await giveHandoff(this.sql, me, b, Date.now(), () => !!this.one(`SELECT 1 AS x FROM sessions WHERE hash = ?`, h));
      // (refused for its limits: kept out of MoneyLens till it may ask again)
      if (me && r.until) this.held(me.id, r.until);
      return { status: r.status, json: r.json };
    }

    if (!me) return err(401, "signin");
    this.sql.exec(`UPDATE users SET last_seen = ? WHERE id = ?`, Date.now(), me.id);

    // ---- the owner's back office ----
    if (path.startsWith("/admin/")) {
      if (!master) return err(403, owner ? "locked" : "forbidden");
      const r = await this.admin(me, c, path, b);
      if (m !== "GET" && r.status === 200) note(this.sql, { ...didOf(path, b, (email) => this.userByEmail(email)?.id ?? ""), place: c.place });
      return r;
    }
    // ---- passkeys: the lock on the back office (passkeys.ts) ----
    if (path.startsWith("/me/passkeys")) return owner ? this.passkeyRoute(me, master, c, path, b) : err(403, "forbidden");

    // ---- me ----
    if (path === "/me" && m === "GET") return ok({ user: this.selfView(me, master) });
    // the birthday month's free membership, asked for (one a year)
    if (path === "/me/birthday" && m === "POST") {
      // (once a year for a mailbox too: an account made again with it that year has had it. What's kept
      // of the address is a mark nobody can read, and it goes with the year)
      const mark = `e:${await sha(`${this.pepper}|gift|${me.email}`)}`;
      const now = Date.now();
      const year = monthNow(now)[0];
      if (this.giftOf(me, now) !== "ready" || this.one(`SELECT 1 AS x FROM birthday_gifts WHERE user_id = ? AND year = ?`, mark, year)) return err(400, "not-now");
      const r = grant(this.sql, me.id, { months: 1 }, "生日", "birthday", now);
      if ("error" in r) return err(400, r.error);
      this.sql.exec(`DELETE FROM birthday_gifts WHERE year < ?`, year);
      for (const who of [me.id, mark]) this.sql.exec(`INSERT INTO birthday_gifts (user_id, year, at) VALUES (?, ?, ?)`, who, year, now);
      return ok({ user: this.selfView(me, master) });
    }
    // the phones and places your account was used from lately: what the owner sees of it, you see too (账号与安全)
    if (path === "/me/seen" && m === "GET") return ok({ seen: seenOf(this.sql, me.id), phones: this.phonesIn(me.id) });
    // your membership and the free uses left of each counted tool
    if (path === "/me/member" && m === "GET") return ok({ ...this.memberView(me, owner), lifeLeft: lifeLeft(this.sql) });
    // ---- paying for a membership (worker/stripe.ts): Checkout, the billing page, back from paying ----
    if (path.startsWith("/stripe/")) return this.stripeRoute(me, owner, c, path, b);
    if (path === "/me" && m === "PUT") {
      const p = profileFields(b);
      if ("error" in p) return err(400, p.error);
      // (a birthday told once stays as it is)
      if (p.birthday && me.birthday && p.birthday !== me.birthday) return err(400, "birthday-kept");
      this.sql.exec(`UPDATE users SET name = ?, phone = ?, tel = ?, city = ?, gender = ?, bio = ?, ac = ?, age = ? WHERE id = ?`, p.name, p.phone, telKey(p.phone), p.city, p.gender, p.bio, p.ac, p.age || me.age, me.id);
      // may friends find you by your address or number? (a page from before it was asked says nothing)
      if (typeof b.findable === "boolean") this.sql.exec(`UPDATE users SET findable = ? WHERE id = ?`, b.findable ? 1 : 0, me.id);
      if (telKey(p.phone) !== telKey(me.phone) || (b.findable === true && !me.findable)) await this.reachable(me.id);
      if (p.birthday && !me.birthday) this.sql.exec(`UPDATE users SET birthday = ?, birthday_at = ? WHERE id = ?`, p.birthday, Date.now(), me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // 换邮箱: a code to the new address; typed back, the account's email changes and the old address is told
    if (path === "/me/email" && m === "POST") return this.emailStart(me, String(b.email ?? ""), c.ip, b.lang === "en" ? "en" : "zh");
    if (path === "/me/email/confirm" && m === "POST") return this.emailConfirm(me, b, b.lang === "en" ? "en" : "zh", c);
    // a deletion waiting its 7 days, cancelled from one of the account's phones
    if (path === "/me/delete/cancel" && m === "POST") {
      if (cancelDelete(this.sql, me.id)) this.push(me.id, { t: "me" });
      return ok({ user: this.selfView(me, master) });
    }
    // a change waiting its three days, cancelled from one of the account's phones
    if (path === "/me/email/cancel" && m === "POST") {
      if (cancelPending(this.sql, me.id)) this.push(me.id, { t: "me" });
      return ok({ user: this.selfView(me, master) });
    }
    // the account's phones signed in before this one, signed out (this one stays; see signOutOlder)
    if (path === "/me/sessions/others" && m === "POST") {
      const r = this.signOutOlder(me.id, await sha(c.token));
      // (nor does a Google account get in by an old tie: the next time with Google starts from the address)
      untie(this.sql, me.id);
      return ok({ ...r, user: this.selfView(me, master) });
    }
    // (a sign-in alone can't take the owner's account away, and its keys with it)
    if (path === "/me" && m === "DELETE" && owner && !master) return err(403, "locked");
    if (path === "/me" && m === "DELETE") {
      // an account that has used MoneyLens waits 7 days (deleteWait.ts): its address hears at once,
      // with a link that cancels it, and every phone signed in to it shows it; any other goes now
      if (appsUsed(this.sql, me.id).includes("money")) {
        const r = await askDelete(this.sql, me.id, { session: await sha(c.token) });
        if (!r) return err(401, "signin");
        if (r.token) {
          queueMail(this.sql, this.deleteNote(me.email, r.due, r.token, false));
          // (and any address the account moved off in the last 30 days, with the same link: whoever
          // moved it to a mailbox of their own can't delete it unseen)
          for (const old of recentOld(this.sql, me.id, me.email, Date.now() - 30 * 86_400_000)) queueMail(this.sql, this.deleteNote(old, r.due, r.token, true));
          this.kickNotices();
        }
        this.push(me.id, { t: "me" });
        return ok({ waiting: true, user: this.selfView(me, master) });
      }
      this.deleteUser(me.id);
      return ok({ ok: true });
    }
    if (path === "/me/avatar" && m === "PUT") {
      const bytes = c.bytes;
      const type = (c.type ?? "").split(";")[0];
      if (!bytes || bytes.byteLength < 100 || bytes.byteLength > 400_000) return err(400, "size");
      if (!["image/jpeg", "image/webp", "image/png"].includes(type)) return err(400, "type");
      if (!this.allow(`av:${me.id}`, 20, 3600_000)) return err(429, "slow-down");
      this.sql.exec(`INSERT INTO avatars (user_id, mime, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at`, me.id, type, bytes, Date.now());
      this.sql.exec(`UPDATE users SET av = ABS(av) + 1 WHERE id = ?`, me.id);
      this.sql.exec(`UPDATE figures SET shown = 0 WHERE user_id = ?`, me.id);
      hideToy(this.sql, me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // your 公仔, dressed and photographed on the phone (src/account/toy/pictures.ts): the face you show from now on
    if (path === "/me/toy" && m === "PUT") {
      if (!b.toy || typeof b.toy !== "object" || JSON.stringify(b.toy).length > 2000) return err(400, "bad");
      const full = fromB64(b.full, 450_000);
      const round = fromB64(b.round, 120_000);
      const mime = String(b.mime ?? "");
      if (!full || !round || full.byteLength < 2000 || round.byteLength < 500) return err(400, "size");
      if (!["image/jpeg", "image/webp", "image/png"].includes(mime) || !isImage(full) || !isImage(round)) return err(400, "type");
      if (!this.allow(`toy:${me.id}`, 60, 3600_000)) return err(429, "slow-down");
      keepToy(this.sql, me.id, { toy: checkToy(b.toy), full, round, mime, cut: this.cutOf(b), seat: seatOf(b) }, Date.now());
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // it at a table, for one saved before there was such a picture (the phone draws it when it next can)
    if (path === "/me/toy/seat" && m === "PUT") {
      const seat = seatOf(b);
      if (!seat) return err(400, "size");
      if (!this.allow(`toy:${me.id}`, 60, 3600_000)) return err(429, "slow-down");
      if (!seatToy(this.sql, me.id, seat)) return err(404, "none");
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // the faces you have and aren't showing, small, to pick from (nobody else can ask for these)
    if (path === "/me/faces" && m === "GET") {
      const small = (r: Row | null | undefined) => (r?.round ? `data:${String(r.mime)};base64,${toB64(r.round as ArrayBuffer)}` : null);
      return ok({ toy: small(this.one(`SELECT mime, round FROM toys WHERE user_id = ?`, me.id)), anime: small(this.one(`SELECT mime, round FROM figures WHERE user_id = ?`, me.id)) });
    }
    if (path === "/me/toy/use" && m === "POST") {
      if (!showToy(this.sql, me.id)) return err(404, "none");
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    if (path === "/me/figure" && m === "PUT") {
      // an AI drawing the player chose: the whole figure and its round crop, both made on the phone
      const full = fromB64(b.full, 450_000);
      const round = fromB64(b.round, 120_000);
      const mime = String(b.mime ?? "");
      if (!full || !round || full.byteLength < 2000 || round.byteLength < 500) return err(400, "size");
      if (!["image/jpeg", "image/webp", "image/png"].includes(mime) || !isImage(full) || !isImage(round)) return err(400, "type");
      if (!this.allow(`av:${me.id}`, 20, 3600_000)) return err(429, "slow-down");
      const now = Date.now();
      const choices = JSON.stringify(cleanChoices(b.choices));
      const cut = this.cutOf(b);
      this.sql.exec(
        `INSERT INTO figures (user_id, mime, full, round, choices, shown, updated_at, cut, cut_mime, ver) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, 1) ON CONFLICT(user_id) DO UPDATE SET mime = excluded.mime, full = excluded.full, round = excluded.round, choices = excluded.choices, shown = 1, updated_at = excluded.updated_at, cut = excluded.cut, cut_mime = excluded.cut_mime, ver = figures.ver + 1`,
        me.id,
        mime,
        full,
        round,
        choices,
        now,
        cut?.bytes ?? null,
        cut?.mime ?? "",
      );
      hideToy(this.sql, me.id);
      this.showFigure(me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // a figure saved before figures were cut out: the phone cuts it out now (no drawing counted)
    if (path === "/me/figure/cut" && m === "PUT") {
      const cut = this.cutOf(b);
      if (!cut) return err(400, "size");
      if (!this.one(`SELECT user_id FROM figures WHERE user_id = ?`, me.id)) return err(404, "none");
      if (!this.allow(`av:${me.id}`, 20, 3600_000)) return err(429, "slow-down");
      this.sql.exec(`UPDATE figures SET cut = ?, cut_mime = ?, ver = ver + 1 WHERE user_id = ?`, cut.bytes, cut.mime, me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // your own figure, whole (the phone cuts it out from this)
    if (path === "/me/figure/full" && m === "GET") {
      const r = this.one(`SELECT mime, full FROM figures WHERE user_id = ?`, me.id);
      if (!r) return err(404, "none");
      return { status: 200, bytes: r.full as ArrayBuffer, type: String(r.mime), cache: "no-store" };
    }
    if (path === "/me/figure/use" && m === "POST") {
      if (!this.one(`SELECT user_id FROM figures WHERE user_id = ?`, me.id)) return err(404, "none");
      this.sql.exec(`UPDATE figures SET shown = 1 WHERE user_id = ?`, me.id);
      hideToy(this.sql, me.id);
      this.showFigure(me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // the 3D figure's look, kept on the account (the phone keeps it too, and sends it up a moment after each change)
    if (path === "/me/look" && m === "GET") {
      const r = this.one(`SELECT look, updated_at FROM looks WHERE user_id = ?`, me.id);
      return ok({ look: r ? checkLook(JSON.parse(String(r.look))) : null, at: r ? Number(r.updated_at) : 0 });
    }
    if (path === "/me/look" && m === "PUT") {
      if (!b.look || typeof b.look !== "object" || JSON.stringify(b.look).length > 4000) return err(400, "bad");
      if (!this.allow(`look:${me.id}`, 300, 3600_000)) return err(429, "slow-down");
      const look = checkLook(b.look);
      const at = Date.now();
      this.sql.exec(`INSERT INTO looks (user_id, look, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET look = excluded.look, updated_at = excluded.updated_at`, me.id, JSON.stringify(look), at);
      return ok({ look, at });
    }
    // the price book: each phone sends all of its own, and what is kept is that and the others' together
    if (path === "/me/prices" && (m === "GET" || m === "PUT")) {
      const r = this.one(`SELECT book FROM price_books WHERE user_id = ?`, me.id);
      const book = r ? readBook(JSON.parse(String(r.book))) : [];
      if (m === "GET") return ok({ book });
      if (!Array.isArray(b.book) || JSON.stringify(b.book).length > BOOK_BYTES) return err(400, "bad");
      if (!this.allow(`prices:${me.id}`, 300, 3600_000)) return err(429, "slow-down");
      const both = mergeBooks(book, readBook(b.book));
      this.sql.exec(`INSERT INTO price_books (user_id, book, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET book = excluded.book, updated_at = excluded.updated_at`, me.id, JSON.stringify(both), Date.now());
      return ok({ book: both });
    }
    if (path === "/me/avatar" && m === "DELETE") {
      this.sql.exec(`DELETE FROM avatars WHERE user_id = ?`, me.id);
      this.sql.exec(`UPDATE figures SET shown = 0 WHERE user_id = ?`, me.id);
      hideToy(this.sql, me.id);
      this.sql.exec(`UPDATE users SET av = -ABS(av) WHERE id = ?`, me.id);
      return ok({ user: this.selfView(this.userById(me.id)!, master) });
    }
    // ---- 戏精大赏: a scene for everyone, which waits for the owner's yes ----
    if (path === "/scenes" && m === "POST") {
      const r = cleanScene(b.scene);
      if ("error" in r) return err(400, r.error);
      const day = Number(this.one(`SELECT COUNT(*) AS n FROM scenes WHERE user_id = ? AND created_at > ?`, me.id, Date.now() - 86400_000)?.n ?? 0);
      const waiting = Number(this.one(`SELECT COUNT(*) AS n FROM scenes WHERE user_id = ? AND status = 'new'`, me.id)?.n ?? 0);
      if (day >= SCENES_PER_DAY || waiting >= SCENES_WAITING) return err(429, "slow-down");
      const at = Date.now();
      this.sql.exec(`INSERT INTO scenes (user_id, name, lang, level, body, status, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?)`, me.id, me.name, r.lang, r.scene.level, JSON.stringify(r.scene), at);
      return ok({ id: Number(this.one(`SELECT last_insert_rowid() AS id`)?.id ?? 0) });
    }
    if (path === "/scenes/mine" && m === "GET") {
      const rows = this.sql.exec(`SELECT id, body, status, created_at FROM scenes WHERE user_id = ? ORDER BY id DESC LIMIT 40`, me.id).toArray() as Row[];
      return ok({ scenes: rows.map((r) => ({ id: Number(r.id), title: (JSON.parse(String(r.body)) as { title: unknown }).title, status: String(r.status), at: Number(r.created_at) })) });
    }
    mm = /^\/scenes\/(\d+)$/.exec(path);
    if (mm && m === "DELETE") {
      this.sql.exec(`DELETE FROM scenes WHERE id = ? AND user_id = ?`, Number(mm[1]), me.id);
      return ok({ ok: true });
    }

    if (path === "/me/history" && m === "GET") {
      const history = this.history(me.id, 120);
      return ok({ history, stats: this.stats(me.id), games: this.shelf(me.id), ...this.company(me.id, history) });
    }
    if (path === "/me/history" && m === "POST") {
      if (!this.allow(`h:${me.id}`, 60, 3600_000)) return err(429, "slow-down");
      const game = String(b.game ?? "").slice(0, 20);
      const players = Array.isArray(b.players) ? b.players.map((x) => clean(x, 20)).filter(Boolean).slice(0, 20) : [];
      const minutes = Math.max(0, Math.min(600, Math.round(Number(b.minutes) || 0)));
      if (!/^[a-z]{2,20}$/.test(game)) return err(400, "bad");
      this.sql.exec(`INSERT INTO history (user_id, game, mode, room, players, drinks, minutes, created_at) VALUES (?, ?, 'single', '', ?, 0, ?, ?)`, me.id, game, JSON.stringify(players), minutes, Date.now());
      return ok({ ok: true });
    }

    // ---- people ----
    mm = /^\/users\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "GET") {
      const u = this.userById(mm[1]);
      if (!u) return err(404, "none");
      const rel = this.relation(me.id, u.id);
      // (blockedByMe: the block is mine, so the page can offer to undo it; the person I blocked is told nothing)
      const mine = rel === "blocked" && !!this.one(`SELECT 1 AS x FROM blocks WHERE user_id = ? AND blocked = ?`, me.id, u.id);
      return ok({ user: { ...this.publicView(u), ...this.faceOf(u.id) }, relation: rel, stats: this.stats(u.id), recent: rel === "friends" || rel === "self" ? this.history(u.id, 8) : [], ...(mine ? { blockedByMe: true } : {}) });
    }
    if (path === "/users" && m === "GET") {
      if (!this.allow(`find:${me.id}`, 40, 3600_000)) return err(429, "slow-down");
      const q = clean((c.body as { q?: string } | undefined)?.q ?? "", 30);
      return ok({ users: this.search(me.id, q) });
    }

    // ---- friends ----
    if (path === "/friends" && m === "GET") return ok(this.friendList(me.id));
    // who you've been at a table with lately and aren't friends with yet
    if (path === "/friends/met" && m === "GET") return ok({ people: this.met(me.id) });
    // asked by their address or number: the answer never says whether there is anybody (friendAsks.ts)
    if (path === "/friends/ask" && m === "POST") return this.askBy(me, clean(b.q, 260));
    mm = /^\/friends\/ask\/([\w.-]{24})$/.exec(path);
    if (mm && m === "DELETE") {
      for (const other of dropAsk(this.sql, me.id, mm[1])) this.push(other, { t: "friends" });
      return ok({ asks: waitingFor(this.sql, me.id, Date.now()) });
    }
    mm = /^\/friends\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "POST") return this.befriend(me, mm[1]);
    if (mm && m === "DELETE") {
      const [a, z] = pair(me.id, mm[1]);
      this.sql.exec(`DELETE FROM friends WHERE a = ? AND b = ?`, a, z);
      this.parted(me.id, mm[1]);
      return ok({ ok: true });
    }
    mm = /^\/blocks\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "POST") {
      const [a, z] = pair(me.id, mm[1]);
      this.sql.exec(`DELETE FROM friends WHERE a = ? AND b = ?`, a, z);
      this.sql.exec(`INSERT OR IGNORE INTO blocks (user_id, blocked) VALUES (?, ?)`, me.id, mm[1]);
      this.parted(me.id, mm[1]);
      return ok({ ok: true });
    }
    if (mm && m === "DELETE") {
      // undone: they're strangers again (the friendship went when the block came), either side may ask anew
      this.sql.exec(`DELETE FROM blocks WHERE user_id = ? AND blocked = ?`, me.id, mm[1]);
      this.push(me.id, { t: "friends" });
      return ok({ relation: this.relation(me.id, mm[1]) });
    }

    // ---- chat ----
    mm = /^\/chat\/(u[a-z0-9]{6,20})$/.exec(path);
    if (mm && m === "GET") {
      if (this.relation(me.id, mm[1]) !== "friends") return err(403, "not-friends");
      const before = Number((c.body as { before?: number } | undefined)?.before) || 0;
      return ok({ messages: this.thread(me.id, mm[1], before) });
    }
    if (mm && m === "POST") {
      if (this.relation(me.id, mm[1]) !== "friends") return err(403, "not-friends");
      const body = clean(b.body, 1000);
      if (!body) return err(400, "empty");
      if (!this.allow(`msg:${me.id}`, 120, 60_000)) return err(429, "slow-down");
      // (a call over to a table pops up in front of whatever they're doing: a few, not a stream of them)
      const call = !!tableIn(body);
      if (call && !this.allow(`call:${me.id}:${mm[1]}`, 3, 10 * 60_000)) return err(429, "slow-down");
      const [a, z] = pair(me.id, mm[1]);
      const now = Date.now();
      const r = this.sql.exec(`INSERT INTO messages (a, b, from_id, body, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id`, a, z, me.id, body, now).one();
      const msg = { id: Number(r.id), from: me.id, body, at: now, read: false };
      this.push(mm[1], { t: "msg", with: me.id, msg, ...(call ? { who: this.publicView(me) } : {}) });
      this.push(me.id, { t: "msg", with: mm[1], msg });
      return ok({ message: msg });
    }
    mm = /^\/chat\/(u[a-z0-9]{6,20})\/read$/.exec(path);
    if (mm && m === "POST") {
      const [a, z] = pair(me.id, mm[1]);
      const r = this.sql.exec(`UPDATE messages SET read_at = ? WHERE a = ? AND b = ? AND from_id = ? AND read_at IS NULL`, Date.now(), a, z, mm[1]);
      r.toArray();
      this.push(me.id, { t: "unread", n: this.unread(me.id) });
      // the sender sees "read" under their last message right away
      if (r.rowsWritten > 0) this.push(mm[1], { t: "read", with: me.id });
      return ok({ ok: true });
    }

    return err(404, "not-found");
  }

  /* ================= paying (worker/stripe.ts) ================= */

  private stripeClient: { key: string; client: Stripe } | null = null;
  /** Stripe, when a key is set (one client per key, kept while this hub runs) */
  private payFor(): Pay | null {
    const key = this.env.STRIPE_SECRET_KEY?.trim();
    const mode = modeOf(key);
    if (!key || !mode) return null;
    if (this.stripeClient?.key !== key) {
      const client = (this.env.STRIPE_CLIENT as Stripe | undefined) ?? new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2, timeout: 20_000, appInfo: { name: "changle.ca", url: "https://changle.ca" } });
      this.stripeClient = { key, client };
    }
    const owner = (this.env.MASTER_EMAIL ?? "").trim().toLowerCase();
    return new Pay(this.sql, this.stripeClient.client, mode, {
      tax: this.env.STRIPE_TAX === "on",
      hookSecret: this.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,
      alert: owner
        ? (subject, text) => {
            queueMail(this.sql, { to: owner, subject, text, html: `<p>${esc(text).replace(/\n/g, "<br>")}</p>` });
            this.kickNotices();
          }
        : undefined,
    });
  }

  /** whether this person may buy now: "live", "test" (a sandbox key: the owner and his admins only), or null */
  private payOpen(me: U | null): "live" | "test" | null {
    const pay = this.payFor();
    if (!pay || !pay.open()) return null;
    if (pay.mode === "test" && !(me && this.isAdmin(me))) return null;
    return pay.mode;
  }

  /** your membership, free uses, and (when you pay with Stripe) your subscription */
  private memberView(me: U, master: boolean) {
    const pay = this.payFor();
    const customer = !!pay && this.sql.exec(`SELECT 1 FROM stripe_customers WHERE uid = ? AND mode = ?`, me.id, pay.mode).toArray().length > 0;
    return { standing: standingOf(this.sql, me.id, Date.now(), master), pay: this.payOpen(me), sub: pay?.subOf(me.id) ?? null, billing: customer };
  }

  private payAdmin() {
    const pay = this.payFor();
    return { key: !!this.env.STRIPE_SECRET_KEY?.trim(), status: pay?.status() ?? null };
  }

  private async stripeRoute(me: U, master: boolean, c: Call, path: string, b: Record<string, unknown>): Promise<Reply> {
    const pay = this.payFor();
    if (!pay || this.payOpen(me) === null) return err(503, "closed");
    const lang = b.lang === "en" ? "en" : "zh";
    const site = siteOf(b.site);
    if (!this.allow(`pay:${me.id}`, 30, 600_000)) return err(429, "slow-down");
    try {
      if (path === "/stripe/checkout" && c.method === "POST") {
        if (!isPlan(b.plan)) return err(400, "plan");
        const r = await pay.checkout({ id: me.id, email: me.email, name: me.name }, b.plan, lang, site);
        return "url" in r ? ok(r) : err(r.status ?? 400, r.error);
      }
      if (path === "/stripe/portal" && c.method === "POST") {
        const r = await pay.portal(me.id, lang, site);
        return "url" in r ? ok(r) : err(r.status ?? 400, r.error);
      }
      if (path === "/stripe/done" && c.method === "GET") {
        const r = await pay.done(me.id, typeof b.id === "string" ? b.id : "");
        if ("error" in r) return err(r.status ?? 400, r.error);
        return ok({ ...r, ...this.memberView(this.userById(me.id) ?? me, master), lifeLeft: lifeLeft(this.sql) });
      }
    } catch (e) {
      console.error("stripe", path, e);
      return err(502, stripeWhy(e));
    }
    return err(404, "not-found");
  }

  /** Stripe's word for an event, from the webhook (worker/index.ts hands it over unread) */
  async stripeWebhook(raw: string, sig: string): Promise<{ status: number; body: string }> {
    const pay = this.payFor();
    if (!pay) return { status: 503, body: "no key" };
    return pay.webhook(raw, sig);
  }

  /* ================= accounts ================= */

  private isAdmin(u: U) {
    const list = (this.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    return list.includes(String(u.email)) || this.isMaster(u);
  }

  /** The owner's own account: the back office, and the one way in while the site is paused. */
  private isMaster(u: U) {
    const m = (this.env.MASTER_EMAIL ?? "").trim().toLowerCase();
    return !!m && u.email === m;
  }

  /** Whether this account's rights wait behind a passkey. (PASSKEYS_OFF=1: every key was lost, see passkeys.ts.) */
  private locks(uid: string) {
    return this.env.PASSKEYS_OFF !== "1" && hasKeys(this.sql, uid);
  }

  /** The owner's rights on the phone that asks: open once his passkey opened them there, for a day; open to his sign-in alone while he has no passkey. */
  private async unlocked(me: U, token: string) {
    if (!this.locks(me.id)) return true;
    return Number(this.one(`SELECT strong FROM sessions WHERE hash = ?`, await sha(token))?.strong ?? 0) > Date.now();
  }

  /**
   * The keys to the back office. The first is added right after signing in with a code from the
   * mailbox (a stolen session can't lock him out); the next ones, and taking one off, with the word a
   * key just used was answered with (`ticket`).
   */
  private async passkeyRoute(me: U, open: boolean, c: Call, path: string, b: Record<string, unknown>): Promise<Reply> {
    const what = path.slice("/me/passkeys".length);
    const now = Date.now();
    const h = await sha(c.token);
    if (what === "" && c.method === "GET") {
      const locked = this.locks(me.id);
      // (a phone still locked learns only that)
      if (!open) return ok({ keys: [], locked, open, phones: 0, log: [] });
      const phones = Number(this.one(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires > ?`, me.id, now)?.n ?? 0);
      return ok({ keys: keysOf(this.sql, me.id), locked, open, phones, log: this.ownerLog() });
    }
    if (c.method !== "POST") return err(404, "none");
    // (each phone on its own, so one that's been taken can't use up the tries of the others)
    if (!this.allow(`pk:${h}`, 40, 600_000)) return err(429, "slow-down");
    /** may this phone change the keys, as things are now? */
    const mayChange = (spend: boolean) => (this.locks(me.id) ? holds(this.sql, me.id, h, b.ticket, spend) : Date.now() - Number(this.one(`SELECT created_at FROM sessions WHERE hash = ?`, h)?.created_at ?? 0) < FRESH);
    const refused = () => err(403, !this.locks(me.id) ? "fresh" : open ? "again" : "locked");
    const unlock = () => this.sql.exec(`UPDATE sessions SET strong = ? WHERE hash = ?`, now + UNLOCKED_FOR, h);
    // (a page on this computer only when the server runs on it too)
    const local = this.env.DEV_SHOW_CODES === "1";
    if (what === "/ask") {
      const adding = b.what === "add";
      if (adding && !mayChange(false)) return refused();
      const rp = local && typeof b.site === "string" && LOCAL_PAGES.test(b.site) ? new URL(b.site).hostname : RP_ID;
      const r = askPasskey(this.sql, me, h, adding ? "add" : "use", rp, now);
      return "error" in r ? err(r.error === "slow-down" ? 429 : 400, String(r.error)) : ok(r);
    }
    if (what === "/add") {
      if (!mayChange(false)) return refused();
      const key = await checkPasskey(this.sql, me.id, h, b, local, now);
      if (!key) return err(400, "refused");
      if (!mayChange(true)) return refused();
      // (named after the phone it's made on: the last part of "Vancouver, CA · iPhone Safari")
      const name = (c.place ?? "").split(" · ").at(-1) ?? "";
      if (!keepPasskey(this.sql, me.id, key, name, now)) return err(400, "refused");
      unlock();
      this.keyNote(me, "add", name, c.place ?? "");
      this.push(me.id, { t: "me" });
      return ok({ user: this.selfView(me, true) });
    }
    if (what === "/use") {
      if (!(await usePasskey(this.sql, me.id, h, b, local, now))) return err(403, "refused");
      unlock();
      note(this.sql, { what: "unlock", place: c.place });
      return ok({ user: this.selfView(me, true), ...(b.change === true ? { ticket: ticket(this.sql, me.id, h, now) } : {}) });
    }
    // every phone of his locked again, this one too
    if (what === "/lock") {
      this.sql.exec(`UPDATE sessions SET strong = 0 WHERE user_id = ?`, me.id);
      this.push(me.id, { t: "me" });
      return ok({ user: this.selfView(me) });
    }
    if (what === "/remove") {
      if (!mayChange(false)) return refused();
      const gone = keysOf(this.sql, me.id).find((k) => k.id === b.id);
      if (!gone) return err(404, "none");
      mayChange(true);
      removePasskey(this.sql, me.id, gone.id);
      this.keyNote(me, "remove", gone.name, c.place ?? "");
      // the last one: a sign-in is enough again, so only this phone stays signed in (one taken from
      // him while there was a lock mustn't come back to life)
      if (!hasKeys(this.sql, me.id)) this.endSessions(me.id, this.sql.exec(`SELECT hash FROM sessions WHERE user_id = ? AND hash != ?`, me.id, h).toArray().map((r) => String(r.hash)));
      this.push(me.id, { t: "me" });
      return ok({ user: this.selfView(me, open || !this.locks(me.id)) });
    }
    return err(404, "none");
  }

  private ownerLog() {
    return lastNotes(this.sql).map(({ who, ...line }) => {
      const u = who ? this.userById(who) : null;
      return { ...line, who: u ? u.name || u.email : "", email: u?.email ?? "", gone: !!who && !u };
    });
  }

  /** A key added to the owner's account, or taken off: in his log, and mailed to every address of his. */
  private keyNote(u: U, what: "add" | "remove", name: string, place: string) {
    note(this.sql, { what: `key-${what}`, detail: name, place });
    const did = what === "add" ? "加了一把新钥匙（面容、指纹）" : "拿掉了一把钥匙（面容、指纹）";
    const lines = [`${when(Date.now(), "zh")}，站长账号 ${u.email} 的后台${did}${name ? `：${name}` : ""}${place ? `（${place}）` : ""}。`, "是你本人的话，不用管。不是的话，马上去 changle.ca 登录，在「我的」最下面的「账号与安全」里点「退出其他手机」，再改掉这个邮箱的密码。"];
    for (const to of this.ownerMail()) queueMail(this.sql, { to, subject: `[changle 安全] 后台${what === "add" ? "多了" : "少了"}一把钥匙`, html: this.frame(lines, "这封信是网站自己发的。"), text: lines.join("\n\n") });
    this.kickNotices();
  }

  private async session(token: string): Promise<U | null> {
    if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
    const h = await sha(token);
    const s = this.one(`SELECT user_id, expires, last_used FROM sessions WHERE hash = ?`, h);
    const now = Date.now();
    if (!s || Number(s.expires) < now) return null;
    if (now - Number(s.last_used) > 3600_000) this.sql.exec(`UPDATE sessions SET last_used = ?, expires = ? WHERE hash = ?`, now, now + SESSION_TTL, h);
    const u = this.userById(String(s.user_id));
    return u && !u.banned ? u : null;
  }

  private isBanned(k: string) {
    return !!this.one(`SELECT 1 AS x FROM bans WHERE k = ?`, k);
  }

  /** Note the phone a signed-in person is using (so a ban can reach the phone too). */
  private noteDevice(uid: string, device: string) {
    if (!/^[A-Za-z0-9_-]{1,48}$/.test(device)) return;
    const k = `${uid}|${device}`;
    const now = Date.now();
    if (now - (this.seenDevice.get(k) ?? 0) < 3600_000) return;
    this.seenDevice.set(k, now);
    if (this.seenDevice.size > 5000) this.seenDevice.clear();
    this.sql.exec(`INSERT INTO devices (user_id, device, at) VALUES (?, ?, ?) ON CONFLICT(user_id, device) DO UPDATE SET at = excluded.at`, uid, device, now);
  }

  /** Note the phone, the network and the city an account is used from (seenFrom.ts): every quarter of an hour at most, and whenever it signs in (`how`). */
  private noteFrom(uid: string, c: Call, how: How | "" = "") {
    if (!c.from) return;
    const k = `${uid}|${c.ip}|${c.from.phone}`;
    const now = Date.now();
    if (!how && now - (this.seenFrom.get(k) ?? 0) < SEEN_EVERY) return;
    if (this.seenFrom.size > 5000) this.seenFrom.clear();
    this.seenFrom.set(k, now);
    noteSeen(this.sql, uid, c.ip, c.from, how, now);
  }

  private userById(id: string): U | null {
    const r = this.one(`SELECT * FROM users WHERE id = ?`, id);
    return r ? asUser(r) : null;
  }

  private userByEmail(email: string): U | null {
    const r = this.one(`SELECT * FROM users WHERE email = ?`, email);
    return r ? asUser(r) : null;
  }

  /**
   * A month's membership in their birthday month, once a year: "ready" to take, "had" this year, "wait"
   * when the birthday was only told lately (from next year), or null: another month, or a member already.
   */
  private giftOf(u: U, now: number): "ready" | "had" | "wait" | null {
    if (!isBirthMonth(u.birthday, now)) return null;
    if (this.one(`SELECT 1 AS x FROM birthday_gifts WHERE user_id = ? AND year = ?`, u.id, monthNow(now)[0])) return "had";
    if (memberOf(this.sql, u.id, now)) return null;
    return now - u.birthdayAt < GIFT_AFTER ? "wait" : "ready";
  }

  /** `open`: the owner's rights are open on the phone that asks. Without it, only while they have no lock. */
  private selfView(u: U, open = !this.locks(u.id)) {
    const f = this.figure(u.id);
    const owner = this.isMaster(u);
    const t = toyOf(this.sql, u.id);
    const face = t?.shown ? "toy" : f.shown ? "anime" : u.av > 0 ? "photo" : "none";
    return { ...this.publicView(u), email: u.email, phone: u.phone, findable: u.findable, admin: this.isAdmin(u), ...(owner ? { owner } : {}), master: owner && open, figure: f.shown || !!t?.shown, face, fg: this.stageOf(u.id), ...(t ? { toy: t.toy, seated: t.seated } : {}), hasFigure: f.has, draws: this.mayDraw(u), choices: f.choices, cut: f.cut, perks: u.perks, wish: wishNews(this.sql, u.id), age: u.age, birthday: u.birthday, birthdayGift: this.giftOf(u, Date.now()), member: memberOf(this.sql, u.id, Date.now()), emailPending: pendingOf(this.sql, u.id), deletePending: deletePendingOf(this.sql, u.id), deleteWaits: appsUsed(this.sql, u.id).includes("money") };
  }

  /** What someone's page stands on its stage: their 公仔 when it's the face they show, else whether there's a drawn figure. */
  private faceOf(id: string) {
    const t = toyOf(this.sql, id);
    return t?.shown ? { figure: true, toy: t.toy } : { figure: this.figure(id).shown };
  }

  /** What the games put on their stages for them (at /figure/:id/cut), by version: their 公仔 or their drawn figure, 0 for neither. */
  private stageOf(id: string) {
    return toyOf(this.sql, id)?.fg || this.figure(id).fg;
  }

  /**
   * Someone's AI-drawn figure: whether there is one, whether it's the face they show, what they
   * chose, and whether it's cut out for the stages (`fg`, its version, when shown and cut out).
   */
  private figure(id: string): { has: boolean; shown: boolean; choices: Choices | null; cut: boolean; fg: number } {
    const r = this.one(`SELECT shown, choices, cut IS NOT NULL AS has_cut, ver FROM figures WHERE user_id = ?`, id);
    if (!r) return { has: false, shown: false, choices: null, cut: false, fg: 0 };
    let choices: Choices | null = null;
    try {
      choices = cleanChoices(JSON.parse(String(r.choices)));
    } catch {
      choices = null;
    }
    const shown = Number(r.shown) === 1;
    const cut = Number(r.has_cut) === 1;
    return { has: true, shown, choices, cut, fg: shown && cut ? Math.max(1, Number(r.ver)) : 0 };
  }

  /** A cut-out figure sent in (base64): a WebP or PNG of a sensible size. */
  private cutOf(b: Record<string, unknown>): { bytes: ArrayBuffer; mime: string } | null {
    const bytes = fromB64(b.cut, 400_000);
    const mime = String(b.cutMime ?? "");
    if (!bytes || bytes.byteLength < 1000 || !["image/png", "image/webp"].includes(mime) || !isImage(bytes)) return null;
    return { bytes, mime };
  }

  /** Make the figure's round crop the avatar everyone sees. */
  private showFigure(id: string) {
    const r = this.one(`SELECT round FROM figures WHERE user_id = ?`, id);
    if (!r) return;
    this.sql.exec(`INSERT INTO avatars (user_id, mime, data, updated_at) VALUES (?, 'image/jpeg', ?, ?) ON CONFLICT(user_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at`, id, r.round as ArrayBuffer, Date.now());
    this.sql.exec(`UPDATE users SET av = ABS(av) + 1 WHERE id = ?`, id);
  }

  /** Owner and admins draw without the monthly limit (they test it). */
  private drawsFree(u: U | null) {
    return !!u && this.isAdmin(u);
  }

  /** Members, whoever is let off the limit, and whoever's wish came true: the limited outfits they were promised are drawn. */
  private mayDraw(u: U | null) {
    return !!u && (this.drawsFree(u) || u.perks.includes("wish") || !!memberOf(this.sql, u.id, Date.now()));
  }

  /** Who is asking to draw: a session, or a sign-up in progress (a ticket, no account yet). */
  private async drawer(g: { token: string; ticket: string }): Promise<{ who: string; u: U | null } | null> {
    if (g.token) {
      const u = await this.session(g.token);
      if (u) return { who: `e:${u.email}`, u };
    }
    if (g.ticket && /^[A-Za-z0-9_-]{20,80}$/.test(g.ticket)) {
      const t = this.one(`SELECT email, expires FROM tickets WHERE hash = ?`, await sha(g.ticket));
      if (t && Number(t.expires) > Date.now()) return { who: `e:${String(t.email)}`, u: null };
    }
    return null;
  }

  private month(who: string) {
    const month = new Date().toISOString().slice(0, 7);
    const r = this.one(`SELECT month, n FROM months WHERE k = ?`, who);
    return { month, n: r?.month === month ? Number(r.n) : 0 };
  }

  /** How many drawings are left this month (null: no limit), before anyone takes a photo. `members`: none, for they are a member's. */
  async drawAllowance(g: { token: string; ticket: string }): Promise<{ left: number | null; per: number; members?: true } | { error: string }> {
    const p = await this.drawer(g);
    if (!p) return { error: "signin" };
    if (this.drawsFree(p.u)) return { left: null, per: DRAWS_PER_MONTH };
    if (!this.mayDraw(p.u)) return { left: 0, per: DRAWS_PER_MONTH, members: true };
    return { left: Math.max(0, DRAWS_PER_MONTH - this.month(p.who).n), per: DRAWS_PER_MONTH };
  }

  /**
   * May this person have another AI drawing? Counts it if so (`drawRefund` gives it back when
   * the drawing failed on our side). `left` is what remains this month, or null for no limit.
   */
  async drawGate(g: { token: string; ticket: string; ip: string; limited?: boolean }): Promise<{ key: string; left: number | null } | { error: string }> {
    const p = await this.drawer(g);
    if (!p) return { error: "signin" };
    const free = this.drawsFree(p.u);
    // the limited outfits are the wishlist's reward (admins try them out freely)
    if (g.limited && !free && !p.u?.perks.includes("wish")) return { error: "locked" };
    if (this.paused && !(p.u && this.isMaster(p.u))) return { error: "paused" };
    if (this.isBanned(p.who)) return { error: "banned" };
    const day = new Date().toISOString().slice(0, 10);
    const used = (k: string) => Number(this.one(`SELECT n FROM draws WHERE k = ? AND day = ?`, k, day)?.n ?? 0);
    if (!this.mayDraw(p.u)) return { error: "members" };
    if (used("all") >= DRAWS_PER_DAY) return { error: "closed" };
    const m = this.month(p.who);
    if (!free) {
      if (m.n >= DRAWS_PER_MONTH) return { error: "month" };
      if (g.ip && used(`ip:${g.ip}`) >= DRAWS_PER_IP) return { error: "limit" };
    }
    for (const k of ["all", ...(g.ip && !free ? [`ip:${g.ip}`] : [])])
      this.sql.exec(`INSERT INTO draws (k, day, n) VALUES (?, ?, 1) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN day = excluded.day THEN n + 1 ELSE 1 END, day = excluded.day`, k, day);
    this.sql.exec(
      `INSERT INTO months (k, month, n, done) VALUES (?, ?, 1, 0) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN month = excluded.month THEN n + 1 ELSE 1 END, done = 0, month = excluded.month`,
      p.who,
      m.month,
    );
    return { key: p.who, left: free ? null : DRAWS_PER_MONTH - (m.n + 1) };
  }

  async drawRefund(g: { key: string; ip: string }) {
    const day = new Date().toISOString().slice(0, 10);
    for (const k of ["all", ...(g.ip ? [`ip:${g.ip}`] : [])]) this.sql.exec(`UPDATE draws SET n = MAX(0, n - 1) WHERE k = ? AND day = ?`, k, day);
    this.sql.exec(`UPDATE months SET n = MAX(0, n - 1) WHERE k = ? AND month = ?`, g.key, new Date().toISOString().slice(0, 7));
  }

  /**
   * 现编一出 (aiScene.ts): may this phone's table have a scene written now? The Worker does the
   * writing; until it settles up, this holds back enough of the month's money for it.
   */
  async aiSceneOpen(g: { token: string; device: string; hold?: number; ms?: number }): Promise<{ off: Off } | { uid: string; master: boolean }> {
    return this.aiTurn(g.token ? await this.session(g.token) : null, g);
  }

  private aiTurn(me: U | null, g: { device: string; hold?: number; ms?: number }): { off: Off } | { uid: string; master: boolean } {
    const master = !!me && this.isMaster(me);
    if (!master && (this.paused || (g.device && this.isBanned(`d:${g.device}`)))) return { off: "error" };
    const r = openCall(this.sql, this.env, me?.id, master, g.device, Date.now(), g.hold ?? 8_000, g.ms ?? 60_000);
    return "off" in r ? r : { uid: r.uid, master };
  }

  /**
   * The same for a tool on its own address (tool.ts `aiOpen`): `session` is the site's sign-in or a
   * pass, and one that's over has to be brought again. Whose it is isn't told: the tool settles up
   * with what it opened with (`toolClose`). Where a tool has some for everybody (`free`, aiFree.ts),
   * whoever may not have a member's turn has one of those.
   */
  async toolTurn(g: { phone: string; session: string; free?: Free }): Promise<{ off: Off | "signin" | FreeOff } | { ok: true; free?: string }> {
    const theirs = await this.memberTurn(g);
    if (!g.free || !("off" in theirs) || (theirs.off !== "limit" && theirs.off !== "signin")) return theirs;
    if (this.paused) return { off: "error" };
    const open = openFree(this.sql, this.env, g.free, Date.now(), 8_000, 60_000);
    return "off" in open ? open : { ok: true, free: open.free };
  }

  private async memberTurn(g: { phone: string; session: string }): Promise<{ off: Off | "signin" } | { ok: true }> {
    // (nobody at all: not a member)
    if (!g.phone && !g.session) return { off: "limit" };
    const me = await this.toolUser(g.session);
    if (g.session && !me) return { off: "signin" };
    const open = this.aiTurn(me, { device: g.phone });
    return "off" in open ? open : { ok: true };
  }

  /** `aiSceneClose` for a tool's turn. One whose account signed out meanwhile has no use to count, but it was paid for. */
  async toolClose(g: { phone: string; session: string; free?: string; usage: Answer["usage"][]; ok: boolean }): Promise<{ left: number | null } | { off: Off }> {
    if (g.free) return closeCall(this.sql, g.free, g.usage, g.ok, false, Date.now(), purseOf(g.free));
    const me = await this.toolUser(g.session);
    const lost = !!g.session && !me;
    const now = Date.now();
    const { uid } = gate(this.sql, this.env, me?.id, lost ? "" : g.phone, now);
    return closeCall(this.sql, uid, g.usage, g.ok && !lost, !!me && this.isMaster(me), now);
  }

  /** the account a tool's visitor comes with: by the site's sign-in, or by a pass, which is good for nothing else */
  private async toolUser(session: string): Promise<U | null> {
    if (!session) return null;
    const me = await this.session(session);
    if (me) return me;
    const id = await passHolder(this.sql, session);
    const u = id ? this.userById(id) : null;
    return u && !u.banned ? u : null;
  }

  /** A code a tool's page brought back, traded for a pass (tool.ts `aiPass`, handoffCodes.ts), for whoever may ask Claude at all. */
  async toolPass(g: { code: string; nonce: string; tool: string }) {
    return passFor(this.sql, g, this.accountOf, ({ id, master }) => {
      const s = standingOf(this.sql, id, Date.now(), master);
      return s.master || !!s.member || s.left.ai > 0;
    });
  }

  /** What it came to: the cost, and a use of the day's if a scene arrived. */
  async aiSceneClose(g: { uid: string; master: boolean; usage: Answer["usage"][]; ok: boolean }): Promise<{ left: number | null } | { off: Off }> {
    return closeCall(this.sql, g.uid, g.usage, g.ok, g.master, Date.now());
  }

  /** A tool on its own address counts one of its events (tool.ts, events.ts). */
  async toolEvent(ip: string, event: Record<string, unknown>): Promise<void> {
    recordEvent(this.sql, ip, event, true);
  }

  /** A page of a tool's on its own address broke (tool.ts, oops.ts). */
  async toolOops(ip: string, trouble: Record<string, unknown>): Promise<void> {
    recordOops(this.sql, ip, trouble);
  }

  /** The figure someone chose, to redraw from (the phone needn't fetch and send it back). */
  async savedFigure(token: string): Promise<{ mime: string; b64: string } | null> {
    const u = await this.session(token);
    if (!u) return null;
    const r = this.one(`SELECT mime, full FROM figures WHERE user_id = ?`, u.id);
    return r ? { mime: String(r.mime), b64: toB64(r.full as ArrayBuffer) } : null;
  }

  /** A session kept in the sign-in cookie: still good? (For a phone whose storage was wiped.) */
  async restore(token: string, phone = ""): Promise<{ token: string; user: unknown } | null> {
    // (its fingerprint first: nothing waits between finding the session alive and knowing its phone)
    const print = phone ? await sha(phone) : "";
    const u = await this.session(token);
    // a phone signed in from before the account kept count of its phones is one of them
    if (u && print) knowPhone(this.sql, u.id, print);
    return u ? { token, user: this.selfView(u, await this.unlocked(u, token)) } : null;
  }

  /** Is the site open? (Read by every phone now and then.) */
  async status(): Promise<{ paused: boolean }> {
    return { paused: this.paused };
  }

  /** Somebody came to a trap (traps.ts). The networks shut out, where that's another list now; null where it isn't. */
  async trap(hit: Hit): Promise<string[] | null> {
    // (so many lines a day, from one network and from all: a thousand machines at once would use up the day's
    // writing, which the tables need)
    if (!this.allow(`trap:${hit.net}`, 20, 86400_000) || !this.allow("traps", TRAPS_A_DAY, 86400_000)) return null;
    const until = ring(this.sql, hit);
    if (!until) return null;
    this.shutOut().set(hit.net, until);
    return this.shutNets();
  }
  /** The networks shut out now. (Kept here: every place asks every few minutes, and the day's reading is counted too.) */
  async shutNets(): Promise<string[]> {
    const nets = this.shutOut();
    const now = Date.now();
    for (const [net, until] of nets) if (until <= now) nets.delete(net);
    return [...nets.keys()].slice(-SHUT_MOST);
  }
  private shutOut(): Map<string, number> {
    return (this.shut ??= shutNow(this.sql));
  }
  /** Is this somebody's sign-in? (A network that's shut out is let in with one: index.ts.) */
  async knows(token: string): Promise<boolean> {
    return !!(await this.session(token));
  }

  /** Which tools ask for a sign-in at the door (src/shared/doors.ts). */
  async doors(): Promise<Doors> {
    return this.doorsNow();
  }
  private doorsNow(): Doors {
    try {
      return doorsFrom({ ...STANDING, ...(JSON.parse(String(this.one(`SELECT v FROM meta WHERE k = 'doors'`)?.v ?? "{}")) as Partial<Doors>) });
    } catch {
      return STANDING;
    }
  }

  /** 打碟: where a video's song has its beats, if anybody ever tapped them. */
  async step(video: string) {
    return readStep(this.sql, video) ?? {};
  }

  /** The owner's edits to the site's words, for every page (lib/copy.ts). */
  async copy(): Promise<CopyMap> {
    return this.copyMap();
  }
  private copyMap(): CopyMap {
    const out = emptyCopy();
    for (const r of this.sql.exec(`SELECT lang, orig, text FROM copy`).toArray()) {
      if (r.lang === "zh" || r.lang === "en") out[r.lang][String(r.orig)] = String(r.text);
    }
    return out;
  }

  /** A phone sitting down at a table: who it is, and whether it may (paused site, banned phone). */
  async admit(a: { auth: string; pid: string }): Promise<Admit> {
    const u = a.auth ? await this.session(a.auth) : null;
    const master = !!u && this.isMaster(u);
    if (!master) {
      if (this.isBanned(`d:${a.pid}`)) return { who: null, block: "banned" };
      if (this.paused) return { who: null, block: "paused" };
    }
    if (u) this.noteDevice(u.id, a.pid);
    return {
      who: u ? { uid: u.id, name: u.name, av: u.av, ac: u.ac, fg: this.stageOf(u.id), ...(u.perks.includes("wish") ? { fr: "gold" } : {}) } : null,
      ...(u && this.isAdmin(u) ? { owner: true } : {}),
    };
  }

  /**
   * The DJ booth's Lyria test, all tables together this month: adds `add` seconds streamed and
   * says how much is used of the cap (an experimental model with no published price: the cap is
   * the guard). A table stops its stream when the cap is reached.
   */
  async lyriaMeter(add: number): Promise<{ used: number; cap: number }> {
    // DJ_LYRIA_HOURS=0 switches Lyria off; unset (or not a number) is 20
    const h = Number(this.env.DJ_LYRIA_HOURS ?? "");
    const cap = Math.round((this.env.DJ_LYRIA_HOURS !== undefined && this.env.DJ_LYRIA_HOURS !== "" && Number.isFinite(h) ? Math.max(0, h) : 20) * 3600);
    const month = new Date().toISOString().slice(0, 7);
    const secs = Math.max(0, Math.min(3600, Math.round(Number(add) || 0)));
    this.sql.exec(
      `INSERT INTO months (k, month, n, done) VALUES ('lyria', ?, ?, 0) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN month = excluded.month THEN n + excluded.n ELSE excluded.n END, month = excluded.month`,
      month,
      secs,
    );
    const r = this.one(`SELECT n FROM months WHERE k = 'lyria' AND month = ?`, month);
    return { used: Number(r?.n ?? 0), cap };
  }

  /** 趁热打铁's messages through the server today, all tables together: may there be more? (Room.mayPass) */
  async wireMeter(add: number): Promise<boolean> {
    const day = new Date().toISOString().slice(0, 10);
    const n = Math.max(0, Math.min(100_000, Math.round(Number(add) || 0)));
    this.sql.exec(
      `INSERT INTO months (k, month, n, done) VALUES ('wires', ?, ?, 0) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN month = excluded.month THEN n + excluded.n ELSE excluded.n END, month = excluded.month`,
      day,
      n,
    );
    return Number(this.one(`SELECT n FROM months WHERE k = 'wires' AND month = ?`, day)?.n ?? 0) < WIRES_DAY;
  }

  /** A table says who is at it (only when that changed). An empty table drops off the list. */
  async roomReport(r: RoomReport) {
    if (!/^[A-Z0-9]{4}$/.test(r.code)) return;
    const live = r.seats.some((s) => s.on) || r.screens > 0;
    if (!live) {
      this.sql.exec(`DELETE FROM rooms_live WHERE code = ?`, r.code);
      return;
    }
    const seats = r.seats.slice(0, 20).map((s) => ({ pid: String(s.pid).slice(0, 48), name: clean(s.name, 14), on: !!s.on, ...(s.uid ? { uid: String(s.uid).slice(0, 24) } : {}) }));
    this.sql.exec(
      `INSERT INTO rooms_live (code, game, seats, screens, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET game = excluded.game, seats = excluded.seats, screens = excluded.screens, at = excluded.at`,
      r.code,
      clean(r.game, 20),
      JSON.stringify(seats),
      Math.max(0, Math.min(20, Number(r.screens) || 0)),
      Date.now(),
    );
  }

  private publicView(u: U) {
    return {
      id: u.id,
      name: u.name,
      city: u.city,
      gender: u.gender,
      bio: u.bio,
      av: u.av,
      ac: u.ac,
      handle: u.handle,
      since: u.created_at,
      ...(u.perks.includes("wish") ? { frame: "gold" } : {}),
      // a member's mark beside their face (docs/membership.md)
      ...(memberOf(this.sql, u.id, Date.now()) ? { member: true } : {}),
    };
  }

  /** A reward onto an account (once), and the news to their phone if it's open. */
  private grantPerk(uid: string, perk: string, about: string) {
    const u = this.userById(uid);
    if (!u || u.perks.includes(perk)) return;
    this.sql.exec(`UPDATE users SET perks = ? WHERE id = ?`, [...u.perks, perk].join(","), uid);
    this.push(uid, { t: "perk", perk, about: clean(about, 200) });
  }

  /** One more song to look for on YouTube that nobody has looked for lately (youtube.ts), from this network? */
  async maySearch(net: string): Promise<boolean> {
    return !net || pass(this.sql, "songs", net);
  }

  /** Who holds this session (for the table server). */
  async whoami(token: string): Promise<Who | null> {
    const u = await this.session(token);
    return u ? { uid: u.id, name: u.name, av: u.av, ac: u.ac, fg: this.stageOf(u.id), ...(u.perks.includes("wish") ? { fr: "gold" } : {}) } : null;
  }

  /**
   * A code to sign in with, mailed. What's counted, and why, is in signGates.ts: a phone the account
   * knows has its own allowance, so nobody else can use hers up by asking for codes to her address.
   */
  private async sendCode(b: Record<string, unknown>, c: Call): Promise<Reply> {
    const email = String(b.email ?? "").trim().toLowerCase();
    const lang = b.lang === "en" ? "en" : "zh";
    if (!EMAIL_RE.test(email)) return err(400, "email");
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const ask = randomToken(18);
    const print = c.phone ? await sha(c.phone) : "";
    const hash = await sha(`${this.pepper}|${ask}|${email}|${code}`);

    // (nothing waits from here until the code is kept: two asked for at once are counted one after the other)
    const now = Date.now();
    if (this.isBanned(`e:${email}`)) return err(403, "banned");
    const known = this.knownHere(email, print);
    const last = Number(this.one(`SELECT MAX(sent_at) AS at FROM asks WHERE email = ? AND known = ?`, email, known ? 1 : 0)?.at ?? 0);
    if (now - last < 45_000) return err(429, "wait");
    const gates: Gate[] = known ? ["own", "ownDay"] : ["code", "codeDay"];
    const full = gates.find((g) => shut(this.sql, g, email, now)) ?? (!known && shut(this.sql, "wrong", email, now) ? "wrong" : null);
    if (full) {
      // (an address out of codes: its account, if it has used MoneyLens, is kept out till then)
      this.heldByEmail(email, opensAt(this.sql, full, email, now));
      return err(429, "slow-down");
    }
    if (!known && !pass(this.sql, "net", c.ip, now)) return err(429, "slow-down");
    const there = !!this.one(`SELECT 1 AS x FROM users WHERE email = ?`, email);
    // the site's mails for a day (signGates.ts): with newcomers' share used up, only whoever has an account
    // is sent a code; with the unknown phones' share used up, nobody is but on their own phone. Everybody
    // asking then is told the same (`busy`), and their code is waited for the same, so nobody learns here
    // which addresses have an account
    const [forNew, forAll] = [share("strangers", this.env.MAILS_A_DAY), share("unknown", this.env.MAILS_A_DAY)];
    const out = !known && (shut(this.sql, "strangers", "all", now, forNew) || shut(this.sql, "unknown", "all", now, forAll));
    // (one network has its own share of them, and is told the same once that is used up)
    const busy = out || (!known && !pass(this.sql, "netDay", c.ip, now, share("netDay", this.env.MAILS_A_DAY)));
    const goes = !busy || (there && !shut(this.sql, "unknown", "all", now, forAll));
    if (out) this.alarmOwner("strangers", "今天的验证码快发完了", `今天发给新人的验证码已经到上限（${forNew} 次）。已有账号的人在自己的手机上照常登录，新人要等明天。\n\n平时没有这么多人注册的话，可能有人在用程序乱发。`);
    for (const g of gates) pass(this.sql, g, email, now);
    if (goes && !known) {
      pass(this.sql, "unknown", "all", now, forAll);
      if (!there) pass(this.sql, "strangers", "all", now, forNew);
    }
    const sent = { sent: true, ask, ...(busy ? { busy: true } : {}) };
    this.sql.exec(`DELETE FROM asks WHERE expires < ?`, now);
    this.sql.exec(`INSERT INTO asks (ask, email, hash, expires, attempts, sent_at, known, alone) VALUES (?, ?, ?, ?, 0, ?, ?, ?)`, ask, email, goes ? hash : "", now + CODE_TTL, now, known ? 1 : 0, b.v === 2 ? 0 : 1);
    if (!goes) return ok(sent);
    if (this.env.DEV_SHOW_CODES === "1") return ok({ ...sent, dev: code });
    try {
      await this.mail(email, code, lang);
    } catch (e) {
      console.error("mail", e);
      this.sql.exec(`DELETE FROM asks WHERE ask = ?`, ask);
      return err(503, String((e as Error).message) === "no-mail" ? "no-mail" : "mail-failed");
    }
    return ok(sent);
  }

  /* ================= 换邮箱 (emailChange.ts) ================= */

  /** the peppered hash of an address and a code, for this account's 换邮箱 codes */
  private emailHash(id: string) {
    return (email: string, code: string) => sha(`${this.pepper}|email|${id}|${email}|${code}`);
  }

  /** banned, or an address the settings give an admin's rights to */
  private emailUnusable(u: U, email: string) {
    return this.isBanned(`e:${email}`) || this.isAdmin({ ...u, email });
  }

  private async emailStart(me: U, raw: string, ip: string, lang: "zh" | "en"): Promise<Reply> {
    const r = await startEmail(this.sql, { id: me.id, email: me.email, admin: this.isAdmin(me) }, raw, {
      // (a sign-in code to the address moments ago counts as one of these)
      recent: (email) => !!this.one(`SELECT 1 AS x FROM asks WHERE email = ? AND sent_at > ?`, email, Date.now() - 45_000),
      // the address's hourly limit shared with its sign-in codes, and 20 an hour per IP (with sign-in's)
      allow: (email) => !shut(this.sql, "code", email) && !shut(this.sql, "codeDay", email) && pass(this.sql, "net", ip) && pass(this.sql, "code", email) && pass(this.sql, "codeDay", email),
      hash: this.emailHash(me.id),
    });
    if ("status" in r) return r;
    if (this.env.DEV_SHOW_CODES === "1") return ok({ sent: true, dev: r.code, devNow: r.oldCode });
    try {
      await this.mail(r.email, r.code, lang, "email");
      await this.mail(me.email, r.oldCode, lang, "email-now", r.email);
    } catch (e) {
      console.error("mail", e);
      dropEmail(this.sql, me.id, r.hash);
      return err(503, String((e as Error).message) === "no-mail" ? "no-mail" : "mail-failed");
    }
    return ok({ sent: true });
  }

  private async emailConfirm(me: U, b: Record<string, unknown>, lang: "zh" | "en", c: Call): Promise<Reply> {
    const session = await sha(c.token);
    const typed = { code: String(b.code ?? ""), oldCode: typeof b.oldCode === "string" ? b.oldCode : undefined, lost: b.lost === true };
    const r = await confirmEmail(this.sql, { id: me.id, email: me.email, admin: this.isAdmin(me) }, typed, {
      hash: this.emailHash(me.id),
      unusable: (email) => this.emailUnusable(me, email),
      ip: c.ip,
      device: c.device,
      session,
      lang,
    });
    if ("status" in r) return r;
    let deleteCancelled = false;
    if ("waiting" in r) {
      // the address the account has now hears at once, with the link that cancels it; the account's
      // other phones show it too
      queueMail(this.sql, this.waitingNote(me.email, r.waiting.email, r.waiting.due, r.waiting.token));
      this.push(me.id, { t: "me" });
      this.kickNotices();
    } else deleteCancelled = this.emailMade(me.id, r.made, lang, session, true);
    // (`deleteCancelled`: a waiting deletion asked from one of the phones now signed out went with it)
    return ok({ user: this.selfView(this.userById(me.id)!), deleteCancelled });
  }

  /**
   * A change made (now, or on its day): the account's other phones signed out (`keep`: the one
   * that asked), its handoff codes dropped; the old address told, and MoneyLens (an account that
   * has used it, bound yet or not) told to end its sessions there, both tried until they're heard.
   */
  private emailMade(id: string, made: { old: string; email: string }, lang: "zh" | "en", keep: string, kick: boolean) {
    this.signOutOthers(id, keep);
    // (whoever asked to be friends by the new address: it is theirs now)
    this.ctx.waitUntil(this.reachable(id));
    // (nor does the Google account that came with the old address)
    untie(this.sql, id);
    // (the old address can't sign in any more, and the other phones are out: kept out of MoneyLens, if that's the owner)
    this.held(id, Date.now());
    // (a deletion waiting its 7 days, asked from a phone now signed out, goes with it, as with 退出其他手机)
    const deleteCancelled = cancelDeleteOfGoneSession(this.sql, id);
    // (waiting handoff codes go even with no other phone to sign out: one asked for just before the change can't be traded after it)
    forgetHandoffs(this.sql, id, false);
    this.push(id, { t: "me" });
    queueMail(this.sql, this.changedNote(made.old, made.email));
    if (appsUsed(this.sql, id).includes("money")) noteGone(this.sql, id, ["money-changed"]);
    if (kick) this.kickNotices();
    return deleteCancelled;
  }

  /**
   * Every phone signed in to the account signed out but one (`keep`: its session's hash): their
   * sessions gone, their live sockets closed (4006: the app signs out), handoff codes dropped.
   * Gives how many sessions went.
   */
  private signOutOthers(id: string, keep: string) {
    const gone = this.sql.exec(`SELECT hash FROM sessions WHERE user_id = ? AND hash != ?`, id, keep).toArray().map((r) => String(r.hash));
    this.endSessions(id, gone);
    return gone.length;
  }

  /**
   * 退出其他手机: the account's phones signed in BEFORE this one, signed out. A fresh sign-in needs
   * the mailbox, so the owner signing in again always wins over an older session someone else
   * holds; a stolen session can't sign out the newer ones. A waiting 换邮箱 whose phone is now
   * signed out (or already was) is cancelled with it; one asked from a phone still signed in stays;
   * the same for a deletion waiting its 7 days (deleteWait.ts). Gives how many went, how many newer
   * ones are left, and whether a waiting change or deletion was cancelled.
   */
  private signOutOlder(id: string, keep: string) {
    const mine = Number(this.one(`SELECT created_at FROM sessions WHERE hash = ?`, keep)?.created_at ?? 0);
    const gone = this.sql.exec(`SELECT hash FROM sessions WHERE user_id = ? AND hash != ? AND created_at <= ?`, id, keep, mine).toArray().map((r) => String(r.hash));
    this.endSessions(id, gone);
    // (phones signed out by another: if that wasn't the owner, the owner is kept out of MoneyLens)
    if (gone.length) this.held(id, Date.now());
    const had = !!this.one(`SELECT 1 AS x FROM email_pending WHERE user_id = ?`, id);
    this.sql.exec(`DELETE FROM email_pending WHERE user_id = ? AND session NOT IN (SELECT hash FROM sessions WHERE user_id = ?)`, id, id);
    const cancelled = had && !this.one(`SELECT 1 AS x FROM email_pending WHERE user_id = ?`, id);
    // (a deletion waiting its 7 days, asked from a phone now signed out, goes the same way)
    const deleteCancelled = cancelDeleteOfGoneSession(this.sql, id);
    if (cancelled || deleteCancelled) this.push(id, { t: "me" });
    const left = Number(this.one(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND hash != ?`, id, keep)?.n ?? 0);
    return { out: gone.length, left, cancelled, deleteCancelled };
  }

  /** these sessions of the account gone: their live sockets closed (4006: the app signs out), handoff codes dropped */
  private endSessions(id: string, hashes: string[]) {
    if (!hashes.length) return;
    const gone = new Set(hashes);
    for (const h of hashes) this.sql.exec(`DELETE FROM sessions WHERE hash = ?`, h);
    // (the phones it was known on, too: one still signed in is known again the next time it says hello)
    forgetPhones(this.sql, id);
    forgetHandoffs(this.sql, id, false);
    for (const ws of this.ctx.getWebSockets(id)) {
      const a = ws.deserializeAttachment() as { s?: string } | null;
      // (a socket from before sockets carried their session: closed too, and back at once if its session lives)
      if (!a?.s || gone.has(a.s))
        try {
          ws.close(4006, "signed out");
        } catch {
          /* gone */
        }
    }
  }

  /**
   * MoneyLens's request 5: an account kept out here until `until` (a code refused it for its limits,
   * its phones signed out by another, its email changed, a kick or a ban). If it has used MoneyLens,
   * MoneyLens is told (`accountHeld`, retried like the other notices) and holds a vault's emptying
   * 7 days past it, as it does for its own lock-outs: whoever holds the mailbox can't keep the owner
   * out here while the vault empties. A hold no later than one already told isn't told again.
   */
  private held(id: string, until: number) {
    try {
      if (!appsUsed(this.sql, id).includes("money")) return;
      if (noteHeld(this.sql, id, until)) this.kickNotices();
    } catch (e) {
      // (telling MoneyLens never changes the answer the request gets)
      console.error("hub: a hold wasn't noted", e);
    }
  }

  /** `held`, for the account an address signs in to (none: nothing) */
  private heldByEmail(email: string, until: number) {
    const owner = this.one(`SELECT id FROM users WHERE email = ?`, email);
    if (owner) this.held(String(owner.id), until);
  }

  /** the notices and mail just queued: sent now, the alarm set in case they don't go */
  private kickNotices() {
    this.ctx.waitUntil(
      this.armGone()
        .then(() => this.tellGone())
        .catch((e) => console.error("hub: notices", e)),
    );
  }

  /** the deletions whose 7 days are up, made (on the alarm); paused, they wait another hour */
  private makeDueDeletes() {
    const now = Date.now();
    if (this.paused) return postponeDeletes(this.sql, now);
    for (const id of dueDeletes(this.sql, now)) {
      // (an account already gone leaves nothing to do; deleting one ends its row; one that fails waits an hour)
      if (!this.userById(id)) cancelDelete(this.sql, id);
      else
        try {
          this.deleteUser(id);
        } catch (e) {
          console.error("hub: a waiting deletion wasn't made", e);
          putOffDelete(this.sql, id, now);
        }
    }
  }

  /** the waiting changes whose three days are up: checked again and made (on the alarm) */
  private makeDueEmails() {
    // (paused, nobody can cancel: nothing is made, and what's due waits another hour)
    if (this.paused) return postponeDue(this.sql, Date.now());
    for (const p of takeDue(this.sql, Date.now())) {
      const u = this.userById(p.id);
      if (!u || u.banned || this.isAdmin(u)) continue;
      const made = makeEmail(this.sql, p.id, p.email, { unusable: (e) => this.emailUnusable(u, e), ip: p.ip, device: p.device, now: Date.now() });
      if ("status" in made) {
        console.error(`hub: a waiting email change wasn't made (${made.json.error})`);
        // the new address hears why, and the account's phones stop showing it
        queueMail(this.sql, this.notMadeNote(p.email, made.json.error, p.lang));
        this.push(p.id, { t: "me" });
        continue;
      }
      this.emailMade(p.id, made, p.lang, p.session, false);
      queueMail(this.sql, this.newAddressNote(made.email, p.lang));
    }
  }

  /** the site's contact for replies to these mails: CONTACT_EMAIL, or else the first of ADMIN_EMAILS (not the sending address) */
  private replyTo() {
    const contact = (this.env.CONTACT_EMAIL || (this.env.ADMIN_EMAILS ?? "").split(",")[0] || "").trim();
    return contact ? { replyTo: contact } : {};
  }

  /** a mail in the sign-in code's frame: lines of text, and a button if there's a link */
  private frame(lines: string[], note: string, link?: { href: string; label: string }) {
    const body = lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("\n");
    const button = link
      ? `<p style="margin:8px 0 18px"><a href="${esc(link.href)}" style="display:inline-block;background:#b072ff;color:#0e0c22;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:999px">${esc(link.label)}</a></p>`
      : "";
    return `<div style="font-family:-apple-system,Segoe UI,sans-serif;background:#0e0c22;color:#f5f4fd;padding:32px;border-radius:20px;max-width:440px">
<p style="font-size:22px;font-weight:800;margin:0 0 18px">changle<span style="color:#b072ff">.</span></p>
${body}${button}${note ? `\n<p style="margin:0;color:#b6b4d0;font-size:14px">${esc(note)}</p>` : ""}</div>`;
  }

  /**
   * The note to the old address once the change is made: the new one masked, and what to do if it
   * wasn't them. In both languages: whoever asked chose the language, and it might not be the
   * owner's.
   */
  private changedNote(old: string, now: string): Mail {
    const subject = `你的 changle 账号换了邮箱 · Your changle account has a new email`;
    const zh = [`你的 changle 账号的登录邮箱换成了 ${masked(now)}，以后用它登录。不是你本人换的话，请马上回复这封邮件告诉我们。`];
    const en = [`Your changle account now signs in with ${masked(now)}. If you didn't change it, reply to this email right away.`];
    return { to: old, subject, html: this.frame([...zh, ...en], ""), text: [...zh, ...en].join("\n\n"), ...this.replyTo() };
  }

  /**
   * To the account's address when its deletion waits 7 days (it has used MoneyLens): when, and the
   * link that cancels it. In both languages: whoever asked chose the page's, and it might not be
   * the owner's. `before`: to an address the account moved off lately, which can't sign in any
   * more, so it's told why it hears and to reply (the site's contact can step in).
   */
  /**
   * The back office put an account's address back (`/admin/email/revert`): to the address it has
   * again (`back`), and to the one it no longer has. In both languages.
   */
  private revertNote(to: string, back: boolean): Mail {
    const subject = back ? "你的 changle 账号的邮箱改回来了 · Your changle account's email is back" : "changle 账号的邮箱改了 · A changle account's email changed";
    const zh = back
      ? "网站管理员把你的 changle 账号的登录邮箱改回了这个邮箱，所有手机都退出了登录。用这个邮箱重新登录就行。有问题请回复这封邮件。"
      : "网站管理员把一个 changle 账号的登录邮箱从这个邮箱改回了它以前用的邮箱，这个邮箱登不进那个账号了。有问题请回复这封邮件。";
    const en = back
      ? "The site's admin moved your changle account back to this address and signed out every phone. Sign in again with this address. Reply to this email with any questions."
      : "The site's admin moved a changle account off this address, back to the one it had before. This address no longer signs in to it. Reply to this email with any questions.";
    return { to, subject, html: this.frame([zh, en], ""), text: `${zh}\n\n${en}`, ...this.replyTo() };
  }

  /**
   * MoneyLens's mail about a vault being emptied (eraseMail.ts), in both languages: "asked" says
   * when, from what device and when it empties, and how the owner cancels it (opening the vault:
   * no link here can); "erased" says it was. `before`: to an address the account moved off lately,
   * told why it hears, and to reply if it can't sign in any more.
   */
  private eraseNote(to: string, what: EraseWhat, f: EraseFacts, before: boolean): Mail {
    const moved = { zh: "这个账号最近把登录邮箱从这个邮箱换走了，所以也告诉你。", en: "The account moved off this address lately, so you're told too." };
    let subject: string, zh: string, en: string;
    if (what === "asked") {
      subject = "有人要求清空你的心里有数保险库 · Someone asked to empty your MoneyLens vault";
      zh = `有人在 ${when(f.asked, "zh")}${f.device ? ` 用 ${f.device}` : ""} 要求清空你的心里有数保险库，${when(f.due, "zh")} 会清空。${before ? moved.zh : ""}不是你的话，打开心里有数（money.changle.ca），用口令、恢复码或通行密钥打开保险库，就取消了${before ? "；登不进来的话，马上回复这封邮件告诉我们" : ""}。两样都丢了的话不用管，到时候就清空，你可以重新开始。`;
      // (the times sit mid-sentence: they end in "p.m.")
      en = `Someone asked to empty your MoneyLens vault on ${when(f.asked, "en")}${f.device ? `, from ${f.device},` : ""} and it will be emptied on ${when(f.due, "en")} unless it's cancelled. ${before ? `${moved.en} ` : ""}If it wasn't you, open MoneyLens (money.changle.ca) and unlock your vault with your passphrase, recovery code or passkey: that cancels it.${before ? " If you can't sign in any more, reply to this email right away." : ""} If you've lost both your passphrase and your recovery code, there's nothing to do: it will be emptied then, and you can start again.`;
    } else {
      subject = "你的心里有数保险库清空了 · Your MoneyLens vault was emptied";
      zh = `你的心里有数保险库在 ${when(f.due, "zh")} 清空了（${when(f.asked, "zh")} 有人要求的）。${before ? moved.zh : ""}`;
      en = `Your MoneyLens vault was emptied on ${when(f.due, "en")} (asked for on ${when(f.asked, "en")}).${before ? ` ${moved.en}` : ""}`;
    }
    return { to, subject, html: this.frame([zh, en], ""), text: `${zh}\n\n${en}`, ...this.replyTo() };
  }

  private deleteNote(to: string, due: number, token: string, before: boolean): Mail {
    const href = `https://changle.ca/me/delete-cancel#${token}`;
    const subject = `你的 changle 账号 7 天后删除 · Your changle account will be deleted in 7 days`;
    const zh = before
      ? `有人要删除你的 changle 账号，${when(due, "zh")}生效。这个账号最近把登录邮箱从这个邮箱换走了，所以也告诉你。这个账号用过心里有数，删掉以后心里有数里的记录也一起清空。是你本人的话，不用做什么；不是你的话，马上点下面的按钮取消，再回复这封邮件告诉我们。`
      : `有人要删除你的 changle 账号，${when(due, "zh")}生效。这个账号用过心里有数，所以删除要等 7 天，删掉以后心里有数里的记录也一起清空。是你本人的话，不用做什么；不是你的话，马上点下面的按钮取消，再到「我的」最下面的「账号与安全」里点「退出其他手机」。`;
    const en = before
      ? `Someone asked to delete your changle account, and it happens ${when(due, "en")} unless it's cancelled. The account moved off this address lately, so you're told too. It has used MoneyLens, and its MoneyLens records go with it. If it was you, there's nothing to do. If not, cancel it now with the button below, then reply to this email to tell us.`
      : `Someone asked to delete your changle account, and it happens ${when(due, "en")} unless it's cancelled. The account has used MoneyLens, so deleting waits 7 days, and its MoneyLens records go with it. If it was you, there's nothing to do. If not, cancel it now with the button below, then open Me, tap "Account and security" near the bottom, and sign out your other phones.`;
    const label = "取消删除 · Cancel the deletion";
    return { to, subject, html: this.frame([zh, en], "", { href, label }), text: `${zh}\n\n${en}\n\n${label}: ${href}`, ...this.replyTo() };
  }

  /**
   * To the address the account has now, when the change waits its three days: when, and the link
   * that cancels it. In both languages, as above.
   */
  private waitingNote(old: string, now: string, due: number, token: string): Mail {
    const href = `https://changle.ca/me/email-cancel#${token}`;
    const subject = `你的 changle 账号 3 天后换邮箱 · Your changle account's email changes in 3 days`;
    const zh = `有人要把你的 changle 账号的登录邮箱换成 ${masked(now)}，${when(due, "zh")}生效。对方说这个邮箱收不到信了，所以要等 3 天。是你本人的话，不用做什么；不是你的话，马上点下面的按钮取消。`;
    // (the time ends in "p.m.": mid-sentence, so no ".." after it)
    const en = `Someone asked to move your changle account to ${masked(now)}, and it happens ${when(due, "en")} unless it's cancelled. They said this address no longer gets mail, so it waits 3 days. If it was you, there's nothing to do. If not, cancel it now with the button below.`;
    const label = "取消这次换邮箱 · Cancel this change";
    return { to: old, subject, html: this.frame([zh, en], "", { href, label }), text: `${zh}\n\n${en}\n\n${label}: ${href}`, ...this.replyTo() };
  }

  /** to the new address when a waiting change couldn't be made on its day: why */
  private notMadeNote(now: string, why: string, lang: "zh" | "en"): Mail {
    const zh = lang === "zh";
    const subject = zh ? "你的 changle 账号没换成这个邮箱" : "Your changle account didn't move to this email";
    const lead = why === "taken" ? (zh ? "这个邮箱这几天里有了一个 changle 账号，所以没换成。" : "This address got a changle account of its own in the meantime, so the change wasn't made.") : zh ? "这个邮箱不能用，所以没换成。" : "This address can't be used, so the change wasn't made.";
    const note = zh ? "账号还用原来的邮箱登录。" : "The account still signs in with its old email.";
    return { to: now, subject, html: this.frame([lead], note), text: `${lead}\n\n${note}`, ...this.replyTo() };
  }

  /** to the new address once a waiting change is made */
  private newAddressNote(now: string, lang: "zh" | "en"): Mail {
    const zh = lang === "zh";
    const subject = zh ? "你的 changle 账号换好邮箱了" : "Your changle account's email has changed";
    const lead = zh ? "以后用这个邮箱登录 changle。" : "From now on, sign in to changle with this address.";
    const note = zh ? "不是你本人操作的话，请马上回复这封邮件告诉我们。" : "If this wasn't you, reply to this email right away.";
    return { to: now, subject, html: this.frame([lead], note), text: `${lead}\n\n${note}`, ...this.replyTo() };
  }

  private async mail(to: string, code: string, lang: "zh" | "en", what: "signin" | "email" | "email-now" = "signin", newAddress = "") {
    if (what === "email-now") return this.nowCodeMail(to, code, newAddress);
    const zh = lang === "zh";
    const subject = what === "signin" ? (zh ? `changle 验证码 ${code}` : `Your changle code: ${code}`) : zh ? `changle 换邮箱验证码 ${code}` : `Your changle code for the new email: ${code}`;
    const lead = what === "email" ? (zh ? "确认这是你的新邮箱，验证码：" : "To make this your changle email, the code is:") : zh ? "你的登录验证码：" : "Your sign-in code:";
    const note = zh ? "10 分钟内有效。不是你本人操作的话，忽略这封邮件就好。" : "It works for 10 minutes. If you didn't ask for it, ignore this email.";
    const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;background:#0e0c22;color:#f5f4fd;padding:32px;border-radius:20px;max-width:440px">
<p style="font-size:22px;font-weight:800;margin:0 0 18px">changle<span style="color:#b072ff">.</span></p>
<p style="margin:0 0 8px;color:#b6b4d0">${esc(lead)}</p>
<p style="font-size:40px;font-weight:800;letter-spacing:8px;margin:0 0 18px">${code}</p>
<p style="margin:0;color:#7f7c9d;font-size:13px">${note}</p></div>`;
    await this.deliver({ to, subject, html, text: `${lead} ${code}\n\n${note}` });
  }

  /** the code for the address the account has now: what's asked, in both languages (whoever asked chose the language) */
  private async nowCodeMail(to: string, code: string, newAddress: string) {
    const subject = `changle 换邮箱验证码 ${code} · Your changle code to confirm the email change`;
    const zh = `有人要把你的 changle 账号的登录邮箱换成 ${masked(newAddress)}。是你本人的话，把这个验证码也填进去。不是你的话，别把它告诉任何人。`;
    const en = `Someone asked to move your changle account to ${masked(newAddress)}. If it was you, type this code in too. If not, don't give it to anyone.`;
    const note = "10 分钟内有效 · It works for 10 minutes.";
    const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;background:#0e0c22;color:#f5f4fd;padding:32px;border-radius:20px;max-width:440px">
<p style="font-size:22px;font-weight:800;margin:0 0 18px">changle<span style="color:#b072ff">.</span></p>
<p style="margin:0 0 8px;color:#b6b4d0">${esc(zh)}</p>
<p style="margin:0 0 8px;color:#b6b4d0">${esc(en)}</p>
<p style="font-size:40px;font-weight:800;letter-spacing:8px;margin:0 0 18px">${code}</p>
<p style="margin:0;color:#7f7c9d;font-size:13px">${esc(note)}</p></div>`;
    await this.deliver({ to, subject, html, text: `${zh}\n${en}\n\n${code}\n\n${note}` });
  }

  /**
   * One mail out through Resend (or, locally, DEV_MAIL_URL). Throws "no-mail" without a key, "resend …" when Resend says no.
   * Every one is counted, the codes too, before it goes and given back if it didn't: what 两清 may borrow hangs on it (notice.ts).
   */
  private async deliver(m: Mail) {
    const key = this.env.RESEND_API_KEY;
    const url = this.env.DEV_MAIL_URL || "https://api.resend.com/emails";
    if (!key && !this.env.DEV_MAIL_URL) throw new Error("no-mail");
    const day = mailDay();
    this.countMail(ALL, day);
    try {
      // (Resend turns away any request without a User-Agent, and a Worker's fetch sends none)
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${key ?? ""}`, "Content-Type": "application/json", "User-Agent": "changle/1.0 (+https://changle.ca)" },
        body: JSON.stringify({ from: this.env.MAIL_FROM || "changle <hello@changle.ca>", to: [m.to], subject: m.subject, html: m.html, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
      });
      if (!res.ok) throw new Error(`resend ${res.status} ${(await res.text()).slice(0, 200)}`);
    } catch (e) {
      this.uncountMail(ALL, day);
      // (Resend's own count says there are none left: nobody borrows any more today)
      if (usedUp(e)) this.sql.exec(`UPDATE mails SET n = MAX(n, ?) WHERE k = ? AND day = ?`, mailsADay(this.env.MAILS_A_DAY), ALL, day);
      throw e;
    }
  }

  private countMail(k: string, day: string) {
    this.sql.exec(`INSERT INTO mails (k, day, n) VALUES (?, ?, 1) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN day = excluded.day THEN n + 1 ELSE 1 END, day = excluded.day`, k, day);
  }
  private uncountMail(k: string, day: string) {
    this.sql.exec(`UPDATE mails SET n = MAX(0, n - 1) WHERE k = ? AND day = ?`, k, day);
  }
  /** what went out on a day: each app's notices, and all of the site's mail (notice.ts, ALL) */
  private mailsOn(day: string): Went {
    return Object.fromEntries((this.sql.exec(`SELECT k, n FROM mails WHERE day = ? ORDER BY k`, day).toArray() as Row[]).map((r) => [String(r.k), Number(r.n)]));
  }

  /**
   * A notice another Worker sends through the Mail door (worker/mail.ts, worker/notice.ts): to an
   * account here, within the app's allowance for the day (and for 两清, what 跟一单 has over), in the
   * sign-in mail's frame. The answer is one of three: sent, full (none for this app now, and when to
   * ask again), failed (and why).
   * An app that may mail anyone (notice.ts, TO_ANYONE: 两清's reminders) names the account that asked
   * instead: it has to be one in good standing, the reply goes to its email, and an address shut out
   * here gets nothing.
   */
  async notice(raw: unknown): Promise<Sent> {
    const n = cleanNotice(raw, this.env.DEV_SHOW_CODES === "1");
    if (typeof n === "string") return { status: "failed", why: n };
    let to = n.to;
    let replyTo: string | undefined;
    if (n.by) {
      const asker = this.one(`SELECT email, banned FROM users WHERE id = ?`, n.by);
      if (!asker || Number(asker.banned ?? 0) === 1) return { status: "failed", why: "by" };
      if (n.to === SELF) to = String(asker.email);
      else replyTo = String(asker.email);
      if (this.isBanned(`e:${to}`)) return { status: "failed", why: "to" };
    } else {
      const who = this.one(`SELECT id, banned FROM users WHERE email = ?`, n.to);
      if (!who || Number(who.banned ?? 0) === 1) return { status: "failed", why: "to" };
    }
    const now = Date.now();
    const day = mailDay(now);
    const again = nextTurn(n.app, this.mailsOn(day), now, mailsADay(this.env.MAILS_A_DAY));
    if (again > now) return { status: "full", again };
    // counted before it goes out (two at once can't both take the last one), given back if it didn't
    this.countMail(n.app, day);
    try {
      await this.deliver({ to, ...renderNotice(n), ...(replyTo ? { replyTo } : {}) });
    } catch (e) {
      console.error("notice", n.app, e);
      this.uncountMail(n.app, day);
      if (usedUp(e)) return { status: "full", again: tomorrow(now) };
      return { status: "failed", why: String((e as Error).message) === "no-mail" ? "no-mail" : "mail" };
    }
    return { status: "sent" };
  }

  /** whether the account an address signs in to has been signed in to on this phone (its cookie's fingerprint) */
  private knownHere(email: string, print: string) {
    const owner = this.one(`SELECT id FROM users WHERE email = ?`, email);
    return !!owner && knowsPhone(this.sql, String(owner.id), print);
  }

  /** the asking a code is typed back for: the one named, or (a page from before Dec 22) the address's last */
  private askOf(email: string, ask: string): Row | null {
    if (ask) return this.one(`SELECT ask, hash, expires, attempts FROM asks WHERE ask = ? AND email = ?`, ask, email);
    return this.one(`SELECT ask, hash, expires, attempts FROM asks WHERE email = ? AND alone = 1 ORDER BY sent_at DESC LIMIT 1`, email);
  }

  private async verify(b: Record<string, unknown>, c: Call): Promise<Reply> {
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return err(400, "email");
    const asked = this.askOf(email, typeof b.ask === "string" ? b.ask.slice(0, 64) : "");
    const ask = String(asked?.ask ?? "");
    const hash = await sha(`${this.pepper}|${ask}|${email}|${String(b.code ?? "").replace(/\D/g, "").slice(0, 12)}`);
    const print = c.phone ? await sha(c.phone) : "";
    const ticket = randomToken(32);
    const ticketHash = await sha(ticket);
    const tiePrint = await printOf(b.tie);

    // (nothing waits from here until the answer is known: codes tried alongside each other all count)
    const now = Date.now();
    const known = this.knownHere(email, print);
    if (!known && !pass(this.sql, "tries", c.ip, now)) return err(429, "slow-down");
    if (this.isBanned(`e:${email}`)) return err(403, "banned");
    if (!known && shut(this.sql, "wrong", email, now)) return err(429, "slow-down");
    const row = ask ? this.askOf(email, ask) : null;
    if (!row) return err(400, "no-code");
    if (Number(row.expires) < now) return err(400, "expired");
    if (Number(row.attempts) >= 5) return err(429, "too-many");
    if (hash !== row.hash) {
      this.sql.exec(`UPDATE asks SET attempts = attempts + 1 WHERE ask = ?`, ask);
      if (!known) pass(this.sql, "wrong", email, now);
      // (the fifth wrong try kills the code: whoever waited for it was kept out)
      if (Number(row.attempts) + 1 === 5) this.heldByEmail(email, now);
      return err(400, "wrong");
    }
    this.sql.exec(`DELETE FROM asks WHERE email = ?`, email);
    // the Google account that led here: its mailbox has just answered
    const google = take(this.sql, tiePrint, TIE, now);
    const tied = google?.email === email ? google.sub : "";
    const found = this.one(`SELECT * FROM users WHERE email = ?`, email);
    if (found) {
      const user = asUser(found);
      // someone in the owner's account on a phone it has never been on: he hears at once, at every
      // address of his, in case it wasn't him
      if (!known && this.isAdmin(user)) this.newPhoneNote(user, c.place ?? "");
      if (print) knowPhone(this.sql, user.id, print, now);
      if (tied) tie(this.sql, tied, user.id, now);
      return ok({ token: await this.newSession(user.id, c, "code"), user: this.selfView(user) });
    }
    this.sql.exec(`INSERT INTO tickets (hash, email, expires, google) VALUES (?, ?, ?, ?)`, ticketHash, email, now + TICKET_TTL, tied);
    return ok({ ticket, email });
  }

  /** 随便's Worker, back from Google (signIn.ts): a code for the page that set out. */
  async googleCode(claims: Claims, nonce: string): Promise<string | null> {
    if (!this.allow(`gc:${String(claims?.sub).slice(0, 40)}`, 30, 3600_000)) return null;
    return giveCode(this.sql, claims, nonce);
  }

  /** Back on the site with that code: signed in, on to the profile, or (an address that isn't Google's own) a code to the mailbox first. */
  private async googleIn(b: Record<string, unknown>, c: Call): Promise<Reply> {
    if (!this.allow(`google:${c.ip}`, 120, 3600_000)) return err(429, "slow-down");
    const code = await printOf(b.code);
    const print = c.phone ? await sha(c.phone) : "";
    const ticket = randomToken(32);
    const ticketHash = await sha(ticket);
    const g = take(this.sql, code, b.nonce);
    if (!g) return err(400, "google");
    const now = Date.now();
    const tied = tiedTo(this.sql, g.sub);
    let user = tied ? this.userById(tied) : g.sure ? this.userByEmail(g.email) : null;
    // (an account another Google account opens already: the mailbox decides, as for an address from elsewhere)
    if (user && !tied && tieOf(this.sql, user.id)) {
      user = null;
      g.sure = false;
    }
    if (this.isBanned(`e:${user?.email ?? g.email}`) || user?.banned) return err(403, "banned");
    if (user) {
      const known = !!print && knowsPhone(this.sql, user.id, print);
      if (!known && this.isAdmin(user)) this.newPhoneNote(user, c.place ?? "");
      if (print) knowPhone(this.sql, user.id, print, now);
      tie(this.sql, g.sub, user.id, now);
      return ok({ token: await this.newSession(user.id, c, "google"), user: this.selfView(user) });
    }
    if (!g.sure) return ok({ confirm: g.email, tie: await waitForMail(this.sql, g, now) });
    this.sql.exec(`INSERT INTO tickets (hash, email, expires, google) VALUES (?, ?, ?, ?)`, ticketHash, g.email, now + TICKET_TTL, g.sub);
    return ok({ ticket, email: g.email, name: g.name });
  }

  /** the owner's own addresses (ADMIN_EMAILS, MASTER_EMAIL) */
  private ownerMail(): string[] {
    const all = `${this.env.ADMIN_EMAILS ?? ""},${this.env.MASTER_EMAIL ?? ""}`.toLowerCase().split(",").map((x) => x.trim());
    return [...new Set(all.filter((x) => EMAIL_RE.test(x)))];
  }

  /** A mail to the owner about something odd: one a day of each kind, however often it happens. */
  private alarmOwner(kind: string, subject: string, text: string) {
    if (!this.allow(`alarm:${kind}`, 1, 24 * 3600_000)) return;
    const [to] = this.ownerMail();
    if (!to) return;
    queueMail(this.sql, { to, subject: `[changle 安全] ${subject}`, html: this.frame(text.split("\n\n"), "这封信是网站自己发的。"), text });
    this.kickNotices();
  }

  private newPhoneNote(u: U, place: string) {
    const lines = [`${when(Date.now(), "zh")}，有人登录了站长账号 ${u.email}，用的是一台没登录过的手机或电脑${place ? `（${place}）` : ""}。`, "是你本人的话，不用管。不是的话，马上去 changle.ca 登录，在「我的」最下面的「账号与安全」里点「退出其他手机」，再改掉这个邮箱的密码。"];
    note(this.sql, { what: "new-phone", place });
    for (const to of this.ownerMail()) queueMail(this.sql, { to, subject: "[changle 安全] 站长账号在一台新设备上登录了", html: this.frame(lines, "这封信是网站自己发的。"), text: lines.join("\n\n") });
    this.kickNotices();
  }

  private async signup(ticket: string, b: Record<string, unknown>, c: Call): Promise<Reply> {
    const ticketHash = await sha(ticket);
    const print = c.phone ? await sha(c.phone) : "";
    const t = this.one(`SELECT email, expires, google FROM tickets WHERE hash = ?`, ticketHash);
    if (!t || Number(t.expires) < Date.now()) return err(400, "ticket");
    if (b.adult !== true) return err(400, "adult");
    const p = profileFields(b);
    if ("error" in p) return err(400, p.error);
    // (v 2: the form of Dec 2026, which asks; a page from before it doesn't)
    if (b.v === 2 && !p.age) return err(400, "age");
    const email = String(t.email);
    if (this.isBanned(`e:${email}`)) return err(403, "banned");
    if (this.one(`SELECT id FROM users WHERE email = ?`, email)) return err(400, "exists");
    const now = Date.now();
    if (!pass(this.sql, "joins", c.ip, now)) return err(429, "slow-down");
    const id = "u" + randomId(12);
    let handle = randomHandle();
    while (this.one(`SELECT id FROM users WHERE handle = ?`, handle)) handle = randomHandle();
    this.sql.exec(
      `INSERT INTO users (id, email, name, phone, city, gender, bio, av, ac, handle, created_at, last_seen, age, birthday, birthday_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      email,
      p.name,
      p.phone,
      p.city,
      p.gender,
      p.bio,
      p.ac,
      handle,
      now,
      now,
      p.age,
      p.birthday,
      p.birthday ? now : 0,
    );
    if (p.phone) this.sql.exec(`UPDATE users SET tel = ? WHERE id = ?`, telKey(p.phone), id);
    await this.reachable(id);
    if (t.google) tie(this.sql, String(t.google), id, now);
    this.sql.exec(`DELETE FROM tickets WHERE hash = ?`, ticketHash);
    if (print) knowPhone(this.sql, id, print, now);
    return ok({ token: await this.newSession(id, c, "signup"), user: this.selfView(this.userById(id)!) });
  }

  private async newSession(uid: string, c: Call, how: How) {
    this.noteFrom(uid, c, how);
    const token = randomToken(32);
    const now = Date.now();
    this.sql.exec(`INSERT INTO sessions (hash, user_id, created_at, last_used, expires) VALUES (?, ?, ?, ?, ?)`, await sha(token), uid, now, now, now + SESSION_TTL);
    this.sql.exec(`DELETE FROM sessions WHERE expires < ?`, now);
    return token;
  }

  private deleteUser(id: string) {
    // a subscription stops renewing at once (a lifetime place comes back)
    const pay = this.payFor();
    if (pay) this.ctx.waitUntil(pay.end(id));
    for (const s of [
      `DELETE FROM sessions WHERE user_id = ?`,
      `DELETE FROM devices WHERE user_id = ?`,
      `DELETE FROM phones WHERE user_id = ?`,
      `DELETE FROM seen_from WHERE user_id = ?`,
      `DELETE FROM passkeys WHERE user_id = ?`,
      `DELETE FROM passkey_asks WHERE user_id = ?`,
      `DELETE FROM google_ids WHERE user_id = ?`,
      `DELETE FROM birthday_gifts WHERE user_id = ?`,
      `DELETE FROM avatars WHERE user_id = ?`,
      `DELETE FROM figures WHERE user_id = ?`,
      `DELETE FROM looks WHERE user_id = ?`,
      `DELETE FROM price_books WHERE user_id = ?`,
      `DELETE FROM toys WHERE user_id = ?`,
      `DELETE FROM history WHERE user_id = ?`,
      `DELETE FROM friends WHERE a = ? OR b = ?`,
      `DELETE FROM messages WHERE a = ? OR b = ?`,
      `DELETE FROM blocks WHERE user_id = ? OR blocked = ?`,
      `DELETE FROM friend_asks WHERE user_id = ?`,
      // (the wishes stay, nobody's; how many wanted each stays a number)
      `UPDATE wishes SET user_id = NULL, mail = 0 WHERE user_id = ?`,
      `DELETE FROM wish_votes WHERE voter = ?`,
      `DELETE FROM scenes WHERE user_id = ?`,
      `UPDATE sf_reports SET user_id = NULL WHERE user_id = ?`,
      `DELETE FROM members WHERE uid = ?`,
      `DELETE FROM users WHERE id = ?`,
    ]) {
      const n = (s.match(/\?/g) ?? []).length;
      this.sql.exec(s, ...Array(n).fill(id));
    }
    for (const ws of this.ctx.getWebSockets(id)) {
      try {
        ws.close(4003, "deleted");
      } catch {
        /* gone */
      }
    }
    // the apps that keep their own for an account (两清's receipt photos and ledgers; MoneyLens's
    // records and keys, for an account that has used it, its binding in place yet or not): told
    // now, and again on the alarm until each has heard (goneNotices.ts)
    // (a waiting 换邮箱 code, a waiting deletion and the account's email history go; MoneyLens's
    // "email changed" notice gives way to "gone")
    forgetEmail(this.sql, id);
    cancelDelete(this.sql, id);
    forgetErase(this.sql, id);
    this.sql.exec(`DELETE FROM gone_notices WHERE user_id = ? AND app IN ('money-changed', 'money-held')`, id);
    this.sql.exec(`DELETE FROM money_held WHERE user_id = ?`, id);
    const apps = [this.env.SPLIT ? "split" : "", this.env.TUAN ? "tuan" : "", this.env.GO ? "go" : "", ...forgetHandoffs(this.sql, id, true)].filter(Boolean);
    if (apps.length) {
      noteGone(this.sql, id, apps);
      this.ctx.waitUntil(
        this.armGone()
          .then(() => this.tellGone())
          .catch((e) => console.error("hub: gone notices", e)),
      );
    }
  }

  /** the alarm in a minute, unless one is set sooner: the next try, should this one not finish */
  private async armGone() {
    const at = Date.now() + 60_000;
    const set = await this.ctx.storage.getAlarm();
    if (set == null || set > at) await this.ctx.storage.setAlarm(at);
  }

  /** when the alarm should go off next: the earliest notice, mail or waiting email change (null: nothing waits) */
  private dueAt() {
    const at = [nextDue(this.sql), nextMail(this.sql), nextPending(this.sql), nextDelete(this.sql)].filter((x): x is number => x != null);
    return at.length ? Math.min(...at) : null;
  }

  /**
   * The apps still to be told an account is gone (or its email changed), and the mail still to go
   * out (mailOut.ts); the alarm set for whichever is next, before the sends and after.
   */
  private async tellGone() {
    // (an email change whose three days are up, and a deletion whose seven are, are made first: what
    // they say to send goes out in this pass)
    this.makeDueEmails();
    this.makeDueDeletes();
    const wake = async () => {
      const at = this.dueAt();
      if (at != null) await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 1000));
    };
    const money = this.env.MONEY;
    await Promise.all([
      sendGone(
        this.sql,
        {
          split: this.env.SPLIT && ((id) => this.env.SPLIT!.accountGone(id)),
          tuan: this.env.TUAN && ((id) => this.env.TUAN!.accountGone(id)),
          go: this.env.GO && ((id) => this.env.GO!.accountGone(id)),
          money: money && ((id) => money.accountGone(id)),
          // (not gone: its email changed, so MoneyLens ends its sessions there)
          "money-changed": money && ((id) => money.accountChanged(id)),
          // (not gone: kept out here, so MoneyLens holds a vault's emptying 7 days past `until`)
          "money-held":
            money &&
            ((id) => {
              const until = heldUntil(this.sql, id);
              // (none noted any more: the account was deleted meanwhile, and "gone" says it all)
              return until ? money.accountHeld(id, until) : Promise.resolve();
            }),
        },
        wake,
      ),
      sendMail(this.sql, (m) => this.deliver(m), wake),
    ]);
    await wake();
  }

  async alarm() {
    await this.tellGone();
  }

  /* ================= the Handoff door (handoff.ts): apps on their own domain ================= */

  /** what a handoff code's trade needs to know of an account */
  private accountOf = (id: string) => {
    const u = this.userById(id);
    return u ? { banned: u.banned, master: this.isMaster(u) } : null;
  };

  /** a handoff code traded by its app: the account, or null (handoffCodes.ts) */
  async redeemHandoff(code: string, aud: string) {
    return redeemHandoff(this.sql, code, aud, this.accountOf);
  }

  /** which of these accounts are still here (throws on a wrong question) */
  async accountsThere(ids: string[]) {
    return accountsThere(this.sql, ids);
  }

  /**
   * MoneyLens's mail about a vault being emptied (eraseMail.ts): to the account's address and any
   * it moved off in the last 30 days. true: sent (into the mail queue), or sent before; false: no
   * such account. Throws on what MoneyLens shouldn't send, and past an account's 10 a day (MoneyLens
   * tries again later).
   */
  async mailErase(account: unknown, what: unknown, facts: unknown): Promise<boolean> {
    const x = eraseArgs(account, what, facts);
    const u = this.userById(x.id);
    if (!u) return false;
    const now = Date.now();
    if (eraseSent(this.sql, x.id, x.what, x.facts.asked)) return true;
    if (eraseFull(this.sql, x.id, now)) throw new Error("mailErase: 10 today for this account already");
    queueMail(this.sql, this.eraseNote(u.email, x.what, x.facts, false));
    for (const old of recentOld(this.sql, x.id, u.email, now - 30 * 86_400_000)) queueMail(this.sql, this.eraseNote(old, x.what, x.facts, true));
    noteErase(this.sql, x.id, x.what, x.facts.asked, now);
    this.kickNotices();
    return true;
  }

  /* ================= the Member door (member.ts): an AI feature asks before it runs ================= */

  /** one use of a counted feature by an account: allowed and counted, or not (an unknown feature or account, a banned one: not) */
  async memberUse(uid: string, tool: string): Promise<UseResult> {
    const u = this.userById(uid);
    if (!u || u.banned || !isCounted(tool)) return { ok: false, member: false, left: null };
    return useTool(this.sql, u.id, tool, Date.now(), this.isMaster(u));
  }

  /** an account's membership and free uses left today; null for an unknown account */
  async memberStatus(uid: string): Promise<Standing | null> {
    const u = this.userById(uid);
    return u ? standingOf(this.sql, u.id, Date.now(), this.isMaster(u)) : null;
  }

  /* ================= 戏精大赏's public library ================= */

  /** Up to n approved scenes, at random, in this language (or written in both), none by a banned writer. */
  private liveScenes(lang: string, n: number) {
    const l = lang === "en" ? "en" : "zh";
    const count = Math.max(1, Math.min(24, Number.isFinite(n) ? Math.round(n) : 12));
    const rows = this.sql
      .exec(`SELECT s.id, s.user_id, s.body, COALESCE(u.name, s.name) AS name FROM scenes s LEFT JOIN users u ON u.id = s.user_id WHERE s.status = 'live' AND s.lang IN (?, 'both') AND COALESCE(u.banned, 0) = 0 ORDER BY RANDOM() LIMIT ?`, l, count)
      .toArray() as Row[];
    return rows.map((r) => ({ id: Number(r.id), uid: String(r.user_id), name: String(r.name), scene: JSON.parse(String(r.body)) as unknown }));
  }

  /* ================= people and friends ================= */

  private relation(me: string, other: string): "self" | "friends" | "sent" | "received" | "none" | "blocked" {
    if (me === other) return "self";
    if (this.one(`SELECT 1 AS x FROM blocks WHERE (user_id = ? AND blocked = ?) OR (user_id = ? AND blocked = ?)`, me, other, other, me)) return "blocked";
    const [a, b] = pair(me, other);
    const f = this.one(`SELECT status, by, ask FROM friends WHERE a = ? AND b = ?`, a, b);
    if (!f) return "none";
    if (f.status === "accepted") return "friends";
    if (f.by !== me) return "received";
    // (asked by their address: that it reached somebody, and whom, isn't said)
    return f.ask ? "none" : "sent";
  }

  private befriend(me: U, other: string): Reply {
    const uid = me.id;
    if (uid === other || !this.userById(other)) return err(404, "none");
    const rel = this.relation(uid, other);
    if (rel === "blocked") return err(403, "blocked");
    if (!this.allow(`fr:${uid}`, 40, 3600_000)) return err(429, "slow-down");
    const [a, b] = pair(uid, other);
    const was = this.one(`SELECT ask FROM friends WHERE a = ? AND b = ?`, a, b);
    if (rel === "received") {
      this.sql.exec(`UPDATE friends SET status = 'accepted', ask = '' WHERE a = ? AND b = ?`, a, b);
      if (was?.ask) this.sql.exec(`DELETE FROM friend_asks WHERE user_id = ? AND mark = ?`, other, String(was.ask));
    } else if (rel === "none")
      // (asked by their address before, and now openly: one request, the first)
      this.sql.exec(`INSERT INTO friends (a, b, status, by, created_at) VALUES (?, ?, 'pending', ?, ?) ON CONFLICT (a, b) DO UPDATE SET ask = ''`, a, b, uid, Date.now());
    // (who it is, for the page they have open: account/Asked.tsx)
    this.push(other, { t: "friends", ...(rel === "received" ? { yes: this.publicView(me) } : rel === "none" && !was ? { ask: this.publicView(me) } : {}) });
    this.push(uid, { t: "friends" });
    return ok({ relation: this.relation(uid, other) });
  }

  /** Somebody asked to be friends by their address or number (friendAsks.ts): the same answer whoever is there, if anybody. */
  private async askBy(me: U, typed: string): Promise<Reply> {
    const to = reachOf(typed);
    if (!to) return err(400, "bad");
    if (to.key === (to.by === "email" ? me.email : telKey(me.phone))) return err(400, "self");
    if (!this.allow(`ask:${me.id}`, 30, 24 * 3600_000)) return err(429, "slow-down");
    const now = Date.now();
    const mark = await markOf(this.pepper, to);
    const noted = noteAsk(this.sql, me.id, mark, to.said, now);
    if (noted === "full") return err(429, "slow-down");
    const uid = noted === "new" ? whoIsAt(this.sql, to) : undefined;
    if (uid) this.ring(uid, reaches(this.sql, uid, mark, now));
    return ok({ again: noted === "again", asks: waitingFor(this.sql, me.id, now) });
  }

  /** An address or number that is somebody's now (signed up, moved to it, wrote it down): what waited for it reaches them. */
  private async reachable(uid: string) {
    const u = this.one(`SELECT email, tel FROM users WHERE id = ?`, uid);
    const ways: Pick<Reach, "by" | "key">[] = u ? [{ by: "email", key: String(u.email) }, ...(u.tel ? [{ by: "phone" as const, key: String(u.tel) }] : [])] : [];
    for (const to of ways) if (whoIsAt(this.sql, to) === uid) this.ring(uid, reaches(this.sql, uid, await markOf(this.pepper, to), Date.now()));
  }

  /** Friend requests somebody hears of now, each with who it is. */
  private ring(uid: string, from: string[]) {
    for (const id of from) {
      const u = this.userById(id);
      if (u) this.push(uid, { t: "friends", ask: this.publicView(u) });
    }
  }

  private friendList(me: string) {
    const rows = this.sql
      .exec(
        `SELECT f.status, f.by, f.ask, u.* FROM friends f JOIN users u ON u.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END WHERE f.a = ? OR f.b = ? ORDER BY u.name`,
        me,
        me,
        me,
      )
      .toArray() as Row[];
    const friends: unknown[] = [];
    const incoming: unknown[] = [];
    const outgoing: unknown[] = [];
    for (const r of rows) {
      const view = this.publicView(asUser(r));
      if (r.status === "accepted") {
        const [a, b] = pair(me, String(r.id));
        const last = this.one(`SELECT from_id, body, created_at FROM messages WHERE a = ? AND b = ? ORDER BY id DESC LIMIT 1`, a, b);
        const unread = Number(this.one(`SELECT COUNT(*) AS n FROM messages WHERE a = ? AND b = ? AND from_id = ? AND read_at IS NULL`, a, b, String(r.id))?.n ?? 0);
        friends.push({ ...view, last: last ? { from: String(last.from_id), body: String(last.body), at: Number(last.created_at) } : null, unread });
      } else if (r.by !== me) incoming.push({ ...view, by: cameBy(String(r.ask)) });
      else if (!r.ask) outgoing.push(view);
    }
    friends.sort((x, y) => ((y as { last: { at: number } | null }).last?.at ?? 0) - ((x as { last: { at: number } | null }).last?.at ?? 0));
    const blocked = (this.sql.exec(`SELECT u.* FROM blocks k JOIN users u ON u.id = k.blocked WHERE k.user_id = ? ORDER BY u.name`, me).toArray() as Row[]).map((r) => this.publicView(asUser(r)));
    return { friends, incoming, outgoing, blocked, asks: waitingFor(this.sql, me, Date.now()) };
  }

  /**
   * People by their friend code, or by their name: the whole of it, or how it begins once that says something (two
   * characters of Chinese, three letters), so that one letter isn't a list of everybody here.
   */
  private search(me: string, q: string) {
    if (!q) return [];
    const handle = q.toUpperCase().replace(/[^A-Z0-9]/g, "") || "-";
    const begins = [...q].length >= (/[^\x00-\x7f]/.test(q) ? 2 : 3) ? `${q.replace(/[\\%_]/g, (m) => "\\" + m)}%` : "";
    const rows = this.sql
      .exec(
        `SELECT * FROM users WHERE id != ? AND banned = 0 AND (handle = ? OR name = ? COLLATE NOCASE OR (? != '' AND name LIKE ? ESCAPE '\\')) ORDER BY (handle = ?) DESC, (name = ? COLLATE NOCASE) DESC, last_seen DESC LIMIT 10`,
        me, handle, q, begins, begins, handle, q,
      )
      .toArray() as Row[];
    return rows.map((r) => ({ ...this.publicView(asUser(r)), relation: this.relation(me, String(r.id)) }));
  }

  private thread(me: string, other: string, before: number) {
    const [a, b] = pair(me, other);
    const rows = this.sql
      .exec(`SELECT id, from_id, body, created_at, read_at FROM messages WHERE a = ? AND b = ? ${before ? "AND id < ?" : ""} ORDER BY id DESC LIMIT 60`, ...(before ? [a, b, before] : [a, b]))
      .toArray() as Row[];
    return rows.reverse().map((r) => ({ id: Number(r.id), from: String(r.from_id), body: String(r.body), at: Number(r.created_at), read: r.read_at !== null }));
  }

  /** Friend requests waiting for this person's answer. */
  private requests(me: string) {
    return Number(this.one(`SELECT COUNT(*) AS n FROM friends WHERE (a = ? OR b = ?) AND status = 'pending' AND by != ?`, me, me, me)?.n ?? 0);
  }

  /**
   * Unread messages, counted only in threads with people who are still friends: a thread that
   * ended (unfriended, or blocked by either side) can't be opened any more, so its unread messages
   * mustn't keep the badge up.
   */
  private unread(me: string) {
    return Number(
      this.one(
        `SELECT COUNT(*) AS n FROM messages m JOIN friends f ON f.a = m.a AND f.b = m.b AND f.status = 'accepted' WHERE (m.a = ? OR m.b = ?) AND m.from_id != ? AND m.read_at IS NULL`,
        me,
        me,
        me,
      )?.n ?? 0,
    );
  }

  /** Two people are no longer friends (one left, or blocked the other): both phones' lists and badges follow. */
  private parted(me: string, other: string) {
    for (const uid of [me, other]) {
      this.push(uid, { t: "friends" });
      this.push(uid, { t: "unread", n: this.unread(uid) });
    }
  }

  /* ================= history ================= */

  private history(uid: string, limit = 50) {
    const rows = this.sql.exec(`SELECT id, game, mode, room, players, drinks, minutes, created_at FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?`, uid, limit).toArray() as Row[];
    return rows.map((r) => ({ id: Number(r.id), game: String(r.game), mode: String(r.mode), room: String(r.room), players: safeJson(String(r.players)), drinks: Number(r.drinks), minutes: Number(r.minutes), at: Number(r.created_at) }));
  }

  /**
   * Who else was at the table when each online game ended, of those with an account: the names and faces
   * that table showed (`toy`, or `fg` for a drawn figure: for the evening's group photo). `with` goes by
   * the game's number.
   */
  private company(uid: string, rows: { id: number; mode: string; room: string; at: number }[]) {
    const people: Record<string, { id: string; name: string; av: number; ac: number; fg: number; toy?: Toy } | null> = {};
    const at: Record<number, string[]> = {};
    for (const r of rows) {
      if (r.mode !== "online" || !r.room) continue;
      const ids = (this.sql.exec(`SELECT DISTINCT user_id FROM history WHERE room = ? AND created_at = ? AND user_id != ?`, r.room, r.at, uid).toArray() as Row[]).map((x) => String(x.user_id));
      for (const id of ids)
        if (!(id in people)) {
          const u = this.userById(id);
          const t = toyOf(this.sql, id);
          people[id] = u && !u.banned && this.relation(uid, id) !== "blocked" ? { id, name: u.name, av: u.av, ac: u.ac, fg: this.stageOf(id), ...(t?.shown ? { toy: t.toy } : {}) } : null;
        }
      const seen = ids.filter((id) => people[id]);
      if (seen.length) at[r.id] = seen;
    }
    return { with: at, people: Object.fromEntries(Object.entries(people).filter(([, p]) => p)) };
  }

  /** how often each game was played, for the toy shelf on /me */
  private shelf(uid: string): Record<string, number> {
    const rows = this.sql.exec(`SELECT game, COUNT(*) AS n FROM history WHERE user_id = ? GROUP BY game`, uid).toArray() as Row[];
    return Object.fromEntries(rows.map((r) => [String(r.game), Number(r.n)]));
  }

  /** People who finished an online game at the same table in the last two months, the latest first: not friends yet, nobody blocked. */
  private met(uid: string) {
    const rows = this.sql
      .exec(
        `SELECT o.user_id AS uid, MAX(o.created_at) AS at, COUNT(*) AS n FROM history m JOIN history o ON o.room = m.room AND o.created_at = m.created_at AND o.user_id != m.user_id WHERE m.user_id = ? AND m.mode = 'online' AND m.room != '' AND m.created_at > ? GROUP BY o.user_id ORDER BY at DESC LIMIT 30`,
        uid,
        Date.now() - 60 * 86400_000,
      )
      .toArray() as Row[];
    return rows
      .map((r) => ({ r, relation: this.relation(uid, String(r.uid)), u: this.userById(String(r.uid)) }))
      .filter((x) => x.u && !x.u.banned && (x.relation === "none" || x.relation === "received"))
      .slice(0, 12)
      .map(({ r, relation, u }) => ({ ...this.publicView(u!), relation, at: Number(r.at), n: Number(r.n) }));
  }

  private stats(uid: string) {
    const total = Number(this.one(`SELECT COUNT(*) AS n FROM history WHERE user_id = ?`, uid)?.n ?? 0);
    const drinks = Number(this.one(`SELECT COALESCE(SUM(drinks), 0) AS n FROM history WHERE user_id = ?`, uid)?.n ?? 0);
    const fav = this.one(`SELECT game, COUNT(*) AS n FROM history WHERE user_id = ? GROUP BY game ORDER BY n DESC LIMIT 1`, uid);
    const friends = Number(this.one(`SELECT COUNT(*) AS n FROM friends WHERE (a = ? OR b = ?) AND status = 'accepted'`, uid, uid)?.n ?? 0);
    return { games: total, drinks, favorite: fav ? String(fav.game) : null, friends };
  }

  /** The table server reports a finished online game. */
  recordGame(rec: GameRecord) {
    const minutes = Math.max(0, Math.round((rec.ended - rec.started) / 60000));
    const names = rec.players.map((p) => p.name).slice(0, 20);
    for (const p of rec.players) {
      if (!p.uid || !this.userById(p.uid)) continue;
      this.sql.exec(
        `INSERT INTO history (user_id, game, mode, room, players, drinks, minutes, created_at) VALUES (?, ?, 'online', ?, ?, ?, ?, ?)`,
        p.uid,
        rec.game.slice(0, 20),
        rec.room.slice(0, 8),
        JSON.stringify(names),
        Math.max(0, Math.min(999, p.drinks)),
        minutes,
        rec.ended,
      );
    }
  }

  /* ================= the owner's back office ================= */

  /** Every table with someone at it (one that went quiet for half a day is gone). */
  private liveRooms(): LiveRoom[] {
    this.sql.exec(`DELETE FROM rooms_live WHERE at < ?`, Date.now() - 12 * 3600_000);
    return (this.sql.exec(`SELECT code, game, seats, screens, at FROM rooms_live ORDER BY at DESC LIMIT 200`).toArray() as Row[]).map((r) => ({
      code: String(r.code),
      game: String(r.game),
      screens: Number(r.screens),
      at: Number(r.at),
      seats: (safeJson(String(r.seats)) as LiveRoom["seats"]) ?? [],
    }));
  }

  /** Signed-in people with the site open right now (their live socket). */
  private onlineUids(): string[] {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as { uid?: string } | null;
      if (a?.uid) ids.add(a.uid);
    }
    return [...ids];
  }

  private adminPerson(u: U, online: boolean, rooms: LiveRoom[]) {
    const at = rooms.find((r) => r.seats.some((s) => s.uid === u.id && s.on));
    return { ...this.publicView(u), email: u.email, banned: u.banned, online, seen: u.last_seen, master: this.isMaster(u), where: at ? { code: at.code, game: at.game } : null, near: lastPlace(this.sql, u.id), vip: memberOf(this.sql, u.id, Date.now()) };
  }

  /** how many phones and computers an account is signed in on now */
  private phonesIn(uid: string) {
    return Number(this.one(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires > ?`, uid, Date.now())?.n ?? 0);
  }

  /** signed in with the site open, or sitting at a table (a phone can be at a table without the live socket) */
  private hereNow(rooms: LiveRoom[]) {
    return new Set([...this.onlineUids(), ...rooms.flatMap((r) => r.seats.filter((s) => s.on && s.uid).map((s) => s.uid!))]);
  }

  /** Everything the back office shows of one account (AdminPerson.tsx): what they told the site, where it is used from, what they play, their membership. Never what they write to each other. */
  private adminAbout(u: U, now: number) {
    const rooms = this.liveRooms();
    const games = (this.sql.exec(`SELECT game, COUNT(*) AS n, MAX(created_at) AS at FROM history WHERE user_id = ? GROUP BY game ORDER BY n DESC, at DESC`, u.id).toArray() as Row[]).map((r) => ({ game: String(r.game), n: Number(r.n), at: Number(r.at) }));
    // (one that has ended too: when it did, and what was written down with it)
    const had = this.one(`SELECT tier, until, since, source, note FROM members WHERE uid = ?`, u.id);
    return {
      person: this.adminPerson(u, this.hereNow(rooms).has(u.id), rooms),
      phone: u.phone,
      age: u.age,
      birthday: u.birthday,
      google: !!this.one(`SELECT 1 AS x FROM google_ids WHERE user_id = ?`, u.id),
      phones: this.phonesIn(u.id),
      seen: seenOf(this.sql, u.id, now).map((x) => ({ ...x, others: othersOn(this.sql, u.id, x.net, now) })),
      games,
      friends: this.stats(u.id).friends,
      vip: had && { tier: String(had.tier), until: had.until == null ? null : Number(had.until), since: Number(had.since), source: String(had.source), note: String(had.note), on: !!memberOf(this.sql, u.id, now) },
      lifeLeft: lifeLeft(this.sql),
    };
  }

  private roomStub(code: string): RoomRpc | null {
    const ns = this.env.ROOMS;
    return ns ? (ns.get(ns.idFromName(code)) as unknown as RoomRpc) : null;
  }

  private async roomKick(code: string, pid: string, ban: boolean) {
    try {
      return (await this.roomStub(code)?.adminKick(pid, ban)) ?? false;
    } catch (e) {
      console.error("admin kick", code, e);
      return false;
    }
  }

  /** Sign someone out everywhere and take them off any table they're at. */
  private async dropUser(u: U, ban: boolean) {
    this.sql.exec(`DELETE FROM sessions WHERE user_id = ?`, u.id);
    forgetHandoffs(this.sql, u.id, false);
    dropEmail(this.sql, u.id);
    cancelPending(this.sql, u.id);
    cancelDelete(this.sql, u.id);
    this.held(u.id, Date.now());
    const msg = JSON.stringify({ t: ban ? "banned" : "kicked" });
    for (const ws of this.ctx.getWebSockets(u.id)) {
      try {
        ws.send(msg);
        ws.close(ban ? 4005 : 4006, ban ? "banned" : "kicked");
      } catch {
        /* gone */
      }
    }
    const jobs: Promise<boolean>[] = [];
    for (const r of this.liveRooms()) for (const s of r.seats) if (s.uid === u.id) jobs.push(this.roomKick(r.code, s.pid, ban));
    await Promise.allSettled(jobs);
  }

  private async admin(me: U, c: Call, path: string, b: Record<string, unknown>): Promise<Reply> {
    const m = c.method;
    const now = Date.now();
    if (path === "/admin/ai" && m === "GET") return ok(aiReport(this.sql, this.env, now));
    if (path === "/admin/events" && m === "GET") return ok(eventReport(this.sql, b.days, now));
    if (path === "/admin/oops" && m === "GET") return ok(oopsReport(this.sql, now));
    if (path === "/admin/traps" && m === "GET") return ok(caught(this.sql, now));
    if (path === "/admin/traps/in" && m === "POST") {
      if (!letIn(this.sql, b.net)) return err(404, "none");
      this.shutOut().delete(String(b.net));
      return ok(caught(this.sql, now));
    }
    if (path === "/admin/oops/fixed" && m === "POST") {
      oopsFixed(this.sql, b.id);
      return ok(oopsReport(this.sql, now));
    }

    // ---- members: everyone with a membership, and the owner giving or ending one (docs/membership.md) ----
    if (path === "/admin/members" && m === "GET") return ok({ members: listMembers(this.sql, now), lifeLeft: lifeLeft(this.sql) });
    if (path === "/admin/members" && m === "POST") {
      const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
      const target = typeof b.uid === "string" ? this.userById(b.uid) : email ? this.userByEmail(email) : null;
      if (!target) return err(404, "no-account");
      if (b.end === true) {
        await this.payFor()?.end(target.id);
        revoke(this.sql, target.id);
        // (their own phones show it, or stop showing it, right away)
        this.push(target.id, { t: "me" });
        return ok({ members: listMembers(this.sql, now), lifeLeft: lifeLeft(this.sql) });
      }
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 120) : "";
      const r = grant(this.sql, target.id, b.life === true ? { life: true } : { months: Number(b.months) }, note, me.id, now);
      if ("error" in r) return err(400, r.error);
      if (b.life === true) await this.payFor()?.stopRenewing(target.id);
      this.push(target.id, { t: "me" });
      return ok({ members: listMembers(this.sql, now), lifeLeft: lifeLeft(this.sql) });
    }

    // ---- payments: what's set up in Stripe, and setting up what's missing (worker/stripe.ts) ----
    if (path === "/admin/stripe" && m === "GET") return ok(this.payAdmin());
    if (path === "/admin/stripe/setup" && m === "POST") {
      const pay = this.payFor();
      if (!pay) return err(400, this.env.STRIPE_SECRET_KEY ? "bad-key" : "no-key");
      try {
        await pay.setup();
      } catch (e) {
        console.error("stripe setup", e);
        return err(502, stripeWhy(e));
      }
      return ok(this.payAdmin());
    }

    // ---- the site's words, as the owner changed them by long-pressing (src/shared/copy.ts) ----
    if (path === "/admin/copy" && m === "GET") {
      const edits: CopyEdit[] = this.sql
        .exec(`SELECT lang, orig, text, at FROM copy ORDER BY at DESC`)
        .toArray()
        .map((r) => ({ lang: r.lang === "en" ? "en" : "zh", orig: String(r.orig), text: String(r.text), at: Number(r.at) }));
      return ok({ edits });
    }
    if (path === "/admin/copy" && m === "POST") {
      const lang = b.lang === "zh" || b.lang === "en" ? b.lang : null;
      const orig = typeof b.orig === "string" ? b.orig.trim() : "";
      const text = typeof b.text === "string" ? b.text.trim() : "";
      if (!lang || !orig || orig.length > COPY_MAX || text.length > COPY_MAX) return err(400, "bad");
      // nothing, or the words as they were: back to the original
      if (!text || text === orig) this.sql.exec(`DELETE FROM copy WHERE lang = ? AND orig = ?`, lang, orig);
      else {
        const known = this.sql.exec(`SELECT 1 FROM copy WHERE lang = ? AND orig = ?`, lang, orig).toArray().length > 0;
        const count = Number(this.sql.exec(`SELECT COUNT(*) AS n FROM copy`).one().n);
        if (!known && count >= COPY_LIMIT) return err(400, "full");
        this.sql.exec(
          `INSERT INTO copy (lang, orig, text, at) VALUES (?, ?, ?, ?) ON CONFLICT (lang, orig) DO UPDATE SET text = excluded.text, at = excluded.at`,
          lang,
          orig,
          text,
          now,
        );
      }
      return ok({ copy: this.copyMap() });
    }

    if (path === "/admin/overview" && m === "GET") {
      const rooms = this.liveRooms();
      const ids = this.hereNow(rooms);
      const online = [...ids]
        .map((id) => this.userById(id))
        .filter((u): u is U => !!u)
        .map((u) => this.adminPerson(u, true, rooms))
        .sort((x, y) => Number(!!y.where) - Number(!!x.where) || x.name.localeCompare(y.name));
      const banned = (this.sql.exec(`SELECT * FROM users WHERE banned = 1 ORDER BY name LIMIT 200`).toArray() as Row[]).map((r) => this.adminPerson(asUser(r), false, rooms));
      // phones banned on their own (a guest at a table), not the ones that came with a banned account
      const devices = (this.sql.exec(`SELECT k, note, at FROM bans WHERE k LIKE 'd:%' AND note NOT LIKE 'user:%' ORDER BY at DESC LIMIT 200`).toArray() as Row[]).map((r) => ({
        device: String(r.k).slice(2),
        name: String(r.note),
        at: Number(r.at),
      }));
      const users = Number(this.one(`SELECT COUNT(*) AS n FROM users`)?.n ?? 0);
      const guests = rooms.reduce((n, r) => n + r.seats.filter((s) => s.on && !s.uid).length, 0);
      // what waits on someone's account, and the email changes of the last 30 days: for helping
      // someone whose account was taken (cancel, or put the address back)
      const on = new Set(ids);
      const person = (id: unknown) => {
        const u = this.userById(String(id));
        return u ? this.adminPerson(u, on.has(u.id), rooms) : null;
      };
      const each = <T,>(q: string, make: (r: Row) => T | null, ...args: (string | number)[]) => (this.sql.exec(q, ...args).toArray() as Row[]).flatMap((r) => make(r) ?? []);
      const deleting = each(`SELECT user_id, due_at FROM delete_pending ORDER BY due_at LIMIT 100`, (r) => {
        const p = person(r.user_id);
        return p && { p, at: Number(r.due_at) };
      });
      const moving = each(`SELECT user_id, email, due_at FROM email_pending ORDER BY due_at LIMIT 100`, (r) => {
        const p = person(r.user_id);
        return p && { p, to: String(r.email), at: Number(r.due_at) };
      });
      const moved = each(
        `SELECT user_id, old, new, at, device FROM email_history WHERE at > ? ORDER BY at DESC LIMIT 50`,
        (r) => {
          const p = person(r.user_id);
          // (`admin`: put back from here, not by the account)
          return p && { p, from: String(r.old), to: String(r.new), at: Number(r.at), admin: r.device === "admin" };
        },
        Date.now() - REVERT_WITHIN,
      );
      // the mail that went out today: what the other apps sent through the Mail door (notice.ts), by app; and all of the site's, of how many it may send
      const { [ALL]: sent = 0, ...apps } = this.mailsOn(mailDay());
      const mails = Object.entries(apps).map(([app, n]) => ({ app, n, own: NOTICES_A_DAY[app] ?? 0 }));
      return ok({
        paused: this.paused,
        counts: { users, online: online.length, rooms: rooms.length, guests },
        online,
        rooms: rooms.map((r) => ({ ...r, seats: r.seats.map((s) => ({ ...s, banned: this.isBanned(`d:${s.pid}`), master: s.uid === me.id })) })),
        banned: { users: banned, devices },
        waiting: { deleting, moving, moved },
        mails,
        mailed: { sent, most: mailsADay(this.env.MAILS_A_DAY) },
        // what waits for the owner, on top of the back office
        todo: {
          scenes: Number(this.one(`SELECT COUNT(*) AS n FROM scenes WHERE status = 'new'`)?.n ?? 0),
          cards: Number(this.one(`SELECT COUNT(DISTINCT card) AS n FROM sf_reports WHERE status = 'new'`)?.n ?? 0),
          unlocked: !hasKeys(this.sql, me.id),
          pay: modeOf(this.env.STRIPE_SECRET_KEY?.trim()) ?? "none",
          oops: oopsLately(this.sql, now),
        },
      });
    }

    // ---- everybody with an account: forty at a time (`from`), of one kind (`f`), or whoever `q` finds ----
    if (path === "/admin/users" && m === "GET") {
      const q = clean(b.q ?? "", 60);
      const rooms = this.liveRooms();
      const online = this.hereNow(rooms);
      const ids = JSON.stringify([...online]);
      const week = now - 7 * 86_400_000;
      // (each with what it asks for in its place; the first is everybody)
      const KINDS = {
        all: [`1 = 1`],
        online: [`id IN (SELECT value FROM json_each(?))`, ids],
        vip: [`id IN (SELECT uid FROM members WHERE tier = 'life' OR until > ?)`, now],
        fresh: [`created_at > ?`, week],
        banned: [`banned = 1`],
      } as const;
      const kind = Object.hasOwn(KINDS, String(b.f)) ? (String(b.f) as keyof typeof KINDS) : "all";
      const counts = Object.fromEntries(Object.entries(KINDS).map(([k, [where, ...args]]) => [k, Number(this.one(`SELECT COUNT(*) AS n FROM users WHERE ${where}`, ...args)?.n ?? 0)]));
      const [where, ...args] = KINDS[kind];
      // by a name, an address, a city, a friend code, a phone number, or the network they came from
      const like = (x: string) => `%${x.replace(/[\\%_]/g, (y) => "\\" + y)}%`;
      const digits = q.replace(/[\s()+.-]/g, "");
      const net = netTyped(q);
      const finds = [
        ...["email", "name", "city"].map((col) => [`${col} LIKE ? ESCAPE '\\'`, like(q)]),
        [`handle = ?`, q.toUpperCase()],
        ...(/^\d{4,}$/.test(digits) ? [[`REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '(', ''), ')', ''), '.', '') LIKE ?`, `%${digits}%`]] : []),
        ...(net ? [[`id IN (SELECT user_id FROM seen_from WHERE net LIKE ?)`, `${net}%`]] : []),
      ];
      const from = Math.max(0, Math.floor(Number(b.from)) || 0);
      const rows = this.sql
        .exec(
          `SELECT * FROM users WHERE ${where} ${q ? `AND (${finds.map(([f]) => f).join(" OR ")})` : ""} ORDER BY ${kind === "fresh" ? "created_at" : "last_seen"} DESC, id LIMIT ? OFFSET ?`,
          ...args,
          ...(q ? finds.map(([, x]) => x) : []),
          PEOPLE_A_PAGE + 1,
          from,
        )
        .toArray() as Row[];
      return ok({ users: rows.slice(0, PEOPLE_A_PAGE).map((r) => this.adminPerson(asUser(r), online.has(String(r.id)), rooms)), more: rows.length > PEOPLE_A_PAGE, counts });
    }

    // ---- one of them, all of it ----
    if (path === "/admin/user" && m === "GET") {
      const u = this.userById(String(b.uid ?? ""));
      return u ? ok(this.adminAbout(u, now)) : err(404, "none");
    }

    // a deletion or an email change waiting on someone's account, cancelled from the back office
    if ((path === "/admin/delete/cancel" || path === "/admin/email/cancel") && m === "POST") {
      const u = this.userById(String(b.uid ?? ""));
      if (!u) return err(404, "none");
      if (path === "/admin/delete/cancel" ? cancelDelete(this.sql, u.id) : cancelPending(this.sql, u.id)) this.push(u.id, { t: "me" });
      return ok({ ok: true });
    }

    // someone's address put back to one the account had in the last 30 days (it was taken over):
    // every phone signed out (a kick, which also ends what waits on it), both addresses told,
    // MoneyLens told the email changed
    if (path === "/admin/email/revert" && m === "POST") {
      const u = this.userById(String(b.uid ?? ""));
      if (!u) return err(404, "none");
      if (this.isMaster(u)) return err(400, "self");
      const to = String(b.to ?? "").trim().toLowerCase();
      // (only the change still in effect is undone: the newest one that brought the account to the
      // address it has now, made by the account, not from here, in the last 30 days, and `to` is
      // where it came from; so a second tap can't send it back to the taker's address)
      const last = this.one(`SELECT old, device FROM email_history WHERE user_id = ? AND new = ? AND at > ? ORDER BY at DESC LIMIT 1`, u.id, u.email, Date.now() - REVERT_WITHIN);
      if (!last || last.device === "admin" || String(last.old) !== to || to === u.email) return err(400, "not-before");
      if (this.one(`SELECT 1 AS x FROM users WHERE email = ? AND id != ?`, to, u.id)) return err(409, "taken");
      // (nor to an address shut out here, or one that would make it an admin: as for any change)
      if (this.emailUnusable(u, to)) return err(400, "unusable");
      const was = u.email;
      this.sql.exec(`UPDATE users SET email = ? WHERE id = ?`, to, u.id);
      this.sql.exec(`INSERT INTO email_history (user_id, old, new, at, ip, device) VALUES (?, ?, ?, ?, ?, ?)`, u.id, was, to, Date.now(), c.ip, "admin");
      untie(this.sql, u.id);
      await this.dropUser({ ...u, email: to }, false);
      if (appsUsed(this.sql, u.id).includes("money")) noteGone(this.sql, u.id, ["money-changed"]);
      queueMail(this.sql, this.revertNote(to, true));
      queueMail(this.sql, this.revertNote(was, false));
      this.kickNotices();
      return ok({ ok: true });
    }

    if (path === "/admin/kick" && m === "POST") {
      const uid = String(b.uid ?? "");
      if (uid) {
        if (uid === me.id) return err(400, "self");
        const u = this.userById(uid);
        if (!u) return err(404, "none");
        await this.dropUser(u, false);
        return ok({ ok: true });
      }
      const code = String(b.code ?? "").toUpperCase();
      const pid = String(b.pid ?? "");
      if (!/^[A-Z0-9]{4}$/.test(code) || !/^[A-Za-z0-9_-]{1,48}$/.test(pid)) return err(400, "bad");
      if (this.ownDevice(me.id, pid)) return err(400, "self");
      await this.roomKick(code, pid, false);
      return ok({ ok: true });
    }

    if (path === "/admin/ban" && m === "POST") {
      const on = b.on !== false;
      const uid = String(b.uid ?? "");
      if (uid) {
        if (uid === me.id) return err(400, "self");
        const u = this.userById(uid);
        if (!u) return err(404, "none");
        if (on) {
          this.sql.exec(`UPDATE users SET banned = 1 WHERE id = ?`, uid);
          this.sql.exec(`INSERT OR REPLACE INTO bans (k, note, at) VALUES (?, ?, ?)`, `e:${u.email}`, `user:${uid}`, now);
          // their phones too, so they can't sit down as a guest instead (never the owner's own)
          for (const r of this.sql.exec(`SELECT device FROM devices WHERE user_id = ?`, uid).toArray() as Row[])
            if (!this.ownDevice(me.id, String(r.device))) this.sql.exec(`INSERT OR IGNORE INTO bans (k, note, at) VALUES (?, ?, ?)`, `d:${String(r.device)}`, `user:${uid}`, now);
          await this.dropUser(u, true);
        } else {
          this.sql.exec(`UPDATE users SET banned = 0 WHERE id = ?`, uid);
          this.sql.exec(`DELETE FROM bans WHERE k = ? OR note = ?`, `e:${u.email}`, `user:${uid}`);
        }
        return ok({ ok: true });
      }
      const device = String(b.device ?? b.pid ?? "");
      if (!/^[A-Za-z0-9_-]{1,48}$/.test(device)) return err(400, "bad");
      if (!on) {
        this.sql.exec(`DELETE FROM bans WHERE k = ?`, `d:${device}`);
        return ok({ ok: true });
      }
      if (this.ownDevice(me.id, device)) return err(400, "self");
      this.sql.exec(`INSERT OR REPLACE INTO bans (k, note, at) VALUES (?, ?, ?)`, `d:${device}`, clean(b.name, 14), now);
      const jobs: Promise<boolean>[] = [];
      for (const r of this.liveRooms()) if (r.seats.some((s) => s.pid === device)) jobs.push(this.roomKick(r.code, device, true));
      await Promise.allSettled(jobs);
      return ok({ ok: true });
    }

    // 戏精大赏 scenes players sent in: the ones waiting, and the latest on the air
    if (path === "/admin/scenes" && m === "GET") {
      const rows = (status: string, n: number) =>
        (this.sql.exec(`SELECT s.*, u.email AS email, u.name AS uname FROM scenes s LEFT JOIN users u ON u.id = s.user_id WHERE s.status = ? ORDER BY s.id ${status === "new" ? "ASC" : "DESC"} LIMIT ?`, status, n).toArray() as Row[]).map((r) => ({
          id: Number(r.id),
          uid: String(r.user_id),
          name: String(r.uname ?? r.name),
          email: String(r.email ?? ""),
          lang: String(r.lang),
          status: String(r.status),
          at: Number(r.created_at),
          scene: JSON.parse(String(r.body)) as unknown,
        }));
      return ok({ waiting: rows("new", 100), live: rows("live", 100), counts: { waiting: Number(this.one(`SELECT COUNT(*) AS n FROM scenes WHERE status = 'new'`)?.n ?? 0), live: Number(this.one(`SELECT COUNT(*) AS n FROM scenes WHERE status = 'live'`)?.n ?? 0) } });
    }
    const sm = /^\/admin\/scenes\/(\d+)$/.exec(path);
    if (sm && m === "POST") {
      const st = String(b.status ?? "");
      if (!["live", "no", "new"].includes(st)) return err(400, "bad");
      this.sql.exec(`UPDATE scenes SET status = ?, decided_at = ? WHERE id = ?`, st, now, Number(sm[1]));
      return ok({ ok: true });
    }

    // 一本正经: the cards players flagged, and how every card plays (worker/straightface.ts)
    const sfa = sfAdmin(path, m, b, this.sql);
    if (sfa) return sfa;

    // a tool's door: a sign-in asked for there, or not
    if (path === "/admin/doors" && m === "POST") {
      if (!isDoor(b.door)) return err(400, "bad");
      const doors = { ...this.doorsNow(), [b.door]: b.on === true };
      this.sql.exec(`INSERT INTO meta (k, v) VALUES ('doors', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, JSON.stringify(doors));
      return ok({ doors });
    }

    if (path === "/admin/pause" && m === "POST") {
      const on = b.on === true;
      // (open again: a 换邮箱 waiting through the pause gets at least a day more, for cancelling it)
      if (this.paused && !on) {
        afterPause(this.sql, Date.now());
        deletesAfterPause(this.sql, Date.now());
      }
      this.paused = on;
      this.sql.exec(`INSERT INTO meta (k, v) VALUES ('paused', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, on ? "1" : "0");
      const msg = JSON.stringify({ t: "paused", on });
      for (const ws of this.ctx.getWebSockets()) {
        const a = ws.deserializeAttachment() as { uid?: string } | null;
        if (a?.uid === me.id) continue;
        try {
          ws.send(msg);
        } catch {
          /* gone */
        }
      }
      // every table empties at once, except the owner's own seat
      if (on)
        await Promise.allSettled(
          this.liveRooms().map(async (r) => {
            try {
              await this.roomStub(r.code)?.pauseAll(me.id);
            } catch (e) {
              console.error("pause", r.code, e);
            }
          }),
        );
      return ok({ paused: on });
    }

    return err(404, "not-found");
  }

  /** A phone the owner has used: never banned or kicked by mistake. */
  private ownDevice(uid: string, device: string) {
    return !!this.one(`SELECT 1 AS x FROM devices WHERE user_id = ? AND device = ?`, uid, device);
  }

  /* ================= live sockets ================= */

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    // the session comes as a second protocol name: a browser gives a socket no header, and an address
    // is written down in logs. (In the address still, from a page opened before Dec 22, 2026.)
    const [name = "", said = ""] = (req.headers.get("Sec-WebSocket-Protocol") ?? "").split(",").map((x) => x.trim());
    const token = name === LIVE_PROTOCOL ? said : (new URL(req.url).searchParams.get("token") ?? "");
    const me = await this.session(token);
    if (!me) return new Response("signin", { status: 401 });
    // (`s`: the session's hash, so the account's other phones can be signed out and this one kept;
    // worked out before the socket is taken on, so nothing can happen between the two)
    const s = await sha(token);
    const pairSock = new WebSocketPair();
    const [client, server] = Object.values(pairSock) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server, [me.id]);
    server.serializeAttachment({ uid: me.id, s });
    server.send(JSON.stringify({ t: "hello", unread: this.unread(me.id), requests: this.requests(me.id), paused: this.paused && !this.isMaster(me) }));
    return new Response(null, { status: 101, webSocket: client, ...(name === LIVE_PROTOCOL ? { headers: { "Sec-WebSocket-Protocol": LIVE_PROTOCOL } } : {}) });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 200) return;
    if (raw === "ping") {
      try {
        ws.send("pong");
      } catch {
        /* gone */
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      /* closed */
    }
  }

  private push(uid: string, msg: unknown) {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(uid)) {
      try {
        ws.send(text);
      } catch {
        /* gone */
      }
    }
  }

  /* ================= wishlist (worker/wishes.ts) ================= */

  private wishDesk(): Desk {
    const mail = (to: string | undefined, subject: string, lines: string[], link: { href: string; label: string }) => {
      if (!to) return;
      queueMail(this.sql, { to, subject, html: this.frame(lines, "", link), text: [...lines, `${link.label}: ${link.href}`].join("\n\n"), ...this.replyTo() });
      this.kickNotices();
    };
    return {
      sql: this.sql,
      env: this.env,
      now: Date.now,
      allow: (key, max, ms) => this.allow(key, max, ms),
      later: (work) => this.ctx.waitUntil(work.catch((e) => console.error("hub: a wish", e))),
      tellOwner: (subject, lines, link) => mail(this.ownerMail()[0], subject, lines, link),
      tellUser: (uid, subject, lines, link) => mail(this.userById(uid)?.email, subject, lines, link),
      reward: (uid, about) => this.grantPerk(uid, "wish", about),
      nudge: (uid) => this.push(uid, { t: "me" }),
    };
  }
}

/* ================= helpers ================= */

function pair(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}

/** Trim, collapse whitespace, drop control characters, cap the length. */
export function clean(s: unknown, max: number) {
  return String(s ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** A toy at a table, sent in (base64): one JPEG of all its moods (src/shared/seat.ts). */
function seatOf(b: Record<string, unknown>): ArrayBuffer | null {
  const bytes = fromB64(b.seat, 300_000);
  return bytes && bytes.byteLength > 2000 && new DataView(bytes).getUint16(0) === 0xffd8 ? bytes : null;
}

/**
 * What someone tells about themselves. Signing up asks a name, an age and a gender (Steve, Dec 21, 2026; the
 * last two can be 不想说) and a birthday if they like; the rest is theirs to give or take back later. What is
 * given has to look right. `age` and `birthday`: "" when not told.
 */
function profileFields(b: Record<string, unknown>): { name: string; phone: string; city: string; gender: string; bio: string; ac: number; age: string; birthday: string } | { error: string } {
  const name = clean(b.name, 20);
  const phone = clean(b.phone, 24);
  const city = clean(b.city, 40);
  const gender = String(b.gender ?? "");
  const bio = clean(b.bio, 200);
  const ac = Math.max(0, Math.min(14, Math.round(Number(b.ac) || 0)));
  if (!name) return { error: "name" };
  if (phone && (!/^[+()\d\s.-]{7,24}$/.test(phone) || (phone.match(/\d/g) ?? []).length < 7)) return { error: "phone" };
  if (gender && !GENDERS.includes(gender)) return { error: "gender" };
  if (b.age && !isAge(b.age)) return { error: "age" };
  if (b.birthday && !isBirthday(b.birthday)) return { error: "birthday" };
  return { name, phone, city, gender: gender || "private", bio, ac, age: isAge(b.age) ? b.age : "", birthday: isBirthday(b.birthday) ? b.birthday : "" };
}

function safeJson(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return [];
  }
}

function b64url(bytes: Uint8Array) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(n: number) {
  return b64url(crypto.getRandomValues(new Uint8Array(n)));
}

function randomId(n: number) {
  const a = "abcdefghijkmnopqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(r, (x) => a[x % a.length]).join("");
}

function randomHandle() {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(r, (x) => HANDLE_ALPHABET[x % HANDLE_ALPHABET.length]).join("");
}

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return b64url(new Uint8Array(d));
}

function toB64(b: ArrayBuffer): string {
  const u = new Uint8Array(b);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Base64 to bytes, or null if it isn't, or is bigger than `max` bytes. */
function fromB64(x: unknown, max: number): ArrayBuffer | null {
  if (typeof x !== "string" || x.length > Math.ceil((max * 4) / 3) + 4 || !/^[A-Za-z0-9+/]+=*$/.test(x)) return null;
  try {
    const bin = atob(x);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  } catch {
    return null;
  }
}

/** Starts like a JPEG, PNG or WebP file. */
function isImage(b: ArrayBuffer): boolean {
  const u = new Uint8Array(b.slice(0, 12));
  const jpeg = u[0] === 0xff && u[1] === 0xd8;
  const png = u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47;
  const webp = u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45;
  return jpeg || png || webp;
}
