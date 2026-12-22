// The home can offer last month without loading its review or the insights engine.
import { addDays, daysBetween, isDay, monthOf, type Day } from "../core/dates";
import type { ImportRecord } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, imports, txns } from "./ledger";
import { allKnown, reachOf, toldTo, wholeBy } from "./reach";

/** It is offered for this many days. */
const OFFERED = 7;

/**
 * The month a review is offered for on the home: last month, if it had lines, in the first week of this one. A month
 * with a statement still missing is not told as if that were all of it: the offer waits until every account in use is
 * known to its end, and is then there for a week from the day the last file with something of that month was imported.
 */
export function reviewDue(store: Store, today: Day): string | null {
  const last = addDays(`${monthOf(today)}-01`, -1), month = monthOf(last), open = new Set(accounts(store).filter((a) => !a.closed).map((a) => a.id));
  if (!txns(store).some((txn) => open.has(txn.account) && monthOf(txn.posted) === month)) return null;
  const reach = reachOf(store, today);
  if (!wholeBy(month, allKnown(reach, today))) return null;
  if (Number(today.slice(8, 10)) <= OFFERED) return month;
  const covers = (i: ImportRecord): boolean => isDay(i.from) && i.from <= last && wholeBy(month, toldTo(i) ?? "");
  const came = [...reach].filter(([, r]) => r.spending && !r.excluded).flatMap(([id]) => imports(store).filter((i) => i.account === id && covers(i)).map((i) => i.at.slice(0, 10)).sort().slice(0, 1)).sort().at(-1);
  return isDay(came) && came <= today && daysBetween(came, today) < OFFERED ? month : null;
}
