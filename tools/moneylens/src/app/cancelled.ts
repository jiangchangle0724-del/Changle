/**
 * What the person says they cancelled (ACC-12): one that kept coming round. Its last charge before that day is kept, so
 * that it goes by whatever its merchant is called later. From then on nothing expects it (series.ts); charged again all
 * the same, it is the first thing the home says (cancelling.ts).
 */
import { classify, merchantOf } from "../core/classify";
import { isDay, type Day } from "../core/dates";
import type { Txn } from "../core/model";
import { isMinor } from "../core/money";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { bookOf } from "./ledger";
import { onceFor } from "./once";

/** `key`: its merchant, folded. `on`: the day the person said so. `amount`: what it took, about or just so. */
export type Cancelled = { id: string; key: string; currency: string; amount: number; varies: boolean; on: Day };
export const cancelledOf = (store: Store): readonly Cancelled[] => onceFor(store, "cancelled", () => store.list("notice").flatMap(({ id, cancelled, name, currency, amount, varies, on }): Cancelled[] => {
  if (typeof cancelled !== "string" || !isDay(on) || !isMinor(amount)) return [];
  const line = store.kind(cancelled) === "txn" ? store.get(cancelled) as unknown as Txn : undefined;
  return [{ id: id as string, key: fold(line ? merchantOf(line, classify(line, bookOf(store))) : String(name)), currency: String(currency), amount, varies: varies === true, on }];
}));
/** Is this charge one of it? Another thing from the same shop is not: a quarter more or less than it took still is, as a price goes up, and its tax. */
export const isOf = (c: Cancelled, l: { merchant: string; currency: string; amount: number }): boolean =>
  c.key === fold(l.merchant) && (c.varies || c.currency !== l.currency || Math.abs(-l.amount - c.amount) * 4 <= c.amount);
