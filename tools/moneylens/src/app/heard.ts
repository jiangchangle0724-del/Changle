/**
 * Payments written down the moment they are made (assessment 1.39). The phone tells of each in a notice of its own; an
 * iPhone's Shortcut passes that on, the server keeps it sealed (src/server/inbox.ts), and here, on a device with the
 * vault open, it is read (src/core/notice.ts) and becomes a line like any other, until the statement comes and its own
 * line takes that one's place (settle.ts).
 *
 * Which account it is of: a notice says the last digits of a card, or what the phone calls it. The person is asked once
 * for each (`asks`), unless an account goes by those digits, or two notices of one payment (the phone's own wallet and
 * the bank's app) show it. One payment told of twice is one line; one that a statement has told of already is none.
 *
 * Nothing here touches the page or the network but for `listNotes` and `forgetNotes`, through the app's one door. Two
 * devices that read the same notices write the same lines: a line has its notice's own id.
 */
import type { Ask } from "./door";
import { accounts, BOOK, groupOf, imports, storedTxns } from "./ledger";
import { pairSavedMoves } from "./moves";
import { numbers } from "./relationships";
import { LONGEST, naming, sameName } from "../core/dedupe";
import { dayNumber, type Day } from "../core/dates";
import { fromBase64url, newId } from "../core/ids";
import { unconfirmed, type Account, type AccountKind, type Txn, type Wallet } from "../core/model";
import { PARTS, readNotice, type Notice, type Said, type Sum } from "../core/notice";
import { fold, tidy } from "../core/text";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";

/** A notice as it came: its id, when the server had it, and what it says. */
export type Note = { id: string; at: number; notice: Notice };
/** What a notice is of, as it calls it: the key it is known by, and the words for the person. */
export type Source = { key: string; says: string; last4?: string; wallet?: Wallet; card?: true; /** pay, transfers and cash, of an app that names no account: a bank account's, where what was bought can be a card's */ bank?: true };

const MINUTE = 60_000;
/** One notice passed on twice (two Shortcuts, or one that ran again). */
const TWICE = 20_000;
/** The wallet's notice and the bank's of one payment: how far apart they come, and how far when the shop is called the same. */
const TOGETHER = 3 * MINUTE, NAMED = 30 * MINUTE;
/** A statement has all there is of the days that are this far before its end. */
const LATE = 5;
/** What a rate of the day can be off by, the bank's own charge included: eight in a hundred. */
const RATE = 8;
/** The dollars a bare "$" can be. */
const DOLLARS: ReadonlySet<string> = new Set(["CAD", "USD", "AUD", "NZD", "HKD", "SGD", "TWD"]);

const calls = (words: string): string => fold(words).slice(0, 60);
/** A card the phone names itself, the last digits a bank's app gives, or, with neither, the app. */
export function sourceOf(notice: Notice, said: { last4?: string; card?: string; who?: string }): Source {
  const app = tidy(notice.app ?? "", 60), title = tidy(notice.title ?? "", 60), from = `${app} ${title}`;
  const wallet: Wallet | undefined = /支付宝|alipay/i.test(from) ? "alipay" : /微信|wechat|weixin/i.test(from) ? "wechat" : undefined;
  if (wallet && !said.last4) return { key: `app ${wallet}`, says: wallet === "alipay" ? "支付宝 Alipay" : "微信支付 WeChat Pay", wallet };
  if (said.card) return { key: `card ${calls(said.card)}`, says: said.card, card: true, ...(said.last4 ? { last4: said.last4 } : {}) };
  if (said.last4) return { key: `no ${said.last4}`, says: app, last4: said.last4 };
  const bank = /^(?:E-TRANSFER|DIRECT DEPOSIT|ATM WITHDRAWAL|INTEREST)\b/.test(said.who ?? "");
  return { key: ["app", calls(app), ...(bank ? ["bank"] : [])].filter(Boolean).join(" "), says: app, ...(bank ? { bank } : {}) };
}

