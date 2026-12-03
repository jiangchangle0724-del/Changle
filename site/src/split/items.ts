/**
 * 一起认领 (2026-12-02): the screens' side of an expense kept with its receipt's lines; the rules,
 * what each one bears by what they claimed, are core/items.ts. Here: the lines read off a receipt,
 * a line with someone's portion of it, who had a line, and how far the claiming has got.
 */
import { claimed, ITEM_NAME_MAX, MAX_ITEMS, MAX_PORTION, toMinor, type Decimals, type Item, type Ledger } from "./core";

/**
 * The lines read off a receipt (names and sums as the server read them, shape.ts asItemsReply) as
 * an expense keeps them: an id each (i1, i2…), a name on one line (a line read with none is called
 * by its place: `unnamed`), its sum in smallest units of what was paid. A line of nothing is left
 * out; at most MAX_ITEMS of them.
 */
export function linesOf(read: { name: string; amount: string }[], decimals: Decimals, unnamed: (n: number) => string): Item[] {
  return read
    .map((line, k) => ({ id: `i${k + 1}`, name: line.name.replace(/\s+/g, " ").trim().slice(0, ITEM_NAME_MAX) || unnamed(k + 1), amount: toMinor(line.amount, decimals) ?? 0 }))
    .filter((it) => it.amount > 0)
    .slice(0, MAX_ITEMS);
}

/** A line with `who` having had this much of it (0: none of it), as a claim leaves it (ops.ts, claimLine): on a draft's own lines. */
export function withPortion(it: Item, who: string, portion: number): Item {
  const by = { ...it.by };
  if (portion > 0) by[who] = Math.min(portion, MAX_PORTION);
  else delete by[who];
  return { id: it.id, name: it.name, amount: it.amount, ...(Object.keys(by).length ? { by } : {}) };
}

/** Who had a line, in the roster's order. */
export const holders = (it: Item, l: Ledger) => l.members.filter((m) => (it.by?.[m.id] ?? 0) > 0);

/** How far the claiming has got: lines anyone has claimed, of all of them, and what the rest come to (in what was paid). */
export function progressOf(lines: Item[]): { done: number; of: number; open: number } {
  const open = lines.filter((it) => !claimed(it));
  return { done: lines.length - open.length, of: lines.length, open: open.reduce((a, it) => a + it.amount, 0) };
}
