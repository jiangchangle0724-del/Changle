// 成本和赚了多少 (T151; Steve's "继续"): what a good costs its shop, and what stays of what was sold. The merchant says what one
// price unit of a good costs them: what they pay for it, or what goes into it. A group buy's good has one cost, for all of its
// orders. A shelf's may change, and the orders placed before that keep the old one. Only the goods whose cost is known are
// counted, and how many aren't is said. Buyers are never told any of it. Pure rules (src/server/costs.ts keeps them).
import { lineAmount } from "./money";
import { MONEY_MAX } from "./offer";
import type { OrderLine, OrderStatus, Unit } from "./types";

/** What stays of what was sold, in cents. */
export interface Earned {
  /** what the goods whose cost is known came to, before deals; and what they cost */
  sold: number;
  cost: number;
  /** what deals took off, and what was given back */
  less: number;
  /** goods sold with no cost said, and what those came to: in none of the above */
  lacks: number;
  lackSold: number;
}
export const earnedOf = ({ sold, less, cost }: Pick<Earned, "sold" | "less" | "cost">): number => sold - less - cost;
/** So much stays of every hundred that came in; null where nothing did. */
export const marginOf = (one: Pick<Earned, "sold" | "less" | "cost">): number | null => (one.sold - one.less > 0 ? Math.round((earnedOf(one) / (one.sold - one.less)) * 100) : null);

/** A group buy's, from its orders. `costs`: what a price unit costs, by the good's id. (Each good's cost is worked out once, for all that was sold of it, as its sheet does: the two say the same to the cent.) */
export function groupEarned(orders: readonly { status: OrderStatus; off: number; refunded?: number; lines: readonly Pick<OrderLine, "itemId" | "price" | "qty" | "actual">[] }[], costs: Readonly<Record<string, number>>): Earned {
  const goods = new Map<string, Pick<CostGood, "cost" | "qty" | "amount">>();
  let less = 0;
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    less += order.off + (order.refunded ?? 0);
    for (const line of order.lines) {
      const qty = line.actual ?? line.qty;
      const had = goods.get(line.itemId) ?? { cost: Object.hasOwn(costs, line.itemId) ? costs[line.itemId] : null, qty: 0, amount: 0 };
      goods.set(line.itemId, { ...had, qty: had.qty + qty, amount: had.amount + lineAmount(line.price, qty) });
    }
  }
  return listEarned([...goods.values()], less);
}

/** A good on the sheet where costs are written. */
export interface CostGood {
  id: string;
  name: string;
  variant: string;
  photo: string | null;
  unit: Unit;
  /** cents for one price unit: what it sells for, and what it costs (null: not said) */
  price: number;
  cost: number | null;
  /** a group buy's: how much of it the orders hold, and what that comes to */
  qty: number;
  amount: number;
}
export interface CostChange {
  id: string;
  cost: number | null;
}

/** The most goods changed at once: a list holds no more. */
const CHANGES_MAX = 200;
/** What a merchant's phone sent, for the goods of one list; null for what isn't a change to these. */
export function readCosts(input: unknown, ids: ReadonlySet<string>): CostChange[] | null {
  if (!Array.isArray(input) || !input.length || input.length > CHANGES_MAX) return null;
  const seen = new Set<string>();
  for (const one of input as (Partial<CostChange> | null)[]) {
    const cost = one?.cost;
    if (typeof one?.id !== "string" || !ids.has(one.id) || seen.has(one.id)) return null;
    if (cost !== null && (typeof cost !== "number" || !Number.isInteger(cost) || cost < 0 || cost > MONEY_MAX)) return null;
    seen.add(one.id);
  }
  return (input as CostChange[]).map(({ id, cost }) => ({ id, cost }));
}

/** The sheet's order: the ones that still have none first, then as the list has them. */
export const costOrder = <T extends { cost: number | null }>(goods: readonly T[]): T[] => [...goods.filter((one) => one.cost === null), ...goods.filter((one) => one.cost !== null)];

/** The whole list's, as the sheet has it typed (`less`: what its deals took off and what was given back). */
export function listEarned(goods: readonly Pick<CostGood, "cost" | "qty" | "amount">[], less: number): Earned {
  const sold = goods.filter((one) => one.qty > 0);
  const known = sold.filter((one) => one.cost !== null);
  const add = (its: readonly { amount: number }[]) => its.reduce((sum, one) => sum + one.amount, 0);
  return { sold: add(known), cost: known.reduce((sum, one) => sum + lineAmount(one.cost!, one.qty), 0), less, lacks: sold.length - known.length, lackSold: add(sold) - add(known) };
}
