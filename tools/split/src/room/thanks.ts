// 收到钱，发邮件谢谢 (Steve, 2026-12-24: 我希望我可以填写每个人的email，并且系统会记录。这样以后我点了结清之后，
// 他们也会收到email，说谢谢已收到之类的). What one changle.ca account keeps for it:
//
//  - Its people's emails, each for a person of a ledger; and by their name for the same person in the account's
//    next one (addressOf, which the phones ask too). They are the account's alone. No ledger has them, and
//    nobody else in one can read them. And whether thank-yous go out by themselves, on until it is switched off.
//    Most of them the account needn't write down: a friend who comes into a ledger it started can leave their own
//    (2026-12-24), for it alone.
//  - The thank-yous on their way. The account says it got a payment; two minutes later whoever made it gets a
//    mail. The two minutes are for a payment marked by mistake: one taken back by then is not thanked for. One
//    asked for by hand, from the payment itself, goes at once. With the site's mails used up, the rest go as soon as
//    there are more. No address is kept with a thank-you: it is looked up as the mail goes, so one taken off, or
//    switched off, in between isn't written to.
//  - 过几天没转，自动提醒一次 (2026-12-24): the ledgers it is switched on in, after how many days, and whom it leaves out;
//    and when each person of a ledger was last reminded, by hand or by itself. Off until somebody switches it on. When
//    each goes is worked out by the same rule as on the page (site/src/split/autoplan.ts), once a day as long as it is
//    on, on the ledger as it then stands.
//
// Plain logic over a small store, tested without Cloudflare (tests/room.test.ts). The Durable Object in
// src/server/worker.ts (ThanksDO) keeps the store in SQLite, one per account, wakes when one is due, looks at the
// ledger again, and sends it through the rooms server's mail door.
import { afresh, autoTime, nextLook, type AutoState, type Mark } from "../../../../site/src/split/autoplan";
import { addressOf, nameKey, type Address } from "../../../../site/src/split/remind";

/** On its way ("waiting"); the site has no mails left for now, so once it has ("later"); it went out; or it won't ("failed"). */
export type ThankState = "waiting" | "later" | "sent" | "failed";
/**
 * One thank-you: for which payment, in which language, how it stands, when to send it next, how often that was
 * tried, when it was asked for, and whether by hand. Once it went: whom it thanked (the person in the ledger), and for how much.
 */
export type Thank = { ledger: string; transfer: string; lang: "zh" | "en"; state: ThankState; due: number; tries: number; at: number; hand?: true; who?: string; amount?: number };
/** What came of sending one: it went; there is nothing to thank for any more (taken back, nobody to write to); no mails are left (`again`: until then, as the mail door says; else for today); it can't go; or nothing answered. */
export type Outcome = { is: "sent"; who: string; amount: number } | { is: "full"; again?: number } | { is: "gone" | "no" | "down" };
/** Automatic reminders switched on in a ledger: after how many days, in which language, whom they leave out, since when; when the ledger is to be looked at next, and how often nothing answered since the last look that did. */
export type Auto = { ledger: string; days: number; lang: "zh" | "en"; skip: string[]; at: number; look: number; tries: number };
/** What came of a look: all that was to go went (or there was nothing); no mails are left for now; or something didn't answer. */
export type Looked = "done" | "full" | "down";

