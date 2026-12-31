/**
 * 催一下 (2026-11-27, Steve's ask): a friendly reminder to someone who still owes this phone's owner,
 * sent by text or email from the phone's own Messages or Mail (sms:, mailto:) or copied for any
 * other app. It goes from the owner's own number or address, costs nothing, and the site sends
 * nothing. Each person's phone is kept on this phone only, by name (so it carries over to that person
 * in the owner's other ledgers), never in the ledger: nobody else ever sees it. So is their email while
 * nobody is signed in. Signed in, it is kept in the account (Steve, 2026-12-24: 大家的邮箱, mailbook.ts),
 * and the site sends the mail itself: a reminder, and a thank-you once their money is in.
 */
import type { Lang } from "../i18n";
import { say, SENTENCE_SAYS } from "./words";

export type Contact = { phone: string; email: string };

/** What a reminder says: the debt, then (when there are) what is added when it waits, how to pay and where the ledger is to look at. */
export type Reminder = {
  who: string;
  ledger: string;
  amount: string;
  /** whom it is to be transferred to, when that isn't whoever sends the reminder (owing.ts) */
  to?: string;
  /** more than one transfer: each, to whom, how much, and how they take money (`amount` is all of it) */
  each?: { to: string; amount: string; pay?: string }[];
  /** whose is in it, when they pay for somebody else too (owing.ts, withThem) */
  with?: string;
  /** about 利息, when the ledger has it (interest.ts, lateAsk) */
  late?: string;
  pay?: string;
  link?: string | null;
};

const MINUTE = 60_000;
/**
 * With no mails left, from when one can go again, as it is said: when the site has more (the server says; without that, as
 * the mail service's next day begins, UTC's), and up to the five minutes after it.
 */
export const mailsAgain = (more: number | undefined, now: number) => Math.ceil((more ?? (Math.floor(now / (1440 * MINUTE)) + 1) * 1440 * MINUTE) / (5 * MINUTE)) * 5 * MINUTE;

const CONTACTS = "lazysusan.split.contacts.v1";
const REMINDED = "lazysusan.split.reminded.v1";
/** The most people kept: past it, the ones least lately kept go. */
const MAX_KEPT = 300;

/** This phone's storage, or none (a browser that keeps nothing, or a test). */
type Store = Pick<Storage, "getItem" | "setItem">;
const here = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

const read = <T>(store: Store | null, name: string): Record<string, T> => {
  try {
    const kept: unknown = JSON.parse(store?.getItem(name) ?? "{}");
    return kept && typeof kept === "object" && !Array.isArray(kept) ? (kept as Record<string, T>) : {};
  } catch {
    return {};
  }
};
const write = (store: Store | null, name: string, value: Record<string, unknown>) => {
  try {
    store?.setItem(name, JSON.stringify(value));
  } catch {
    // full, or a browser that keeps nothing: the reminder still goes, only unremembered
  }
};

/** A name as contacts are kept by, here and in an account (tools/split/src/room/thanks.ts): the same person however it is spaced or cased. */
export const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** The phone and email kept for someone of this name (empty when none). */
export function contactOf(name: string, store: Store | null = here()): Contact {
  const kept = read<Partial<Contact>>(store, CONTACTS)[nameKey(name)];
  return { phone: typeof kept?.phone === "string" ? kept.phone : "", email: typeof kept?.email === "string" ? kept.email : "" };
}

/** Keeps someone's phone and email (both empty: they are forgotten). The latest kept last, so the oldest go first past MAX_KEPT. */
export function keepContact(name: string, c: Contact, store: Store | null = here()): void {
  const all = read<Contact>(store, CONTACTS);
  const key = nameKey(name);
  delete all[key];
  const phone = c.phone.trim().slice(0, 30);
  const email = c.email.trim().slice(0, 120);
  if (phone || email) all[key] = { phone, email };
  write(store, CONTACTS, Object.fromEntries(Object.entries(all).slice(-MAX_KEPT)));
}

/** When this phone last reminded someone of a ledger (null: never). */
export function remindedAt(ledger: string, member: string, store: Store | null = here()): number | null {
  const at = read<number>(store, REMINDED)[`${ledger}/${member}`];
  return typeof at === "number" && Number.isFinite(at) ? at : null;
}

export function markReminded(ledger: string, member: string, at: number, store: Store | null = here()): void {
  const all = read<number>(store, REMINDED);
  delete all[`${ledger}/${member}`];
  all[`${ledger}/${member}`] = at;
  write(store, REMINDED, Object.fromEntries(Object.entries(all).slice(-MAX_KEPT)));
}

/** A phone number a text can go to: seven to fifteen digits, a + in front at most, spaces, dots, dashes and brackets between. */
export const isPhone = (s: string) => /^\+?[\d\s().-]+$/.test(s.trim()) && /^\d{7,15}$/.test(s.replace(/\D/g, ""));

/** 大家的邮箱: an email an account wrote down, for which person of which ledger, under which name there. "" says they have none, where one would be borrowed. `self`: they left it themselves, as they came into the ledger (OwnMail.tsx). */
export type Address = { ledger: string; member: string; name: string; email: string; self?: true };