/** Whether two sums can be one: the same amount, in one currency or where one only says "$". */
const agree = (a: Sum, b: Sum): boolean => a.amount === b.amount && (a.currency === b.currency || (a.currency === null && DOLLARS.has(b.currency!)) || (b.currency === null && DOLLARS.has(a.currency!)));
const alike = (a: string, b: string): boolean => sameName(naming(a), naming(b));

type Told = Extract<Said, { is: "money" }> & { note: Note; source: Source };
/** One payment, as one notice or two told of it. */
type Payment = { at: number; told: Told[] };

/** The notices of each payment together, the earliest first. */
function paymentsOf(told: readonly Told[]): Payment[] {
  const out: Payment[] = [];
  for (const one of told) {
    const same = out.find(({ told: others }) => {
      const near = others.filter((other) => other.way === one.way && other.sums.some((a) => one.sums.some((b) => agree(a, b))));
      if (!near.length) return false;
      const own = others.find((other) => other.source.key === one.source.key);
      // (two coffees at one price, one after the other, are two: only the very same words, seconds later, are one)
      if (own) return one.note.at - own.note.at <= TWICE && own.who === one.who;
      const apart = Math.min(...near.map((other) => Math.abs(one.note.at - other.note.at)));
      return apart <= TOGETHER || (apart <= NAMED && near.some((other) => alike(other.who, one.who)));
    });
    if (same) same.told.push(one);
    else out.push({ at: one.note.at, told: [one] });
  }
  return out;
}

export type Asked = {
  source: Source;
  /** how many payments wait for the answer, and the latest of them */
  n: number;
  last: { who: string; way: "out" | "in"; sum: Sum; at: number };
  /** the accounts it may be, the likeliest first */
  among: string[];
};
export type Unclear = { id: string; at: number; words: string; who: string; sum: Sum; source: Source; account: string | null };
export type WroteDown = {
  /** The lines written down now. */
  added: Txn[];
  /** The notices dealt with: the server need not keep them. */
  done: string[];
  asks: Asked[];
  unclear: Unclear[];
  /** Payments in a currency there is no rate for yet: they wait. */
  waits: number;
};
/**
 * What the page knows and this does not: the day a moment is in where the person is, and the day's exchange rates.
 * `deaf`: the sources the person does not want written down.
 */
export type Here = { dayOf: (at: number) => Day; rate: (amount: number, from: string, to: string, day: Day) => number | null; deaf: ReadonlySet<string> };

const open = (store: Store): Account[] => accounts(store).filter((a) => !a.closed);
/** The account a source is of: one the person has said, or the only one that goes by those digits. Null: nobody knows. */
export function accountOf(store: Store, source: Source, sums: readonly Sum[] = []): Account | null {
  const all = open(store), said = all.filter((a) => a.heard?.includes(source.key));
  if (said.length) return said[0]!;
  if (source.wallet) { const its = all.filter((a) => a.wallet === source.wallet); return its.length === 1 ? its[0]! : null; }
  if (!source.last4) return null;
  const found = all.filter((a) => !a.wallet && numbers(a as unknown as Value).includes(source.last4!));
  // (one number for two currencies: the one the payment was in)
  const fit = found.length > 1 ? found.filter((a) => sums.some((s) => s.currency === a.currency)) : found;
  return fit.length === 1 ? fit[0]! : null;
}

/** The accounts a source may be, the likeliest first: those whose names share a word with it, then cards for a card. */
function among(store: Store, source: Source): string[] {
  const words = fold(source.says).split(" ").filter((w) => w.length > 2), cash = (a: Account): boolean => a.wallet === "cash";
  const rank = (a: Account): number => words.filter((w) => fold(`${a.name} ${a.institution ?? ""}`).split(" ").includes(w)).length * 4 + (a.kind === "credit" ? 2 : a.kind === "chequing" ? 1 : 0) - (a.last4 && source.last4 ? 3 : 0);
  return open(store).filter((a) => !cash(a) && (!source.wallet || a.wallet === source.wallet)).map((a, i) => ({ a, i, r: rank(a) })).sort((x, y) => y.r - x.r || x.i - y.i).map(({ a }) => a.id);
}

