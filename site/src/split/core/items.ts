/**
 * 一起认领 (2026-12-02): an expense kept with its receipt's lines, each claimed by whoever had it
 * (types.ts, Item). What each one bears comes from the lines, in two steps, every step exact:
 *
 *  1. What each had. A claimed line is shared out by its portions (allot, the odd unit to the
 *     first of them on the roster). The lines nobody has claimed yet are put together and go the
 *     way the expense's `split` says, as fractions, nothing rounded: so everything is counted in
 *     parts of W (the split's weights together), what each claimed W times over, and the open
 *     lines once for each weight they have.
 *  2. The amount paid, shared out by what each had (allot's rule, with the expense's own turn for
 *     the odd cents), in BigInt: what each had can be past what a number multiplies exactly. So
 *     tax, tip, a fee or a discount nobody claims goes in proportion, and the parts always come to
 *     the amount, whatever the lines add up to.
 *
 * Nothing claimed yet, it is shared exactly as its split says, to the cent (portions); everything
 * claimed, each pays for exactly what they had, and their share of the rest.
 */
import { isAmount } from "./money";
import { allot, weightsOf } from "./split";
import type { Item, Split } from "./types";

/** The most lines one expense keeps: a long supermarket receipt. */
export const MAX_ITEMS = 80;
/** The most anyone holds of one line: 99 dumplings of a hundred. */
export const MAX_PORTION = 99;
/** A line's name, as kept: one line of at most this many characters. */
export const ITEM_NAME_MAX = 60;
/** A line's id within its expense: a claim says which line. */
const ITEM_ID = /^[A-Za-z0-9_-]{1,12}$/;

export const isItemId = (x: unknown): x is string => typeof x === "string" && ITEM_ID.test(x);
/** A whole number of a line, 1 to MAX_PORTION. */
export const isPortion = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_PORTION;

/**
 * Whether these lines can be kept on an expense in a ledger with this roster: one to MAX_ITEMS of
 * them, each with an id of its own, a name (at most ITEM_NAME_MAX characters, as kept) and an
 * amount above zero, and whoever had it on the roster, each with a whole portion.
 */
export function soundItems(items: Item[], roster: string[]): boolean {
  if (!items.length || items.length > MAX_ITEMS) return false;
  const ids = new Set<string>();
  for (const it of items) {
    if (!isItemId(it.id) || ids.has(it.id) || typeof it.name !== "string" || !it.name || it.name.length > ITEM_NAME_MAX || !isAmount(it.amount)) return false;
    ids.add(it.id);
    if (it.by === undefined) continue;
    const had = Object.entries(it.by);
    if (!had.length || had.some(([id, n]) => !roster.includes(id) || !isPortion(n))) return false;
  }
  return true;
}

/** Has anyone claimed this line? */
export const claimed = (it: Item) => !!it.by && Object.values(it.by).some((n) => n > 0);

/**
 * What each on the roster had of the lines, in roster order (step 1 above), in W-ths of the
 * smallest units of what was paid: the weights the amount is shared out by. Assumes the lines are
 * sound and the split is by weights (problem() refuses lines on a split by amounts).
 */
export function itemsHad(items: Item[], split: Split, roster: string[]): bigint[] {
  const weights = weightsOf(split, roster) ?? roster.map(() => 0);
  const had = roster.map(() => 0);
  let open = 0;
  for (const it of items) {
    if (!claimed(it)) {
      open += it.amount;
      continue;
    }
    allot(it.amount, roster.map((id) => it.by?.[id] ?? 0), 0).forEach((n, i) => (had[i] += n));
  }
  const whole = BigInt(weights.reduce((a, w) => a + w, 0));
  return roster.map((_, i) => BigInt(had[i]) * whole + BigInt(open) * BigInt(weights[i]));
}

/**
 * allot (split.ts) for weights past what a number multiplies exactly: each floor(amount * w /
 * total), then the odd units one each round those with a weight, from the turn.
 */
function allotBig(amount: number, weights: bigint[], rot: number): number[] {
  const total = weights.reduce((a, w) => a + w, 0n);
  if (total <= 0n) return weights.map(() => 0);
  const parts = weights.map((w) => Number((BigInt(amount) * w) / total));
  const live = weights.flatMap((w, i) => (w > 0n ? [i] : []));
  const over = amount - parts.reduce((a, p) => a + p, 0);
  const turn = Number.isSafeInteger(rot) ? rot : 0;
  const start = ((turn % live.length) + live.length) % live.length;
  for (let j = 0; j < over; j++) parts[live[(start + j) % live.length]] += 1;
  return parts;
}

/**
 * What each member bears of an itemized expense of `amount` (step 2 above), by member id: everyone
 * who had something, even if their part comes to nothing. Assumes the expense is sound
 * (core/ledger.ts, problem()).
 */
export function itemPortions(amount: number, items: Item[], split: Split, rot: number, roster: string[]): Record<string, number> {
  const had = itemsHad(items, split, roster);
  const parts = allotBig(amount, had, rot);
  const out: Record<string, number> = {};
  roster.forEach((id, i) => {
    if (had[i] > 0n) out[id] = parts[i];
  });
  return out;
}
