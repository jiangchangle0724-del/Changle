// Filing what nothing has filed yet, one line after another (web/app/ui/Sort.tsx): which lines are left, the categories
// in the order they are offered for one of them, and how many lines a rule just made filed among those that were left.
// A line is filed here as the ledger files it (src/app/transactions.ts: `choose`, `offerRule`, `makeRule`), and
// nothing here keeps or changes anything.
import type { Category, CategoryKind } from "../core/classify";
import { classify } from "../core/classify";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";
import { guessFor, phraseOf } from "../core/classify";
import { learnable, ruleWords, type Offer, type Shown } from "./transactions";

const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The lines nothing has filed: no choice of the person's, no rule, no name of theirs, no word of the dictionary; on the
 * accounts still open, newest first. A split line is filed in its parts, and a move between the person's own accounts
 * (a pair) is filed as one, so neither is among them.
 */
export function unsorted(store: Store): Shown[] {
  const book = bookOf(store);
  const open = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a] as const));
  return txns(store)
    .filter((txn) => open.has(txn.account) && !txn.splits?.length && txn.pair === undefined)
    .sort(newestFirst)
    .map((txn) => ({ txn, account: open.get(txn.account)!, classified: classify(txn, book) }))
    .filter((row) => row.classified.category === null);
}

/** A line waiting to be filed: how many other unfiled lines have its merchant's words, and the category its own words hint at, if any. */
export type Waiting = { row: Shown; alike: number; guess: { category: string; by: string } | null };

/**
 * The unfiled lines in the order they are best filed: the merchant with the most of them first, since one choice
 * files them all (`chooseAndLearn`), then the newest. `alike`: how many other unfiled lines have the same merchant's
 * words (none for a line whose words name nobody). `guess`: what a word in the line hints at (`guessFor`); it files
 * nothing until the person takes it.
 */
export function queued(store: Store): Waiting[] {
  const rows = unsorted(store);
  const book = bookOf(store);
  const keys = rows.map((row) => { const words = ruleWords(row.txn); return learnable(words) ? phraseOf(words) : ""; });
  const counts = new Map<string, number>();
  for (const key of keys) if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  // (the newest of a merchant's lines stands for it, and the others follow it: the order within is the newest first, as before)
  return rows.map((row, i) => ({ row, alike: keys[i] ? counts.get(keys[i]!)! - 1 : 0, guess: guessFor(row.txn, book), at: i }))
    .sort((a, b) => b.alike - a.alike || a.at - b.at).map(({ row, alike, guess }) => ({ row, alike, guess }));
}

/** The kinds of category, in the order they are offered: money out is most likely spending, money in most likely income. */
const ORDER: Record<"out" | "in", readonly CategoryKind[]> = { out: ["expense", "transfer", "income"], in: ["income", "transfer", "expense"] };

/**
 * The categories offered for a line of `amount` (smallest units; below zero is money out), in groups by kind, the
 * likeliest kind first; each group in the book's order. A hidden category is not offered, and an empty group is left out.
 */
export function offeredFor(store: Store, amount: number): { kind: CategoryKind; categories: Category[] }[] {
  const shown = bookOf(store).categories.filter((c) => !c.hidden);
  return ORDER[amount < 0 ? "out" : "in"].map((kind) => ({ kind, categories: shown.filter((c) => c.kind === kind) })).filter((group) => group.categories.length > 0);
}

/** How many of the lines a rule changes were not filed before it: those it files now, besides the one it was made from. */
export function filedBy(offer: Offer): number {
  return offer.changes.filter((change) => change.from.category === null).length;
}