export interface ThanksStore {
  /** Every email kept, the last one written down first. */
  people(): Address[];
  putPerson(person: Address, at: number): void;
  dropPerson(ledger: string, member: string): void;
  /** Do they go out by themselves? */
  on(): boolean;
  setOn(on: boolean): void;
  get(ledger: string, transfer: string): Thank | null;
  put(thank: Thank): void;
  drop(ledger: string, transfer: string): void;
  /** Every thank-you kept, the first due first. */
  all(): Thank[];
  /** The ledgers with automatic reminders. */
  autos(): Auto[];
  putAuto(auto: Auto): void;
  dropAuto(ledger: string): void;
  /** When each person was last reminded, everywhere. */
  marks(): { ledger: string; member: string; mark: Mark }[];
  putMark(ledger: string, member: string, mark: Mark): void;
  dropMark(ledger: string, member: string): void;
  wipe(): void;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** How long a payment marked by mistake can be taken back with nobody thanked for it. */
export const THANK_AFTER = 2 * MINUTE;
/** The most emails one account keeps, a person in two ledgers counted twice: far more than anyone splits bills with. */
export const MAX_PEOPLE = 500;
/** Nothing answered: tried again after this, and given up after so many times. */
const AGAIN = 10 * MINUTE;
const TRIES = 4;
/** The days' mails used up day after day: given up this long after it was asked for. */
const PATIENCE = 3 * DAY;
/** The same person thanked for the same sum in the same ledger within this is thanked once: a payment taken back and marked again. */
const ONCE = DAY;
/** How long one that went (or won't) is remembered: what the page says of it, and that it isn't sent twice. */
const KEEP = 30 * DAY;
/** How long it is remembered when somebody was reminded, in a ledger where it doesn't go by itself. */
const KEEP_MARKS = 90 * DAY;
/** How long a ledger with nothing new in it, and nobody to remind, is still looked at every day. */
const QUIET = 60 * DAY;
/** The most ledgers one account has automatic reminders in. */
export const MAX_AUTOS = 50;

/** The next day's mails, by the UTC day the counts go by, and a little into it. */
const tomorrow = (now: number) => (Math.floor(now / DAY) + 1) * DAY + 5 * MINUTE;
/** One that had to wait doesn't come in the night: from eight in the morning to ten in the evening in B.C. (UTC-7 all year). */
const byDay = (at: number) => {
  const hour = (at / (60 * MINUTE) + 17) % 24;
  return hour >= 8 && hour < 22 ? at : Math.ceil(at + ((32 - hour) % 24) * 60 * MINUTE);
};
/** With no mails left: when there are more (`again`, as the mail door says; it can be later the same day), or the next day's. */
export const later = (now: number, again?: number) => Math.min(tomorrow(now), again === undefined ? Infinity : Math.max(byDay(again), now + MINUTE));

/** How one stands, and in how long it goes (none, once it has gone or won't). */
export const standing = (t: Thank, now: number) => ({ state: t.state, in: t.state === "waiting" || t.state === "later" ? Math.max(0, t.due - now) : 0 });

export class ThanksRoom {
  constructor(private store: ThanksStore) {}

  people(): { people: Address[]; on: boolean } {
    return { people: this.store.people(), on: this.store.on() };
  }

  /**
   * Emails written down, one by one; past MAX_PEOPLE the first ones written down go. An empty one takes that person's
   * away: everywhere it was written down under that name; and if another of the same name would still lend theirs, it is
   * kept that this one has none. And whether thank-yous go by themselves, when that is said.
   */
  keep(people: Address[], on: boolean | undefined, now: number): void {
    people.forEach((p, i) => {
      this.another(p.ledger, p.member);
      if (p.email) return this.store.putPerson(p, now + i);
      const was = addressOf(this.store.people(), p.ledger, p.member, p.name)?.email;
      for (const a of this.store.people()) if ((a.ledger === p.ledger && a.member === p.member) || (a.email === was && nameKey(a.name) === nameKey(p.name))) this.store.dropPerson(a.ledger, a.member);
      if (addressOf(this.store.people(), p.ledger, p.member, p.name)) this.store.putPerson(p, now + i);
    });
    for (const old of this.store.people().slice(MAX_PEOPLE)) this.store.dropPerson(old.ledger, old.member);
    if (on !== undefined) this.store.setOn(on);
  }