/** An account goes by this name too from now on, and no other does. */
export function callIt(store: Store, account: string, source: Source): boolean {
  const all = open(store), into = all.find((a) => a.id === account);
  if (!into) return false;
  for (const a of all) if (a.id !== account && a.heard?.includes(source.key)) store.change(a.id, { heard: a.heard.filter((key) => key !== source.key) });
  return into.heard?.includes(source.key) || store.change(account, { heard: [...(into.heard ?? []), source.key].slice(-20) }).ok;
}

/** An account made for what a notice is of, by the name it has there; its id, or null where the vault takes no more. */
export function accountFor(store: Store, source: Source, name: string, kind: AccountKind, currency: string): string | null {
  const id = newId();
  const made = store.add("account", BOOK, { id, kind, currency, name, ...(source.last4 ? { last4: source.last4 } : {}), ...(source.wallet ? { wallet: source.wallet } : {}), heard: [source.key] });
  return made.ok ? id : null;
}

/**
 * What a payment was in the account's own money: as the notice says it, or, told in another currency only, worked out by
 * the day's rate (`about`). Null: there is no rate for it yet.
 */
function amountIn(account: Account, sums: readonly Sum[], day: Day, here: Here): { amount: number; about?: true; foreign?: { currency: string; amount: number } } | null {
  const own = sums.find((s) => s.currency === account.currency) ?? (DOLLARS.has(account.currency) ? sums.find((s) => s.currency === null) : undefined), other = sums.find((s) => s.currency !== null && s.currency !== account.currency);
  const foreign = other ? { foreign: { currency: other.currency!, amount: other.amount } } : {};
  if (own) return { amount: own.amount, ...foreign };
  const first = other ?? sums[0]!, told = here.rate(first.amount, first.currency ?? "CAD", account.currency, day);
  return told === null || told === 0 ? null : { amount: Math.abs(told), about: true, foreign: { currency: first.currency ?? "CAD", amount: first.amount } };
}

/**
 * Reads the notices and writes down what was paid, in the order it was. Call `flush` and `sync` afterwards, and only then
 * `forgetNotes` with what is `done`: a notice the server still has is found written down already the next time.
 */
