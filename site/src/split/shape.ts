/**
 * Reading what comes back, from the phone's own storage and from the network. Neither is trusted
 * to be whole: storage gets damaged, and a hotel's sign-in page will answer for anyone. So each of
 * these gives back the thing in its right shape, with whatever isn't that shape left out, or null
 * when it isn't that thing at all. Nothing here throws. (Whether an entry's sums are sound is the
 * core's business: it skips the ones that aren't.)
 */
import { soundDays, type AutoState, type Mark } from "./autoplan";
import { asLate, parseSent, type Sent, type Took } from "./changes";
import type { Entry, Ledger, Member, Split } from "./core";
import { isCategory, type Category } from "./categories";
import { DETAILS, isDay } from "./ops";
import { codeKind } from "./paycode";
import { isEmail, type Address } from "./remind";
import { isWorld } from "./worlds";
import type { Logged } from "./history";
import type { Held, Pushed, Snapshot } from "./sync";

export const isText = (x: unknown): x is string => typeof x === "string";
export const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
/** The number of a ledger's last change: a whole number, from 0. */
const isSeq = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
/** A key as phones make them (the server's own rule, tools/split/src/room/protocol.ts). */
const KEY = /^[A-Za-z0-9_-]{22,128}$/;
/** A changle.ca account's id, as the rooms server makes them ("u" and twelve letters and digits), with room to spare. */
export const ACCT = /^[A-Za-z0-9_-]{1,64}$/;
/** A ledger's id, as phones make them and the server takes them. */
const LEDGER_ID = /^[A-Za-z0-9_-]{6,64}$/;
/** A person's id in a ledger, as the server takes one for "who they are" (its MEMBER_RE). */
const MEMBER = /^[A-Za-z0-9_-]{1,64}$/;

function isSplit(x: unknown): x is Split {
  if (!isRecord(x)) return false;
  if (x.how === "equal") return Array.isArray(x.among) && x.among.every(isText);
  if (x.how === "shares") return isRecord(x.shares) && Object.values(x.shares).every(isCount);
  if (x.how === "exact") return isRecord(x.amounts) && Object.values(x.amounts).every(isCount);
  return false;
}

function isEntry(x: unknown): x is Entry {
  if (!isRecord(x) || !isText(x.id) || !isCount(x.at) || !isCount(x.amount)) return false;
  if (x.gone !== undefined && !isCount(x.gone)) return false;
  // (receipt photos: a list of ids, or none)
  if (x.files !== undefined && !(Array.isArray(x.files) && x.files.every(isText))) return false;
  // (tip and tax: numbers, or none)
  if ((x.tip !== undefined && !isCount(x.tip)) || (x.tax !== undefined && !isCount(x.tax))) return false;
  // (the day it was spent: one the calendar has, or none)
  if (x.date !== undefined && !isDay(x.date)) return false;
  // (the business, the place, what paid: words, or none)
  if (DETAILS.some((k) => x[k] !== undefined && !isText(x[k]))) return false;
  // (interest paid with a payment: a number, or none)
  if (x.kind === "transfer") return isText(x.from) && isText(x.to) && (x.late === undefined || isCount(x.late));
  return x.kind === "expense" && isText(x.payer) && isText(x.note) && isCount(x.rot) && isSplit(x.split);
}

/** Receipt lines (一起认领) in the shape of them: each an id, a name, an amount, and who had it (numbers by id) or nobody. */
const isLines = (x: unknown): boolean =>
  Array.isArray(x) && x.every((it) => isRecord(it) && isText(it.id) && isText(it.name) && isCount(it.amount) && (it.by === undefined || (isRecord(it.by) && Object.values(it.by).every(isCount))));

/** The transfers that something brought from another ledger stands for, in the shape of them. */
const isMoves = (x: unknown): boolean => Array.isArray(x) && x.every((m) => isRecord(m) && isText(m.tick) && isText(m.from) && isText(m.to) && isCount(m.amount));