  /**
   * Someone in a ledger the account started left their own email for it. Changed, or taken back (""), it is in the
   * account's other ledgers they left the same one in, too; and one who took theirs back isn't lent another's of the
   * same name here. (One the account wrote down itself is the account's to clear.) `was`: they had said they were
   * somebody else in it, and left it as them: it goes along, unless there is one for who they are already.
   */
  left(p: { ledger: string; member: string; name: string; email: string; was?: string }, now: number): void {
    const mine = (email: string): Address => ({ ledger: p.ledger, member: p.member, name: p.name, email, self: true });
    this.another(p.ledger, p.member);
    if (p.was !== undefined && p.was !== p.member) {
      const here = this.store.people().filter((a) => a.ledger === p.ledger);
      if (here.some((a) => a.member === p.was && a.self && a.email === p.email)) this.store.dropPerson(p.ledger, p.was);
      if (here.some((a) => a.member === p.member && a.email)) return;
    }
    const old = this.store.people().find((a) => a.self && a.email && a.ledger === p.ledger && a.member === p.member);
    const same = old ? this.store.people().filter((a) => a.self && a.email === old.email && nameKey(a.name) === nameKey(p.name)) : [];
    if (p.email) {
      for (const a of same) this.store.putPerson({ ...a, email: p.email }, now);
      this.store.putPerson(mine(p.email), now);
      for (const past of this.store.people().slice(MAX_PEOPLE)) this.store.dropPerson(past.ledger, past.member);
      return;
    }
    if (!old) return;
    for (const a of same) this.store.dropPerson(a.ledger, a.member);
    if (addressOf(this.store.people(), p.ledger, p.member, p.name)) this.store.putPerson(mine(""), now);
  }

  /** Another address for somebody of a ledger: that there was no sending to the last one says nothing of it. */
  private another(ledger: string, member: string): void {
    const { no, ...was } = this.mark(ledger, member);
    if (no !== undefined) this.store.putMark(ledger, member, was);
  }
  private mark(ledger: string, member: string): Mark {
    return this.store.marks().find((m) => m.ledger === ledger && m.member === member)?.mark ?? {};
  }

  /** Of these people of a ledger, whose email the account would like to be left (there is none written down for them there; nobody's, with thank-yous switched off), and who left theirs. */
  asks(ledger: string, members: string[]): { want: string[]; left: string[] } {
    const here = this.store.people().filter((a) => a.ledger === ledger);
    return { want: this.store.on() ? members.filter((id) => !here.some((a) => a.member === id && a.email)) : [], left: members.filter((id) => here.some((a) => a.member === id && a.self && a.email)) };
  }

  /** The account deleted a ledger: what its people left themselves goes with it (nobody could change theirs, or take it back, any more), and its automatic reminders. What the account wrote down stays. */
  ledgerGone(ledger: string): void {
    for (const a of this.store.people()) if (a.self && a.ledger === ledger) this.store.dropPerson(a.ledger, a.member);
    this.store.dropAuto(ledger);
    for (const m of this.store.marks()) if (m.ledger === ledger) this.store.dropMark(m.ledger, m.member);
  }

  /** Was this very email left for the account by its owner, in one of these ledgers? */
  hasLeft(email: string, ledgers: string[]): boolean {
    return this.store.people().some((a) => a.self && a.email === email && ledgers.includes(a.ledger));
  }

  /** Where to thank someone of a ledger: null when no email is kept for them, or when thank-yous are switched off and this one isn't asked for by hand. */
  emailOf(ledger: string, member: string, name: string, hand = false): string | null {
    return hand || this.store.on() ? (addressOf(this.store.people(), ledger, member, name)?.email ?? null) : null;
  }

  /**
   * The account got this payment: whoever made it is thanked in THANK_AFTER, or, asked for by hand, now. Asked
   * again, it is as it was (by hand, one still waiting goes now); one that couldn't go is tried afresh.
   */
  ask(ledger: string, transfer: string, lang: "zh" | "en", now: number, hand = false): Thank {
    const was = this.store.get(ledger, transfer);
    if (was && was.state !== "failed" && !(hand && was.state === "waiting")) return was;
    const thank: Thank = { ledger, transfer, lang, state: "waiting", due: hand ? now : now + THANK_AFTER, tries: 0, at: now, ...(hand ? { hand: true } : {}) };
    this.store.put(thank);
    return thank;
  }

