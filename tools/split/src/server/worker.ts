// 两清 · All Square: the server. One Worker answering changle.ca/split/api and nothing else (the
// pages at changle.ca/split are the main site's own, site/src/split). What is said on each address
// is in src/room/protocol.ts.
//
// Each ledger is one Durable Object (LedgerDO) with its own small SQLite database: the ledger, the
// fingerprints of the key that opens it and of its owner's key, the id of every change it has been
// sent, and the record of the ones that counted. It takes changes one request at a time, so two
// phones recording at once can't cross, and it tells every phone that is listening.
//
// Each changle.ca account that has signed in here has one too (AccountDO): its ledgers, with their
// keys (src/room/account.ts), and the room its files use. Who is signed in, the rooms server says
// (src/server/who.ts). And a phone nobody is signed in on has a list of its own the same way, a
// spare for when it loses what it kept (src/server/phone.ts).
//
// Receipt photos and files are in the private bucket split-files (FILES), each at
// "<ledger>/<file>". The Worker puts them there and reads them back; the ledger keeps the list, and
// the sender's account is charged for each before it goes in. Every night (an alarm on each ledger
// with files, and on each account with files: src/room/nightly.ts) a ledger lets go of files no
// expense has used for 30 days, and anything in the bucket it doesn't keep; an account makes what it
// is charged what the ledgers keep. When a changle.ca account is deleted, the rooms server says so
// through `Internal`, and its files go.
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { cutOff, doorOf as whereFrom, mayPass, networkOf, Pace, sealed, tooFast, type Limiter } from "../../../../site/worker/guard";
import { afresh, autoplan, nextLook, soundDays, toldNow, type Mark } from "../../../../site/src/split/autoplan";
import { bcDay, changedAt, MAX_MEMBERS, settlement, type Ledger, type Member } from "../../../../site/src/split/core";
import { money } from "../../../../site/src/split/format";
import { NAME_MAX, tidy } from "../../../../site/src/split/ops";
import { comingMail, owingMe, reminderOf, stillOwing, type Owing } from "../../../../site/src/split/owing";
import { isEmail, mailOf, signedBy, thanksOf, type Address } from "../../../../site/src/split/remind";
import { forOne, viewKeyOf, viewLink } from "../../../../site/src/split/viewKey";
import { AccountRoom, INVITES_PER_DAY, STARTS_PER_DAY, type AccountFile, type AccountStore, type Invite, type Invited, type Kept, type Mine, type Reserved, type Storage } from "../room/account";
import { ID_RE, LedgerRoom, SETTLING_MS, type Count, type ErrorCode, type Fail, type FileInfo, type Logged, type Meta, type Store, type StoredFile, type Usage } from "../room/ledger";
import { nextNight } from "../room/nightly";
import { standing, ThanksRoom, type Auto, type Looked, type Outcome, type Thank, type ThanksStore } from "../room/thanks";
import { doorOf, type Sent as Mailed } from "./mail";
import { mayUseAi } from "./member";
import { newPhone, PHONE_DAYS, phoneOf, saysWaiting, withPhone } from "./phone";
import { fakeItems, fakeRead, monthOf, READ_BUDGET, READS_PER_DAY, readItems, readReceipt, type ItemsReply, type ReadReply } from "./read";
import {
  ACCOUNT_RE,
  FILE_MAX,
  FILE_TYPES,
  KEY_HEADER,
  KEY_RE,
  LIVE_PROTOCOL,
  MEMBER_RE,
  NEXT_HEADER,
  OWNER_HEADER,
  VIEW_HEADER,
  QUOTA,
  type ApiError,
  type AutoReminds,
  type Files,
  type InviteSent,
  type MineBody,
  type MyFiles,
  type MyInvites,
  type MyLedgers,
  type MyPeople,
  type OwnMail,
  type Push,
  type Pushed,
  type Reminded,
  type RemindedAll,
  type ReminderCame,
  type Since,
  type Snapshot,
  type Stored,
  type Thanking,
  type Thanks,
  type ToRemind,
} from "../room/protocol";
import { isRobot, isShutOut } from "../../../../site/worker/trapsTool";
import { friendOf, sessionOf, sha256, whoIs, type Who } from "./who";

export interface Env {
  LEDGERS: DurableObjectNamespace<LedgerDO>;
  GATES: DurableObjectNamespace<GateDO>;
  ACCOUNTS: DurableObjectNamespace<AccountDO>;
  THANKS: DurableObjectNamespace<ThanksDO>;
  /** the guard at the door (site/worker/guard.ts): how often one network may ask */
  ASKS?: Limiter;
  /** the rooms server (site/worker), which says whose a sign-in is */
  ROOMS: Fetcher;
  /** receipt photos (stage three): the private bucket split-files, read and written only here */
  FILES: R2Bucket;
  /** the rooms server's door for mail (site/worker/mail.ts), its `Mail` entrypoint: reminders by mail (src/server/mail.ts) */
  MAIL?: Fetcher;
  /** the rooms server's door on membership (site/worker/member.ts), its `Member` entrypoint: who may have a receipt read (src/server/member.ts) */
  MEMBER?: Fetcher;
  /** the rooms server's door on the traps (site/worker/trapsTool.ts), its `Traps` entrypoint: which networks are shut out for now */
  TRAPS?: Fetcher;
  /** local runs and tests only: "1" lifts a network's daily allowances (not an account's) */
  ALLOW_TEST_SETTINGS?: string;
  /** with ALLOW_TEST_SETTINGS only: an account's room for files, in bytes, smaller than QUOTA, for the tests to fill */
  TEST_QUOTA?: string;
  /** Google's Gemini key, for reading receipts: a secret, added in Cloudflare by Steve. Without it nothing is read ("off") */
  GEMINI_API_KEY?: string;
  /** optional: the model that reads receipts, when not the first of READ_MODELS (src/server/read.ts) */
  GEMINI_READ_MODEL?: string;
  /** with ALLOW_TEST_SETTINGS only: "1" reads receipts with the stand-in for Google (src/server/read.ts, fakeRead) */
  FAKE_READ?: string;
  /** with ALLOW_TEST_SETTINGS only: the month's budget for reading, in millionths of a dollar, small enough for the tests to spend */
  TEST_READ_BUDGET?: string;
}

const BASE = "/split/api";
/** Ledgers one network may make in a day, signed in or not: a restaurant's Wi-Fi is one network. (One account may start STARTS_PER_DAY, src/room/account.ts.) */
const MAKES_PER_DAY = 30;
/** Phones nobody is signed in on that one network may bring in a day (each gets a list of its own: src/server/phone.ts). */
const PHONES_PER_DAY = 60;
/**
 * 催一下 by mail, a day (UTC): how many one account sends (a big table's in one go), and how many one
 * address gets from anyone here; each person in a ledger is reminded once. (The site sends 20 in all,
 * and what 跟一单 has over: the rooms server's allowance, site/worker/notice.ts.)
 */
const REMINDS_PER_DAY = 20;
const REMINDS_TO_ONE = 3;
/** The same for 收到钱，发邮件谢谢, counted apart from them; those past a day's number go the next day. */
const THANKS_PER_DAY = 15;
const THANKS_TO_ONE = 5;
/** How often in a day an account is told by mail that a ledger's automatic reminders go tomorrow. */
const TOLD_PER_DAY = 5;
/** How often in a day people of one ledger leave their own email, change it or take it back. */
const OWN_MAILS_PER_DAY = 100;
/** The most ledgers a phone names as those it left the same one in before. */
const LEFT_BEFORE = 20;
/** The most emails one request writes down: more than a ledger has people. */
const PEOPLE_AT_ONCE = 100;
/** Where the 查看链接 in a reminder leads. */
const SITE = "https://changle.ca";
/** The longest request read: 500 changes fit several times over. */
const BODY_MAX = 400_000;
/** How the Worker hands the Durable Object the fingerprint of a live connection's key. Set here only, never taken from a phone. */
const HASH_HEADER = "x-split-key-hash";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const refuse = (error: ApiError["error"], status: number) => json({ error } satisfies ApiError, status);
const STATUS: Record<ErrorCode, number> = { gone: 404, exists: 409, bad: 400, key: 403, full: 409, owner: 403, locked: 423 };
/** The live connections of a ledger whose key was changed are closed with this: they were let in by the old one. */
const KEY_CHANGED = 4403;
/** The live connections of a ledger its owner deleted are closed with this. */
const DELETED = 4404;
const failed = (f: Fail) => refuse(f.error, STATUS[f.error]);
const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
/** The day in B.C.: once a day for a person is a day as they live it, not one that turns at five in the afternoon as the site's allowances do. */
const dayHere = (now: number) => `here${bcDay(now)}`;

async function body(req: Request): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get("content-length") ?? 0) > BODY_MAX) return null;
  const text = await req.text();
  if (text.length > BODY_MAX) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** One more today from this network, a ledger or a phone; false when today's are used up. Networks are told apart by address, kept only as a fingerprint. */
async function allowed(req: Request, env: Env, what: "make" | "phone", limit: number): Promise<boolean> {
  if (env.ALLOW_TEST_SETTINGS === "1") return true;
  const network = await sha256(`split:${networkOf(req.headers.get("cf-connecting-ip")) || "local"}`);
  return env.GATES.get(env.GATES.idFromName(network)).take(what, limit, today());
}

const accountOf = (env: Env, id: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`u:${id}`));
/** An account's people and the thank-yous it has on their way (src/room/thanks.ts). */
const thanksRoomOf = (env: Env, id: string) => env.THANKS.get(env.THANKS.idFromName(`u:${id}`));
/** The list of a phone nobody is signed in on (src/server/phone.ts), found by its name's fingerprint. */
const phoneListOf = async (env: Env, phone: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`p:${await sha256(phone)}`));
/** A ledger is an account's now, or gone: the phone that asks keeps no spare of it. */
async function offPhone(req: Request, env: Env, id: string): Promise<void> {
  const phone = phoneOf(req);
  if (phone) await (await phoneListOf(env, phone)).drop(id).catch(() => undefined);
}

/** An account's room for files: QUOTA, or a smaller one the tests set. */
const quotaOf = (env: Env) => (env.ALLOW_TEST_SETTINGS === "1" && /^\d{1,12}$/.test(env.TEST_QUOTA ?? "") ? Number(env.TEST_QUOTA) : QUOTA);
/** The month's budget for reading receipts, in millionths of a dollar (a smaller one in the tests). */
const budgetOf = (env: Env) => (env.ALLOW_TEST_SETTINGS === "1" && /^\d{1,12}$/.test(env.TEST_READ_BUDGET ?? "") ? Number(env.TEST_READ_BUDGET) : READ_BUDGET);
/** Receipts are read with the stand-in for Google (local runs and the tests only). */
const fakeReading = (env: Env) => env.ALLOW_TEST_SETTINGS === "1" && env.FAKE_READ === "1";
const budget = (env: Env) => env.GATES.get(env.GATES.idFromName("read-budget"));

/** Where a ledger's file is in the bucket. */
const fileKey = (ledger: string, id: string) => `${ledger}/${id}`;

/** Does a file start the way one of its kind does? (A file that says it is a photo and isn't, isn't kept.) */
function looksLike(bytes: Uint8Array, type: string): boolean {
  const starts = (...b: number[]) => b.every((x, i) => bytes[i] === x);
  const text = (from: number, s: string) => [...s].every((c, i) => bytes[from + i] === c.charCodeAt(0));
  if (type === "image/jpeg") return starts(0xff, 0xd8, 0xff);
  if (type === "image/png") return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (type === "image/webp") return text(0, "RIFF") && text(8, "WEBP");
  if (type === "application/pdf") return text(0, "%PDF-");
  return false;
}

/**
 * A file goes back to a phone holding the key: as what it is, kept on that phone (it never changes:
 * an id is never used for another file), and only ever shown, never run.
 */
function fileResponse(object: R2ObjectBody, file: FileInfo): Response {
  return new Response(object.body, {
    headers: {
      "content-type": file.type,
      "content-length": String(object.size),
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
    },
  });
}

/**
 * A ledger's files: listed, stored, read, and taken off. Every one needs the key (one on an expense can be
 * read with its 查看链接's too); storing one also needs a sign-in, and is charged to that account before it
 * goes in the bucket.
 */
