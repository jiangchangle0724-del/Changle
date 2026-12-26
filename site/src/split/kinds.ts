/**
 * What kind of spending an expense counts as (categories.ts): the kind it keeps, else the kind its
 * own words say (its note, else the business's name), else 其他. The words each kind goes by, in both
 * languages, are in words.ts (KIND_SAYS), with everything else written in Chinese.
 */
import { CATEGORIES, type Category } from "./categories";
import { boughtOf, type Expense, type Ledger } from "./core";
import { WORD_STARTS, anywhere, lengthOf, pattern } from "./older";
import { KIND_HINTS, KIND_SAYS, KIND_TURNS } from "./words";

type Says = typeof KIND_SAYS;
const patterns = (says: Says) =>
  (Object.entries(says) as [Exclude<Category, "other">, { latin: string; zh: string }][]).map(
    ([kind, { latin, zh }]) => [kind, pattern(`${WORD_STARTS}(?:${latin})(?![a-z])|${anywhere(zh)}`, "gi")] as const,
  );
const SAYS = patterns(KIND_SAYS);
const HINTS = patterns(KIND_HINTS);

/**
 * The kind the last of its words says, and the longest where two end together: what a thing is comes
 * last in both languages (酒店早餐 is a breakfast, "hotel parking" is parking, Uber Eats is no ride).
 */
function lastOf(words: string, says: typeof SAYS): Category | null {
  let found: { kind: Category; end: number; long: number } | null = null;
  for (const [kind, said] of says)
    for (const m of words.matchAll(said)) {
      const end = m.index + m[0].length;
      const long = lengthOf(m);
      if (long && (!found || end > found.end || (end === found.end && long > found.long))) found = { kind, end, long };
    }
  return found?.kind ?? null;
}

/** What a few words say: first those before a turn ("lunch at the mall", 打车去机场), then all of them, then the ones that only hint. */
function saidBy(text: string): Category | null {
  const words = text.normalize("NFKC").trim();
  const [head] = words.split(KIND_TURNS);
  return lastOf(head, SAYS) ?? lastOf(words, SAYS) ?? lastOf(head, HINTS) ?? lastOf(words, HINTS);
}

/** The kind an expense's own words say: its note's, else the business's name's; null when they say none. */
export const guessed = (e: Pick<Expense, "note" | "merchant">): Category | null => saidBy(e.note) ?? saidBy(e.merchant ?? "");

/** The kind an expense counts as: the one it keeps, else the one its words say, else 其他. */
export const categoryOf = (e: Pick<Expense, "note" | "merchant" | "category">): Category => e.category ?? guessed(e) ?? "other";

export type KindSpent = { kind: Category; amount: number; count: number };

/**
 * 按分类: what each kind of spending came to in the ledger's currency (less what came back of it),
 * and how many expenses and refunds it was, the most first and 其他 last. A kind that came to
 * nothing, or less, is left out; without refunds, together they are all that was spent.
 */
export function byKind(l: Ledger): KindSpent[] {
  const sums = new Map<Category, KindSpent>();
  for (const e of boughtOf(l)) {
    const kind = categoryOf(e);
    const was = sums.get(kind) ?? { kind, amount: 0, count: 0 };
    sums.set(kind, { kind, amount: was.amount + (e.refund ? -e.amount : e.amount), count: was.count + 1 });
  }
  const last = (k: Category) => (k === "other" ? 1 : 0);
  return [...sums.values()].filter((k) => k.amount > 0).sort((a, b) => last(a.kind) - last(b.kind) || b.amount - a.amount || CATEGORIES.indexOf(a.kind) - CATEGORIES.indexOf(b.kind));
}
