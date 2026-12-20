/** The weekend from the screen tests, extended into a three-day trip. No phone or server state. */
import type { Lang } from "../i18n";
import { settlement, type Ledger } from "./core";
import { addExpense, addTransfer, paidId, startLedger } from "./ops";
import { SAMPLE_NAMES, say } from "./words";

export const SAMPLE = "sample";
export const SAMPLE_ME = "s";

export function sampleLedger(lang: Lang, now: number): Ledger {
  let ledger = startLedger(SAMPLE, say(lang, "ledgerNameHint"), "CAD", [
    { id: SAMPLE_ME, name: SAMPLE_NAMES.s },
    { id: "w", name: say(lang, "sampleWang") },
    { id: "m", name: say(lang, "sampleMei") },
    { id: "j", name: SAMPLE_NAMES.j },
    { id: "l", name: say(lang, "sampleLi") },
  ]);
  const split = { how: "equal" as const, among: ledger.members.map((m) => m.id) };
  // Calendar days, even over a clock change. Today's entries never lie in the future.
  const earlier = (days: number, hour: number) => {
    const date = new Date(now);
    date.setHours(hour, 0, 0, 0);
    return date.setDate(date.getDate() - days);
  };
  const today = new Date(now).setHours(0, 0, 0, 0);
  ledger = addExpense(ledger, { id: "gas", at: earlier(2, 10), note: say(lang, "sampleGas"), category: "transport", payer: SAMPLE_ME, amount: 12000, split });
  ledger = addExpense(ledger, {
    id: "stay", at: earlier(2, 15), note: say(lang, "catLodging"), category: "lodging",
    payer: "w", payers: { w: 34000, [SAMPLE_ME]: 16000 }, amount: 50000, split,
  });
  ledger = addExpense(ledger, { id: "groceries", at: earlier(2, 17), note: say(lang, "catGroceries"), category: "groceries", payer: "l", amount: 6500, split });
  ledger = addExpense(ledger, { id: "lifts", at: earlier(1, 9), note: say(lang, "sampleLifts"), category: "fun", payer: "j", amount: 20000, split });
  ledger = addExpense(ledger, {
    id: "coffee", at: earlier(1, 14), note: say(lang, "sampleCoffee"), category: "food",
    payer: "m", amount: 3500, paidIn: { currency: "USD", amount: 2500, rate: "1.4" }, split,
  });
  ledger = addExpense(ledger, { id: "dinner", at: earlier(1, 19), note: say(lang, "dinner"), category: "food", payer: "w", amount: 18600, split });
  ledger = addExpense(ledger, { id: "breakfast", at: today, note: say(lang, "breakfast"), category: "food", payer: "m", amount: 8150, split });

  // Pay a real step between friends, leaving your $42.50 in the plan.
  const step = settlement(ledger).steps.find((s) => s.to === "w")!;
  return addTransfer(ledger, { ...step, at: now, id: paidId(ledger, step) });
}
