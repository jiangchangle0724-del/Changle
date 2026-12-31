/**
 * 大家的邮箱, and thanking for a payment (Steve, 2026-12-24: 我希望我可以填写每个人的email，并且系统会记录。这样以后我点了结清之后，
 * 他们也会收到email，说谢谢已收到之类的). The phone's side of tools/split/src/room/thanks.ts; its screens are Mails.tsx.
 *
 *  - The book: the emails the signed-in account wrote down. It is asked for when a ledger opens and kept in memory only, so a
 *    phone somebody signs out on has none of it. What is written here counts at once, and goes to the account in turn; what
 *    couldn't get there yet (no signal) is kept on this phone until it has, for that account alone.
 *  - The payments that came in: each is told to the server once the tick itself has got there, and is kept on this phone until
 *    the server has answered (no signal, the page closed). The server waits two minutes, looks whether it still stands, and
 *    then mails whoever made it.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { Lang } from "../i18n";
import type { Ledger, Member } from "./core";
import { bookNet, mineNet, remindAllNet, thankNet, thanksNet } from "./net";
import { addressOf, contactOf, isEmail, keepContact, tidyEmail, type Address } from "./remind";
import { asBook, isRecord, isText, type RemindedAll, type Thanking } from "./shape";
import { heldOf, meOf } from "./store";
import { shown } from "./sync";
import { hearNow, sentAll } from "./syncing";

/**
 * The emails, the last one written down first; whether whoever pays is thanked by itself; and whether all of that is in the
 * account ("kept"), on its way there ("going"), or nothing answered and it goes when something does ("away").
 */
export type Book = { people: Address[]; on: boolean; is: "kept" | "going" | "away" };

/** The account signed in here, whose book it is. */
let whose: string | null = null;
/** What the server last said is in it; null when it hasn't been heard. */
let heard: Pick<Book, "people" | "on"> | null = null;
/** Written down here and not there yet, the last first; and the switch, as set here. And whether the last try at sending them got no answer. */
let unsent: Address[] = [];
let turned: boolean | null = null;
let away = false;
/** What the screens read: the server's with what is on its way there on top. */
let book: Book | null = null;

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const same = (a: Address, b: Address) => a.ledger === b.ledger && a.member === b.member;
const owing = () => unsent.length > 0 || turned !== null;

/** What isn't there yet, on this phone in case the page closes first. */
const UNSENT = "changle.split.mails.v1";
function keepUnsent() {
  try {
    if (whose && owing()) localStorage.setItem(UNSENT, JSON.stringify({ who: whose, people: unsent, on: turned }));
    else localStorage.removeItem(UNSENT);
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}
/** What this account wrote down on this phone and never got there. Another account's is let go of. */
function wasUnsent(account: string): { people: Address[]; on: boolean | null } {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(UNSENT) ?? "null");
    if (isRecord(kept) && kept.who === account) return { people: asBook({ people: kept.people, on: true })?.people ?? [], on: typeof kept.on === "boolean" ? kept.on : null };
    localStorage.removeItem(UNSENT);
  } catch {
    // (nothing kept, or it can't be read)
  }
  return { people: [], on: null };
}

function tell() {
  book = heard || owing() ? { people: [...unsent, ...(heard?.people ?? []).filter((a) => !unsent.some((u) => same(u, a)))], on: turned ?? heard?.on ?? true, is: !owing() ? "kept" : away ? "away" : "going" } : null;
  for (const l of listeners) l();
}

/** What is asked about it is asked one at a time, so an older answer never lands on top of a newer one. */
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(ask: () => Promise<T>): Promise<T> {
  const mine = turn.then(ask);
  turn = mine.catch(() => undefined);
  return mine;
}

/** Who is signed in here. Another account's book is let go of; and what this one's phone still has to tell goes. */
export function bookOf(account: string | null) {
  if (whose === account) return;
  whose = account;
  heard = null;
  const left = account ? wasUnsent(account) : { people: [], on: null };
  unsent = left.people;
  turned = left.on;
  away = false;
  thanks.clear();
  tell();
  if (!account) return;
  if (owing()) void send();
  void tellThanks();
}

