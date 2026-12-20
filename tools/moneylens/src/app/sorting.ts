// Filing what nothing has filed yet, one line after another (web/app/ui/Sort.tsx): which lines are left, the categories
// in the order they are offered for one of them, and how many lines a rule just made filed among those that were left.
// A single choice can teach a merchant rule. A batch changes only the lines the person reviewed.
import { classify, phraseOf, type Category, type CategoryKind } from "../core/classify";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";
import { guesser, type Guess } from "./suggest";
import { learnable, ruleWords, type Changed, type Offer, type Shown } from "./transactions";

const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The lines nothing has filed: no choice of the person's, no rule, no name of theirs, no word of the dictionary; on the
 * accounts still open, newest first. A split line is filed in its parts, and a move between the person's own accounts
 * (a pair) is filed as one, so neither is among them.
 */
export function unsorted(store: Store): Shown[] {
  const book = bookOf(store);
  // A known hand-picked category wins outright. Don't scan the whole dictionary for every training example.
  const known = new Set(book.categories.map((c) => c.id));
  const open = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a] as const));
  return txns(store)
    .filter((txn) => open.has(txn.account) && !txn.splits?.length && txn.pair === undefined)
    .filter((txn) => txn.category === undefined || !known.has(txn.category))
    .sort(newestFirst)
    .map((txn) => ({ txn, account: open.get(txn.account)!, classified: classify(txn, book) }))
    .filter((row) => row.classified.category === null);
}

/** `guess` keeps the first suggestion in the original shape for callers that only need its category and wording. */
export type Waiting = { row: Shown; alike: number; guesses: Guess[]; guess: Pick<Guess, "category" | "by"> | null };

/**
 * The unfiled lines in the order they are best filed: the merchant with the most of them first, since one choice
 * files them all (`chooseAndLearn`), then the newest. `alike`: how many other unfiled lines have the same merchant's
 * words (none for a line whose words name nobody). No suggestion files anything until the person takes it.
 */
export function queued(store: Store): Waiting[] {
  const rows = unsorted(store);
  if (!rows.length) return [];
  const predict = guesser(store);
  const keys = rows.map((row) => { const words = ruleWords(row.txn); return learnable(words) ? phraseOf(words) : ""; });
  const counts = new Map<string, number>();
  for (const key of keys) if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  // (the newest of a merchant's lines stands for it, and the others follow it: the order within is the newest first, as before)
  return rows.map((row, i) => {
    const guesses = predict(row.txn);
    const first = guesses[0];
    return { row, alike: keys[i] ? counts.get(keys[i]!)! - 1 : 0, guesses, guess: first ? { category: first.category, by: first.by } : null };
  }).sort((a, b) => b.alike - a.alike);
}

/** Only category fields, so undo leaves unrelated edits (a note, for example) alone. */
type Picked = { id: string; category: string; before?: string };
export type SortBatch = readonly Picked[];

// As with multi-line edits in transactions.ts, roll back a rejected write before the caller can flush anything.
function writeBatch(store: Store, batch: SortBatch, undo: boolean): Changed {
  for (const [i, line] of batch.entries()) {
    const result = store.change(line.id, { category: undo ? line.before : line.category });
    if (!result.ok) {
      for (const done of batch.slice(0, i).reverse()) store.change(done.id, { category: undo ? done.category : done.before });
      return { ok: false, why: result.why === "full" ? "full" : "invalid" };
    }
  }
  return { ok: true };
}

/** Confirm exactly the reviewed sure picks, excluding skips. Recheck the whole plan before any choice can retrain it.
 * A merchant rule here could also file an unreviewed, less certain line. These are individual choices instead. */
export function sortSure(store: Store, reviewed: readonly Waiting[]): { ok: true; batch: SortBatch } | Extract<Changed, { ok: false }> {
  const current = new Map(queued(store).map((w) => [w.row.txn.id, w]));
  const batch: Picked[] = [];
  for (const { row, guesses: [first] } of reviewed) {
    if (first?.confidence !== "sure") continue;
    const { id, account, amount, posted, description, memo, category } = row.txn;
    const live = current.get(id);
    if (!live || live.guesses[0]?.confidence !== "sure" || live.guesses[0].category !== first.category) return { ok: false, why: "invalid" };
    const txn = live.row.txn;
    if (txn.account !== account || txn.amount !== amount || txn.posted !== posted || txn.description !== description ||
        txn.memo !== memo || txn.category !== category || live.row.account.currency !== row.account.currency) return { ok: false, why: "invalid" };
    current.delete(id);
    batch.push({ id, category: first.category, before: category });
  }
  if (!batch.length) return { ok: false, why: "invalid" };
  const result = writeBatch(store, batch, false);
  return result.ok ? { ok: true, batch } : result;
}

/** A newer choice on any of these lines must not be overwritten by an old undo. */
export function undoSure(store: Store, batch: SortBatch): Changed {
  if (batch.some(({ id, category }) => store.kind(id) !== "txn" || store.get(id)?.category !== category)) return { ok: false, why: "invalid" };
  return writeBatch(store, batch, true);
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
