// The lines nothing has filed yet. Apart from the sorting queue (sorting.ts), so the home can count them
// without loading the suggestion model (src/app/suggest.ts) in the first download.
import { classify } from "../core/classify";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";
import { onceFor } from "./once";
import type { Shown } from "./transactions";

export const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The lines nothing has filed (one that pays another back waits for that one alone): no choice of the person's, no rule, no name of theirs, no word of the dictionary; on the
 * accounts still open, newest first. A split line is filed in its parts, and a move between the person's own accounts
 * (a pair) is filed as one, so neither is among them.
 */
export const unsorted = (store: Store): Shown[] => [...onceFor(store, "unsorted", () => findUnsorted(store))];

function findUnsorted(store: Store): Shown[] {
  const book = bookOf(store);
  // A known hand-picked category wins outright. Don't scan the whole dictionary for every training example.
  const known = new Set(book.categories.map((c) => c.id));
  const open = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a] as const));
  return txns(store)
    .filter((txn) => open.has(txn.account) && !txn.splits?.length && txn.pair === undefined)
    .filter((txn) => txn.category === undefined || !known.has(txn.category))
    .sort(newestFirst)
    .map((txn) => ({ txn, account: open.get(txn.account)!, classified: classify(txn, book) }))
    .filter((row) => row.classified.category === null && row.classified.source !== "back");
}