async function files(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, id: string | undefined, keyHash: string | null): Promise<Response> {
  if (id === undefined) {
    if (req.method !== "GET") return refuse("notfound", 404);
    const got = await stub.listFiles(keyHash);
    return got.ok ? json({ files: got.files } satisfies Files) : failed(got);
  }
  if (!ID_RE.test(id)) return refuse("notfound", 404);
  if (req.method === "GET") {
    // (a 查看链接's key shows those on the ledger's expenses)
    const got = await stub.showFile(keyHash, id);
    if (!got.ok) return failed(got);
    const object = await env.FILES.get(fileKey(ledger, id));
    return object ? fileResponse(object, got.file) : refuse("gone", 404);
  }
  if (req.method === "DELETE") {
    const got = await stub.unstore(keyHash, id);
    if (!got.ok) return failed(got);
    // (it is off the ledger whatever happens here; a file left behind is found by the nightly check)
    try {
      await env.FILES.delete(fileKey(ledger, id));
      await accountOf(env, got.file.by).release(ledger, [id]);
    } catch (e) {
      console.error("split: a file taken off its ledger wasn't let go", e);
    }
    return json({ ok: true });
  }
  if (req.method !== "PUT") return refuse("notfound", 404);

  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!(FILE_TYPES as readonly string[]).includes(type)) return refuse("bad", 400);
  if (Number(req.headers.get("content-length") ?? 0) > FILE_MAX) return refuse("big", 413);
  // (the key, before a body of up to 10 MB is read; a file stored already is that file, charged once)
  const may = await stub.mayStore(keyHash, id);
  if (!may.ok) return failed(may);
  const account = accountOf(env, who.id);
  const quota = quotaOf(env);
  if (may.kept) return json({ file: may.kept, used: await account.used(), quota } satisfies Stored);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > FILE_MAX) return refuse("big", 413);
  if (!bytes.length || !looksLike(bytes, type)) return refuse("bad", 400);
  const room = await account.reserve({ ledger, id, size: bytes.length, day: today(), quota, account: who.id });
  if (!room.ok) return refuse(room.error, room.error === "quota" ? 413 : 429);
  const at = Date.now();
  try {
    await env.FILES.put(fileKey(ledger, id), bytes, { httpMetadata: { contentType: type }, customMetadata: { by: who.id, at: String(at) } });
  } catch {
    await account.release(ledger, [id]);
    return refuse("down", 503);
  }
  const kept = await stub.stored({ id, size: bytes.length, type, by: who.id, at });
  if (!kept.ok) {
    // (the ledger was locked or deleted meanwhile: the file goes, and so does its charge)
    await env.FILES.delete(fileKey(ledger, id));
    await account.release(ledger, [id]);
    return failed(kept);
  }
  return json({ file: kept.file, used: room.used, quota } satisfies Stored, 201);
}

/** "My files": how much of its room a signed-in account's files use; and its files no expense uses, cleared now. */
async function myFiles(req: Request, env: Env, ctx: ExecutionContext, what: string | undefined): Promise<Response> {
  if (!(what === undefined ? req.method === "GET" : what === "unused" && req.method === "DELETE")) return refuse("notfound", 404);
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  // (the tests ask as of an hour or two from now, when what they just stored has settled)
  const later = new URL(req.url).searchParams.get("at") ?? "";
  const now = env.ALLOW_TEST_SETTINGS === "1" && /^\d{1,15}$/.test(later) ? Number(later) : Date.now();
  if (what === "unused") await clearUnused(env, who.id, now);
  return json((await myRoom(env, who.id, now)) satisfies MyFiles);
}

const ledgerOf = (env: Env, id: string) => env.LEDGERS.get(env.LEDGERS.idFromName(id));
const none = (): Count => ({ count: 0, bytes: 0 });

/** An account's room as the storage page shows it: each ledger asked how many of its files there no expense uses. (One that is gone gives its room back here.) */
async function myRoom(env: Env, account: string, now: number): Promise<MyFiles> {
  const stub = accountOf(env, account);
  const room = await stub.storage(quotaOf(env));
  const asked: (Usage | null | undefined)[] = await Promise.all(room.ledgers.map((l) => ledgerOf(env, l.id).usage(account, now).catch(() => undefined)));
  let used = room.used;
  for (const [i, l] of room.ledgers.entries()) if (asked[i] === null) used = await stub.settle(l.id, []);
  const ledgers = room.ledgers.flatMap((l, i) => (asked[i] === null ? [] : [{ ...l, unused: asked[i]?.unused ?? none() }]));
  const unused = ledgers.reduce((a, l) => ({ count: a.count + l.unused.count, bytes: a.bytes + l.unused.bytes }), none());
  return { used, quota: room.quota, unused, ledgers };
}

/** The storage page's 现在清掉: an account's files no expense uses go now, from every ledger (not one stored in the last hour). */
async function clearUnused(env: Env, account: string, now: number): Promise<void> {
  const stub = accountOf(env, account);
  for (const ledger of await stub.ledgersWithFiles()) {
    try {
      const gone = await ledgerOf(env, ledger).dropUnused(account, now);
      if (gone.length) await stub.release(ledger, gone.map((f) => f.id));
    } catch (e) {
      console.error("split: an account's unused files in a ledger weren't cleared", e);
    }
  }
}

/** Every key under a ledger's prefix in the bucket that isn't on its list goes (one put in the last hour may still be on its way onto the list). */
async function sweep(env: Env, ledger: string, keeps: (file: string) => boolean, now: number): Promise<number> {
  let cursor: string | undefined;
  let swept = 0;
  do {
    const page = await env.FILES.list({ prefix: `${ledger}/`, cursor, limit: 1000 });
    const loose = page.objects.filter((o) => !keeps(o.key.slice(ledger.length + 1)) && now - o.uploaded.getTime() >= SETTLING_MS).map((o) => o.key);
    if (loose.length) await env.FILES.delete(loose);
    swept += loose.length;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return swept;
}

/**
 * A changle.ca account is deleted: every file it sent goes, from every ledger and the bucket, and
 * then all that was kept for it here (its ledgers, its room). The ledgers keep its name, and its
 * expenses; their photos show as gone. What can't be reached now is tried again in an hour.
 */
async function forgetAccount(env: Env, account: string): Promise<{ files: number; left: number }> {
  return accountOf(env, account).forget(account);
}

/** What only the rooms server reaches, through a Service Binding to this entrypoint (no address of changle.ca leads here): an account deleted. */
export class Internal extends WorkerEntrypoint<Env> {
  async accountGone(account: unknown): Promise<{ files: number; left: number }> {
    if (typeof account !== "string" || !ACCOUNT_RE.test(account)) return { files: 0, left: 0 };
    return forgetAccount(this.env, account);
  }
}

/**
 * Local runs and tests only (ALLOW_TEST_SETTINGS): a ledger's nightly check, as of a time to come;
 * an account's; its thank-yous due by then; a phone's own list left unused; an account deleted, the way the rooms server does
 * it (the stand-in, through its binding to `Internal`: tests/rooms); and two things that go wrong
 * only rarely, for the nightly checks to put right: a file in the bucket no ledger lists, and an
 * account charged for a file no ledger keeps. And the stand-in's mail door: what it sent, and how
 * it answers.
 */
async function testOnly(req: Request, env: Env, what: string | undefined): Promise<Response> {
  if (env.ALLOW_TEST_SETTINGS !== "1" || req.method !== "POST") return refuse("notfound", 404);
  const input = (await body(req)) ?? {};
  const ledger = typeof input.ledger === "string" && ID_RE.test(input.ledger) ? input.ledger : null;
  const file = typeof input.file === "string" && ID_RE.test(input.file) ? input.file : null;
  if (what === "night" && ledger) {
    const at = typeof input.at === "number" && Number.isFinite(input.at) ? input.at : Date.now();
    return json(await ledgerOf(env, ledger).nightlyAt(at));
  }
  if (what === "night" && typeof input.account === "string") return json({ used: await accountOf(env, input.account).check() });
  // (an account's thank-yous due by a time to come go now, and its ledgers' automatic reminders; how many were due, and looked at)
  if (what === "thanks" && typeof input.account === "string") return json(await thanksRoomOf(env, input.account).send(typeof input.at === "number" && Number.isFinite(input.at) ? input.at : Date.now()));
  // (a phone's own list, as if PHONE_DAYS had gone by without it; or an account's, which that is nothing to)
  if (what === "unused") {
    const phone = phoneOf(req);
    const list = phone ? await phoneListOf(env, phone) : typeof input.account === "string" ? accountOf(env, input.account) : null;
    return json({ gone: !!list && (await list.unused()) });
  }
  if (what === "account-gone") return env.ROOMS.fetch(new Request("https://rooms.split.invalid/api/me", { method: "DELETE", headers: { authorization: req.headers.get("authorization") ?? "" } }));
  // (the stand-in's mail door: what it sent since last asked; and how it answers from now on, `is` "open", "full" (`in` so many ms it has more), "down" or "once")
  if (what === "mails") return env.ROOMS.fetch(new Request("https://rooms.split.invalid/test/mails"));
  if (what === "door" && typeof input.is === "string") return env.ROOMS.fetch(new Request(`https://rooms.split.invalid/test/door?is=${encodeURIComponent(input.is)}${typeof input.in === "number" ? `&in=${input.in}` : ""}`));
  // (the stand-in's door on the traps: what it was told of since last asked, and which networks are shut out from now on)
  if (what === "traps") return env.ROOMS.fetch(new Request(`https://rooms.split.invalid/test/traps?${(Array.isArray(input.shut) ? input.shut : []).map((net) => `shut=${encodeURIComponent(String(net))}`).join("&")}`));
  if (what === "loose" && ledger && file) {
    await env.FILES.put(fileKey(ledger, file), new Uint8Array([0xff, 0xd8, 0xff, 0]), { httpMetadata: { contentType: "image/jpeg" } });
    return json({ ok: true });
  }
  if (what === "charge" && ledger && file && typeof input.account === "string") {
    return json(await accountOf(env, input.account).reserve({ ledger, id: file, size: 1234, day: today(), quota: quotaOf(env), account: input.account }));
  }
  return refuse("bad", 400);
}

/**
 * The account a request is signed in to. Null when it carries no sign-in; a response to send
 * back when it carries one that isn't anybody's (401 "signin") or can't be checked now (503).
 */
async function signedIn(req: Request, env: Env, ctx: ExecutionContext): Promise<Who | null | Response> {
  const session = sessionOf(req);
  if (session === null) return req.headers.has("authorization") ? refuse("signin", 401) : null;
  const asked = await whoIs(session, env.ROOMS, (p) => ctx.waitUntil(p));
  return asked.ok ? asked.who : refuse(asked.error, asked.error === "signin" ? 401 : 503);
}

/**
 * Someone in a ledger (they hold its key) invites a friend of theirs on changle.ca: signed in, and
 * the two friends there, as the rooms server says. The invitation waits in the friend's account
 * (src/room/account.ts), with the key the inviter sent, the ledger's name, who sent it, and the
 * person in the ledger it is for when that came (and is someone in it).
 */
async function invite(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, key: string, keyHash: string | null): Promise<Response> {
  const session = sessionOf(req);
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who || !session) return refuse("signin", 401);
  const input = await body(req);
  const to = typeof input?.to === "string" && ACCOUNT_RE.test(input.to) ? input.to : null;
  if (!input || !to || to === who.id || (input.member !== undefined && (typeof input.member !== "string" || !MEMBER_RE.test(input.member)))) return refuse("bad", 400);
  const got = await stub.read(keyHash);
  if (!got.ok) return failed(got);
  // (a locked ledger takes nobody new)
  if (got.ledger.locked !== undefined) return refuse("locked", 423);
  // (counted before the rooms server is asked: a phone that keeps asking about strangers stops too)
  if (!(await accountOf(env, who.id).mayInvite(today(), INVITES_PER_DAY))) return refuse("limit", 429);
  const friend = await friendOf(session, to, env.ROOMS);
  if (friend !== "yes") return friend === "no" ? refuse("friends", 403) : refuse(friend, friend === "signin" ? 401 : 503);
  const member = typeof input.member === "string" && got.ledger.members.some((m) => m.id === input.member) ? input.member : undefined;
  const from = { id: who.id, name: who.name, av: who.av, ...(who.ac === undefined ? {} : { ac: who.ac }) };
  const invited = await accountOf(env, to).invited({ ledger, key, name: got.ledger.name, from, ...(member ? { member } : {}), at: Date.now() });
  return json({ invite: invited } satisfies InviteSent, invited === "sent" ? 201 : 200);
}

/** One of the small Durable Objects that count a day's allowances, by name. */
const gateOf = (env: Env, name: string) => env.GATES.get(env.GATES.idFromName(name));

/**
 * 催一下 by mail (Steve, 2026-11-27): the site sends a friendly reminder to someone who still owes the
 * signed-in account's person in a ledger, through the rooms server's Mail door (src/server/mail.ts),
 * from hello@changle.ca, with a reply going to the account's own email. The phone says whom (the
 * person in the ledger) and at which address; everything the mail says is the server's own, from
 * the ledger: who, which ledger, how much is still to come from them (its settlement), how to pay,
 * and its 查看链接 (made here as the phones make it). The address goes to the door and is kept
 * nowhere (only a fingerprint of it, for its day's count). Each person in a ledger is reminded once
 * a day; an account sends REMINDS_PER_DAY, an address gets REMINDS_TO_ONE; a reminder that didn't
 * go out gives back what it took.
 *
 * 提醒所有还没转的人 (Steve, 2026-12-24): several people in one request, an address for each, one mail to
 * each with all they have left to transfer, and what came of every one of them in the answer. Asked
 * this way by whoever started the ledger, it is anyone in it who hasn't paid, whoever the money is
 * for; by anyone else, those who owe them (site/src/split/owing.ts). It is all done here even if the
 * phone goes away meanwhile.
 */
