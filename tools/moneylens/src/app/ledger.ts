/**
 * The app's records as the store keeps them.
 *
 * The store (vault/sync.ts) knows records only as an id, a kind and fields. This is where they
 * become accounts, transactions and imports again, and where what comes back is checked: a
 * record may have been written by another version of the app, or merged from two devices, so
 * one that is not what its kind says is left out instead of being trusted. How a statement gets
 * in is `incoming.ts`, which loads with the screen that needs it; the moves between the person's
 * own accounts are `moves.ts`.
 */
import { aliasOrder, CATEGORIES, classify, merchantOf, phraseOf, type Alias, type Book, type Category, type Rule } from "../core/classify";
import { tidy } from "../core/text";
import { isDay as isCalendarDay, type Day } from "../core/dates";
import { isId } from "../core/ids";
import { WALLETS, type Wallet, type Account, type AccountKind, type ImportRecord, type Txn } from "../core/model";
import { isMinor } from "../core/money";
import type { Places } from "../core/places";
import { numbered } from "../core/how";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { onceFor, turnAll } from "./once";
import { reciprocal } from "./relationships";
import { DICTIONARY, WORDS } from "./shops";
import type { Changed } from "./transactions";

/** The group of everything that is not a transaction: accounts, imports, rules, aliases, categories. */
export const BOOK = "book";
/** The group of one account's transactions. */
export const groupOf = (account: string): string => `t/${account}`;

