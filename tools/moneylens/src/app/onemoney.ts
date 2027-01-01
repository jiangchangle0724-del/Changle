/**
 * Accounts in more than one currency, told in one (Steve, 24 December 2026). A line, a balance and a budget stay as they
 * were saved, in their own currency; for a sum each is told in the currency the person lives in, at the rate of its day
 * (core/rates.ts), so that a meal paid for in yuan is part of what the month came to.
 *
 * `inOne` hands out the same book with every amount told so: whatever adds up lines reads that and needs to know of
 * nothing else. With one currency, with no rates at hand (offline, never asked before), or when the person wants them
 * apart, it is the book itself, and each currency is summed by itself as before.
 */
import { isDay, type Day } from "../core/dates";
import { newId } from "../core/ids";
import type { Account, Txn } from "../core/model";
import { isMinor } from "../core/money";
import type { RateTable } from "../core/rates";
import type { Json, Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { accounts, BOOK, storedTxns } from "./ledger";
import { onceFor, turnAll } from "./once";
import type { Changed } from "./transactions";

/** What the person chose: the currency sums are told in, and whether each is to be kept apart after all. */
export type Money = { main: string; apart: boolean; chosen: boolean };

const timeOf = (made: unknown): number => (typeof made === "string" ? Date.parse(made) : NaN);
const isCode = (x: unknown): x is string => typeof x === "string" && /^[A-Z]{3}$/.test(x);

/** The newest choice that counts; without one, Canadian dollars when any account is in them, or else the currency of most lines. */
export const moneyOf = (store: Store): Money => onceFor(store, "money", (): Money => {
  let newest: Value | undefined;
  for (const v of store.list("money")) if (isCode(v.main) && timeOf(v.made) <= 8.64e15 && (!newest || timeOf(v.made) > timeOf(newest.made) || (timeOf(v.made) === timeOf(newest.made) && v.id < newest.id))) newest = v;
  if (newest) return { main: newest.main as string, apart: newest.apart === true, chosen: true };
  const held = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a.currency])), codes = new Set(held.values());
  if (codes.size === 0 || codes.has("CAD")) return { main: "CAD", apart: false, chosen: false };
  const count = new Map<string, number>([...codes].map((code) => [code, 0]));
  for (const { account } of storedTxns(store)) if (held.has(account)) count.set(held.get(account)!, count.get(held.get(account)!)! + 1);
  return { main: [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0], apart: false, chosen: false };
});

/** Keeps the person's choice: the record there is, changed, or a first one. */
export function setMoney(store: Store, next: { main: string; apart: boolean }): Changed {
  if (!isCode(next.main)) return { ok: false, why: "invalid" };
  const kept = store.list("money").sort((a, b) => (timeOf(b.made) || 0) - (timeOf(a.made) || 0))[0];
  const fields = { main: next.main, apart: next.apart || undefined, made: new Date(Math.max(Date.now(), (timeOf(kept?.made) || 0) + 1)).toISOString() };
  const done = kept ? store.change(kept.id, fields) : store.add("money", BOOK, { id: newId(), main: fields.main, made: fields.made, ...(next.apart ? { apart: true } : {}) });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}

/** The years there have to be rates of to tell this book in one currency; none when there is nothing to tell. */
export function yearsWanted(store: Store, today: Day): number[] {
  const { main, apart } = moneyOf(store), other = new Set(accounts(store).filter((a) => a.currency !== main).map((a) => a.id));
  if (apart || !other.size) return [];
  const last = Number(today.slice(0, 4));
  // (the first days of a year go by the last rate of the one before)
  let first = today.slice(5) < "01-10" ? last - 1 : last;
  // (with a main currency that is not the Canadian dollar, every line of the others is told through it: the same years)
  for (const { account, posted } of storedTxns(store)) if (other.has(account) && isDay(posted)) first = Math.min(first, Number(posted.slice(0, 4)));
  return Array.from({ length: Math.min(last - first + 1, 60) }, (_, i) => last - i);
}

let table: RateTable | null = null, version = 0;
/** The rates to go by from now on (web/app/ui/rates.ts); null for none. */
export function goBy(next: RateTable | null): void {
  if (next !== table) (table = next), version++, turnAll();
}
/** The last day there is a rate of. */
export const ratesTo = (): Day | null => table?.to ?? null;
/** What one of a currency was worth in another on a day, as a figure to show; null when there is no rate. */
export function rateOf(from: string, to: string, day: Day): number | null {
  const a = table?.on(from, day) ?? null, b = table?.on(to, day) ?? null;
  return a !== null && b !== null ? a / b : null;
}
/** An amount of one currency told in another on a day, in its smallest units; null when there is no rate. */
export const toldOn = (amount: number, from: string, to: string, day: Day): number | null => table?.told(amount, from, to, day) ?? null;

/** `others`: the currencies told in `main`; an amount in any other stays as it is. */
type One = { raw: Store; main: string; others: ReadonlySet<string>; told: (amount: number, currency: string, day: Day) => number };
/** What each book told in one currency is told from. */
const ones = new WeakMap<Store, One>();
const views = new WeakMap<Store, { key: string; view: Store }>();

