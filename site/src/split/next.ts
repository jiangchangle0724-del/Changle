/**
 * 谁该付下一笔 (2026-12-02, Steve's sixth of eight): whoever owes the most pays for the next thing,
 * and what is left to transfer at the end shrinks with it (a group that takes turns paying hardly
 * transfers at all). Worked out from where everyone stands now (`balances`: expenses, refunds and
 * transfers made), so it moves as soon as anything is recorded. The list says it over the expenses
 * (LedgerPage.tsx, NextPayer), where a tap starts 记一笔 with them as the one who paid, and 谁付的
 * tags them (AddExpense.tsx, PayerSheet).
 */
import { balances, type Ledger } from "./core";

export type Next = { id: string; owes: number };

/** Who should pay next: whoever owes the most, and how much (the roster's order breaks a tie); null when nobody owes anybody. */
export function nextPayer(l: Ledger): Next | null {
  const nets = balances(l);
  let next: Next | null = null;
  for (const m of l.members) {
    const owes = -(nets[m.id] ?? 0);
    if (owes > 0 && (!next || owes > next.owes)) next = { id: m.id, owes };
  }
  return next;
}