export function writeDown(store: Store, notes: readonly Note[], here: Here): WroteDown {
  const out: WroteDown = { added: [], done: [], asks: [], unclear: [], waits: 0 }, told: Told[] = [], unclear: { note: Note; sums: Sum[]; source: Source }[] = [];
  for (const note of [...notes].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    const said = store.get(note.id) ? null : readNotice(note.notice);
    if (!said || said.is === "none") out.done.push(note.id);
    else if (said.is === "unclear") unclear.push({ note, sums: said.sums, source: sourceOf(note.notice, said) });
    else told.push({ ...said, note, source: sourceOf(note.notice, said) });
  }
  const payments = paymentsOf(told), asks = new Map<string, Asked>();
  const wrote = storedTxns(store).filter((l) => typeof l.heard?.at === "number");
  /**
   * The account of a payment; and what it is called elsewhere, learned where another notice of the same one says so: one
   * that came with it, or one that was written down before.
   */
  const whose = ({ at, told: all }: Payment): Account | null => {
    let known = all.map((one) => accountOf(store, one.source, one.sums)).find((a) => a !== null) ?? null;
    if (!known) {
      const twin = wrote.find((l) => Math.abs(l.heard!.at - at) <= TOGETHER && all.every((one) => one.source.key !== l.heard!.by && one.sums.some((s) => s.amount === Math.abs(l.heard!.was?.amount ?? l.amount)) && (one.way === "out") === (l.amount < 0)));
      known = (twin && open(store).find((a) => a.id === twin.account)) ?? null;
    }
    if (known) for (const one of all) if (!/^app(?: bank)?$/.test(one.source.key) && !accountOf(store, one.source, one.sums)) callIt(store, known.id, one.source);
    return known;
  };
  // (every payment asked first: what one teaches, the earlier ones of the same card are helped by too)
  for (const payment of payments) whose(payment);
  for (const payment of payments) {
    const account = whose(payment), [first] = payment.told as [Told, ...Told[]], ids = payment.told.map((one) => one.note.id);
    if (!account && payment.told.some((one) => here.deaf.has(one.source.key))) { out.done.push(...ids); continue; }
    if (!account) {
      const { source } = first, was = asks.get(source.key), last = { who: first.who, way: first.way, sum: first.sums[0]!, at: payment.at };
      asks.set(source.key, was ? { ...was, n: was.n + 1, last } : { source, n: 1, last, among: among(store, source) });
      continue;
    }
    const line = lineOf(store, account, payment, here);
    if (line === "waits") { out.waits++; continue; }
    if (line && !store.add("txn", groupOf(account.id), line as unknown as Value).ok) continue;
    if (line) out.added.push(line);
    out.done.push(...ids);
  }
  if (out.added.length) pairSavedMoves(store);
  out.asks = [...asks.values()].sort((a, b) => b.n - a.n || b.last.at - a.last.at);
  // (one that is not clear, beside another that is, of the same sum at the same time: that one said it)
  for (const { note, sums, source } of unclear) {
    if (here.deaf.has(source.key) || payments.some((p) => Math.abs(p.at - note.at) <= TOGETHER && p.told.some((one) => one.sums.some((a) => sums.some((b) => agree(a, b)))))) out.done.push(note.id);
    else out.unclear.push({ id: note.id, at: note.at, words: wordsOf(note.notice), who: tidy(note.notice.title || note.notice.body || "", 60), sum: sums[0]!, source, account: accountOf(store, source, sums)?.id ?? null });
  }
  return out;
}

/** What a notice said, in its own words, for the person to read. */
const wordsOf = (notice: Notice): string => PARTS.filter((part) => part !== "app").map((part) => tidy(notice[part] ?? "", 300)).filter((said) => said !== "").join(" · ").slice(0, 400);

/** The line a payment makes; null where it is written down or told of already; "waits" where there is no rate for it yet. */
function lineOf(store: Store, account: Account, { at, told }: Payment, here: Here): Txn | null | "waits" {
  const [first] = told as [Told, ...Told[]], day = here.dayOf(at), sums = told.flatMap((one) => one.sums);
  // (the wallet's own name for a shop is the plainest; a bank's may be cut short or in capitals)
  const named = told.find((one) => one.source.card) ?? first, money = amountIn(account, sums, day, here);
  if (!money) return "waits";
  const amount = first.way === "out" ? -money.amount : money.amount, who = named.who;
  const lines = storedTxns(store, account.id), keys = new Set(told.map((one) => one.source.key));
  // told of before: by another notice (the wallet's came, and the bank's some minutes later), or by this one, passed on twice
  const twin = lines.find(({ heard, amount: now, description }) => {
    if (typeof heard?.at !== "number" || (heard.was?.amount ?? now) !== amount) return false;
    const apart = Math.abs(heard.at - at);
    return keys.has(heard.by) ? apart <= TWICE && (heard.was?.description ?? description) === who : apart <= TOGETHER || (apart <= NAMED && alike(description, who));
  });
  if (twin) return null;
  // in a statement already: that payment is heard of now, and stands for no other
  const on = dayNumber(day), close = (l: Txn): boolean => l.amount === amount || (l.foreign?.amount !== undefined && l.foreign.currency === money.foreign?.currency && l.foreign.amount === money.foreign.amount)
    || (money.about === true && Math.sign(l.amount) === Math.sign(amount) && Math.abs(l.amount - amount) * 100 <= Math.abs(amount) * RATE && alike(l.description, who));
  const stated = lines.filter((l) => l.importId !== undefined && !l.heard && close(l)).map((l) => ({ l, later: dayNumber(l.posted) - on, like: alike(l.description, who) }))
    .filter(({ later, like }) => later >= -1 && later <= (like ? LONGEST : LATE)).sort((a, b) => Number(b.like) - Number(a.like) || Math.abs(a.later) - Math.abs(b.later))[0];
  if (stated) { store.change(stated.l.id, { heard: { at, by: first.source.key } }); return null; }
  // (and where the statement of that day is here, and does not have it, it was no payment: what was held, and let go)
  if (imports(store).some((i) => i.account === account.id && i.parser !== "scan" && i.from !== undefined && i.to !== undefined && day >= i.from && dayNumber(i.to) - on >= LATE)) return null;
  return { id: first.note.id, account: account.id, posted: day, amount, description: who, ...(money.foreign ? { foreign: money.foreign } : {}), heard: { at, by: first.source.key, ...(money.about ? { about: true as const } : {}) } };
}