/** Asked for; false when nothing answered. */
function look(): Promise<boolean> {
  const who = whose;
  looked = Date.now();
  return inTurn(async () => {
    if (!who || whose !== who) return false;
    const got = await bookNet.read();
    if (whose !== who || got.status !== 200 || !got.data) return false;
    heard = got.data;
    tell();
    return true;
  });
}

/** A ledger is open: its people's emails are asked for, and what couldn't go up goes when there is a signal again. */
export function useBookOpen(account: string | null) {
  useEffect(() => {
    bookOf(account);
    if (!account) return;
    void look();
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      void send();
      void tellThanks();
      lookAgain();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [account]);
}
/** When it was last asked for. */
let looked = 0;
/** Friends leave theirs as they come in (OwnMail.tsx): the book is asked for again where it is about to be used. Not within a few seconds of the last time. */
export function lookAgain() {
  if (!whose || Date.now() - looked < 4_000) return;
  void look();
}
/** Ledgers this visit has said who started them. */
const said = new Set<string>();
/** A ledger this phone's owner started is open, signed in: the server hears whose it is, once a visit, so that friends can leave their emails for them there. */
export function startedHere(ledger: string) {
  const h = heldOf(ledger);
  if (!whose || !h?.owner || !h.made || (h.acct && h.acct !== whose) || said.has(`${whose}/${ledger}`)) return;
  const as = `${whose}/${ledger}`;
  said.add(as);
  // (no answer: the next time it is opened)
  void mineNet.put(ledger, h.key, h.owner, meOf(ledger)).then((got) => got.status !== 200 && said.delete(as));
}
/** The book, as it is now; null while it isn't known (nobody signed in, no answer yet). */
export const useBook = (): Book | null => useSyncExternalStore(subscribe, () => book);

/** Emails written down ("" takes one away), and whether whoever pays is thanked by itself. It counts here at once. False when nothing answered: it goes once something does. */
export function writeDown(people: Address[], on?: boolean): Promise<boolean> {
  unsent = [...people, ...unsent.filter((u) => !people.some((p) => same(p, u)))];
  if (on !== undefined) turned = on;
  away = false;
  keepUnsent();
  tell();
  return send();
}
function send(): Promise<boolean> {
  const who = whose;
  return inTurn(async () => {
    if (!who || whose !== who) return false;
    const going = unsent;
    const on = turned;
    if (!owing()) return true;
    // (the last in the list is the last written down)
    const got = await bookNet.write({ ...(going.length ? { people: [...going].reverse() } : {}), ...(on === null ? {} : { on }) });
    if (whose !== who) return false;
    if (got.status !== 200 || !got.data) {
      away = true;
      tell();
      return false;
    }
    away = false;
    heard = got.data;
    unsent = unsent.filter((u) => !going.includes(u));
    if (turned === on) turned = null;
    keepUnsent();
    // (one this phone alone kept for a reminder is the account's now: remind.ts)
    for (const a of going) {
      const kept = contactOf(a.name);
      if (kept.email) keepContact(a.name, { ...kept, email: "" });
    }
    tell();
    return true;
  });
}

/**
 * What stands in someone's field to begin with, and where it is from: written down for them ("book"), or for someone of that
 * name in another ledger ("name"). Or it is only offered, until somebody says so: what this phone alone kept for a reminder
 * ("phone"), or their 收款方式, when that is an email ("pay").
 */
export function emailFor(ledger: Ledger, m: Member, now: Book | null): { email: string; from: "book" | "name" | "phone" | "pay" | null; /** they left it themselves (OwnMail.tsx) */ self?: true } {
  const at = now && addressOf(now.people, ledger.id, m.id, m.name);
  if (at) return { email: at.email, from: at.borrowed ? "name" : "book", ...(at.self ? { self: true } : {}) };
  const phone = tidyEmail(contactOf(m.name).email);
  if (isEmail(phone)) return { email: phone, from: "phone" };
  const pay = tidyEmail(m.pay ?? "");
  return isEmail(pay) ? { email: pay, from: "pay" } : { email: "", from: null };
}

/**
 * 提醒所有还没转的人 (Steve, 2026-12-24): the site mails each of them, at the address given, what they have left to transfer.
 * What was recorded here goes up first, so the mails say what the page does; and the account's list hears who they are in
 * the ledger, and that they started it when they did: whom they may remind hangs on that. What came of each, and when the
 * site has more mails if it had none left; or "away" when nothing answered, and "failed" when the server said no to all of
 * it (signed out meanwhile, say).
 */
export async function remindAll(ledger: string, people: { member: string; to: string }[], lang: Lang): Promise<RemindedAll | "away" | "failed"> {
  const h = (await hearNow(ledger)) ? heldOf(ledger) : undefined;
  if (!h) return "away";
  await mineNet.put(ledger, h.key, h.owner, meOf(ledger));
  const got = await remindAllNet(ledger, h.key, people, lang);
  return got.data ?? (got.status ? "failed" : "away");
}

// ---------- the payments that came in ----------

/** One to tell the server of: whose account, which payment, and when it was marked. `unsure`: no email of theirs was known here then, and they may have left it since the book was asked for. */
type Told = { who: string; ledger: string; transfer: string; lang: Lang; at: number; unsure?: true };
const KEPT = "changle.split.thanks.v1";
/** Not told within this, it isn't any more: a thank-you a week late is no news to anyone. */
const TOO_LATE = 3 * 86_400_000;
let told: Told[] | null = null;
const isTold = (x: unknown): x is Told => isRecord(x) && isText(x.who) && isText(x.ledger) && isText(x.transfer) && (x.lang === "zh" || x.lang === "en") && typeof x.at === "number" && (x.unsure === undefined || x.unsure === true);
function toTell(): Told[] {
  if (told) return told;
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "[]");
    told = Array.isArray(kept) ? kept.filter(isTold) : [];
  } catch {
    told = [];
  }
  return told;
}
function keep(next: Told[]) {
  told = next;
  try {
    if (next.length) localStorage.setItem(KEPT, JSON.stringify(next));
    else localStorage.removeItem(KEPT);
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}

/** Whom a payment's thank-you goes to, and where. `borrowed`: the address is from someone of that name in another ledger. */
export type Soon = { who: string; email: string; borrowed: boolean };

/** A payment came to this phone's owner, and was marked here: whoever made it is thanked by mail. Null when nobody will be (no email for them, switched off, nobody signed in). */
export function thankSoon(ledger: Ledger, payment: { id: string; from: string }, lang: Lang): Soon | null {
  const payer = ledger.members.find((m) => m.id === payment.from);
  if (!whose || !payer || (book && !book.on)) return null;
  const at = book && addressOf(book.people, ledger.id, payer.id, payer.name);
  // (friends leave theirs with whoever started the ledger)
  const unsure = !!book && !at;
  if (unsure && !heldOf(ledger.id)?.owner) return null;
  // (the book not heard yet: told all the same, and the server knows whether there is anywhere to send it)
  keep([...toTell(), { who: whose, ledger: ledger.id, transfer: payment.id, lang, at: Date.now(), ...(unsure ? { unsure } : {}) }]);
  void tellThanks();
  return at && { who: payer.name, email: at.email, borrowed: at.borrowed };
}

let telling: Promise<void> | null = null;
let again = false;
/** Every payment still to be told goes, one after the other. */
function tellThanks(): Promise<void> {
  again = true;
  telling ??= (async () => {
    while (again) {
      again = false;
      const who = whose;
      for (const t of toTell().filter((x) => x.who === who)) if (whose === who && (await tellOne(t))) keep(toTell().filter((x) => x !== t));
    }
  })().finally(() => {
    telling = null;
  });
  return telling;
}

/** True once there is nothing more to tell of it: the server has it, or has said why not, or it was taken back meanwhile. */
async function tellOne(t: Told): Promise<boolean> {
  if (Date.now() - t.at > TOO_LATE) return true;
  // (first an email written down a moment ago, and the tick itself)
  if (owing() && !(await send())) return false;
  if (!(await sentAll(t.ledger, 20_000))) return !heldOf(t.ledger);
  const h = heldOf(t.ledger);
  const entry = h && shown(h).entries.find((e) => e.id === t.transfer);
  if (!h || !entry || entry.gone) return true;
  if (t.unsure) {
    if (!(await look())) return false;
    const payer = entry.kind === "transfer" ? shown(h).members.find((m) => m.id === entry.from) : undefined;
    if (!payer || !book || !addressOf(book.people, t.ledger, payer.id, payer.name)) return true;
  }
  const got = await thank(t.ledger, h.key, t.transfer, t.lang, false);
  // (no answer, signed out meanwhile, or a server from before there was this: another time)
  return got.status !== 0 && got.error !== "signin" && got.error !== "notfound";
}

/** Told to the server. An account's list that doesn't know yet who they are in the ledger is told that, and asked again. */
function thank(ledger: string, key: string, transfer: string, lang: Lang, hand: boolean) {
  return inTurn(async () => {
    let got = await thankNet(ledger, key, transfer, lang, hand);
    if (got.error === "me") {
      await mineNet.put(ledger, key, heldOf(ledger)?.owner, meOf(ledger));
      got = await thankNet(ledger, key, transfer, lang, hand);
    }
    if (got.data) {
      thanks.set(ledger, { ...thanks.get(ledger), [transfer]: got.data });
      tell();
    }
    return got;
  });
}

/** Thanked by hand, from the payment itself: it goes now. How it stands then; null when nothing answered or it couldn't be asked. */
export async function thankNow(ledger: string, transfer: string, lang: Lang): Promise<Thanking["state"] | null> {
  if (owing() && !(await send())) return null;
  if (!(await sentAll(ledger, 8_000))) return null;
  const h = heldOf(ledger);
  const got = h && (await thank(ledger, h.key, transfer, lang, true));
  return got?.data?.state ?? null;
}

// ---------- how they stand ----------

const thanks = new Map<string, Record<string, Thanking>>();

function lookAt(ledger: string): Promise<boolean> {
  const who = whose;
  return inTurn(async () => {
    if (!who || whose !== who) return false;
    const got = await thanksNet(ledger);
    if (whose !== who || got.status !== 200 || !got.data) return false;
    thanks.set(ledger, got.data);
    tell();
    return true;
  });
}

/** How the thank-yous for a ledger's payments stand, by payment; asked for while `wanted`, and again as one is due. Null until that is known. */
export function useThanks(ledger: string, wanted: boolean): Record<string, Thanking> | null {
  const now = useSyncExternalStore(subscribe, () => thanks.get(ledger) ?? null);
  useEffect(() => {
    if (wanted) void lookAt(ledger);
  }, [ledger, wanted]);
  const waiting = Object.values(now ?? {}).filter((t) => t.state === "waiting");
  const next = waiting.length ? Math.min(...waiting.map((t) => t.due)) : null;
  useEffect(() => {
    if (!wanted || next === null) return;
    // (a few seconds after it is due; late already, it is being tried again)
    let timer = 0;
    let live = true;
    const wait = () => {
      const left = next - Date.now();
      timer = window.setTimeout(() => void lookAt(ledger).then((ok) => !ok && live && wait()), left > -10_000 ? Math.max(left, 0) + 5_000 : 60_000);
    };
    wait();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [ledger, wanted, now]);
  return now;
}

/** What a payment taken back does to its thank-you: it won't go after all ("off"), or it has gone already ("sent"). Null when there was none, or it was due and this phone hasn't heard whether it went. */
export function thankedFor(ledger: string, transfer: string): "off" | "sent" | null {
  if (toTell().some((t) => t.ledger === ledger && t.transfer === transfer)) return "off";
  const at = thanks.get(ledger)?.[transfer];
  if (at?.state === "sent") return "sent";
  return at && at.state !== "failed" && Date.now() < at.due ? "off" : null;
}
