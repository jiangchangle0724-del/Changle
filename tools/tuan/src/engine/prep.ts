// 要备的货 (T152; Steve's "继续"): what the orders still to be handed over need made or bought, a day at a time, as the sheet on
// a kitchen's wall has it: how much of each thing, those in the 套餐 counted in, the 套餐 to put together from them, and what
// people asked for. Pure rules, over the shop's list of orders (src/engine/desk.ts); the sheet is src/client/ui/PrepSheet.tsx.
import type { DeskOrder } from "./desk";
import type { MealLine } from "./meal";
import { vancouverDay } from "./time";
import { weighed, type Unit } from "./types";

/** The orders got ready together: booked for one day, or on one list with no time booked. */
export interface PrepBatch {
  /** "2026-12-26"; "late": their day has passed; "list:<id>": a list's with no time booked */
  key: string;
  day?: string;
  offerId?: string;
  orders: DeskOrder[];
}
const LATE = "late";

/** What's still to be handed over: today first, then the days after it, then the lists whose orders have no time, and at the end the ones nobody ticked off on their day. */
export function prepBatches(orders: readonly DeskOrder[], now: number): PrepBatch[] {
  const today = vancouverDay(now);
  const out = new Map<string, PrepBatch>();
  for (const order of orders) {
    if (order.status === "cancelled" || order.pickedAt !== null) continue;
    const day = order.slotAt === null ? undefined : vancouverDay(order.slotAt);
    const key = day === undefined ? `list:${order.offerId}` : day < today ? LATE : day;
    const batch = out.get(key) ?? { key, ...(day === undefined ? { offerId: order.offerId } : key !== LATE && { day }), orders: [] };
    batch.orders.push(order);
    out.set(key, batch);
  }
  const place = ({ key, day }: PrepBatch): string => (day ? `0${day}` : key === LATE ? "2" : "1");
  return [...out.values()].sort((a, b) => (place(a) < place(b) ? -1 : place(a) > place(b) ? 1 : b.orders.length - a.orders.length));
}

/** One thing to get ready. */
export interface PrepThing {
  key: string;
  name: string;
  /** null: it's only ever in a 套餐, which says how many of it and in what */
  unit: Unit | null;
  /** all of it, in thousandths of its unit; and as much of that as goes into 套餐 */
  qty: number;
  inMeals: number;
}
/** A 套餐 to put together: so many, each with these. */
export interface PrepMeal {
  name: string;
  unit: Unit;
  qty: number;
  meal: MealLine[];
}

/** Names the way the merchant meant them, as a 套餐's own rules read them (src/engine/meal.ts). */
const same = (name: string): string => name.trim().normalize("NFKC");

/** What a batch needs: the most of anything first. */
export function prepOf(orders: readonly DeskOrder[]): { things: PrepThing[]; meals: PrepMeal[]; asked: DeskOrder[] } {
  const things = new Map<string, PrepThing>();
  const meals = new Map<string, PrepMeal>();
  for (const { name, unit, qty, meal } of orders.flatMap((order) => order.lines)) {
    if (meal?.length) {
      const key = JSON.stringify([same(name), unit, meal]);
      const had = meals.get(key);
      meals.set(key, { name, unit, meal, qty: (had?.qty ?? 0) + qty });
    } else {
      const key = `${same(name)}/${unit}`;
      const had = things.get(key);
      things.set(key, { key, name, unit, qty: (had?.qty ?? 0) + qty, inMeals: 0 });
    }
  }
  // (a 套餐 names what's in it: the good of that name, where one sold by whole things is bought here too; of two units, the one bought most)
  const whole = new Map([...things.values()].filter((one) => !weighed(one.unit!)).sort((a, b) => a.qty - b.qty).map((one) => [same(one.name), one.key]));
  for (const { qty, meal } of meals.values()) {
    for (const part of meal) {
      const name = same(part.name);
      const key = whole.get(name) ?? name;
      const had = things.get(key) ?? { key, name: part.name, unit: null, qty: 0, inMeals: 0 };
      const more = part.qty * qty;
      things.set(key, { ...had, qty: had.qty + more, inMeals: had.inMeals + more });
    }
  }
  return {
    things: [...things.values()].sort((a, b) => b.qty - a.qty),
    meals: [...meals.values()].sort((a, b) => b.qty - a.qty),
    asked: orders.filter((order) => order.note),
  };
}

/** What's been ticked as ready, by a thing's key: how much there was of it then. */
export type PrepDone = Readonly<Record<string, number>>;
/** …and how that stands now: more may have been ordered since. null: not ticked. */
export const readiness = (done: PrepDone, { key, qty }: Pick<PrepThing, "key" | "qty">): { ready: boolean; more: number } | null =>
  Object.hasOwn(done, key) && done[key] > 0 ? { ready: done[key] >= qty, more: Math.max(0, qty - done[key]) } : null;