/** One that was not clear, as the person says it was: money out or in, of an account. */
export function sayWhat(store: Store, one: Unclear, way: "out" | "in", account: string, who: string, here: Here): Txn | null {
  const held = open(store).find((a) => a.id === account);
  if (!held) return null;
  const line = lineOf(store, held, { at: one.at, told: [{ is: "money", way, sums: [one.sum], who, note: { id: one.id, at: one.at, notice: {} }, source: one.source }] }, here);
  return line && line !== "waits" && store.add("txn", groupOf(account), line as unknown as Value).ok ? line : null;
}

// ---- the server's end of it, through the app's one door

/** A notice as the server keeps it, sealed. */
export type SealedNote = { id: string; at: number; sealed: Uint8Array };
export type Waiting = { notes: SealedNote[]; more: boolean; /** when the last notice of any kind came, whatever it said; null: none yet */ last: number | null; /** and whether it was kept */ kept: boolean };

export async function listNotes(ask: Ask): Promise<Waiting | null> {
  const answer = await ask("inbox/notes", {});
  if (answer?.status !== 200 || answer.json.ok !== true || !Array.isArray(answer.json.notes)) return null;
  const notes = (answer.json.notes as unknown[]).flatMap((x): SealedNote[] => {
    const { id, at, sealed } = (x ?? {}) as Record<string, unknown>, bytes = typeof sealed === "string" ? fromBase64url(sealed) : null;
    return typeof id === "string" && Number.isSafeInteger(at) && bytes ? [{ id, at: at as number, sealed: bytes }] : [];
  });
  const { last, kept, more } = answer.json;
  return { notes, more: more === true, last: Number.isSafeInteger(last) ? last as number : null, kept: kept === true };
}

export async function forgetNotes(ask: Ask, ids: readonly string[]): Promise<boolean> {
  for (let i = 0; i < ids.length; i += 100) {
    const answer = await ask("inbox/notes/delete", { ids: ids.slice(i, i + 100) });
    if (answer?.status !== 200 || answer.json.ok !== true) return false;
  }
  return true;
}

/** What was sealed, as the notice it is: only the parts a notice can have, and only text. */
export function noticeIn(file: Uint8Array): Notice | null {
  try {
    const said: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(file));
    if (typeof said !== "object" || said === null || Array.isArray(said)) return null;
    return Object.fromEntries(PARTS.flatMap((part) => { const text = (said as Record<string, unknown>)[part]; return typeof text === "string" ? [[part, text] as const] : []; }));
  } catch { return null; }
}

/** Lines the phone wrote down that no statement has told of yet. */
export const waitingLines = (store: Store): Txn[] => storedTxns(store).filter(unconfirmed);