/** An expense of a kind this phone doesn't know (one a later page added) is kept, without the kind; receipt lines out of shape are left out, and it is shared as its split says. */
const knownKind = (e: Entry): Entry => {
  if (e.kind !== "expense") {
    // (a part of what was brought from another ledger: which, or it is a payment like any other)
    if (e.part !== undefined && !isText(e.part)) {
      const { part: _bad, ...rest } = e;
      return knownKind(rest);
    }
    // (to another ledger: out of shape, it is one that was paid)
    if (e.moved === undefined || (isRecord(e.moved) && isText(e.moved.to) && isText(e.moved.name) && isText(e.moved.as))) return e;
    const { moved: _bad, ...rest } = e;
    return rest;
  }
  if (e.items !== undefined && !isLines(e.items)) {
    const { items: _bad, ...rest } = e;
    return knownKind(rest);
  }
  // (from another ledger: which, and its name; out of shape, it is an expense like any other)
  if (e.carried !== undefined && !(isRecord(e.carried) && isText(e.carried.from) && isText(e.carried.name))) {
    const { carried: _bad, ...rest } = e;
    return knownKind(rest);
  }
  // (the transfers it stands for: out of shape, it is as one from before they were kept)
  if (e.carried?.moves !== undefined && !isMoves(e.carried.moves)) return knownKind({ ...e, carried: { from: e.carried.from, name: e.carried.name } });
  // (an amount changed between two people, as a refund: said by true alone; and so one paying for the other)
  if (e.offset !== undefined && e.offset !== true) {
    const { offset: _unknown, ...rest } = e;
    return knownKind(rest);
  }
  if (e.covers !== undefined && (e.covers !== true || !e.offset)) {
    const { covers: _unknown, ...rest } = e;
    return knownKind(rest);
  }
  // (a refund is said by true alone; anything else in its place is as good as nothing)
  if (e.refund !== undefined && e.refund !== true) {
    const { refund: _unknown, ...rest } = e;
    return knownKind(rest);
  }
  if (e.category === undefined || isCategory(e.category)) return e;
  const { category: _unknown, ...rest } = e;
  return rest;
};

const isMember = (x: unknown): x is Member => isRecord(x) && isText(x.id) && isText(x.name);
/** A member as kept: their id and name, and their 收款方式 when it is a line of words. */
// (a 收款方式 that isn't words, or a 收款码 not of a kind taken, is let go, and the person kept)
const asMember = (m: Member): Member => ({
  id: m.id,
  name: m.name,
  ...(typeof m.pay === "string" && m.pay ? { pay: m.pay } : {}),
  ...(typeof m.code === "string" && codeKind(m.code) ? { code: m.code } : {}),
  ...(m.away === true ? { away: true as const } : {}),
});

/** A ledger, with anything that isn't the shape of a member or an entry left out; null when it isn't a ledger, or has nobody in it. */
export function asLedger(x: unknown): Ledger | null {
  if (!isRecord(x) || !isText(x.id) || !isText(x.name) || !isText(x.currency) || !Array.isArray(x.members) || !Array.isArray(x.entries)) return null;
  const members = x.members.filter(isMember).map(asMember);
  if (!members.length) return null;
  const ledger: Ledger = { id: x.id, name: x.name, currency: x.currency, members, entries: x.entries.filter(isEntry).map(knownKind) };
  if (isCount(x.locked)) ledger.locked = x.locked;
  // (都转给一个人: only someone on its roster)
  if (isText(x.hub) && members.some((m) => m.id === x.hub)) ledger.hub = x.hub;
  // (锁定怎么转)
  if (x.kept === true) ledger.kept = true;
  // (小世界: only one this side has a picture of)
  if (isWorld(x.world)) ledger.world = x.world;
  // (过几天没转加利息: only days and a rate that can be chosen)
  const late = asLate(x.late);
  if (late) ledger.late = late;
  return ledger;
}

/** The server saying where a ledger stands. */
export function asSnapshot(x: unknown): Snapshot | null {
  if (!isRecord(x) || !isSeq(x.seq)) return null;
  const ledger = asLedger(x.ledger);
  return ledger && { seq: x.seq, ledger };
}

const TOOK: readonly unknown[] = ["new", "seen", "nothing"] satisfies Took[];

/** The server's answer to `sent` changes: where the ledger stands, and what became of each one. */
export function asPushed(x: unknown, sent: number): Pushed | null {
  const snapshot = asSnapshot(x);
  if (!snapshot || !isRecord(x) || !Array.isArray(x.took) || x.took.length !== sent || !x.took.every((t) => TOOK.includes(t))) return null;
  return { ...snapshot, took: x.took as Took[] };
}

/** The ledger's record after some change, as the server answers (tools/split/src/room/protocol.ts, Since). */
export type Since = { seq: number; changes: Logged[] };

