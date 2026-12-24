/** What of a month was in other currencies than the one the sums are told in, as it was and as it is counted (onemoney.ts). */
import { summarize } from "../core/analytics";
import { addDays, addMonths, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { accounts } from "./ledger";
import { inOne, oneOf, rawOf } from "./onemoney";
import { overviewData } from "./overview";

export type Mixed = { currency: string; spent: number; told: number };

export function mixOf(book: Store, month: string, today: Day): Mixed[] {
  const store = inOne(book), one = oneOf(store);
  if (!one) return [];
  const from = `${month}-01`, last = addDays(addMonths(from, 1), -1), to = today < last ? today : last;
  const own = overviewData(rawOf(store), { from, to, asOf: to }), all = overviewData(store, { from, to, asOf: to });
  const of = new Map(accounts(rawOf(store)).map((a) => [a.id, a.currency]));
  return [...one.others].sort().flatMap((currency) => {
    const spent = summarize(own.entries.filter((e) => e.currency === currency), own.kindOf)[currency]?.spending ?? 0;
    const told = summarize(all.entries.filter((e) => of.get(e.account) === currency), all.kindOf)[one.main]?.spending ?? 0;
    return spent === 0 ? [] : [{ currency, spent, told }];
  });
}