/** The book as it is kept, each line in its own currency. */
export const rawOf = (store: Store): Store => ones.get(store)?.raw ?? store;
/** How a book is told in one currency; null for one that is not. */
export const oneOf = (store: Store): One | null => ones.get(store) ?? null;

/** A line's money told in one currency: its amount and its parts, which still add up to it. */
function toldLine<T extends { amount: number; posted: Day; date?: Day; splits?: Txn["splits"] }>(line: T, currency: string, told: One["told"]): Pick<T, "amount" | "splits"> {
  // (what it was worth on the day of the purchase itself, where the statement gives one)
  const day = line.date !== undefined && isDay(line.date) ? line.date : line.posted, amount = told(line.amount, currency, day);
  if (!line.splits?.length) return { amount };
  let left = amount;
  const splits = line.splits.map((part, i) => {
    const own = i === line.splits!.length - 1 ? left : told(part.amount, currency, day);
    left -= own;
    return { ...part, amount: own };
  });
  return { amount, splits };
}

/** The same book, its amounts told in the person's own currency (see above); the book itself when there is nothing to tell, or nothing to tell it by. */
export function inOne(store: Store): Store {
  if (ones.has(store)) return store;
  const { main, apart } = moneyOf(store), rates = table;
  if (apart || !rates?.has(main)) return store;
  // (one there are no rates of stays by itself, beside the rest)
  const others = new Set(accounts(store).map((a) => a.currency).filter((code) => code !== main && rates.has(code)));
  if (!others.size) return store;
  const key = `${version} ${main} ${[...others].sort().join()}`, had = views.get(store);
  if (had?.key === key) return had.view;
  const one: One = { raw: store, main, others, told: (amount, currency, day) => (others.has(currency) ? rates.told(amount, currency, main, day) ?? 0 : amount) };
  const view = viewOf(store, one, rates.to ?? "");
  views.set(store, { key, view });
  ones.set(view, one);
  return view;
}

/** What the telling depends on besides the book, for whoever keeps something told (`onceFor` over the book itself). */
export const tellingOf = (store: Store): string => views.get(rawOf(inOne(store)))?.key ?? "";

function viewOf(store: Store, { main, others, told }: One, latest: Day): Store {
  const currencies = (): Map<string, string> => onceFor(store, "currencies", () => new Map(accounts(store).map((a) => [a.id, a.currency])));
  const isOther = (currency: unknown): currency is string => typeof currency === "string" && others.has(currency);
  const list = (kind: string): Value[] => {
    const all = store.list(kind), of = currencies();
    if (kind === "account") return all.map((v) => (isOther(v.currency) ? { ...v, currency: main, ...(balanceOf(v) ? { balance: { ...balanceOf(v)!, amount: told(balanceOf(v)!.amount, v.currency, balanceOf(v)!.on) } } : {}) } : v));
    const currencyOf = (v: Value): string | null => { const own = typeof v.account === "string" ? of.get(v.account) : undefined; return isOther(own) ? own : null; };
    if (kind === "txn") return all.map((v) => { const own = currencyOf(v); return own ? { ...v, ...(toldLine(v as unknown as Txn, own, told) as Record<string, Json>) } : v; });
    // (what an account held on a day, by that day's rate; what a goal asks for, by the last)
    if (kind === "import") return all.map((v) => { const own = currencyOf(v); return own ? { ...v, ...at(v, "opening", v.from, own), ...at(v, "closing", v.to, own), ...at(v, "least", v.to, own) } : v; });
    if (kind === "goal") return all.map((v) => { const own = currencyOf(v); return own ? { ...v, ...at(v, "target", latest, own) } : v; });
    if (kind === "budget") {
      // (one set in another currency counts, told in this one, unless its category has one in this one too)
      const set = new Set(all.filter((v) => v.currency === main).map((v) => v.category));
      return all.flatMap((v) => (!isOther(v.currency) ? [v] : set.has(v.category) ? [] : [{ ...v, ...at(v, "amount", latest, v.currency), currency: main }]));
    }
    return all;
  };
  const at = (v: Value, field: string, day: unknown, currency: string): Record<string, Json> => (isMinor(v[field]) ? { [field]: told(v[field] as number, currency, isDay(day) ? day : latest) } : {});
  // (reads are told; whatever changes the book changes the book itself)
  return new Proxy(store, {
    get(target, name) {
      if (name === "list") return list;
      const value: unknown = Reflect.get(target, name, target);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
}

function balanceOf(v: Value): Account["balance"] | null {
  const balance = v.balance as Account["balance"] | undefined;
  return balance && isMinor(balance.amount) && isDay(balance.on) ? balance : null;
}

/** A line's money as the sums count it, when that is not its own amount in its own currency. */
export type Told = { amount: number; currency: string; splits?: Txn["splits"] };
/** How each line of the book is told in the sums; undefined for one told as it is. */
export function tellerOf(store: Store): (txn: Txn, account: Pick<Account, "currency">) => Told | undefined {
  const one = oneOf(inOne(store));
  if (!one) return () => undefined;
  return (txn, { currency }) => (one.others.has(currency) ? { ...toldLine(txn, currency, one.told), currency: one.main } : undefined);
}