  /** How one stands; null when there is none. */
  get(ledger: string, transfer: string): Thank | null {
    return this.store.get(ledger, transfer);
  }

  /** Those to send now, the first due first. */
  due(now: number): Thank[] {
    return this.store.all().filter((t) => (t.state === "waiting" || t.state === "later") && t.due <= now);
  }

  /** Has this person been thanked for this sum here a moment ago (the payment taken back, and marked again)? */
  thanked(ledger: string, who: string, amount: number, now: number): boolean {
    return this.store.all().some((t) => t.state === "sent" && t.ledger === ledger && t.who === who && t.amount === amount && now - t.at < ONCE);
  }

  /** What came of sending one. (Nothing is written down for one that went meanwhile: the account deleted.) */
  settle(thank: Thank, came: Outcome, now: number): void {
    if (!this.store.get(thank.ledger, thank.transfer)) return;
    const tries = thank.tries + 1;
    if (came.is === "gone") return this.store.drop(thank.ledger, thank.transfer);
    if (came.is === "sent") return this.store.put({ ...thank, state: "sent", tries, who: came.who, amount: came.amount });
    if (came.is === "full" && now - thank.at < PATIENCE) return this.store.put({ ...thank, state: "later", due: later(now, came.again) });
    if (came.is === "down" && tries < TRIES) return this.store.put({ ...thank, state: "waiting", tries, due: now + AGAIN });
    this.store.put({ ...thank, state: "failed", tries });
  }

  /** How the thank-yous for a ledger's payments stand, by payment. */
  of(ledger: string, now: number): Record<string, { state: ThankState; in: number }> {
    return Object.fromEntries(this.store.all().flatMap((t) => (t.ledger === ledger ? [[t.transfer, standing(t, now)]] : [])));
  }

  /** Automatic reminders in a ledger, as its page has them: after how many days (null: off), whom they leave out, and who was last reminded when. */
  auto(ledger: string): AutoState {
    const on = this.store.autos().find((a) => a.ledger === ledger);
    return { days: on?.days ?? null, skip: on?.skip ?? [], marks: Object.fromEntries(this.store.marks().flatMap((m) => (m.ledger === ledger ? [[m.member, m.mark]] : []))) };
  }

  /**
   * Switched on, or changed. Switched on afresh, whoever had theirs before can have one again. `told`: those the account
   * would hear of today, whom the page has just named, so it needn't be told of them by mail. False with too many ledgers.
   */
  autoOn(on: { ledger: string; days: number; lang: "zh" | "en"; skip: string[] }, told: string[], now: number): boolean {
    const autos = this.store.autos();
    const was = autos.find((a) => a.ledger === on.ledger);
    if (!was && autos.length >= MAX_AUTOS) return false;
    if (!was) {
      const { marks } = this.auto(on.ledger);
      const kept = afresh(marks);
      for (const member of Object.keys(marks)) if (kept[member]) this.store.putMark(on.ledger, member, kept[member]);
      else this.store.dropMark(on.ledger, member);
    }
    this.store.putAuto({ ...on, at: was?.at ?? now, look: autoTime(nextLook(now)), tries: 0 });
    this.told(on.ledger, told, now);
    return true;
  }

  autoOff(ledger: string): void {
    this.store.dropAuto(ledger);
  }

  /** Somebody of a ledger was reminded: by hand, or by itself; or there was no sending to their address (`no`). */
  reminded(ledger: string, member: string, how: "hand" | "self" | "no", now: number): void {
    const { no: _no, ...was } = this.mark(ledger, member);
    this.store.putMark(ledger, member, { ...was, [how]: now });
    const on = new Set(this.store.autos().map((a) => a.ledger));
    for (const { ledger: l, member: m, mark } of this.store.marks()) if (!on.has(l) && now - Math.max(mark.hand ?? 0, mark.self ?? 0, mark.told ?? 0) >= KEEP_MARKS) this.store.dropMark(l, m);
  }

