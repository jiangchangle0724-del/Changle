/**
 * A line the person enters by hand (Steve, 24 December 2026: "也可以手动加一些账单比如说付的现金之类的"): what was paid in cash,
 * above all, which no statement ever says. Cash has an account of its own in each currency, made the first time something
 * is paid with it; its lines count like any other's, and what is left in the wallet is only known if the person says.
 */
import { classify } from "../core/classify";
import { addDays, daysBetween, type Day } from "../core/dates";
import { newId } from "../core/ids";
import { unconfirmed, type Account, type Txn } from "../core/model";
import { plain } from "../core/marks";
import { tidy } from "../core/text";
import type { Store } from "../vault/sync";
import { everyday } from "./everyday";
import { suggest } from "./suggest";
import { accounts, BOOK, bookOf, txns } from "./ledger";
import { addLine, removeLine, type Entered } from "./transactions";

/** What it was paid with: an account kept here, or cash in a currency. */
export type PaidWith = { account: string } | { cash: string };
/** The open account cash in this currency is kept in, if there is one yet. */
export const cashIn = (store: Store, currency: string): Account | undefined => accounts(store).find((a) => a.wallet === "cash" && !a.closed && a.currency === currency);

/**
 * What a line entered by hand is filed under by its words: by itself (`sure`), as any line is, or by what the quick sort
 * would offer for it or the word for it says ("lunch"), which goes into the line when the person lets it stand. Null for none.
 */
export function guessedFor(store: Store, description: string, amount: number, posted: Day): { category: string; sure: boolean } | null {
  const words = tidy(description, 201);
  if (words === "") return null;
  const line = { id: "", account: "", posted, amount, description: words }, found = classify(line, bookOf(store)).category;
  if (found) return { category: found, sure: true };
  const offered = suggest(line, store)[0]?.category ?? everyday(words, amount < 0);
  return offered && bookOf(store).categories.some((c) => c.id === offered) ? { category: offered, sure: false } : null;
}

/** The card somebody means who says "by card" and not which: the one that was used last. */
export function cardLast(store: Store): Account | undefined {
  const cards = accounts(store).filter((a) => a.kind === "credit" && !a.closed), last = new Map(cards.map((a) => [a.id, ""]));
  if (cards.length > 1) for (const line of txns(store)) if (line.posted > (last.get(line.account) ?? "\uffff")) last.set(line.account, line.posted);
  return cards.sort((a, b) => (last.get(a.id)! < last.get(b.id)! ? 1 : -1))[0];
}

/** `made`: the account for cash, when it was made for this line. `cash`: what to call it, in the person's language. */
export function enter(store: Store, line: Omit<Entered, "account"> & { by: PaidWith }, cash: string, today: Day): { ok: true; id: string; account: string; made?: string } | { ok: false; why: "unknown" | "invalid" | "full" } {
  const { by, ...rest } = line;
  let account = "account" in by ? by.account : cashIn(store, by.cash)?.id, made: string | undefined;
  if (account === undefined && "cash" in by) {
    if (!/^[A-Z]{3}$/.test(by.cash)) return { ok: false, why: "invalid" };
    const taken = new Set(accounts(store).map((a) => plain(a.name)));
    let name = cash;
    for (let n = 2; taken.has(plain(name)); n++) name = `${cash} ${n}`;
    made = account = newId();
    const added = store.add("account", BOOK, { id: made, kind: "chequing", currency: by.cash, name, wallet: "cash" });
    if (!added.ok) return { ok: false, why: added.why === "full" ? "full" : "invalid" };
  }
  const added = addLine(store, { ...rest, account: account! }, today);
  if (added.ok) return { ok: true, id: added.id, account: account!, ...(made ? { made } : {}) };
  // (all of it or none of it: no empty account is left behind)
  if (made) store.remove(made);
  return added;
}

/** A line entered by hand before, to be entered again with a tap: what it was, how much, how paid, and filed under what. */
export type Before = { description: string; amount: number; currency: string; by: PaidWith; category: string | null };
/** The latest ones, each thing once (by its name, and which way the money went), from accounts still kept. */
export function enteredBefore(store: Store, most: number): Before[] {
  const held = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a])), seen = new Set<string>(), found: Before[] = [];
  const lines = txns(store).filter((l) => l.importId === undefined && !unconfirmed(l) && held.has(l.account) && !l.splits?.length).sort((a, b) => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? 1 : -1));
  for (const line of lines) {
    const key = `${line.amount < 0} ${plain(line.description)}`, account = held.get(line.account)!;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ description: line.description, amount: line.amount, currency: account.currency, by: account.wallet === "cash" ? { cash: account.currency } : { account: account.id }, category: line.category ?? null });
    if (found.length === most) break;
  }
  return found;
}

/** Several lines at once, all of them or none: what somebody said in one breath (say.ts). */
export function enterAll(store: Store, lines: readonly { line: Parameters<typeof enter>[1]; cash: string }[], today: Day): { ok: true; saved: { id: string; account: string; made?: string }[] } | { ok: false; why: string } {
  const saved: { id: string; account: string; made?: string }[] = [];
  for (const { line, cash } of lines) {
    const one = enter(store, line, cash, today);
    if (!one.ok) { for (const back of saved.reverse()) takeOut(store, back); return one; }
    saved.push({ id: one.id, account: one.account, ...(one.made ? { made: one.made } : {}) });
  }
  return { ok: true, saved };
}

const DOLLARS = new Set(["CAD", "USD", "AUD", "HKD", "SGD", "TWD", "NZD"]);
/** Someone who paid in another money so many days before or after is away, it can be supposed. */
const AWAY = 10;
/**
 * What a receipt that does not say is in: what cash was in around that day, where that is another country's (and what its
 * sign allows); else what everything is told in.
 */
export function cashThen(store: Store, day: Day, main: string, dollars = false): string {
  const of = new Map(accounts(store).filter((a) => a.wallet === "cash").map((a) => [a.id, a.currency])), off = (l: Txn): number => Math.abs(daysBetween(l.posted, day));
  const near = txns(store).filter((l) => l.importId === undefined && of.has(l.account) && off(l) <= AWAY).sort((a, b) => off(a) - off(b) || (a.posted < b.posted ? 1 : -1))[0], then = near && of.get(near.account)!;
  return then && (!dollars || DOLLARS.has(then)) ? then : dollars && !DOLLARS.has(main) ? "CAD" : main;
}

/** A card's line comes so many days after what it was for, at most. */
const LATE = 7;
/** A line that may be what this receipt is of: as much, in that money, out of an open account on that day or within a week of it. The nearest. */
export function heldAlready(store: Store, { amount, currency, day }: { amount: number; currency: string; day: Day }): Txn | undefined {
  const open = new Set(accounts(store).filter((a) => !a.closed && a.currency === currency).map((a) => a.id)), off = (t: Txn): number => Math.min(...[t.date, t.posted].flatMap((d) => (d === undefined ? [] : [daysBetween(day, d) < 0 ? 2 - 3 * daysBetween(day, d) : daysBetween(day, d)])));
  return txns(store).filter((t) => t.amount === -amount && open.has(t.account) && t.pair === undefined && t.posted >= addDays(day, -1) && t.posted <= addDays(day, LATE)).sort((a, b) => off(a) - off(b) || (a.id < b.id ? -1 : 1))[0];
}

/** Takes back a line just entered, and the account made for it when nothing else is in it. */
export function takeOut(store: Store, entered: { id: string; made?: string }): boolean {
  if (!removeLine(store, entered.id).ok) return false;
  if (entered.made && !txns(store, entered.made).length) store.remove(entered.made);
  return true;
}