/**
 * The server's record, read from whatever arrived: each line a change that counted (read as any
 * change is, so nothing else rides in) or the ledger locked or opened. A line that is neither is
 * left out; an answer that isn't a record is none.
 */
export function asSince(x: unknown): Since | null {
  if (!isRecord(x) || !isSeq(x.seq) || !Array.isArray(x.changes)) return null;
  const changes = x.changes.flatMap((l): Logged[] => {
    if (!isRecord(l) || !isSeq(l.seq) || !isSeq(l.at)) return [];
    if (typeof l.lock === "boolean") return [{ seq: l.seq, at: l.at, lock: l.lock }];
    const sent = parseSent(l.sent);
    return sent ? [{ seq: l.seq, at: l.at, sent }] : [];
  });
  return { seq: x.seq, changes };
}

/**
 * One of a changle.ca account's ledgers, as the server keeps it ("my ledgers",
 * tools/split/src/room/account.ts): the key that opens it, the owner's key for one the account
 * started, and which person in it the account is.
 */
export type Mine = { id: string; key: string; owner?: string; me?: string; at: number };

/** The server's list of my ledgers; null when what came isn't one. Any one in it that isn't a ledger's is left out. */
export function asMine(x: unknown): Mine[] | null {
  if (!isRecord(x) || !Array.isArray(x.ledgers)) return null;
  return x.ledgers.flatMap((m: unknown): Mine[] => {
    if (!isRecord(m) || !isText(m.id) || !LEDGER_ID.test(m.id) || !isText(m.key) || !KEY.test(m.key) || !isSeq(m.at)) return [];
    const mine: Mine = { id: m.id, key: m.key, at: m.at };
    if (isText(m.owner) && KEY.test(m.owner) && m.owner !== m.key) mine.owner = m.owner;
    if (isText(m.me) && MEMBER.test(m.me)) mine.me = m.me;
    return [mine];
  });
}

/** The server saying it is done (`{ ok: true }`); null when it isn't that. */
export const asDone = (x: unknown): true | null => (isRecord(x) && x.ok === true ? true : null);
/** 催一下 by mail: the server's "it went out" (tools/split/src/room/protocol.ts, Reminded). */
export const asReminded = (x: unknown): true | null => (isRecord(x) && x.sent === true ? true : null);

/** What came of a reminder to one of several (tools/split/src/room/protocol.ts, ReminderCame). */
const REMINDER_CAME = ["sent", "again", "limit", "today", "settled", "to", "mail"] as const;
export type ReminderCame = (typeof REMINDER_CAME)[number];
/** With no mails left ("today"): when the site has more, by this phone's own clock (the server says in how long). */
export const moreOf = (x: Record<string, unknown>, now = Date.now()): { more?: number } => (isSeq(x.in) ? { more: now + x.in } : {});
/** 提醒所有还没转的人: what came of each, by person, and when the site has more mails if it had none left (RemindedAll there); null when what came isn't that. */
export type RemindedAll = { came: Record<string, ReminderCame>; more?: number };
export function asRemindedAll(x: unknown, now = Date.now()): RemindedAll | null {
  if (!isRecord(x) || !isRecord(x.reminded)) return null;
  const came = Object.entries(x.reminded).flatMap(([who, is]): [string, ReminderCame][] => (REMINDER_CAME.some((c) => c === is) ? [[who, is as ReminderCame]] : []));
  return { came: Object.fromEntries(came), ...moreOf(x, now) };
}

/** 朋友自己留的邮箱 (OwnMail there): whom it would be left with, whose are wanted, whose are left; null when what came isn't that. */
export function asOwnMail(x: unknown): { from: string | null; want: string[]; left: string[] } | null {
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter(isText) : null);
  if (!isRecord(x) || !(x.from === null || isText(x.from))) return null;
  const want = ids(x.want);
  const left = ids(x.left);
  return want && left ? { from: x.from, want, left } : null;
}

const isAddress = (x: unknown): x is Address => isRecord(x) && isText(x.ledger) && isText(x.member) && isText(x.name) && isText(x.email) && (!x.email || isEmail(x.email));
/** 大家的邮箱: the emails the signed-in account wrote down, and whether it thanks for a payment by itself (tools/split/src/room/protocol.ts, MyPeople); null when what came isn't that. Any in it that isn't an email of someone's is left out. */
export function asBook(x: unknown): { people: Address[]; on: boolean } | null {
  if (!isRecord(x) || !Array.isArray(x.people) || typeof x.on !== "boolean") return null;
  return { people: x.people.filter(isAddress).map(({ ledger, member, name, email, self }) => ({ ledger, member, name, email, ...(self === true ? { self } : {}) })), on: x.on };
}

