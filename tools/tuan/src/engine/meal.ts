// 套餐 (T69; Steve, 2026-12-20: 商家也可以提供套餐): a good that is a few others made up into one, each line a name and
// how many (肉包 × 4). The words are the good's own (copied from the shop's goods when picked, never linked, so a group buy
// copied to a new week needs nothing more), and an order keeps the lines it was placed with, as it keeps the price.
import { cleanLine } from "./text";
import { MILLI } from "./money";
import { fullName, weighed, type Item, type OrderLine, type Unit } from "./types";

export interface MealLine {
  name: string;
  /** how many of it, whole */
  qty: number;
}

export const MEAL_LINES_MAX = 8;
export const MEAL_NAME_MAX = 30;
export const MEAL_QTY_MAX = 99;

/** A 套餐's lines as sent: [] for a plain good, null when they don't hold. */
export function readMeal(raw: unknown): MealLine[] | null {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > MEAL_LINES_MAX) return null;
  const lines: MealLine[] = [];
  for (const one of raw) {
    if (!one || typeof one !== "object" || Array.isArray(one)) return null;
    const { name, qty } = one as Record<string, unknown>;
    const word = cleanLine(name, MEAL_NAME_MAX);
    if (!word || typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > MEAL_QTY_MAX) return null;
    lines.push({ name: word, qty });
  }
  return lines;
}

/** Lines kept as text (items.meal, order_items.meal) back to lines: anything unreadable is none. */
export function mealOf(stored: unknown): MealLine[] {
  if (typeof stored !== "string" || !stored) return [];
  try {
    return readMeal(JSON.parse(stored)) ?? [];
  } catch {
    return [];
  }
}

/** A good may be a 套餐 only when it's sold by whole things. */
export const mealFits = (unit: Unit) => !weighed(unit);

/** 肉包×4 · 豆浆×1, on one line. */
export const mealText = (lines: readonly MealLine[], join = " · "): string => lines.map((line) => `${line.name}×${line.qty}`).join(join);

/** Names the way the merchant meant them: trimmed, NFKC. */
export const sameName = (a: string, b: string): boolean => a.trim().normalize("NFKC") === b.trim().normalize("NFKC");

/** 单买共: what the lines come to bought alone, when every line is a plain good of the offer sold by whole things; else null. */
export function aloneCents(lines: readonly MealLine[], items: readonly Pick<Item, "name" | "variant" | "price" | "unit">[]): number | null {
  if (!lines.length) return null;
  let sum = 0;
  for (const line of lines) {
    const good = items.find((item) => !weighed(item.unit) && sameName(fullName(item), line.name));
    if (!good) return null;
    sum += good.price * line.qty;
  }
  return sum;
}

/** 套餐拆开: one line's total across the standing orders' 套餐, and the same-named plain good's own (0 when none). */
export interface MealTotal {
  name: string;
  /** whole things, in the 套餐 */
  inMeals: number;
  /** whole things, bought alone */
  alone: number;
}

/** From the orders' own lines (as they were ordered), each 套餐 line's total, in the order first met. */
export function mealTotals(lines: readonly Pick<OrderLine, "name" | "unit" | "qty" | "meal">[]): MealTotal[] {
  const totals = new Map<string, MealTotal>();
  for (const line of lines) {
    for (const part of line.meal ?? []) {
      const key = part.name.trim().normalize("NFKC");
      const total = totals.get(key) ?? { name: part.name, inMeals: 0, alone: 0 };
      total.inMeals += (part.qty * line.qty) / MILLI;
      totals.set(key, total);
    }
  }
  for (const line of lines) {
    if (line.meal?.length || weighed(line.unit)) continue;
    const total = totals.get(line.name.trim().normalize("NFKC"));
    if (total) total.alone += line.qty / MILLI;
  }
  return [...totals.values()];
}