async function remind(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, key: string, keyHash: string | null): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const input = await body(req);
  const several = input?.people !== undefined;
  const people = asToRemind(several ? input?.people : [{ member: input?.member, to: input?.to }]);
  const lang: "zh" | "en" | null = input?.lang === "zh" || input?.lang === "en" ? input.lang : null;
  if (!people || !lang) return refuse("bad", 400);
  const got = await stub.read(keyHash);
  if (!got.ok) return failed(got);
  const l = got.ledger;
  // who the account is in this ledger, as its phones told it (src/room/account.ts, `me`), and whether it started it
  const mine = (await accountOf(env, who.id).list()).find((m) => m.id === ledger);
  const from = l.members.find((m) => m.id === mine?.me);
  if (!mine || !from) return refuse("me", 409);
  const everyone = several && !!mine.owner && (await stub.owned(await sha256(mine.owner)));
  const owing = several ? stillOwing(l, from.id, everyone) : owingMe(l, from.id);
  const reminding = { by: who, ledger: l, from, lang, now: Date.now(), link: lookLink(stub, ledger, key, keyHash) };
  /** with no mails left: when the site has more */
  let again: number | undefined;
  const wait = () => (again === undefined ? {} : { in: Math.max(0, again - Date.now()) });
  const one = async ({ member, to }: ToRemind): Promise<ReminderCame> => {
    const o = owing.find((x) => x.who.id === member);
    if (!o) return "settled";
    const { came, again: then } = await remindOne(env, reminding, o, to);
    again = then ?? again;
    // (so that one that goes by itself waits from here: autoplan.ts)
    if (came === "sent") await thanksRoomOf(env, who.id).reminded(ledger, member, "hand").catch(() => undefined);
    return came;
  };
  if (!several) {
    const came = await one(people[0]);
    return came === "sent" ? json({ sent: true } satisfies Reminded) : json({ error: came, ...wait() } satisfies ApiError, REMINDER_NO[came]);
  }
  // (one after the other, for the mail service's sake; one it didn't take is tried once more at the end)
  const all = async () => {
    const reminded: Record<string, ReminderCame> = {};
    for (const p of people) reminded[p.member] = Object.values(reminded).includes("today") ? "today" : await one(p);
    const missed = people.filter((p) => reminded[p.member] === "mail");
    if (missed.length) await new Promise((soon) => setTimeout(soon, 1000));
    for (const p of missed) reminded[p.member] = await one(p);
    return reminded;
  };
  const work = all();
  ctx.waitUntil(work.catch(() => undefined));
  const reminded = await work;
  return json({ reminded, ...wait() } satisfies RemindedAll);
}

/** A ledger's 查看链接 for the reminders that go from it, made once however many there are. */
function lookLink(stub: DurableObjectStub<LedgerDO>, ledger: string, key: string, keyHash: string | null): () => Promise<string | undefined> {
  let made: Promise<string | undefined> | undefined;
  const make = async () => {
    const view = await viewKeyOf(key);
    return (await stub.view(keyHash, await sha256(view))).ok ? viewLink(SITE, ledger, view) : undefined;
  };
  return () => (made ??= make());
}

/** One reminder, to somebody of a ledger at an address: from the person the account (`by`) is there, by hand or, `after` so many days, by itself. The day's allowances are taken first, and given back when it doesn't go. `again`: with no mails left ("today"), when the site has more. */
async function remindOne(env: Env, r: { by: { id: string; name: string }; ledger: Ledger; from: Member; lang: "zh" | "en"; now: number; link: () => Promise<string | undefined>; after?: number }, o: Owing, to: string): Promise<{ came: ReminderCame; again?: number }> {
  const { by, ledger: l, from, lang, now, after } = r;
  const taken: [name: string, day: string][] = [];
  const giveBack = () => Promise.all(taken.map(([name, day]) => gateOf(env, name).give("remind", day)));
  const gates: [name: string, most: number, day: string, why: "again" | "limit"][] = [
    [`remind:${l.id}:${o.who.id}`, 1, dayHere(now), "again"],
    [`remind:u:${by.id}`, REMINDS_PER_DAY, today(now), "limit"],
    [`remind:to:${await sha256(`split:${to}`)}`, REMINDS_TO_ONE, today(now), "limit"],
  ];
  for (const [name, most, day, why] of gates) {
    if (!(await gateOf(env, name).take("remind", most, day))) {
      await giveBack();
      return { came: why };
    }
    taken.push([name, day]);
  }
  const signed = signedBy(from.name, by.name);
  const { subject, text } = mailOf({ ...reminderOf(l, o, from.id, signed, now, lang), from: signed, ...(after === undefined ? {} : { after }) }, lang);
  const page = await r.link();
  let sent: Mailed;
  try {
    sent = env.MAIL ? await doorOf(env.MAIL).send({ app: "split", to, by: by.id, subject, text, ...(page ? { link: forOne(page, o.who.id) } : {}), lang }) : { status: "failed", why: "no-mail" };
  } catch (e) {
    console.error("split: a reminder didn't reach the mail door", e);
    sent = { status: "failed", why: "down" };
  }
  if (sent.status === "sent") return { came: "sent" };
  await giveBack();
  if (sent.status === "full") return { came: "today", again: sent.again };
  console.error("split: a reminder didn't go out", sent.why);
  return { came: sent.why === "to" ? "to" : "mail" };
}

/** What a reminder that didn't go out is refused with, when it was the only one asked for. */
const REMINDER_NO: Record<Exclude<ReminderCame, "sent">, number> = { settled: 409, again: 429, limit: 429, today: 429, to: 400, mail: 503 };

/** Whom to remind and at which address, as a phone sends them, tidied; null when something in it isn't that, or somebody is in it twice. */
function asToRemind(x: unknown): ToRemind[] | null {
  if (!Array.isArray(x) || !x.length || x.length > MAX_MEMBERS) return null;
  const people: ToRemind[] = [];
  for (const p of x as unknown[]) {
    const { member, to } = (p ?? {}) as Record<string, unknown>;
    if (typeof member !== "string" || !MEMBER_RE.test(member) || typeof to !== "string" || !isEmail(to) || people.some((q) => q.member === member)) return null;
    people.push({ member, to: to.trim().toLowerCase() });
  }
  return people;
}

/**
 * 朋友自己留的邮箱 (Steve, 2026-12-24, 朋友点链接进来选名字的时候自己留邮箱): whoever comes into a ledger can leave their own
 * email for the account that started it, which reminds them and thanks them with it (it goes among that account's
 * people: room/thanks.ts). No sign-in, only the ledger's key: they are a friend with the link. GET says whom it would be
 * left with, as they are called in the ledger, and whose are wanted and left (never an address). Nobody to leave it with:
 * a ledger nobody signed in has started, one its starter took off their list, or thank-yous switched off there. A phone
 * that left one in another ledger of the same account's says so (`before`), and need not ask its owner again; to anybody
 * else it is left only by hand.
 */
async function ownMail(req: Request, env: Env, stub: DurableObjectStub<LedgerDO>, ledger: string, keyHash: string | null): Promise<Response> {
  if (req.method !== "GET" && req.method !== "PUT") return refuse("notfound", 404);
  const input = req.method === "PUT" ? await body(req) : null;
  const member = typeof input?.member === "string" && MEMBER_RE.test(input.member) ? input.member : null;
  const email = typeof input?.email === "string" && (!input.email.trim() || isEmail(input.email)) ? input.email.trim().toLowerCase() : null;
  const was = typeof input?.was === "string" && MEMBER_RE.test(input.was) ? input.was : undefined;
  const before = Array.isArray(input?.before) && input.before.length <= LEFT_BEFORE && input.before.every((l): l is string => typeof l === "string" && ID_RE.test(l)) ? input.before : undefined;
  if (req.method === "PUT" && (!member || email === null || (input?.was !== undefined && (!was || !email)) || (input?.before !== undefined && (!before || !email)))) return refuse("bad", 400);
  const got = await stub.starter(keyHash);
  if (!got.ok) return failed(got);
  const mine = got.by && (await accountOf(env, got.by.id).list()).find((m) => m.id === ledger);
  const from = got.ledger.members.find((m) => m.id === mine?.me);
  const nobody = () => (req.method === "GET" ? json({ from: null, want: [], left: [] } satisfies OwnMail) : refuse("me", 409));
  if (!got.by || !from) return nobody();
  const people = thanksRoomOf(env, got.by.id);
  if (member === null || email === null) {
    const asks = await people.asks(ledger, got.ledger.members.filter((m) => m.id !== from.id).map((m) => m.id));
    return asks.want.length || asks.left.length ? json({ from: signedBy(from.name, got.by.name), ...asks } satisfies OwnMail) : nobody();
  }
  const who = got.ledger.members.find((m) => m.id === member);
  if (!who || who.id === from.id) return refuse("settled", 409);
  if (!(await gateOf(env, `mail:${ledger}`).take("mail", OWN_MAILS_PER_DAY, today()))) return refuse("limit", 429);
  if (before && !(await people.hasLeft(email, before))) return refuse("to", 409);
  await people.left({ ledger, member, name: who.name, email, ...(was ? { was } : {}) });
  return json({ ok: true });
}

/** People and their emails as a phone sends them, tidied; null when something in it isn't that. An empty email takes that person's away. */
function asPeople(x: unknown): Address[] | null {
  if (!Array.isArray(x) || x.length > PEOPLE_AT_ONCE) return null;
  const people: Address[] = [];
  for (const p of x as unknown[]) {
    if (!p || typeof p !== "object") return null;
    const { ledger, member, name, email } = p as Record<string, unknown>;
    if (typeof ledger !== "string" || !ID_RE.test(ledger) || typeof member !== "string" || !MEMBER_RE.test(member)) return null;
    if (typeof name !== "string" || typeof email !== "string" || !tidy(name, NAME_MAX) || (email.trim() && !isEmail(email))) return null;
    people.push({ ledger, member, name: tidy(name, NAME_MAX), email: email.trim().toLowerCase() });
  }
  return people;
}

/** 大家的邮箱: the emails the signed-in account wrote down, and whether it thanks for a payment by itself; and what it writes down now. */
async function myPeople(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const room = thanksRoomOf(env, who.id);
  if (req.method === "GET") return json((await room.people()) satisfies MyPeople);
  if (req.method !== "PUT") return refuse("notfound", 404);
  const input = await body(req);
  const people = input?.people === undefined ? [] : asPeople(input.people);
  if (!input || !people || (input.on !== undefined && typeof input.on !== "boolean")) return refuse("bad", 400);
  return json((await room.keep(people, input.on)) satisfies MyPeople);
}

/** A payment that came to this person in a ledger: who made it (`payer`, called `who`), how much it was, interest and all, and whether nothing is left between them and anyone there. Null for one taken back, taken to another ledger, or not to them. */
function paidTo(l: Ledger, transfer: string, me: string | undefined): { payer: string; who: string; from: string; amount: number; square: boolean } | null {
  const t = l.entries.find((e) => e.id === transfer);
  const mine = l.members.find((m) => m.id === me);
  if (!mine || t?.kind !== "transfer" || t.gone || t.moved || t.to !== mine.id) return null;
  const payer = l.members.find((m) => m.id === t.from);
  if (!payer) return null;
  return { payer: payer.id, who: payer.name, from: mine.name, amount: t.amount + (t.late ?? 0), square: !settlement(l).steps.some((s) => !s.paid && (s.from === payer.id || s.to === payer.id)) };
}

/**
 * 收到钱，发邮件谢谢 (Steve, 2026-12-24): the signed-in account's phone says it got a payment. It has to be
 * one that came to the person the account is in that ledger, from someone the account wrote an email down
 * for. The mail goes two minutes later (ThanksDO), or, asked for from the payment itself (`hand`), now.
 * And how the account's thank-yous in a ledger stand, for the payments' own sheets.
 */
async function thank(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, keyHash: string | null): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const room = thanksRoomOf(env, who.id);
  if (req.method === "GET") return json({ thanks: await room.of(ledger) } satisfies Thanks);
  if (req.method !== "POST") return refuse("notfound", 404);
  const input = await body(req);
  const transfer = typeof input?.transfer === "string" && MEMBER_RE.test(input.transfer) ? input.transfer : null;
  const lang = input?.lang === "zh" || input?.lang === "en" ? input.lang : null;
  if (!input || !transfer || !lang || (input.hand !== undefined && typeof input.hand !== "boolean")) return refuse("bad", 400);
  const got = await stub.read(keyHash);
  if (!got.ok) return failed(got);
  const me = (await accountOf(env, who.id).list()).find((m) => m.id === ledger)?.me;
  if (!me || !got.ledger.members.some((m) => m.id === me)) return refuse("me", 409);
  const paid = paidTo(got.ledger, transfer, me);
  if (!paid) return refuse("settled", 409);
  const asked = await room.ask({ account: who.id, name: who.name, ledger, transfer, payer: paid.payer, who: paid.who, lang, hand: input.hand === true });
  return asked ? json(asked satisfies Thanking) : refuse("to", 400);
}

