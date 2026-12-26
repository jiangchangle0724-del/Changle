/**
 * 总结, at the foot of the 结清 page (Steve, 2026-11-15): what the ledger spent in all, and in how
 * many expenses; the tips and tax its receipts said, and on how many; who paid the most, and whose
 * share came to the most. All in the ledger's currency: a tip or tax paid in another currency comes
 * across at that expense's own rate (its amount, for what was paid in the other one). Only the
 * expenses that count (core/ledger.ts, boughtOf); a transfer is no spending, nor is what was brought from another ledger.
 */
import { boughtOf, paidBy, portionsOf, type Expense, type Ledger } from "./core";

/** Who came to the most (more than one, in the roster's order, when they came to the same), and how much. `about`: the same but for odd cents. */
export type Most = { who: string[]; amount: number; about?: true };

export type Summary = {
  /** everything spent (less what came back), and in how many expenses */
  spent: number;
  count: number;
  /** what came back (refunds), and in how many */
  refunds: number;
  refunded: number;
  /** the tips the receipts said, and on how many expenses; the same for tax */
  tips: number;
  tipped: number;
  tax: number;
  taxed: number;
  /** who paid the most; whose share came to the most. None while nothing has been spent */
  paidMost: Most | null;
  spentMost: Most | null;
};

/** A tip or tax in the ledger's currency: as it is, or across at the expense's own rate. */
export const inLedger = (n: number, e: Pick<Expense, "amount" | "paidIn">) => (e.paidIn && e.paidIn.amount > 0 ? Math.round((n * e.amount) / e.paidIn.amount) : n);

/** `odd`: how far apart sums can be and still be the same, for the odd cents of an expense that doesn't divide. */
function most(sums: Map<string, number>, roster: string[], odd = 0): Most | null {
  const top = Math.max(0, ...sums.values());
  if (top <= 0) return null;
  const who = roster.filter((id) => (sums.get(id) ?? 0) > 0 && (sums.get(id) ?? 0) >= top - odd);
  return { who, amount: top, ...(who.some((id) => sums.get(id) !== top) ? { about: true as const } : {}) };
}

export function summaryOf(l: Ledger): Summary {
  const roster = l.members.map((m) => m.id);
  const paid = new Map<string, number>();
  const share = new Map<string, number>();
  const s: Summary = { spent: 0, count: 0, refunds: 0, refunded: 0, tips: 0, tipped: 0, tax: 0, taxed: 0, paidMost: null, spentMost: null };
  for (const e of boughtOf(l)) {
    // (a refund the other way round: it comes off what was spent, what whoever got it paid, and each one's share)
    const way = e.refund ? -1 : 1;
    s.spent += way * e.amount;
    if (e.refund) {
      s.refunds += e.amount;
      s.refunded++;
    } else s.count++;
    for (const [id, n] of Object.entries(paidBy(e))) paid.set(id, (paid.get(id) ?? 0) + way * n);
    for (const [id, part] of Object.entries(portionsOf(e, l))) share.set(id, (share.get(id) ?? 0) + way * part);
    if (e.tip) {
      s.tips += inLedger(e.tip, e);
      s.tipped++;
    }
    if (e.tax) {
      s.tax += inLedger(e.tax, e);
      s.taxed++;
    }
  }
  // (fourteen people sharing $1,239.90 come to $88.56 or $88.57 each, and none of them spent the most: a cent an expense)
  return { ...s, paidMost: most(paid, roster), spentMost: most(share, roster, s.count + s.refunded) };
}