const isText = (x: unknown): x is string => typeof x === "string";
const isDay = (x: unknown): boolean => isText(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isKind = (x: unknown): x is AccountKind => x === "chequing" || x === "savings" || x === "credit";
const isAccount = (v: Value): boolean => !v.mergedInto && isKind(v.kind) && isText(v.currency) && isText(v.name);
const isTxn = (v: Value): boolean => isId(v.account) && isDay(v.posted) && Number.isSafeInteger(v.amount) && isText(v.description);
const isImport = (v: Value): boolean => isId(v.account) && isText(v.parser) && isText(v.at) && Number.isSafeInteger(v.lines);
const isRule = (v: Value): boolean => isText(v.category);
// (one with no name would hide the dictionary's name behind a blank: left out; one with no words finds nothing anyway)
const isAlias = (v: Value): boolean => isText(v.phrase) && isText(v.name) && tidy(v.name) !== "";
const isCategory = (v: Value): boolean => (v.kind === "expense" || v.kind === "income" || v.kind === "transfer") && isText(v.zh) && isText(v.en);

const read = <T>(store: Store, kind: string, fits: (v: Value) => boolean): T[] => store.list(kind).filter(fits) as unknown as T[];
/** The same list for as long as the book stays as it is, a copy each time: what a caller does to its list is its own. */
const listed = <T>(store: Store, what: string, make: () => T[]): T[] => [...onceFor(store, what, make)];

// A malformed optional field must not hide the account and all its lines, or enter a settings export.
export const accounts = (store: Store): Account[] => listed(store, "accounts", () => read<Account>(store, "account", isAccount).map((account) => {
  const { balance, excluded, wallet, heard } = account;
  const validBalance = balance === undefined || (isMinor(balance?.amount) && isCalendarDay(balance?.on));
  const validExclusion = excluded === undefined || typeof excluded === "boolean";
  const validWallet = wallet === undefined || WALLETS.includes(wallet), validHeard = heard === undefined || (Array.isArray(heard) && heard.every(isText));
  if (validBalance && validExclusion && validWallet && validHeard) return account;
  const checked = { ...account };
  if (!validBalance) delete checked.balance;
  if (!validExclusion) delete checked.excluded;
  if (!validWallet) delete checked.wallet;
  if (!validHeard) delete checked.heard;
  return checked;
}));

function changeAccount(store: Store, id: string, fields: Partial<Pick<Account, "balance" | "excluded">>): Changed {
  const account = store.get(id);
  if (!account || store.kind(id) !== "account" || !isAccount(account)) return { ok: false, why: "unknown" };
  if (account.closed) return { ok: false, why: "invalid" };
  const result = store.change(id, fields);
  return result.ok ? { ok: true } : { ok: false, why: result.why === "full" || result.why === "unknown" ? result.why : "invalid" };
}

export function setBalance(store: Store, id: string, amount: number, on: Day): Changed {
  if (!isMinor(amount) || !isCalendarDay(on)) return { ok: false, why: "invalid" };
  return changeAccount(store, id, { balance: { amount, on } });
}

export function setExcluded(store: Store, id: string, excluded: boolean): Changed {
  if (typeof excluded !== "boolean") return { ok: false, why: "invalid" };
  return changeAccount(store, id, { excluded: excluded || undefined });
}

export const imports = (store: Store): ImportRecord[] => listed(store, "imports", () => read<ImportRecord>(store, "import", isImport));
/** Every line as it was kept: for what moves them or takes them out. */
export const everyTxn = (store: Store): Txn[] => listed(store, "every line", () => read<Txn>(store, "txn", isTxn));
/** What a statement adds its lines up in (core/sums.ts, which the readers go by since), as the PDF reader had let it through. */
const A_SUM = /^(?:[a-z-]+ ){0,2}totals$|^closing total$/i;
/**
 * Transactions, of one account or of all. In no particular order. Not among them: the line a statement adds its others up
 * in ("Closing totals"), which was read as one of them until 2 January 2027. It is no money, and counts nowhere.
 */
export const storedTxns = (store: Store, account?: string): Txn[] => {
  const all = listed(store, "stored lines", () => everyTxn(store).filter((t) => t.importId === undefined || !A_SUM.test(t.description)));
  return account === undefined ? all : all.filter((t) => t.account === account);
};

/** Reads used for display and totals ignore stale links. Undo needs the original stored fields. */
export const txns = (store: Store, account?: string): Txn[] => {
  const all = listed(store, "lines", () => storedTxns(store).map((t) => t.pair !== undefined && !reciprocal(store, t.id, t.pair) ? { ...t, pair: undefined } : t));
  return account === undefined ? all : all.filter((t) => t.account === account);
};

/** When a rule was made, as a number to order by; one with no time, or one that is not a time, comes last. */
export function madeAt(rule: Rule): number {
  const at = Date.parse(rule.made ?? "");
  return Number.isFinite(at) && at <= 8.64e15 - 86_400_000 ? at : -Infinity;
}

/**
 * Accounts that look like one account kept more than once: open, of the same kind and currency, with the same last four
 * digits, and never two different banks named among them. In each group the one to keep comes first: the one with the
 * shortest name (a card made for a name already taken got a number after it), then the one imported into first, the
 * name, the id. (Before a file's number alone was enough to find its account, every statement of one card became a
 * card of its own: whose.ts.)
 */
export function sameAccounts(store: Store): Account[][] {
  const first = new Map<string, string>();
  for (const r of imports(store)) if (!first.has(r.account) || r.at < first.get(r.account)!) first.set(r.account, r.at);
  const groups = new Map<string, Account[]>();
  for (const a of accounts(store)) {
    if (a.closed || typeof a.last4 !== "string" || a.last4 === "") continue;
    const key = JSON.stringify([a.kind, a.currency, a.last4]);
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  const order = (a: Account, b: Account): number => {
    const at = first.get(a.id) ?? "\uffff", bt = first.get(b.id) ?? "\uffff";
    return a.name.length - b.name.length || (at < bt ? -1 : at > bt ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  };
  const out: Account[][] = [];
  for (const group of groups.values()) {
    const banks = new Set(group.map((a) => phraseOf(typeof a.institution === "string" ? a.institution : "")).filter((bank) => bank !== ""));
    if (group.length > 1 && banks.size <= 1) out.push([...group].sort(order));
  }
  return out.sort((a, b) => order(a[0]!, b[0]!));
}

type Funds = (store: Store) => ReadonlyMap<string, Wallet>;
let funds: Funds | null = null;
/** How to know the lines that only put money into a payment app: funds.ts, brought in for a book with an app's bill in it (web/app/ui/room.ts). True when it was not known before. */
export function goByFunds(find: Funds): boolean {
  if (find === funds) return false;
  funds = find;
  turnAll();
  return true;
}

let places: Places | undefined;
/** The cities' lists of shops, once they are here (local.ts). True when they were not before. */
export function goByPlaces(found: Places): boolean {
  if (found === places) return false;
  places = found;
  turnAll();
  return true;
}

/** The first day that the lines and the statements of the credit cards still in use tell of (classify.ts, `cardsFrom`): of the one whose number is in these words, or of any. */
function cardsFrom(store: Store): (hay: string) => Day | null {
  const cards = accounts(store).filter((a) => a.kind === "credit" && !a.closed), since = new Map<string, Day | null>(cards.map((a) => [a.id, null]));
  const seen = (account: string, day: unknown): void => { const was = since.get(account); if (was !== undefined && isCalendarDay(day) && (was === null || day < was)) since.set(account, day); };
  if (cards.length) {
    for (const i of imports(store)) seen(i.account, i.from);
    for (const t of storedTxns(store)) seen(t.account, t.posted);
  }
  return (hay) => {
    const named = cards.filter((a) => numbered(hay, a));
    return (named.length ? named : cards).flatMap((a) => since.get(a.id) ?? []).sort()[0] ?? null;
  };
}

/** What classification goes by: the built-in categories and the person's own, their rules and their aliases. */
export function bookOf(store: Store): Book {
  return onceFor(store, "book", (): Book => ({
    categories: [...CATEGORIES, ...read<Category>(store, "category", isCategory)],
    // the person's rules, the newest first: a rule made from a correction comes before the ones it corrects
    rules: read<Rule>(store, "rule", isRule).sort((a, b) => madeAt(b) - madeAt(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    aliases: aliasOrder(read<Alias>(store, "alias", isAlias)),
    dictionary: DICTIONARY,
    words: WORDS,
    ...(places ? { places } : {}),
    // (the credit cards kept, closed or not: a card's own line for a payment it received is told on them)
    reciprocal: (id, partner) => reciprocal(store, id, partner),
    pairedAccount: (id) => {
      const account = store.get(id)?.account;
      return typeof account === "string" ? account : undefined;
    },
    paidFor: (id) => {
      const line = store.kind(id) === "txn" ? (store.get(id) as Value | undefined) : undefined, paid = line && isTxn(line) ? (line as unknown as Txn) : undefined;
      if (!paid || paid.amount >= 0 || (paid.pair !== undefined && reciprocal(store, id, paid.pair))) return undefined;
      const classified = classify(paid, bookOf(store));
      // (of a divided one, its largest part)
      return { merchant: merchantOf(paid, classified), category: paid.splits?.length ? [...paid.splits].sort((a, b) => a.amount - b.amount)[0]!.category : classified.category };
    },
    cards: new Set(accounts(store).filter((a) => a.kind === "credit").map((a) => a.id)),
    cardsFrom: cardsFrom(store),
    cash: accounts(store).some((a) => a.wallet === "cash" && !a.closed),
    funds: (id) => funds?.(store).get(id),
  }));
}