/**
 * 过几天没转，自动提醒一次 (Steve, 2026-12-24), as the signed-in account has it in a ledger: after how many days (0 switches it
 * off), whom it leaves out, and who was last reminded when. It is the account's own: nobody else in the ledger is told.
 * It reminds whoever the account would remind by hand (`remind`, above), once each, after a mail to the account the day
 * before; when each goes is site/src/split/autoplan.ts's to say, and the sending ThanksDO's.
 */
async function autoRemind(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, keyHash: string | null): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const room = thanksRoomOf(env, who.id);
  if (req.method === "GET") return json((await room.auto(ledger)) satisfies AutoReminds);
  if (req.method !== "PUT") return refuse("notfound", 404);
  const input = await body(req);
  if (input?.days === 0) return json((await room.autoOff(ledger)) satisfies AutoReminds);
  const lang = input?.lang === "zh" || input?.lang === "en" ? input.lang : null;
  const skip = Array.isArray(input?.skip) && input.skip.length <= MAX_MEMBERS && input.skip.every((m): m is string => typeof m === "string" && MEMBER_RE.test(m)) ? [...new Set(input.skip)] : null;
  if (!soundDays(input?.days) || !lang || !skip) return refuse("bad", 400);
  const got = await stub.read(keyHash);
  if (!got.ok) return failed(got);
  if (got.ledger.locked !== undefined) return refuse("locked", 423);
  const mine = (await accountOf(env, who.id).list()).find((m) => m.id === ledger);
  if (!mine || !got.ledger.members.some((m) => m.id === mine.me)) return refuse("me", 409);
  const on = await room.autoOn({ account: who.id, name: who.name, ledger: got.ledger, mine, days: input.days, lang, skip });
  return on ? json(on satisfies AutoReminds) : refuse("full", 409);
}

/** The invitations waiting for the signed-in account; and one it says no to (or has used), which goes. */
async function myInvites(req: Request, env: Env, ctx: ExecutionContext, ledger: string | undefined): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const account = accountOf(env, who.id);
  if (ledger === undefined) return req.method === "GET" ? json({ invites: await account.invites() } satisfies MyInvites) : refuse("notfound", 404);
  if (!ID_RE.test(ledger) || req.method !== "DELETE") return refuse("notfound", 404);
  await account.uninvite(ledger);
  return json({ ok: true });
}

/**
 * One of a ledger's files read as a receipt: the total, its currency, the shop (src/server/read.ts),
 * for the phone to fill in and the person to check. Signed in, with the key. It is the members' and
 * the owner's ("member", 403, for anyone else; "down", 503, when the rooms server can't say), each
 * READS_PER_DAY a day ("limit", 429), and the month has READ_BUDGET ("budget", 429: nothing more is
 * read until the month is over). Without Google's key nothing is read ("off", 403). What Google
 * couldn't do is "failed" (502). The file goes to Google only for this, and nothing is kept.
 * `items` (…/items, 小票逐项分, 2026-11-27): its lines instead, each with what it came to, counted
 * against the same day and month as a reading.
 */
async function readFile(req: Request, env: Env, ctx: ExecutionContext, stub: DurableObjectStub<LedgerDO>, ledger: string, id: string, keyHash: string | null, items = false): Promise<Response> {
  if (req.method !== "POST" || !ID_RE.test(id)) return refuse("notfound", 404);
  const fake = fakeReading(env);
  if (!env.GEMINI_API_KEY && !fake) return refuse("off", 403);
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const file = await stub.file(keyHash, id);
  if (!file.ok) return failed(file);
  // (the ledger's own currency: a "$" on its own is that)
  const there = await stub.read(keyHash);
  if (!there.ok) return failed(there);
  const month = monthOf(Date.now());
  if (!(await budget(env).mayRead(month, budgetOf(env)))) return refuse("budget", 429);
  const may = await mayUseAi(env.MEMBER, who.id);
  if (!may) return may === null ? refuse("down", 503) : refuse("member", 403);
  if (!(await accountOf(env, who.id).mayRead(today(), READS_PER_DAY))) return refuse("limit", 429);
  const object = await env.FILES.get(fileKey(ledger, id));
  if (!object) return refuse("gone", 404);
  const bytes = new Uint8Array(await object.arrayBuffer());
  const currency = there.ledger.currency;
  if (items) {
    const lines = fake ? fakeItems(bytes, currency) : await readItems(env.GEMINI_API_KEY ?? "", bytes, file.file.type, currency, env.GEMINI_READ_MODEL);
    if (lines.cost) await budget(env).spend(month, lines.cost);
    if (!lines.ok) {
      console.error("split: a receipt's lines weren't read", lines.why, lines.detail ?? "");
      return refuse("failed", 502);
    }
    return json({ items: lines.items } satisfies ItemsReply);
  }
  const reading = fake ? fakeRead(bytes, currency) : await readReceipt(env.GEMINI_API_KEY ?? "", bytes, file.file.type, currency, env.GEMINI_READ_MODEL);
  if (reading.cost) await budget(env).spend(month, reading.cost);
  if (!reading.ok) {
    console.error("split: a receipt wasn't read", reading.why, reading.detail ?? "");
    return refuse("failed", 502);
  }
  return json({ read: reading.read } satisfies ReadReply);
}

/** "My ledgers": what a signed-in phone asks of its account. */
async function mine(req: Request, env: Env, ctx: ExecutionContext, id: string | undefined): Promise<Response> {
  const who = await signedIn(req, env, ctx);
  if (who instanceof Response) return who;
  if (!who) return refuse("signin", 401);
  const res = await listed(req, env, accountOf(env, who.id), id, who);
  if (res.ok && id !== undefined && req.method === "PUT") await offPhone(req, env, id);
  return res.ok ? saysWaiting(res, await someLeft(req, res, accountOf(env, who.id)), req) : res;
}

/** After what was asked of a list, is there anything in it? */
async function someLeft(req: Request, res: Response, list: DurableObjectStub<AccountDO>): Promise<boolean> {
  if (req.method === "PUT") return true;
  if (req.method === "GET") return ((await res.clone().json()) as MyLedgers).ledgers.length > 0;
  return (await list.list()).length > 0;
}

/**
 * The same list, for a phone nobody is signed in on (src/server/phone.ts): known by its cookie,
 * which the first ledger it keeps gives it. One without a cookie has nothing to list or let go of.
 */
async function phoneList(req: Request, env: Env, id: string | undefined): Promise<Response> {
  const known = phoneOf(req);
  if (!known) {
    if (id === undefined && req.method === "GET") return json({ ledgers: [] } satisfies MyLedgers);
    if (id !== undefined && req.method === "DELETE") return json({ ok: true });
    if (id === undefined || req.method !== "PUT") return refuse("notfound", 404);
    if (!(await allowed(req, env, "phone", PHONES_PER_DAY))) return refuse("limit", 429);
  }
  const phone = known ?? newPhone();
  const list = await phoneListOf(env, phone);
  const res = await listed(req, env, list, id);
  if (!res.ok) return res;
  await list.touched();
  return saysWaiting(withPhone(res, phone, req), await someLeft(req, res, list), req);
}

/** A list of ledgers, an account's or a phone's own: all of it, one kept, or one let go. */
async function listed(req: Request, env: Env, account: DurableObjectStub<AccountDO>, id: string | undefined, who?: Who): Promise<Response> {
  if (id === undefined) {
    if (req.method !== "GET") return refuse("notfound", 404);
    return json({ ledgers: await account.list() } satisfies MyLedgers);
  }
  if (!ID_RE.test(id)) return refuse("notfound", 404);
  if (req.method === "DELETE") {
    await account.drop(id);
    return json({ ok: true });
  }
  if (req.method !== "PUT") return refuse("notfound", 404);
  // Kept only when the key opens the ledger, and the owner's key, when one comes, is its owner's.
  const key = req.headers.get(KEY_HEADER) ?? "";
  const owner = req.headers.get(OWNER_HEADER);
  if (!KEY_RE.test(key) || (owner !== null && !KEY_RE.test(owner))) return refuse("bad", 400);
  const input = (await body(req)) ?? {};
  const stub = env.LEDGERS.get(env.LEDGERS.idFromName(id));
  const got = await stub.read(await sha256(key));
  if (!got.ok) return failed(got);
  if (owner !== null && !(await stub.owned(await sha256(owner), who && { id: who.id, name: who.name }))) return refuse("owner", 403);
  // (who they are only if they are someone in it: one taken out since is forgotten)
  const me = typeof input.me === "string" && MEMBER_RE.test(input.me) && got.ledger.members.some((m) => m.id === input.me) ? input.me : input.me === undefined ? undefined : null;
  const kept = await account.keep({ id, key, owner, me });
  return kept.ok ? json({ mine: kept.mine } satisfies MineBody) : refuse(kept.error, 409);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // the guard at the door, before a ledger is woken or a key tried
    if (!(await mayPass(env.ASKS, whereFrom(req)))) return tooFast();
    return sealed(await answer(req, env, ctx));
  },
} satisfies ExportedHandler<Env>;

