// The home can offer last month without loading its review or the insights engine.
import { addMonths, monthOf, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { accounts, txns } from "./ledger";

/** The month a review is offered for on the home: last month, during the first week of this one, if it had lines. */
export function reviewDue(store: Store, today: Day): string | null {
  if (Number(today.slice(8, 10)) > 7) return null;
  const month = monthOf(addMonths(`${monthOf(today)}-01`, -1));
  const open = new Set(accounts(store).filter((a) => !a.closed).map((a) => a.id));
  return txns(store).some((txn) => open.has(txn.account) && monthOf(txn.posted) === month) ? month : null;
}