/** A thank-you, as the server says it stands (tools/split/src/room/thanks.ts, ThankState): on its way, for another day, gone, or not going; and when it goes, by this phone's own clock. */
export type Thanking = { state: "waiting" | "later" | "sent" | "failed"; due: number };
/** One, as it came (the server says in how long it goes); null when that isn't one. */
export const asThanking = (x: unknown, now = Date.now()): Thanking | null =>
  isRecord(x) && isSeq(x.in) && (x.state === "waiting" || x.state === "later" || x.state === "sent" || x.state === "failed") ? { state: x.state, due: now + x.in } : null;
/** All of an account's in a ledger, by payment. */
export function asThanks(x: unknown, now = Date.now()): Record<string, Thanking> | null {
  if (!isRecord(x) || !isRecord(x.thanks)) return null;
  return Object.fromEntries(
    Object.entries(x.thanks).flatMap(([id, t]) => {
      const one = asThanking(t, now);
      return one ? [[id, one]] : [];
    }),
  );
}

/** 过几天没转，自动提醒一次, as an account has it in a ledger (tools/split/src/room/protocol.ts, AutoReminds); null when what came isn't that. */
export function asAuto(x: unknown): AutoState | null {
  if (!isRecord(x) || !(x.days === null || soundDays(x.days)) || !Array.isArray(x.skip) || !isRecord(x.marks)) return null;
  const marks = Object.entries(x.marks).flatMap(([who, m]): [string, Mark][] => (isRecord(m) ? [[who, Object.fromEntries(MARKED.flatMap((k) => (isSeq(m[k]) ? [[k, m[k]]] : [])))]] : []));
  return { days: x.days, skip: x.skip.filter(isText), marks: Object.fromEntries(marks) };
}
const MARKED = ["hand", "self", "no", "told"] as const;

/** Someone on changle.ca as the screens show them: their account, name, and photo (`av`: its version, 0 for none; `ac`: the colour of their letter). */
export type Person = { id: string; name: string; av: number; ac?: number };
const asPerson = (x: unknown): Person | null => {
  if (!isRecord(x) || !isText(x.id) || !ACCT.test(x.id) || !isText(x.name)) return null;
  const person: Person = { id: x.id, name: x.name, av: isSeq(x.av) ? x.av : 0 };
  if (isSeq(x.ac)) person.ac = x.ac;
  return person;
};

/** The signed-in account's friends, from the site's own list (`GET /api/friends`, its `friends`); null when what came isn't that list. Anyone in it who isn't a person is left out. */
export function asFriends(x: unknown): Person[] | null {
  if (!isRecord(x) || !Array.isArray(x.friends)) return null;
  return x.friends.flatMap((f: unknown) => asPerson(f) ?? []);
}

/**
 * An invitation from a friend, waiting for the signed-in account (tools/split/src/room/account.ts,
 * Invite): to which ledger, with the key that opens it and its name when it was sent; who sent it;
 * the person in the ledger it is for, when they said; and when.
 */
export type Invitation = { ledger: string; key: string; name: string; from: Person; member?: string; at: number };

/** The invitations waiting, as the server lists them; null when what came isn't that list. Any that isn't an invitation is left out. */
export function asInvitations(x: unknown): Invitation[] | null {
  if (!isRecord(x) || !Array.isArray(x.invites)) return null;
  return x.invites.flatMap((i: unknown): Invitation[] => {
    const from = isRecord(i) ? asPerson(i.from) : null;
    if (!isRecord(i) || !from || !isText(i.ledger) || !LEDGER_ID.test(i.ledger) || !isText(i.key) || !KEY.test(i.key) || !isText(i.name) || !isSeq(i.at)) return [];
    const invitation: Invitation = { ledger: i.ledger, key: i.key, name: i.name, from, at: i.at };
    if (isText(i.member) && MEMBER.test(i.member)) invitation.member = i.member;
    return [invitation];
  });
}