/** Everything under /split/api, past the guard. */
async function answer(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return refuse("notfound", 404);
  const parts = url.pathname.slice(BASE.length).split("/").filter(Boolean);
  if (parts[0] === "me" && parts[1] === "ledgers" && parts.length <= 3) return mine(req, env, ctx, parts[2]);
  if (parts[0] === "phone" && parts[1] === "ledgers" && parts.length <= 3) return phoneList(req, env, parts[2]);
  if (parts[0] === "me" && parts[1] === "files" && parts.length <= 3) return myFiles(req, env, ctx, parts[2]);
  if (parts[0] === "me" && parts[1] === "invites" && parts.length <= 3) return myInvites(req, env, ctx, parts[2]);
  if (parts[0] === "me" && parts[1] === "people" && parts.length === 2) return myPeople(req, env, ctx);
  if (parts[0] === "test" && parts.length === 2) return testOnly(req, env, parts[1]);
  // (a ledger's address has at most four parts; a file read as a receipt, five)
  if (parts[0] !== "ledgers" || parts.length > 5 || (parts.length === 5 && !(parts[2] === "files" && (parts[4] === "read" || parts[4] === "items")))) return refuse("notfound", 404);

  // the live connection: its key comes as a protocol name, because a browser can't give it a header
  if (parts.length === 3 && parts[2] === "live" && req.method === "GET") {
    if (!ID_RE.test(parts[1])) return refuse("notfound", 404);
    if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("expected websocket", { status: 426 });
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== url.host) return new Response("forbidden", { status: 403 });
    const [name, key = ""] = (req.headers.get("sec-websocket-protocol") ?? "").split(",").map((s) => s.trim());
    if (name !== LIVE_PROTOCOL || !KEY_RE.test(key)) return refuse("key", 403);
    const headers = new Headers(req.headers);
    headers.set(HASH_HEADER, await sha256(key));
    return env.LEDGERS.get(env.LEDGERS.idFromName(parts[1])).fetch(new Request(req, { headers }));
  }

  const key = req.headers.get(KEY_HEADER) ?? "";
  const keyHash = KEY_RE.test(key) ? await sha256(key) : null;
  // the owner's key: on the request that makes the ledger, on the owner's two, and with changes that hold one only the owner makes
  const owner = req.headers.get(OWNER_HEADER);
  const ownerHash = owner !== null && KEY_RE.test(owner) ? await sha256(owner) : null;

  if (parts.length === 1 && req.method === "POST") {
    const input = await body(req);
    // (a box nobody sees, on the new ledger's form: a page a phone filled in by itself empties it, and asks once more)
    if (isRobot(req, env.TRAPS, ctx, "ledger", input)) return refuse("again", 400);
    if (!keyHash) return refuse("key", 403);
    // (an owner's key that isn't one makes no ledger: better than a ledger its maker can't lock)
    if (owner !== null && !ownerHash) return refuse("bad", 400);
    // Anyone makes one (Steve, 2026-12-22). Signed in, it goes into the account's list, keys and
    // all, and counts against the account's day. A sign-in that is nobody's, or that can't be
    // checked now, doesn't stand in the way: the ledger is made, and the phone puts it in its
    // account itself, once it can.
    const said = await signedIn(req, env, ctx);
    const who = said instanceof Response ? null : said;
    if (!input || typeof input.id !== "string" || !ID_RE.test(input.id)) return refuse("bad", 400);
    const id = input.id;
    const stub = env.LEDGERS.get(env.LEDGERS.idFromName(id));
    // (keeping it in the list is a convenience: the phone holds the keys, and puts them in its account itself when this didn't)
    const keep = async (owned: boolean) => {
      if (who) await accountOf(env, who.id).keep({ id, key, owner: owned && ownerHash ? owner : undefined }).catch(() => undefined);
    };
    // a phone asking again for the ledger it has already made doesn't use up the day's allowance
    // (and its owner's key is kept only if it is the one the ledger was made with)
    const there = await stub.read(keyHash);
    const mine = who ? { id: who.id, name: who.name } : undefined;
    if (there.ok) {
      await keep(await stub.owned(ownerHash, mine));
      return json({ seq: there.seq, ledger: there.ledger } satisfies Snapshot);
    }
    if (there.error !== "gone") return refuse("exists", 409);
    // (a network that came to one of the site's traps makes none without a sign-in; the ledgers it has go on)
    if (!who && (await isShutOut(req, env.TRAPS, ctx))) return refuse("limit", 429);
    if (!(await allowed(req, env, "make", MAKES_PER_DAY))) return refuse("limit", 429);
    if (who && !(await accountOf(env, who.id).take(today(), STARTS_PER_DAY))) return refuse("limit", 429);
    const made = await stub.create({ id, name: input.name, currency: input.currency, members: input.members, keyHash, ownerHash, now: Date.now() });
    if (!made.ok) return failed(made);
    if (mine) await stub.owned(ownerHash, mine);
    await keep(true);
    return json({ seq: made.seq, ledger: made.ledger } satisfies Snapshot, 201);
  }

  if (!ID_RE.test(parts[1] ?? "")) return refuse("notfound", 404);
  const stub = env.LEDGERS.get(env.LEDGERS.idFromName(parts[1]));
  if (parts.length === 5) return readFile(req, env, ctx, stub, parts[1], parts[3], keyHash, parts[4] === "items");
  if (parts[2] === "files") return files(req, env, ctx, stub, parts[1], parts[3], keyHash);
  if (parts.length > 3) return refuse("notfound", 404);

  // The owner deletes it. It also leaves the owner's list: the account's, or the phone's own.
  if (parts.length === 2 && req.method === "DELETE") {
    const got = await stub.wipe(ownerHash);
    if (!got.ok) return failed(got);
    const who = await signedIn(req, env, ctx);
    if (who && !(who instanceof Response)) await accountOf(env, who.id).drop(parts[1]);
    await offPhone(req, env, parts[1]);
    return json({ ok: true });
  }
  if (parts.length === 2 && req.method === "GET") {
    const since = url.searchParams.get("since");
    if (since === null) {
      // (what a 查看链接's key does, and the photos on its expenses: files(), above)
      const got = await stub.look(keyHash);
      return got.ok ? json({ seq: got.seq, ledger: got.ledger } satisfies Snapshot) : failed(got);
    }
    const got = await stub.since(keyHash, /^\d{1,15}$/.test(since) ? Number(since) : -1);
    return got.ok ? json({ seq: got.seq, changes: got.changes } satisfies Since) : failed(got);
  }
  if (parts.length === 3 && parts[2] === "changes" && req.method === "POST") {
    const input = await body(req);
    if (!input) return refuse("bad", 400);
    const got = await stub.push(keyHash, input.changes, ownerHash);
    return got.ok ? json({ seq: got.seq, ledger: got.ledger, took: got.took } satisfies Pushed) : failed(got);
  }
  if (parts.length === 3 && parts[2] === "key" && req.method === "POST") {
    const next = req.headers.get(NEXT_HEADER) ?? "";
    if (!KEY_RE.test(next)) return refuse("bad", 400);
    const got = await stub.rekey(ownerHash, await sha256(next));
    return got.ok ? json({ seq: got.seq, ledger: got.ledger } satisfies Snapshot) : failed(got);
  }
  if (parts.length === 3 && parts[2] === "invites" && req.method === "POST") return invite(req, env, ctx, stub, parts[1], key, keyHash);
  if (parts.length === 3 && parts[2] === "remind" && req.method === "POST") return remind(req, env, ctx, stub, parts[1], key, keyHash);
  if (parts.length === 3 && parts[2] === "thank") return thank(req, env, ctx, stub, parts[1], keyHash);
  if (parts.length === 3 && parts[2] === "mail") return ownMail(req, env, stub, parts[1], keyHash);
  if (parts.length === 3 && parts[2] === "auto") return autoRemind(req, env, ctx, stub, parts[1], keyHash);
  if (parts.length === 3 && parts[2] === "view" && req.method === "PUT") {
    const view = req.headers.get(VIEW_HEADER) ?? "";
    if (!KEY_RE.test(view)) return refuse("bad", 400);
    const got = await stub.view(keyHash, await sha256(view));
    return got.ok ? json({ ok: true }) : failed(got);
  }
  if (parts.length === 3 && parts[2] === "lock" && req.method === "POST") {
    const input = await body(req);
    if (!input) return refuse("bad", 400);
    const got = await stub.lock(ownerHash, input.locked);
    return got.ok ? json({ seq: got.seq, ledger: got.ledger } satisfies Snapshot) : failed(got);
  }
  return refuse("notfound", 404);
}

/** The room's store, in the Durable Object's own SQLite. Nothing is written for a ledger nobody made. */
function sqlStore(sql: SqlStorage): Store {
  // every change this ledger was sent, and whether it counted
  const HEARD = "CREATE TABLE IF NOT EXISTS heard (id TEXT PRIMARY KEY, counted INTEGER NOT NULL) WITHOUT ROWID";
  // its receipt photos and files: what is in the bucket for it, and whose account sent each
  const FILES = "CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, size INTEGER NOT NULL, type TEXT NOT NULL, by TEXT NOT NULL, at INTEGER NOT NULL)";
  // its files the nightly check found no expense uses, and since when
  const UNUSED = "CREATE TABLE IF NOT EXISTS unused (id TEXT PRIMARY KEY, since INTEGER NOT NULL) WITHOUT ROWID";
  let made = sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
  // A ledger made on the server's first day has a table named `sent` with ids only. It gets the
  // new table here and the old one is left as it is, not read. (A ledger made before files gets
  // their table here too.)
  if (made) {
    sql.exec(HEARD);
    sql.exec(FILES);
    sql.exec(UNUSED);
  }
  const ready = () => {
    if (made) return;
    sql.exec("CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL, ledger TEXT NOT NULL)");
    sql.exec(HEARD);
    sql.exec(FILES);
    sql.exec(UNUSED);
    sql.exec("CREATE TABLE IF NOT EXISTS log (seq INTEGER PRIMARY KEY, at INTEGER NOT NULL, json TEXT NOT NULL)");
    made = true;
  };
  return {
    load() {
      if (!made) return null;
      const row = sql.exec("SELECT json, ledger FROM meta WHERE id = 1").toArray()[0];
      return row ? { meta: JSON.parse(row.json as string) as Meta, ledger: JSON.parse(row.ledger as string) as Ledger } : null;
    },
    save(meta, ledger) {
      ready();
      sql.exec("INSERT INTO meta (id, json, ledger) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json, ledger = excluded.ledger", JSON.stringify(meta), JSON.stringify(ledger));
    },
    seen(id) {
      if (!made) return undefined;
      const row = sql.exec("SELECT counted FROM heard WHERE id = ?", id).toArray()[0];
      return row ? row.counted === 1 : undefined;
    },
    keep(id, logged) {
      ready();
      sql.exec("INSERT OR IGNORE INTO heard (id, counted) VALUES (?, ?)", id, logged ? 1 : 0);
      if (logged) sql.exec("INSERT INTO log (seq, at, json) VALUES (?, ?, ?)", logged.seq, logged.at, JSON.stringify(logged.sent));
    },
    // (a line that is no change is kept as {"lock": true or false}, where a change's line is the change as it was sent)
    note(logged) {
      ready();
      sql.exec("INSERT INTO log (seq, at, json) VALUES (?, ?, ?)", logged.seq, logged.at, JSON.stringify({ lock: logged.lock }));
    },
    since(seq, limit) {
      if (!made) return [];
      const rows = sql.exec("SELECT seq, at, json FROM log WHERE seq > ? ORDER BY seq LIMIT ?", seq, limit).toArray();
      return rows.map((r): Logged => {
        const line = JSON.parse(r.json as string) as { lock?: unknown };
        return typeof line.lock === "boolean" ? { seq: r.seq as number, at: r.at as number, lock: line.lock } : { seq: r.seq as number, at: r.at as number, sent: line as Extract<Logged, { sent: unknown }>["sent"] };
      });
    },
    // Every table goes (the ledger, the ids it was sent, its record, the first day's `sent`), and
    // one is made with only the time it went.
    wipe(now) {
      const tables = sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").toArray();
      for (const t of tables) sql.exec(`DROP TABLE IF EXISTS "${String(t.name).replaceAll('"', "")}"`);
      sql.exec("CREATE TABLE buried (at INTEGER NOT NULL)");
      sql.exec("INSERT INTO buried (at) VALUES (?)", now);
      made = false;
    },
    buried() {
      if (made) return null;
      const there = sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'buried'").toArray().length > 0;
      const row = there ? sql.exec("SELECT at FROM buried LIMIT 1").toArray()[0] : undefined;
      return row ? (row.at as number) : null;
    },
    files() {
      if (!made) return [];
      return sql.exec("SELECT id, size, type, by, at FROM files ORDER BY at, rowid").toArray().map(asStoredFile);
    },
    file(id) {
      if (!made) return null;
      const row = sql.exec("SELECT id, size, type, by, at FROM files WHERE id = ?", id).toArray()[0];
      return row ? asStoredFile(row) : null;
    },
    putFile(f) {
      ready();
      sql.exec("INSERT OR IGNORE INTO files (id, size, type, by, at) VALUES (?, ?, ?, ?, ?)", f.id, f.size, f.type, f.by, f.at);
    },
    dropFile(id) {
      if (!made) return;
      sql.exec("DELETE FROM files WHERE id = ?", id);
      sql.exec("DELETE FROM unused WHERE id = ?", id);
    },
    fileCount: () => (made ? Number(sql.exec("SELECT count(*) AS n FROM files").one().n) : 0),
    unused: () => new Map(made ? sql.exec("SELECT id, since FROM unused").toArray().map((r) => [String(r.id), Number(r.since)] as const) : []),
    markUnused(id, since) {
      if (made) sql.exec("INSERT INTO unused (id, since) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET since = excluded.since", id, since);
    },
    clearUnused(id) {
      if (made) sql.exec("DELETE FROM unused WHERE id = ?", id);
    },
  };
}

const asStoredFile = (r: Record<string, SqlStorageValue>): StoredFile => ({ id: String(r.id), size: Number(r.size), type: String(r.type), by: String(r.by), at: Number(r.at) });