  /** The account was told that these are to be reminded. */
  told(ledger: string, members: string[], now: number): void {
    for (const member of members) this.store.putMark(ledger, member, { ...this.mark(ledger, member), told: now });
  }

  /** Nothing has happened in a ledger for so long, and there is nobody to remind in it: it is over, and so are its automatic reminders. `last`: when something last did. */
  over(ledger: string, last: number, now: number): boolean {
    const auto = this.store.autos().find((a) => a.ledger === ledger);
    if (!auto || now - Math.max(last, auto.at) < QUIET) return false;
    this.store.dropAuto(ledger);
    return true;
  }

  /** The ledgers to look at now. */
  looks(now: number): Auto[] {
    return this.store.autos().filter((a) => a.look <= now);
  }

  /** One was looked at: again at the next day's hour; with no mails left, once there are more (`again`, as the mail door says); when something didn't answer, in a little while, a few times. (Nothing for one switched off meanwhile.) */
  looked(ledger: string, came: Looked, now: number, again?: number): void {
    const auto = this.store.autos().find((a) => a.ledger === ledger);
    if (!auto) return;
    const then = autoTime(nextLook(now));
    const soon = came === "down" && auto.tries + 1 < TRIES;
    this.store.putAuto({ ...auto, look: came === "full" ? Math.min(then, later(now, again)) : soon ? Math.min(then, now + AGAIN) : then, tries: soon ? auto.tries + 1 : 0 });
  }

  /** Those that went (or won't) long ago are forgotten. When to wake next: for the next one due, the next ledger to look at, or to forget; null when there is nothing. */
  next(now: number): number | null {
    let at: number | null = null;
    for (const a of this.store.autos()) at = Math.min(at ?? a.look, a.look);
    for (const t of this.store.all()) {
      const open = t.state === "waiting" || t.state === "later";
      if (!open && now - t.at >= KEEP) {
        this.store.drop(t.ledger, t.transfer);
        continue;
      }
      const then = open ? t.due : t.at + KEEP;
      at = at === null ? then : Math.min(at, then);
    }
    return at;
  }

  /** The account is deleted: its people, and every thank-you and reminder, go. */
  wipe(): void {
    this.store.wipe();
  }
}

/** A store that lives only as long as the test does. */
export function memoryThanksStore(): ThanksStore {
  const people = new Map<string, { person: Address; at: number }>();
  const thanks = new Map<string, Thank>();
  const autos = new Map<string, Auto>();
  const marks = new Map<string, { ledger: string; member: string; mark: Mark }>();
  let on = true;
  const at = (ledger: string, transfer: string) => `${ledger}/${transfer}`;
  return {
    people: () => [...people.values()].sort((a, b) => b.at - a.at).map((x) => ({ ...x.person })),
    putPerson: (p, when) => void people.set(at(p.ledger, p.member), { person: { ...p }, at: when }),
    dropPerson: (ledger, member) => void people.delete(at(ledger, member)),
    on: () => on,
    setOn(next) {
      on = next;
    },
    get: (ledger, transfer) => structuredClone(thanks.get(at(ledger, transfer))) ?? null,
    put: (t) => void thanks.set(at(t.ledger, t.transfer), structuredClone(t)),
    drop: (ledger, transfer) => void thanks.delete(at(ledger, transfer)),
    all: () => [...thanks.values()].sort((a, b) => a.due - b.due).map((t) => structuredClone(t)),
    autos: () => structuredClone([...autos.values()]),
    putAuto: (a) => void autos.set(a.ledger, structuredClone(a)),
    dropAuto: (ledger) => void autos.delete(ledger),
    marks: () => structuredClone([...marks.values()]),
    putMark: (ledger, member, mark) => void marks.set(at(ledger, member), structuredClone({ ledger, member, mark })),
    dropMark: (ledger, member) => void marks.delete(at(ledger, member)),
    wipe() {
      people.clear();
      thanks.clear();
      autos.clear();
      marks.clear();
      on = true;
    },
  };
}