/** What was read off a receipt (tools/split/src/server/read.ts, Read): the total as digits with a dot, its currency when it could be told, the shop, the tip and tax in the total, and the day it was spent. */
export type Reading = { total: string; currency: string | null; merchant: string | null; tip: string | null; tax: string | null; date: string | null; place: string | null; payment: string | null; time?: string; category?: Category };
/** The server's answer to reading a receipt: what was read, or nothing (`read` null); null when the answer isn't that. */
/** A sum as a reading writes one: digits, and a dot before at most two more. */
const SUM = /^\d{1,10}(\.\d{1,2})?$/;

/** 小票逐项分: a receipt's lines, each with what it came to, and its total (none when it couldn't be read). */
export type Items = { total: string | null; items: { name: string; amount: string }[] };
/** The server's answer to reading a receipt's lines: some (at most 40, each a name and a sum), or none; null when the answer isn't that. */
export function asItemsReply(x: unknown): { items: Items | null } | null {
  if (!isRecord(x) || !("items" in x)) return null;
  if (x.items === null) return { items: null };
  const r = x.items;
  if (!isRecord(r) || !Array.isArray(r.items)) return null;
  const items = r.items.filter((i): i is { name: string; amount: string } => isRecord(i) && isText(i.name) && !!i.name.trim() && isText(i.amount) && SUM.test(i.amount)).slice(0, 40).map((i) => ({ name: i.name.trim().slice(0, 40), amount: i.amount }));
  return items.length ? { items: { total: isText(r.total) && SUM.test(r.total) ? r.total : null, items } } : { items: null };
}
export function asReadReply(x: unknown): { read: Reading | null } | null {
  if (!isRecord(x) || !("read" in x)) return null;
  if (x.read === null) return { read: null };
  const r = x.read;
  if (!isRecord(r) || !isText(r.total) || !SUM.test(r.total)) return null;
  const currency = isText(r.currency) && /^[A-Z]{3}$/.test(r.currency) ? r.currency : null;
  // (the business, the place, what paid: a line of words each, or none, as a server from before them says)
  const line = (x: unknown) => (isText(x) && x.trim() ? x.replace(/\s+/g, " ").trim().slice(0, 40) : null);
  // (written as the total is, or none: a server from before them says neither)
  const part = (x: unknown) => (isText(x) && SUM.test(x) ? x : null);
  // (the time printed, "21:05", only when read: it tells a receipt and its card slip apart, twins.ts)
  const time = isText(r.time) && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : null;
  return { read: { total: r.total, currency, merchant: line(r.merchant), tip: part(r.tip), tax: part(r.tax), date: isDay(r.date) ? r.date : null, place: line(r.place), payment: line(r.payment), ...(time ? { time } : {}), ...(isCategory(r.category) ? { category: r.category } : {}) } };
}

/** What came of inviting a friend: an invitation now waits for them, the same one already did, or the ledger is theirs already. */
export type InviteOutcome = "sent" | "again" | "in";
/** The server's answer to an invitation (`{ invite }`); null when it isn't one. */
export const asInviteSent = (x: unknown): InviteOutcome | null => (isRecord(x) && (x.invite === "sent" || x.invite === "again" || x.invite === "in") ? x.invite : null);

const asChanges = (x: unknown): Sent[] => (Array.isArray(x) ? x.map(parseSent).filter((s): s is Sent => s !== null) : []);

/**
 * One ledger as the phone kept it. A change that has lost its shape is dropped, not kept waiting:
 * the server refuses a whole request with one such thing in it, and nothing after it would ever go.
 */
export function asHeld(x: unknown): Held | null {
  if (!isRecord(x) || !isText(x.key) || !KEY.test(x.key) || typeof x.made !== "boolean" || !isSeq(x.seq)) return null;
  const server = asLedger(x.server);
  if (!server) return null;
  const held: Held = { key: x.key, made: x.made, seq: x.seq, server, waiting: asChanges(x.waiting), lost: asChanges(x.lost) };
  // (the owner's key, and a key being changed to: each only when it is one, and not the key itself)
  if (isText(x.owner) && KEY.test(x.owner) && x.owner !== x.key) held.owner = x.owner;
  if (held.owner && isText(x.next) && KEY.test(x.next) && x.next !== x.key && x.next !== x.owner) held.next = x.next;
  // (the account it is kept in: an id as the site's accounts make them)
  if (isText(x.acct) && ACCT.test(x.acct)) held.acct = x.acct;
  return held;
}
