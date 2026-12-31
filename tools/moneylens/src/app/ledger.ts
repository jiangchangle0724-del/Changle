/**
 * The app's records as the store keeps them, and the one way a statement gets in (IMP-6).
 *
 * The store (vault/sync.ts) knows records only as an id, a kind and fields. This is where they
 * become accounts, transactions and imports again, and where what comes back is checked: a
 * record may have been written by another version of the app, or merged from two devices, so
 * one that is not what its kind says is left out instead of being trusted.
 *
 * A statement is saved in two steps, because the person has to see it first:
 *
 * - `preview` changes nothing. It says which account the statement belongs to, whether its lines
 *   add up to its balances (ACC-2), which lines the account already holds (ACC-3), and what each
 *   new line would be filed under and why (CLS-1, CLS-2).
 * - `save` writes what the person confirmed: the account if it is new, the lines that are new,
 *   and a record of the import. All of it or none of it, and since they go to the server as one
 *   batch (sync.ts), all of it or none of it there too.
 *
 * Nothing here reads a file or touches the network. The lines come from core/read.ts, already
 * cut down to what may be kept (card numbers to four digits, no name, no address).
 */
import { aliasOrder, CATEGORIES, classify, phraseOf, type Alias, type Book, type Category, type Classified, type Rule } from "../core/classify";
import { looksLikeMove, pairMoves, type Pairing } from "../core/transfers";
import { tidy } from "../core/text";
import { findDuplicates } from "../core/dedupe";
import { isDay as isCalendarDay, type Day } from "../core/dates";
import { isId, newId } from "../core/ids";
import { WALLETS, type Wallet, type Account, type AccountKind, type CsvLayout, type ImportRecord, type ParsedLine, type ParsedStatement, type Txn } from "../core/model";
import { isMinor } from "../core/money";
import { reconcile, type Reconciliation } from "../core/reconcile";
import { entryOf, type Json, type Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { onceFor, turnAll } from "./once";
import { numbers, reciprocal } from "./relationships";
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
  const { balance, excluded, wallet } = account;
  const validBalance = balance === undefined || (isMinor(balance?.amount) && isCalendarDay(balance?.on));
  const validExclusion = excluded === undefined || typeof excluded === "boolean";
  const validWallet = wallet === undefined || WALLETS.includes(wallet);
  if (validBalance && validExclusion && validWallet) return account;
  const checked = { ...account };
  if (!validBalance) delete checked.balance;
  if (!validExclusion) delete checked.excluded;
  if (!validWallet) delete checked.wallet;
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
/** Transactions, of one account or of all. In no particular order. */
export const storedTxns = (store: Store, account?: string): Txn[] => {
  const all = listed(store, "stored lines", () => read<Txn>(store, "txn", isTxn));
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

/** What classification goes by: the built-in categories and the person's own, their rules and their aliases. */
export function bookOf(store: Store): Book {
  return onceFor(store, "book", () => ({
    categories: [...CATEGORIES, ...read<Category>(store, "category", isCategory)],
    // the person's rules, the newest first: a rule made from a correction comes before the ones it corrects
    rules: read<Rule>(store, "rule", isRule).sort((a, b) => madeAt(b) - madeAt(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    aliases: aliasOrder(read<Alias>(store, "alias", isAlias)),
    dictionary: DICTIONARY,
    words: WORDS,
    // (the credit cards kept, closed or not: a card's own line for a payment it received is told on them)
    reciprocal: (id, partner) => reciprocal(store, id, partner),
    pairedAccount: (id) => {
      const account = store.get(id)?.account;
      return typeof account === "string" ? account : undefined;
    },
    cards: new Set(accounts(store).filter((a) => a.kind === "credit").map((a) => a.id)),
    cash: accounts(store).some((a) => a.wallet === "cash" && !a.closed),
    funds: (id) => funds?.(store).get(id),
  }));
}

export type Row = {
  line: ParsedLine;
  /** `exact`: the account holds this line already. `likely`: it probably does; the person says. */
  status: "fresh" | "exact" | "likely";
  /** For a line already held: that transaction. */
  held?: string;
  /** What a new line would be filed under, and what decided it. */
  classified: Classified;
};

export type Preview = {
  statement: ParsedStatement;
  /** The account the statement belongs to, when the vault has exactly one it can be. Null: the person picks, or makes one. */
  account: Account | null;
  /** The accounts it could go into: the same currency, and the same kind when the file says the kind. */
  candidates: Account[];
  reconciliation: Reconciliation;
  rows: Row[];
  counts: { fresh: number; exact: number; likely: number };
  /**
   * Lines the account holds and nothing files, that this file says the kind of merchant of (trade.ts) and an earlier
   * reading of it did not: saving it fills that in, and files them under `category`.
   */
  fills: { id: string; trade: string; category: string }[];
};

/**
 * What saving this statement would do. `into` is the account the person picked; without it the
 * account is the one whose last four digits the file names, if the vault has exactly one such.
 */
export function preview(store: Store, statement: ParsedStatement, into?: string): Preview {
  const all = accounts(store);
  // (a bank's statement is never cash's or a payment app's, nor one app's the other's)
  const candidates = all.filter((a) => !a.closed && a.wallet === statement.account.wallet && a.currency === statement.account.currency && (!statement.account.kind || a.kind === statement.account.kind));
  const named = statement.account.last4 ? candidates.filter((a) => a.last4 === statement.account.last4) : [];
  const account = into !== undefined ? (all.find((a) => a.id === into) ?? null) : named.length === 1 ? named[0]! : null;
  const held = account ? txns(store, account.id) : [];
  const found = findDuplicates(
    held.map((t) => ({ id: t.id, posted: t.posted, amount: t.amount, description: t.description, ...(t.ref ? { ref: t.ref } : {}) })),
    statement.lines,
  );
  const status = new Map<number, { status: "exact" | "likely"; held: string }>();
  for (const d of found.exact) status.set(d.index, { status: "exact", held: d.held });
  for (const d of found.likely) status.set(d.index, { status: "likely", held: d.held });
  const book = bookOf(store);
  const rows = statement.lines.map((line, index): Row => {
    // (for an account not kept yet, the file's own kind says whether it is a card: a payment it thanks for is told in the preview already)
    const classified = classify({ account: account?.id ?? "", amount: line.amount, description: line.description, ...(line.memo ? { memo: line.memo } : {}), ...(line.trade ? { trade: line.trade } : {}), ...(account ? {} : { card: statement.account.kind === "credit" }) }, book);
    return { line, status: "fresh", classified, ...status.get(index) };
  });
  const byId = new Map(held.map((t) => [t.id, t]));
  const fills = rows.flatMap(({ status: is, held: id, line: { trade } }) => {
    const t = is === "exact" && trade ? byId.get(id!) : undefined;
    if (!t || t.trade || t.splits?.length || classify(t, book).category !== null) return [];
    const { category } = classify({ ...t, trade: trade! }, book);
    return category ? [{ id: t.id, trade: trade!, category }] : [];
  });
  // The balances to check the lines against (ACC-2) are the file's own. Many files state only the balance at the end.
  // Then, if this file carries on from the account's last import (every line up to that import's last day is one the
  // account holds, every line after it is new), the balance that import ended on is where this one starts: the new
  // lines must take the account from there to the balance this file states. A line missing in between shows as a mismatch.
  let reconciliation = reconcile(statement.lines, statement.opening, statement.closing);
  if (reconciliation.status === "unchecked" && statement.opening === undefined && statement.closing !== undefined && account) {
    const last = imports(store)
      .filter((i) => i.account === account.id && i.closing !== undefined && i.to !== undefined)
      .sort((a, b) => (a.to! < b.to! ? 1 : -1))[0];
    const added = rows.filter((row) => row.status === "fresh");
    const carriesOn = last && added.length > 0 && rows.every((row) => (row.status === "fresh" ? row.line.posted >= last.to! : row.status === "exact" && row.line.posted <= last.to!));
    if (last && carriesOn) reconciliation = reconcile(added.map((row) => row.line), last.closing, statement.closing);
  }
  return {
    statement,
    account,
    candidates,
    reconciliation,
    rows,
    counts: { fresh: found.fresh.length, exact: found.exact.length, likely: found.likely.length },
    fills,
  };
}

export type Choice = {
  /** The account to save into: one the preview was made for, or a new one to make. */
  account: string | { name: string; kind: AccountKind };
  /** Lines the check was unsure about (`likely`) that the person says are new, by their place in `rows`. */
  alsoNew?: readonly number[];
  /** Lines the person leaves out, by their place in `rows`: read off a picture (shots.ts), and no payment of theirs. */
  without?: readonly number[];
  /** The layout a CSV file was read with, to keep with the account for the next file (anycsv.ts). */
  layout?: CsvLayout;
};

export type Saved =
  /** `filled`: how many lines held already were filed by what this file says of their merchants. An import that only did that is none. */
  | { ok: true; account: string; importId?: string; added: number; skipped: number; filled: number }
  /**
   * `another-account`: the preview was made for another account than the one chosen; make it again.
   * `nothing-new`: the account holds every line of the file already. `too-big`: something in the
   * file is larger than a record may be. Nothing was saved.
   */
  | { ok: false; why: "another-account" | "changed-account" | "wrong-account" | "nothing-new" | "too-big" };

/** Whether saving a preview saves its line at `index`. */
export const takes = (shown: Preview, index: number, { alsoNew = [], without: left = [] }: Pick<Choice, "alsoNew" | "without">): boolean =>
  !left.includes(index) && (shown.rows[index]!.status === "fresh" || (shown.rows[index]!.status === "likely" && alsoNew.includes(index)));

const without = <T extends object>(x: T): Value => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as Value;

/** Saves what the person confirmed in a preview. Call `flush`, then `sync`, afterwards. */
export function save(store: Store, shown: Preview, choice: Choice, now: Date = new Date()): Saved {
  const { statement } = shown;
  let account: Account;
  const records: { kind: string; group: string; value: Value }[] = [];
  if (typeof choice.account === "string") {
    if (shown.account?.id !== choice.account) return { ok: false, why: "another-account" };
    const held = accounts(store).find((a) => a.id === choice.account);
    if (!held || held.closed || held.kind !== shown.account.kind || held.currency !== shown.account.currency) return { ok: false, why: "changed-account" };
    if (held.currency !== statement.account.currency) return { ok: false, why: "wrong-account" };
    account = held;
  } else {
    // a new account has nothing in it: a preview made for an existing one would have marked lines as held
    if (shown.account) return { ok: false, why: "another-account" };
    account = { id: newId(), kind: choice.account.kind, currency: statement.account.currency, name: choice.account.name, ...(statement.institution ? { institution: statement.institution } : {}), ...(statement.account.last4 ? { last4: statement.account.last4 } : {}), ...(statement.account.wallet ? { wallet: statement.account.wallet } : {}) };
    records.push({ kind: "account", group: BOOK, value: without({ ...account, layout: choice.layout as Json | undefined }) });
  }
  const taken = shown.rows.filter((_, index) => takes(shown, index, choice));
  const fill = (): number => shown.fills.filter(({ id, trade }) => store.change(id, { trade }).ok).length;
  if (!taken.length) {
    const filled = fill();
    return filled ? { ok: true, account: account.id, added: 0, skipped: shown.rows.length, filled } : { ok: false, why: "nothing-new" };
  }
  const importId = newId();
  for (const { line } of taken) {
    const { balance: _balance, ...kept } = line;
    records.push({ kind: "txn", group: groupOf(account.id), value: without({ id: newId(), account: account.id, ...kept, importId, parser: statement.parser } satisfies Txn) });
  }
  // CSVs give no statement period. Keep their posted span before removing duplicates, and
  // the as-of day of a running balance so it can anchor the account.
  let { from, to = statement.closingAsOf } = statement;
  if (statement.parser === "csv") {
    // Never date an undated closing by guessing which posted line it belongs to.
    const needEnd = !to && statement.closing === undefined;
    for (const { posted } of statement.lines) {
      if (!statement.from && (!from || posted < from)) from = posted;
      if (needEnd && (!to || posted > to)) to = posted;
    }
  }
  const record: ImportRecord = {
    id: importId,
    account: account.id,
    parser: statement.parser,
    at: now.toISOString(),
    lines: taken.length,
    duplicates: shown.rows.length - taken.length,
    reconciliation: shown.reconciliation.status,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(statement.opening !== undefined ? { opening: statement.opening } : {}),
    ...(statement.closing !== undefined ? { closing: statement.closing } : {}),
    ...(statement.account.last4 && (!numbers(account as unknown as Value).includes(statement.account.last4) || (statement.account.kind && statement.account.kind !== account.kind)) ? { number: statement.account.last4 } : {}),
  };
  records.push({ kind: "import", group: BOOK, value: without(record) });
  // Everything is looked at before anything is added, so that a file is saved whole or not at all.
  if (records.some((r) => !entryOf(r.kind, 0, r.value))) return { ok: false, why: "too-big" };
  const added: string[] = [];
  for (const r of records) {
    if (!store.add(r.kind, r.group, r.value).ok) {
      for (const id of added) store.remove(id);
      return { ok: false, why: "too-big" };
    }
    added.push(r.value.id);
  }
  if (typeof choice.account === "string" && choice.layout) store.change(account.id, { layout: choice.layout as Json });
  const filled = fill();
  pairSavedMoves(store);
  return { ok: true, account: account.id, importId, added: taken.length, skipped: shown.rows.length - taken.length, filled };
}

/** Only after the whole import succeeded. A record at the size limit can refuse a link:
 * keep the import, but never leave the other half pointing at it alone.
 * A line the person has spoken for is left as they filed it (CLS-1): one cut into parts, or one their own choice,
 * rule or merchant files as something other than a move. Only lines worded like a move are looked at: a pair is
 * written when both sides are, so nothing else could be one, and years of other lines are never classified here. */
function pairSavedMoves(store: Store): void {
  const { free, open } = movable(store, true);
  for (const move of pairMoves(free, open)) {
    if (!move.sure) continue;
    if (!store.change(move.out, { pair: move.in }).ok) continue;
    if (!store.change(move.in, { pair: move.out }).ok) store.change(move.out, { pair: undefined });
  }
}

/**
 * The lines a move may be found among (`pairMoves`): of open accounts, neither paired nor kept apart, not cut into
 * parts, and not filed by the person's own choice, rule or merchant as anything but a move (CLS-1). `worded`: only those
 * worded like a move (`pairSavedMoves`, which pairs only when both are); otherwise also those of an amount some worded
 * line has (`unsureMoves`). Only these are classified: years of other lines are not.
 */
function movable(store: Store, worded: boolean): { free: Txn[]; open: Record<string, Account> } {
  const open = Object.fromEntries(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const lines = txns(store).filter((t) => t.pair === undefined && !t.unpaired && !t.splits?.length && open[t.account]);
  const key = (t: Txn) => `${open[t.account]!.currency}|${Math.abs(t.amount)}`;
  const amounts = new Set(lines.filter((t) => looksLikeMove(t)).map(key));
  const book = bookOf(store);

  const free = lines.filter((t) => {
    if (worded ? !looksLikeMove(t) : !amounts.has(key(t))) return false;
    const filed = classify(t, book);
    const theirs = filed.source === "user" || filed.source === "rule" || filed.source === "alias";
    return !theirs || filed.category === "transfer" || filed.category === "card-payment";
  });
  return { free, open };
}

const offers = new WeakMap<Store, { values: Value[]; pairs: Pairing[] }>();

/**
 * Two lines that could be one move, where only one reads like one (`pairMoves`, not `sure`): money out of one account and
 * the same amount into another a few days apart. Never paired by a guess; the person is asked (App.tsx, `UnsureMoves`).
 * Each line in one at most, the closest days first. Lines both worded like a move are paired at each import instead.
 */
export function unsureMoves(store: Store): Pairing[] {
  // Store replaces immutable values on edits. Compare identities even for same-size edits.
  const values = store.everything().map(r => r.value);
  const cached = offers.get(store);
  if (cached && cached.values.length === values.length && values.every((v, i) => v === cached.values[i])) return cached.pairs;
  const { free, open } = movable(store, false);
  const pairs = pairMoves(free, open).filter((pair) => !pair.sure);
  offers.set(store, { values, pairs });
  return pairs;
}
