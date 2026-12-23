// 算账: once a gathering has begun, whoever paid says how much, and its ticket says the rest. The ledger
// is 两清's (changle.ca/split) and so are the sums, used as they are (site/src/split/core): what is here
// is only what a ticket has room to say of it.
import { balances, expensesOf, paidBy, portionsOf, settlement, spent, type Ledger } from "../../../../site/src/split/core";

/** Amounts are in the smallest unit of the ledger's currency, as everywhere in 两清. */
export type Bill = {
  currency: string;
  total: number;
  /** how many things were paid for */
  n: number;
  /** how many are in it */
  people: number;
  /** who paid, whoever paid the most first */
  payers: string[];
  /** what it comes to for each of them, where it is the same for everyone who shares it (give or take the odd cent); how many they are */
  each: { amount: number; of: number } | null;
  /** what I still have to pay, and whom */
  owes: { to: string; amount: number }[];
  /** what I'm still to get */
  owed: number;
  /** how many still have to pay, from when the first of them has; 0 until then, and at the end */
  left: number;
  /** nobody owes anybody any more */
  clear: boolean;
};

const add = (sums: Record<string, number>, more: Record<string, number>, way: number) => {
  for (const [id, n] of Object.entries(more)) sums[id] = (sums[id] ?? 0) + way * n;
};

/** What the ledger comes to, for one of the people in it. */
export function billOf(ledger: Ledger, me: string): Bill {
  const expenses = expensesOf(ledger);
  const [paid, shares]: Record<string, number>[] = [{}, {}];
  for (const e of expenses) {
    const way = e.refund ? -1 : 1;
    add(paid, paidBy(e), way);
    add(shares, portionsOf(e, ledger), way);
  }
  const { steps, clear } = settlement(ledger);
  const open = steps.filter((step) => !step.paid);
  const parts = Object.values(shares).filter((n) => n > 0);
  // (an odd cent goes to one of them at a time, one for each expense at most)
  const alike = parts.length > 1 && Math.max(...parts) - Math.min(...parts) <= expenses.length;
  return {
    currency: ledger.currency,
    total: spent(ledger),
    n: expenses.length,
    people: ledger.members.length,
    payers: Object.entries(paid).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([id]) => id),
    each: alike ? { amount: shares[me] > 0 ? shares[me] : Math.min(...parts), of: parts.length } : null,
    owes: open.filter((step) => step.from === me).map(({ to, amount }) => ({ to, amount })),
    owed: open.filter((step) => step.to === me).reduce((sum, step) => sum + step.amount, 0),
    left: open.length < steps.length ? new Set(open.map((step) => step.from)).size : 0,
    // (with only one in it there is nobody to be square with)
    clear: expenses.length > 0 && ledger.members.length > 1 && clear && Object.values(balances(ledger)).every((net) => net === 0),
  };
}