/**
 * Where to write to someone of a ledger, by an account's emails (`book`, the last one written down first): the one written
 * down for them there; or else the last one written down for anyone of that name in any ledger (`borrowed`: usually the same
 * person, but Steve can know two Amys). Null when there is none. The phones and the server (tools/split,
 * src/room/thanks.ts) both ask here, so a mail goes where the page said it would.
 */
export function addressOf(book: Address[], ledger: string, member: string, name: string): { email: string; borrowed: boolean; self?: true } | null {
  const own = book.find((a) => a.ledger === ledger && a.member === member);
  if (own) return own.email ? { email: own.email, borrowed: false, ...(own.self ? { self: true } : {}) } : null;
  const key = nameKey(name);
  const other = book.find((a) => a.email && nameKey(a.name) === key);
  return other ? { email: other.email, borrowed: true, ...(other.self ? { self: true } : {}) } : null;
}

/** An email address a mail can go to (no more than the plain kind: nothing an address line could take as something else). */
export const isEmail = (s: string) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s.trim()) && s.trim().length <= 120;

/**
 * What was typed or pasted for someone's email, as an email: taken out of "Mia Li <mia@example.com>", a Chinese keyboard's ＠
 * and 。 put right, no spaces, small letters. With no email in it, it is left to be looked at again.
 */
export function tidyEmail(typed: string): string {
  const flat = typed.normalize("NFKC").replace(/。/g, ".").trim();
  return (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/.exec(flat)?.[0] ?? flat.replace(/\s+/g, "")).toLowerCase();
}

/** The number as a phone dials it: its digits, with the + in front if it had one. */
export const dialOf = (s: string) => `${s.trim().startsWith("+") ? "+" : ""}${s.replace(/\D/g, "")}`;

/** The reminder itself, friendly: the debt, then how to pay and where to look, each on a line of its own. */
export function reminderText(r: Reminder, lang: Lang): string {
  const said = { who: r.who, ledger: r.ledger, amount: r.amount };
  return [
    r.each ? say(lang, "remindTextMany", { ...said, n: r.each.length }) : r.to ? say(lang, "remindTextFor", { ...said, to: r.to }) : say(lang, "remindText", said),
    ...(r.each ?? []).map(({ to, amount, pay }) => (pay ? say(lang, "remindTextEachPay", { to, amount, pay }) : say(lang, "remindTextEach", { to, amount }))),
    ...(r.with ? [r.with] : []),
    ...(r.late ? [r.late] : []),
    ...(r.pay ? [r.to ? say(lang, "planPay", { who: r.to, pay: r.pay }) : say(lang, "remindTextPay", { pay: r.pay })] : []),
    ...(r.link ? [say(lang, "remindTextLink", { link: r.link })] : []),
  ].join("\n");
}

/** Who a mail says it is from: their name in the ledger; or the account's, for someone who is only 我 there. */
export const signedBy = (there: string, account: string) => (SENTENCE_SAYS.me.some((x) => nameKey(x) === nameKey(there)) && account.trim() ? account.trim() : there);

/**
 * The reminder as the site mails it (Steve, 2026-11-27: 两清's server sends it, tools/split, from
 * hello@changle.ca): the subject, then the reminder with a line saying who it is from and that a
 * reply reaches them. The 查看链接 isn't in the text: the mail has it as its button. `from`: their
 * name in the ledger, as the one reminded knows them. `after`: it goes by itself, this many days on
 * (autoplan.ts), and the line says so.
 */
export function mailOf(r: Reminder & { from: string; after?: number }, lang: Lang): { subject: string; text: string } {
  const { from, after } = r;
  const by = after === undefined ? say(lang, "remindMailBy", { from }) : `${say(lang, "autoMailBy", { from, days: after === 1 ? say(lang, "lateDaysOne") : say(lang, "lateDaysMany", { n: after }) })}\n${say(lang, "autoMailPaid", { from })}`;
  return {
    subject: say(lang, "remindSubject", { ledger: r.ledger }),
    text: `${reminderText({ ...r, link: null }, lang)}\n\n${by}`,
  };
}

/**
 * 收到钱，发邮件谢谢 (Steve, 2026-12-24): what goes to whoever made a payment, from whoever got it (`from`), in the same frame
 * as a reminder: how much for which ledger, and that they are done when nothing more is to come from them. `amount`: what
 * they paid, interest and all.
 */
export function thanksOf(t: { who: string; from: string; ledger: string; amount: string; square: boolean }, lang: Lang): { subject: string; text: string } {
  return {
    subject: say(lang, "thanksSubject", { ledger: t.ledger }),
    text: `${say(lang, "thanksText", { who: t.who, ledger: t.ledger, amount: t.amount })}\n${say(lang, t.square ? "thanksSquare" : "thanksLine")}\n\n${say(lang, "remindMailBy", { from: t.from })}`,
  };
}

/** The phone's Messages, to this number, with the reminder written ("?&body=": the way both iPhone and Android take it). */
export const smsHref = (phone: string, text: string) => `sms:${dialOf(phone)}?&body=${encodeURIComponent(text)}`;

/** The phone's Mail, to this address, with a subject and the reminder written. */
export const mailHref = (email: string, subject: string, text: string) => `mailto:${email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