/** One ledger. */
export class LedgerDO extends DurableObject<Env> {
  private room: LedgerRoom;
  private readonly pace = new Pace(20, 1);

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = new LedgerRoom(sqlStore(ctx.storage.sql));
  }

  /** Every phone that is listening gets the ledger as it now stands. */
  private tell(): void {
    const snap = this.room.snapshot();
    if (!snap) return;
    const text = JSON.stringify({ t: "ledger", ...snap } satisfies Push);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text);
      } catch {
        // a phone that just left
      }
    }
  }

  async create(input: Parameters<LedgerRoom["create"]>[0]): Promise<ReturnType<LedgerRoom["create"]>> {
    return this.room.create(input);
  }

  async read(keyHash: string | null): Promise<ReturnType<LedgerRoom["read"]>> {
    return this.room.read(keyHash);
  }

  async look(keyHash: string | null): Promise<ReturnType<LedgerRoom["look"]>> {
    return this.room.look(keyHash);
  }

  /** Its 查看链接 is made (or made again: the same one). */
  async view(keyHash: string | null, viewHash: string): Promise<ReturnType<LedgerRoom["view"]>> {
    return this.room.view(keyHash, viewHash);
  }

  async push(keyHash: string | null, changes: unknown, ownerHash: string | null): Promise<ReturnType<LedgerRoom["push"]>> {
    const got = this.room.push(keyHash, changes, Date.now(), ownerHash);
    if (got.ok && got.took.includes("new")) this.tell();
    return got;
  }

  async since(keyHash: string | null, seq: number): Promise<ReturnType<LedgerRoom["since"]>> {
    return this.room.since(keyHash, seq);
  }

  /** The owner changes the key. Every phone that was listening was let in by the old one: they are let go, and come back with the new one or not at all. */
  async rekey(ownerHash: string | null, nextHash: string): Promise<ReturnType<LedgerRoom["rekey"]>> {
    const got = this.room.rekey(ownerHash, nextHash);
    if (got.ok && got.changed) {
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.close(KEY_CHANGED, "key");
        } catch {
          // a phone that just left
        }
      }
    }
    return got;
  }

  /** Is this the owner's key? (`account`: signed in with it, so it is theirs: room/ledger.ts, startedBy.) */
  async owned(ownerHash: string | null, account?: { id: string; name: string }): Promise<boolean> {
    return account ? this.room.startedBy(ownerHash, account) : this.room.owns(ownerHash);
  }

  /** Which account started it, and who is in it, for whoever holds its key. */
  async starter(keyHash: string | null): Promise<ReturnType<LedgerRoom["starter"]>> {
    return this.room.starter(keyHash);
  }

  /** That account is deleted. */
  async leftBy(account: string): Promise<void> {
    this.room.leftBy(account);
  }

  /**
   * The owner deletes the ledger. Every phone that was listening is let go, and finds it gone when
   * it comes back. Its files go from the bucket, and each sender's account has their room back.
   */
  async wipe(ownerHash: string | null): Promise<Fail | { ok: true }> {
    // (the emails friends left in it go first: should that fail, the ledger is still there to be deleted again)
    const mine = this.room.ownersOwn(ownerHash);
    if (mine) await thanksRoomOf(this.env, mine.account).ledgerGone(mine.id);
    const got = this.room.wipe(ownerHash, Date.now());
    if (!got.ok) return got;
    this.letGo();
    // (anything of its own the bucket still has goes in a little while, by a night that comes early)
    this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS sweep (id TEXT NOT NULL)");
    this.ctx.storage.sql.exec("DELETE FROM sweep");
    this.ctx.storage.sql.exec("INSERT INTO sweep (id) VALUES (?)", got.id);
    await this.ctx.storage.setAlarm(Date.now() + 2 * SETTLING_MS);
    // (the ledger is gone whatever happens here; a file left behind is found by the nightly check)
    try {
      const keys = got.files.map((f) => fileKey(got.id, f.id));
      for (let i = 0; i < keys.length; i += 1000) await this.env.FILES.delete(keys.slice(i, i + 1000));
      const by = new Map<string, string[]>();
      for (const f of got.files) by.set(f.by, [...(by.get(f.by) ?? []), f.id]);
      for (const [account, ids] of by) await accountOf(this.env, account).release(got.id, ids);
    } catch (e) {
      console.error("split: a deleted ledger's files weren't all let go", e);
    }
    return { ok: true };
  }

  async mayStore(keyHash: string | null, id: string): Promise<ReturnType<LedgerRoom["mayStore"]>> {
    return this.room.mayStore(keyHash, id);
  }

  async stored(file: StoredFile): Promise<ReturnType<LedgerRoom["stored"]>> {
    const got = this.room.stored(file);
    // (a ledger with files has its nightly check)
    const id = this.room.snapshot()?.ledger.id;
    if (got.ok && id && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(nextNight(id, Date.now()));
    return got;
  }

  /** The nightly check (its alarm). */
  async alarm(): Promise<void> {
    await this.nightlyAt(Date.now());
  }

  /**
   * The nightly check, as of `now`: files no expense has used for 30 days go, from the list, the
   * bucket and their senders' room; so does anything in the bucket the list doesn't have. A
   * deleted ledger's leftovers in the bucket go too, and then it has no night again.
   */
  async nightlyAt(now: number): Promise<{ gone: number; swept: number; left: number }> {
    const id = this.room.snapshot()?.ledger.id;
    if (!id) {
      const sweeping = this.ctx.storage.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sweep'").toArray().length > 0;
      const left = sweeping ? this.ctx.storage.sql.exec("SELECT id FROM sweep LIMIT 1").toArray()[0] : undefined;
      return { gone: 0, swept: left ? await sweep(this.env, String(left.id), () => false, now) : 0, left: 0 };
    }
    const { gone, left } = this.room.nightly(now);
    await this.letGoOf(id, gone);
    let swept = 0;
    try {
      swept = await sweep(this.env, id, (file) => this.room.keeps(file), now);
    } catch (e) {
      console.error("split: a ledger's bucket wasn't swept", e);
    }
    if (left > 0) await this.ctx.storage.setAlarm(nextNight(id, now));
    return { gone: gone.length, swept, left };
  }

  /** Files off the list go from the bucket, and their senders have the room back. (One left behind is the next night's.) */
  private async letGoOf(id: string, files: StoredFile[]): Promise<void> {
    if (!files.length) return;
    try {
      const keys = files.map((f) => fileKey(id, f.id));
      for (let i = 0; i < keys.length; i += 1000) await this.env.FILES.delete(keys.slice(i, i + 1000));
      const by = new Map<string, string[]>();
      for (const f of files) by.set(f.by, [...(by.get(f.by) ?? []), f.id]);
      for (const [account, ids] of by) await accountOf(this.env, account).release(id, ids);
    } catch (e) {
      console.error("split: files off a ledger's list weren't all let go", e);
    }
  }

  /** One account's files here, for its storage page; null when the ledger is gone. */
  async usage(account: string, now: number): Promise<Usage | null> {
    return this.room.usage(account, now);
  }

  /** An account clears its files here that no expense uses: off the list and out of the bucket; returned, for the account's room. */
  async dropUnused(account: string, now: number): Promise<StoredFile[]> {
    const id = this.room.snapshot()?.ledger.id;
    const gone = this.room.dropUnused(account, now);
    if (id && gone.length) {
      try {
        await this.env.FILES.delete(gone.map((f) => fileKey(id, f.id)));
      } catch (e) {
        console.error("split: cleared files weren't let go (the nightly check sweeps them)", e);
      }
    }
    return gone;
  }

  /** An account is deleted: every file it sent here goes, off the list and out of the bucket. How many. */
  async dropBy(account: string): Promise<number> {
    const id = this.room.snapshot()?.ledger.id;
    const gone = this.room.dropBy(account);
    if (id && gone.length) {
      const keys = gone.map((f) => fileKey(id, f.id));
      for (let i = 0; i < keys.length; i += 1000) await this.env.FILES.delete(keys.slice(i, i + 1000));
    }
    return gone.length;
  }

  /** One account's files as the list has them (the account's nightly check); null when the ledger is gone. */
  async filesBy(account: string): Promise<StoredFile[] | null> {
    return this.room.filesBy(account);
  }

  async file(keyHash: string | null, id: string): Promise<ReturnType<LedgerRoom["file"]>> {
    return this.room.file(keyHash, id);
  }

  async showFile(keyHash: string | null, id: string): Promise<ReturnType<LedgerRoom["showFile"]>> {
    return this.room.showFile(keyHash, id);
  }

  async listFiles(keyHash: string | null): Promise<ReturnType<LedgerRoom["listFiles"]>> {
    return this.room.listFiles(keyHash);
  }

  async unstore(keyHash: string | null, id: string): Promise<ReturnType<LedgerRoom["unstore"]>> {
    return this.room.unstore(keyHash, id);
  }

  /** Every phone listening to a ledger that is gone is let go. */
  private letGo() {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(DELETED, "gone");
      } catch {
        // a phone that just left
      }
    }
  }

  /** The owner locks the ledger, or opens it again: every phone that is listening sees it. */
  async lock(ownerHash: string | null, locked: unknown): Promise<ReturnType<LedgerRoom["lock"]>> {
    const got = this.room.lock(ownerHash, locked, Date.now());
    if (got.ok && got.changed) this.tell();
    return got;
  }

  /** The live connection: a phone listens here and is sent the ledger now, and again whenever it changes. */
  async fetch(req: Request): Promise<Response> {
    const snap = this.room.snapshot();
    if (!snap) return refuse("gone", 404);
    if (!this.room.opens(req.headers.get(HASH_HEADER))) return refuse("key", 403);
    const [client, server] = Object.values(new WebSocketPair());
    // a phone's keep-alive is answered without waking the ledger
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ t: "ledger", ...snap } satisfies Push));
    return new Response(null, { status: 101, webSocket: client, headers: { "sec-websocket-protocol": LIVE_PROTOCOL } });
  }

  async webSocketMessage(ws: WebSocket): Promise<void> {
    // phones only listen here (changes go by POST); "ping" is answered before it gets this far: a line
    // that talks all the same is closed
    if (this.pace.next(ws) === "cut") cutOff(ws);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // already closed
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011);
    } catch {
      // already closed
    }
  }
}

/** One network's daily allowance of new ledgers, and of new phones. Forgets everything two days after its last use. */
export class GateDO extends DurableObject<Env> {
  async take(kind: string, limit: number, day: string): Promise<boolean> {
    const key = `${kind}:${day}`;
    const used = (await this.ctx.storage.get<number>(key)) ?? 0;
    if (used >= limit) return false;
    await this.ctx.storage.put(key, used + 1);
    await this.ctx.storage.setAlarm(Date.now() + 2 * 86_400_000);
    return true;
  }

  /** One taken today given back: what it was taken for didn't happen (a reminder that didn't go out). */
  async give(kind: string, day: string): Promise<void> {
    const key = `${kind}:${day}`;
    const used = (await this.ctx.storage.get<number>(key)) ?? 0;
    if (used > 0) await this.ctx.storage.put(key, used - 1);
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }

  // The month's spending on reading receipts, in millionths of a dollar, on an instance of its own
  // ("read-budget", which takes nothing else, so its alarm is never set).

  /** Is any of this month's budget left? */
  async mayRead(month: string, cap: number): Promise<boolean> {
    return ((await this.ctx.storage.get<number>(`read:${month}`)) ?? 0) < cap;
  }

  /** A reading's cost, counted against its month; months before it are forgotten. What the month has spent now. */
  async spend(month: string, cost: number): Promise<number> {
    const key = `read:${month}`;
    const spent = ((await this.ctx.storage.get<number>(key)) ?? 0) + cost;
    const old = [...(await this.ctx.storage.list({ prefix: "read:" })).keys()].filter((k) => k !== key);
    if (old.length) await this.ctx.storage.delete(old);
    await this.ctx.storage.put(key, spent);
    return spent;
  }
}

/** An account's list, in the Durable Object's own SQLite. */
function accountStore(sql: SqlStorage): AccountStore {
  sql.exec("CREATE TABLE IF NOT EXISTS mine (id TEXT PRIMARY KEY, json TEXT NOT NULL, at INTEGER NOT NULL)");
  sql.exec("CREATE TABLE IF NOT EXISTS started (day TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID");
  sql.exec("CREATE TABLE IF NOT EXISTS files (ledger TEXT NOT NULL, id TEXT NOT NULL, size INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (ledger, id))");
  sql.exec("CREATE TABLE IF NOT EXISTS sent (day TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID");
  // which account this is (told with its first file); and whether it is deleted, and its files are still going
  sql.exec("CREATE TABLE IF NOT EXISTS self (id INTEGER PRIMARY KEY CHECK (id = 1), account TEXT NOT NULL, forgetting INTEGER NOT NULL DEFAULT 0)");
  // invitations from friends waiting for this account; and how many it sent today
  sql.exec("CREATE TABLE IF NOT EXISTS invites (ledger TEXT PRIMARY KEY, json TEXT NOT NULL, at INTEGER NOT NULL)");
  sql.exec("CREATE TABLE IF NOT EXISTS invited (day TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID");
  // receipts read for it today
  sql.exec("CREATE TABLE IF NOT EXISTS readings (day TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID");
  const asFile = (r: Record<string, SqlStorageValue>): AccountFile => ({ ledger: String(r.ledger), id: String(r.id), size: Number(r.size), at: Number(r.at) });
  const read = (json: unknown) => JSON.parse(json as string) as Mine;
  return {
    // (the newest first; among those sent the same moment, the last put: a replaced one is put again, so it gets a new rowid)
    invites: () =>
      sql
        .exec("SELECT json FROM invites ORDER BY at DESC, rowid DESC")
        .toArray()
        .map((r) => JSON.parse(r.json as string) as Invite),
    putInvite(invite) {
      sql.exec("INSERT OR REPLACE INTO invites (ledger, json, at) VALUES (?, ?, ?)", invite.ledger, JSON.stringify(invite), invite.at);
    },
    dropInvite(ledger) {
      sql.exec("DELETE FROM invites WHERE ledger = ?", ledger);
    },
    readings: (day) => Number(sql.exec("SELECT n FROM readings WHERE day = ?", day).toArray()[0]?.n ?? 0),
    reading(day) {
      sql.exec("DELETE FROM readings WHERE day <> ?", day);
      sql.exec("INSERT INTO readings (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1", day);
    },
    inviting: (day) => Number(sql.exec("SELECT n FROM invited WHERE day = ?", day).toArray()[0]?.n ?? 0),
    invite(day) {
      sql.exec("DELETE FROM invited WHERE day <> ?", day);
      sql.exec("INSERT INTO invited (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1", day);
    },
    // (the last first kept first; among those kept the same moment, the last put)
    list: () => sql.exec("SELECT json FROM mine ORDER BY at DESC, rowid DESC").toArray().map((r) => read(r.json)),
    get: (id) => {
      const row = sql.exec("SELECT json FROM mine WHERE id = ?", id).toArray()[0];
      return row ? read(row.json) : null;
    },
    put(m) {
      sql.exec("INSERT INTO mine (id, json, at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json", m.id, JSON.stringify(m), m.at);
    },
    drop(id) {
      sql.exec("DELETE FROM mine WHERE id = ?", id);
    },
    count: () => Number(sql.exec("SELECT count(*) AS n FROM mine").one().n),
    used: (day) => Number(sql.exec("SELECT n FROM started WHERE day = ?", day).toArray()[0]?.n ?? 0),
    use(day) {
      sql.exec("DELETE FROM started WHERE day <> ?", day);
      sql.exec("INSERT INTO started (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1", day);
    },
    fileOf(ledger, id) {
      const row = sql.exec("SELECT ledger, id, size, at FROM files WHERE ledger = ? AND id = ?", ledger, id).toArray()[0];
      return row ? asFile(row) : null;
    },
    addFile(f) {
      sql.exec("INSERT OR IGNORE INTO files (ledger, id, size, at) VALUES (?, ?, ?, ?)", f.ledger, f.id, f.size, f.at);
    },
    dropFile(ledger, id) {
      sql.exec("DELETE FROM files WHERE ledger = ? AND id = ?", ledger, id);
    },
    files: () => sql.exec("SELECT ledger, id, size, at FROM files ORDER BY at, rowid").toArray().map(asFile),
    uploads: (day) => Number(sql.exec("SELECT n FROM sent WHERE day = ?", day).toArray()[0]?.n ?? 0),
    upload(day) {
      sql.exec("DELETE FROM sent WHERE day <> ?", day);
      sql.exec("INSERT INTO sent (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1", day);
    },
    self: () => {
      const row = sql.exec("SELECT account FROM self WHERE id = 1").toArray()[0];
      return row ? String(row.account) : null;
    },
    setSelf(account) {
      sql.exec("INSERT INTO self (id, account) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET account = excluded.account", account);
    },
    // (the tables stay, empty)
    wipe() {
      for (const t of ["mine", "started", "files", "sent", "self", "invites", "invited", "readings"]) sql.exec(`DELETE FROM ${t}`);
    },
  };
}

