/**
 * How far each account is known. Statements come in late, so today is no measure of it: an account is known as far as
 * its last line or its last statement goes, and what went out after that is not "nothing".
 */
import { daysBetween, type Day } from "../core/dates";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, imports, txns } from "./ledger";

/** An account with a line or a statement this recent is in use: its lines decide how far "so far" goes. */
const IN_USE_DAYS = 62;

/** How far an account is known: `to`, the later of its last line and its last statement's end; `since`, its first line. */
export type Reach = { currency: string; to: Day; since: Day; spending: boolean; excluded: boolean };

/** How far each open account with a line is known (chequing accounts and cards are the `spending` ones). `lines`: read already. */
export function reachOf(store: Store, today: Day, lines: readonly Txn[] = txns(store)): Map<string, Reach> {
  const held = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const out = new Map<string, Reach>();
  for (const l of lines) {
    const a = held.get(l.account);
    if (!a || l.posted > today) continue;
    const was = out.get(a.id);
    if (!was) out.set(a.id, { currency: a.currency, to: l.posted, since: l.posted, spending: a.kind !== "savings", excluded: a.excluded === true });
    else if (l.posted > was.to) was.to = l.posted;
    else if (l.posted < was.since) was.since = l.posted;
  }
  for (const i of imports(store)) {
    const a = held.get(i.account);
    if (!a || typeof i.to !== "string" || i.to > today) continue;
    const was = out.get(a.id);
    if (!was) out.set(a.id, { currency: a.currency, to: i.to, since: i.to, spending: a.kind !== "savings", excluded: a.excluded === true });
    else if (i.to > was.to) was.to = i.to;
  }
  return out;
}

/** An account with a line or a statement in the last two months is in use. */
export const inUse = (reach: Reach, today: Day): boolean => daysBetween(reach.to, today) <= IN_USE_DAYS;