/** One changle.ca account's ledgers ("my ledgers"), with their keys; and how many it started today. Or the ledgers of a phone nobody is signed in on (src/server/phone.ts). */
export class AccountDO extends DurableObject<Env> {
  private room: AccountRoom;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = new AccountRoom(accountStore(ctx.storage.sql));
  }

  async list(): Promise<Mine[]> {
    return this.room.list();
  }

  async keep(input: { id: string; key: string; owner?: string | null; me?: string | null }): Promise<Kept> {
    return this.room.keep({ ...input, now: Date.now() });
  }

  async drop(id: string): Promise<void> {
    this.room.drop(id);
  }

  async take(day: string, limit: number): Promise<boolean> {
    return this.room.take(day, limit);
  }

  async used(): Promise<number> {
    return this.room.used();
  }

  async reserve(input: { ledger: string; id: string; size: number; day: string; quota: number; account: string }): Promise<Reserved> {
    const got = this.room.reserve({ ...input, now: Date.now() });
    // (an account with files has its nightly check)
    if (got.ok && got.fresh && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(nextNight(`u:${input.account}`, Date.now()));
    return got;
  }

  async ledgersWithFiles(): Promise<string[]> {
    return this.room.ledgersWithFiles();
  }

  async settle(ledger: string, kept: { id: string; size: number; at: number }[]): Promise<number> {
    return this.room.settle(ledger, kept);
  }

  /**
   * This is a phone's own list, and it was used: it is kept PHONE_DAYS from now. (It says so of
   * itself, so that nothing but a phone's list is ever let go for not being used. A phone sends no
   * files, so its alarm has nothing else to do.)
   */
  async touched(): Promise<void> {
    await this.ctx.storage.put("phone", true);
    await this.ctx.storage.setAlarm(Date.now() + PHONE_DAYS * 86_400_000);
  }

  /** Its alarm: a phone's own list hasn't been used for PHONE_DAYS, and goes; or it is an account's, and this is its nightly check. */
  async alarm(): Promise<void> {
    if (!(await this.unused())) await this.night();
  }

  /** A phone's own list goes, and what says it was one. False for an account's, which stays as it is. */
  async unused(): Promise<boolean> {
    if (!(await this.ctx.storage.get<boolean>("phone"))) return false;
    this.room.wipe();
    await this.ctx.storage.delete("phone");
    return true;
  }

  /** The nightly check: an account deleted, its files still going; otherwise what it is charged made what the ledgers keep. */
  private async night(): Promise<void> {
    const me = this.room.self();
    if (me && this.forgetting()) await this.forget(me);
    else await this.check();
  }

  /** What this account is charged for, made what each ledger its files are in really keeps of them. The bytes used now. */
  async check(): Promise<number> {
    const me = this.room.self();
    if (!me) return this.room.used();
    for (const ledger of this.room.ledgersWithFiles()) {
      try {
        this.room.settle(ledger, (await this.env.LEDGERS.get(this.env.LEDGERS.idFromName(ledger)).filesBy(me)) ?? []);
      } catch (e) {
        console.error("split: an account's files in a ledger weren't checked", e);
      }
    }
    if (this.room.ledgersWithFiles().length) await this.ctx.storage.setAlarm(nextNight(`u:${me}`, Date.now()));
    return this.room.used();
  }

  private forgetting(): boolean {
    return this.ctx.storage.sql.exec("SELECT forgetting FROM self WHERE id = 1").toArray()[0]?.forgetting === 1;
  }

  /**
   * The account is deleted: every file it sent goes from each ledger and the bucket, and then all
   * that is kept for it here, its people's emails too (ThanksDO). A ledger that can't be reached now is
   * tried again in an hour (and until then the account is remembered as being forgotten).
   */
  async forget(account: string): Promise<{ files: number; left: number }> {
    this.ctx.storage.sql.exec("INSERT INTO self (id, account, forgetting) VALUES (1, ?, 1) ON CONFLICT (id) DO UPDATE SET account = excluded.account, forgetting = 1", account);
    let files = 0;
    let left = 0;
    for (const ledger of this.room.ledgersWithFiles()) {
      try {
        files += await this.env.LEDGERS.get(this.env.LEDGERS.idFromName(ledger)).dropBy(account);
        this.room.settle(ledger, []);
      } catch (e) {
        left += 1;
        console.error("split: a deleted account's files in a ledger didn't go yet", e);
      }
    }
    try {
      // (the ledgers it started stay, and are nobody's: nobody leaves an email for it there any more)
      for (const m of this.room.list()) if (m.owner) await this.env.LEDGERS.get(this.env.LEDGERS.idFromName(m.id)).leftBy(account);
      await thanksRoomOf(this.env, account).wipe();
    } catch (e) {
      left += 1;
      console.error("split: a deleted account's people didn't go yet", e);
    }
    if (left) {
      await this.ctx.storage.setAlarm(Date.now() + 60 * 60 * 1000);
      return { files, left };
    }
    this.room.wipe();
    await this.ctx.storage.deleteAlarm();
    return { files, left };
  }

  async release(ledger: string, ids: string[]): Promise<number> {
    return this.room.release(ledger, ids);
  }

  async storage(quota: number): Promise<Storage> {
    return this.room.storage(quota);
  }

  /** A friend invites this account to a ledger (src/room/account.ts, `invited`). */
  async invited(invite: Invite): Promise<Invited> {
    return this.room.invited(invite, Date.now());
  }

  async invites(): Promise<Invite[]> {
    return this.room.invites(Date.now());
  }

  async uninvite(ledger: string): Promise<void> {
    this.room.uninvite(ledger);
  }

  async mayInvite(day: string, limit: number): Promise<boolean> {
    return this.room.mayInvite(day, limit);
  }

  async mayRead(day: string, limit: number): Promise<boolean> {
    return this.room.mayRead(day, limit);
  }
}

/** An account's people and its thank-yous, in the Durable Object's own SQLite. */
function thanksStore(sql: SqlStorage): ThanksStore {
  sql.exec("CREATE TABLE IF NOT EXISTS people (ledger TEXT NOT NULL, member TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (ledger, member))");
  // (whether they left it themselves: an account from before that could be, 2026-12-24, gets the column here)
  if (!sql.exec("SELECT name FROM pragma_table_info('people')").toArray().some((c) => c.name === "self")) sql.exec("ALTER TABLE people ADD COLUMN self INTEGER NOT NULL DEFAULT 0");
  sql.exec("CREATE TABLE IF NOT EXISTS thanks (ledger TEXT NOT NULL, transfer TEXT NOT NULL, due INTEGER NOT NULL, json TEXT NOT NULL, PRIMARY KEY (ledger, transfer))");
  // 过几天没转，自动提醒一次: the ledgers it is on in, and when each is to be looked at next; and when each person of a ledger was last reminded
  sql.exec("CREATE TABLE IF NOT EXISTS autos (ledger TEXT PRIMARY KEY, look INTEGER NOT NULL, json TEXT NOT NULL)");
  sql.exec("CREATE TABLE IF NOT EXISTS marks (ledger TEXT NOT NULL, member TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (ledger, member))");
  // whose they are, and what they are called on changle.ca (told with each thank-you); and whether they are switched off
  sql.exec("CREATE TABLE IF NOT EXISTS self (id INTEGER PRIMARY KEY CHECK (id = 1), account TEXT, name TEXT, off INTEGER NOT NULL DEFAULT 0)");
  const asPerson = (r: Record<string, SqlStorageValue>): Address => ({ ledger: String(r.ledger), member: String(r.member), name: String(r.name), email: String(r.email), ...(r.self === 1 ? { self: true } : {}) });
  const asThank = (r: Record<string, SqlStorageValue>) => JSON.parse(String(r.json)) as Thank;
  return {
    people: () => sql.exec("SELECT ledger, member, name, email, self FROM people ORDER BY at DESC, rowid DESC").toArray().map(asPerson),
    putPerson(p, at) {
      sql.exec("INSERT INTO people (ledger, member, name, email, at, self) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (ledger, member) DO UPDATE SET name = excluded.name, email = excluded.email, at = excluded.at, self = excluded.self", p.ledger, p.member, p.name, p.email, at, p.self ? 1 : 0);
    },
    dropPerson(ledger, member) {
      sql.exec("DELETE FROM people WHERE ledger = ? AND member = ?", ledger, member);
    },
    on: () => sql.exec("SELECT off FROM self WHERE id = 1").toArray()[0]?.off !== 1,
    setOn(on) {
      sql.exec("INSERT INTO self (id, off) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET off = excluded.off", on ? 0 : 1);
    },
    get(ledger, transfer) {
      const row = sql.exec("SELECT json FROM thanks WHERE ledger = ? AND transfer = ?", ledger, transfer).toArray()[0];
      return row ? asThank(row) : null;
    },
    put(t) {
      sql.exec("INSERT INTO thanks (ledger, transfer, due, json) VALUES (?, ?, ?, ?) ON CONFLICT (ledger, transfer) DO UPDATE SET due = excluded.due, json = excluded.json", t.ledger, t.transfer, t.due, JSON.stringify(t));
    },
    drop(ledger, transfer) {
      sql.exec("DELETE FROM thanks WHERE ledger = ? AND transfer = ?", ledger, transfer);
    },
    all: () => sql.exec("SELECT json FROM thanks ORDER BY due, rowid").toArray().map(asThank),
    autos: () => sql.exec("SELECT json FROM autos ORDER BY look, rowid").toArray().map((r) => JSON.parse(String(r.json)) as Auto),
    putAuto(a) {
      sql.exec("INSERT INTO autos (ledger, look, json) VALUES (?, ?, ?) ON CONFLICT (ledger) DO UPDATE SET look = excluded.look, json = excluded.json", a.ledger, a.look, JSON.stringify(a));
    },
    dropAuto(ledger) {
      sql.exec("DELETE FROM autos WHERE ledger = ?", ledger);
    },
    marks: () => sql.exec("SELECT ledger, member, json FROM marks").toArray().map((r) => ({ ledger: String(r.ledger), member: String(r.member), mark: JSON.parse(String(r.json)) as Mark })),
    putMark(ledger, member, mark) {
      sql.exec("INSERT INTO marks (ledger, member, json) VALUES (?, ?, ?) ON CONFLICT (ledger, member) DO UPDATE SET json = excluded.json", ledger, member, JSON.stringify(mark));
    },
    dropMark(ledger, member) {
      sql.exec("DELETE FROM marks WHERE ledger = ? AND member = ?", ledger, member);
    },
    // (the tables stay, empty)
    wipe() {
      for (const t of ["people", "thanks", "autos", "marks", "self"]) sql.exec(`DELETE FROM ${t}`);
    },
  };
}

/**
 * One changle.ca account's people, the thank-yous it has on their way, and the ledgers it has automatic
 * reminders in (src/room/thanks.ts). Its alarm is the next one's: it looks at the ledger as it then
 * stands, and sends what there is through the rooms server's mail door, as a reminder goes (remind,
 * above). An object of its own, because an account's list (AccountDO) has its one alarm for the nightly
 * check.
 */
export class ThanksDO extends DurableObject<Env> {
  private room: ThanksRoom;
  /** Those with the mail door this moment: one asked for by hand just as its alarm goes off isn't sent twice. */
  private readonly going = new Set<string>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = new ThanksRoom(thanksStore(ctx.storage.sql));
  }

  async people(): Promise<MyPeople> {
    return this.room.people();
  }

  async keep(people: Address[], on: boolean | undefined): Promise<MyPeople> {
    this.room.keep(people, on, Date.now());
    return this.room.people();
  }

  /** Someone in a ledger the account started left their own email for it, or took it back (""). */
  async left(p: Parameters<ThanksRoom["left"]>[0]): Promise<void> {
    this.room.left(p, Date.now());
  }

  /** The account deleted this ledger: what its people left themselves goes with it. */
  async ledgerGone(ledger: string): Promise<void> {
    this.room.ledgerGone(ledger);
  }

  /** Did somebody leave this very one for the account, in one of these ledgers? */
  async hasLeft(email: string, ledgers: string[]): Promise<boolean> {
    return this.room.hasLeft(email, ledgers);
  }

  /** Whose email in a ledger the account would like to be left, and who left theirs. */
  async asks(ledger: string, members: string[]): Promise<{ want: string[]; left: string[] }> {
    return this.room.asks(ledger, members);
  }

  async of(ledger: string): Promise<Thanks["thanks"]> {
    return this.room.of(ledger, Date.now());
  }

  /** The account got this payment from this person of the ledger (called `who` there). Null when there is no email to thank them at (or thank-yous are switched off, and this isn't by hand). */
  async ask(a: { account: string; name: string; ledger: string; transfer: string; payer: string; who: string; lang: "zh" | "en"; hand: boolean }): Promise<Thanking | null> {
    if (!this.room.emailOf(a.ledger, a.payer, a.who, a.hand)) return null;
    this.setSelf(a);
    let thank = this.room.ask(a.ledger, a.transfer, a.lang, Date.now(), a.hand);
    if (a.hand && thank.state === "waiting") thank = (await this.one(thank)) ?? thank;
    await this.wake();
    return standing(thank, Date.now());
  }

  /** Those due by then go, one after the other; then the ledgers whose automatic reminders are to be looked at. How many there were of each. */
  async send(now: number): Promise<{ due: number; looked: number }> {
    const due = this.room.due(now);
    for (const thank of due) await this.one(thank, now);
    const looks = this.room.looks(now);
    for (const auto of looks) await this.look(auto, now);
    await this.wake(now);
    return { due: due.length, looked: looks.length };
  }

  /** Automatic reminders in a ledger, as its page shows them. */
  async auto(ledger: string): Promise<AutoReminds> {
    return this.room.auto(ledger);
  }

  /** Switched on, or changed; those they come to tomorrow the page has just named, so they count as told. Null when the account has them in too many ledgers. */
  async autoOn(a: { account: string; name: string; ledger: Ledger; mine: Mine; days: number; lang: "zh" | "en"; skip: string[] }): Promise<AutoReminds | null> {
    this.setSelf(a);
    const now = Date.now();
    const l = a.ledger;
    const was = this.room.auto(l.id);
    const { coming } = autoplan(l, (await this.toRemind(l, a.mine)).filter((o) => !a.skip.includes(o.who.id)), a.days, was.days === null ? afresh(was.marks) : was.marks, nextLook(now));
    if (!this.room.autoOn({ ledger: l.id, days: a.days, lang: a.lang, skip: a.skip }, toldNow(coming, now), now)) return null;
    await this.wake();
    return this.room.auto(l.id);
  }

  async autoOff(ledger: string): Promise<AutoReminds> {
    this.room.autoOff(ledger);
    await this.wake();
    return this.room.auto(ledger);
  }

  /** The account reminded somebody of a ledger by hand. */
  async reminded(ledger: string, member: string, how: "hand"): Promise<void> {
    this.room.reminded(ledger, member, how, Date.now());
  }

  async alarm(): Promise<void> {
    await this.send(Date.now());
  }

  /** The account is deleted. */
  async wipe(): Promise<void> {
    this.room.wipe();
    await this.ctx.storage.deleteAlarm();
  }

  /** Whose they are, for when a mail goes with nobody there. */
  private setSelf(a: { account: string; name: string }): void {
    this.ctx.storage.sql.exec("INSERT INTO self (id, account, name) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET account = excluded.account, name = excluded.name", a.account, a.name);
  }
  private self(): { id: string; name: string } | null {
    const row = this.ctx.storage.sql.exec("SELECT account, name FROM self WHERE id = 1").toArray()[0];
    return typeof row?.account === "string" ? { id: row.account, name: String(row.name ?? "") } : null;
  }

  /** Whoever the account would remind in a ledger by hand (remind, above): everyone, when it started it. */
  private async toRemind(l: Ledger, mine: Mine): Promise<Owing[]> {
    return stillOwing(l, mine.me, !!mine.owner && (await ledgerOf(this.env, l.id).owned(await sha256(mine.owner))));
  }

  /** A ledger looked at for its automatic reminders, and when to look again. */
  private async look(auto: Auto, now: number): Promise<void> {
    let came: { is: Looked; again?: number };
    try {
      came = await this.lookAt(auto, now);
    } catch (e) {
      console.error("split: a ledger's automatic reminders couldn't be looked at now", e);
      came = { is: "down" };
    }
    this.room.looked(auto.ledger, came.is, now, came.again);
  }

  /**
   * As the ledger stands: whoever's day it is is reminded, and the account is told of those whose day is tomorrow. What
   * went is written down as it goes, so a look that breaks off goes on from there. A ledger that is gone, or the account
   * no longer in it, has no more of them; a locked one waits. `again`: with no mails left, when the site has more.
   */
  private async lookAt(auto: Auto, now: number): Promise<{ is: Looked; again?: number }> {
    const by = this.self();
    const mine = by && (await accountOf(this.env, by.id).list()).find((m) => m.id === auto.ledger);
    if (!by || !mine) {
      this.room.autoOff(auto.ledger);
      return { is: "done" };
    }
    const stub = ledgerOf(this.env, auto.ledger);
    const keyHash = await sha256(mine.key);
    const got = await stub.read(keyHash);
    // (its key was just changed: this account's phone brings the new one)
    if (!got.ok && got.error === "key") return { is: "done" };
    const from = got.ok ? got.ledger.members.find((m) => m.id === mine.me) : undefined;
    if (!got.ok || !from) {
      this.room.autoOff(auto.ledger);
      return { is: "done" };
    }
    const l = got.ledger;
    const day = bcDay(now);
    const owing = await this.toRemind(l, mine);
    // (as the account has it by now: it can have been changed, or switched off, while the ledger was asked for)
    const { days, skip, marks } = this.room.auto(l.id);
    if (days === null) return { is: "done" };
    const last = l.entries.reduce((at, e) => Math.max(at, e.at, e.gone ?? 0), 0);
    if (l.locked !== undefined) {
      this.room.over(l.id, last, now);
      return { is: "done" };
    }
    const { coming } = autoplan(l, owing.filter((o) => !skip.includes(o.who.id)), days, marks, day);
    const go = coming.filter((c) => c.tell === null && c.day <= day);
    const tell = coming.filter((c) => c.tell === day);
    let looked: Looked = "done";
    let again: number | undefined;
    const reminding = { by, ledger: l, from, lang: auto.lang, now, link: lookLink(stub, l.id, mine.key, keyHash), after: day - bcDay(changedAt(l)) };
    for (const c of go) {
      const to = this.room.emailOf(l.id, c.who.id, c.who.name, true);
      if (!to || this.room.auto(l.id).days === null) continue;
      const { came, again: then } = await remindOne(this.env, reminding, c, to);
      again = then ?? again;
      if (came === "sent") this.room.reminded(l.id, c.who.id, "self", now);
      else if (came === "again") this.room.reminded(l.id, c.who.id, "hand", now);
      else if (came === "to") this.room.reminded(l.id, c.who.id, "no", now);
      else if (came === "mail") looked = "down";
      else if (looked === "done") looked = "full";
    }
    if (tell.length) {
      const told = await this.tellComing(by, l, from, tell, auto, now);
      again = told.again ?? again;
      if (told.is === "sent") this.room.told(l.id, tell.map((c) => c.who.id), now);
      else if (told.is === "down") looked = "down";
      else if (looked === "done") looked = "full";
    }
    if (!coming.some((c) => this.room.emailOf(l.id, c.who.id, c.who.name, true))) this.room.over(l.id, last, now);
    return { is: looked, again };
  }

  /** The account is told by mail, at its own address, whom it reminds tomorrow, and where: somebody who has paid already only needs a tick, and an address known by a name alone can be somebody else's. */
  private async tellComing(by: { id: string; name: string }, l: Ledger, from: Member, tell: Owing[], auto: Auto, now: number): Promise<{ is: "sent" | "full" | "down"; again?: number }> {
    const gate = gateOf(this.env, `told:u:${by.id}`);
    const day = today(now);
    if (!(await gate.take("told", TOLD_PER_DAY, day))) return { is: "full" };
    const { subject, text } = comingMail(l, tell, from.id, (m) => this.room.emailOf(l.id, m.id, m.name, true), now, auto.lang);
    let sent: Mailed;
    try {
      sent = this.env.MAIL ? await doorOf(this.env.MAIL).send({ app: "split", to: "self", by: by.id, subject, text, link: `${SITE}/split/${l.id}#settle`, lang: auto.lang }) : { status: "failed", why: "no-mail" };
    } catch (e) {
      console.error("split: an account couldn't be told what goes tomorrow", e);
      sent = { status: "failed", why: "down" };
    }
    if (sent.status === "sent") return { is: "sent" };
    await gate.give("told", day);
    if (sent.status === "full") return { is: "full", again: sent.again };
    console.error("split: an account wasn't told what goes tomorrow", sent.why);
    return { is: "down" };
  }

  private async wake(now = Date.now()): Promise<void> {
    const next = this.room.next(now);
    if (next === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(next);
  }

  /** One thank-you sent, and what came of it written down. How it then stands; null when there is nothing left of it. */
  private async one(thank: Thank, now = Date.now()): Promise<Thank | null> {
    const which = `${thank.ledger}/${thank.transfer}`;
    if (this.going.has(which)) return thank;
    this.going.add(which);
    let came: Outcome;
    try {
      came = await this.mail(thank, now);
    } catch (e) {
      console.error("split: a thank-you couldn't be sent now", e);
      came = { is: "down" };
    } finally {
      this.going.delete(which);
    }
    this.room.settle(thank, came, now);
    return this.room.get(thank.ledger, thank.transfer);
  }

  private async mail(thank: Thank, now: number): Promise<Outcome> {
    const by = this.self();
    if (!by) return { is: "gone" };
    const account = by.id;
    const mine = (await accountOf(this.env, account).list()).find((m) => m.id === thank.ledger);
    if (!mine) return { is: "gone" };
    const got = await ledgerOf(this.env, thank.ledger).read(await sha256(mine.key));
    // (its key was just changed: this account's phone brings the new one)
    if (!got.ok) return { is: got.error === "key" ? "down" : "gone" };
    const l = got.ledger;
    const paid = paidTo(l, thank.transfer, mine.me);
    const to = paid && this.room.emailOf(thank.ledger, paid.payer, paid.who, thank.hand);
    if (!paid || !to || (!thank.hand && this.room.thanked(thank.ledger, paid.payer, paid.amount, now))) return { is: "gone" };
    const day = today();
    const taken: string[] = [];
    const giveBack = () => Promise.all(taken.map((name) => gateOf(this.env, name).give("thank", day)));
    for (const [name, most] of [
      [`thank:u:${account}`, THANKS_PER_DAY],
      [`thank:to:${await sha256(`split:${to}`)}`, THANKS_TO_ONE],
    ] as const) {
      if (!(await gateOf(this.env, name).take("thank", most, day))) {
        await giveBack();
        return { is: "full" };
      }
      taken.push(name);
    }
    const { subject, text } = thanksOf({ who: paid.who, from: signedBy(paid.from, by.name), ledger: l.name, amount: money(paid.amount, l.currency, thank.lang), square: paid.square }, thank.lang);
    let sent: Mailed;
    try {
      sent = this.env.MAIL ? await doorOf(this.env.MAIL).send({ app: "split", to, by: account, subject, text, lang: thank.lang }) : { status: "failed", why: "no-mail" };
    } catch (e) {
      console.error("split: a thank-you didn't reach the mail door", e);
      sent = { status: "failed", why: "down" };
    }
    if (sent.status === "sent") return { is: "sent", who: paid.payer, amount: paid.amount };
    await giveBack();
    if (sent.status === "full") return { is: "full", again: sent.again };
    console.error("split: a thank-you didn't go out", sent.why);
    return { is: sent.why === "mail" || sent.why === "down" ? "down" : "no" };
  }
}
