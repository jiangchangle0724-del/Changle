// 多件优惠 (Steve 2026-12-02: "多件优惠（第二件半价、买二送一）", as Taobao's): a good sold whole can
// make every so-many-th one cheaper: 第二件半价 (each second one at half its price), 买一送一 and
// 买二送一 (each second or third one free), 第二件 8 折 (each second one at 80% of its price). A good's
// options each count on their own. It goes on the good's price at the moment (a sale's, on sale), as
// the goods are ordered, before 满减 and codes, which then reckon on what's left (src/engine/deals.ts).
// An order keeps what it got among its deals (kind "multi", with the good's name), so it still says
// it when the merchant changes it. Pure rules; the server keeps it on the item (items.multi_n,
// items.multi_pct).
import type { Applied } from "./deals";
import { MILLI } from "./money";

/** Every `n`-th one of a good at `pct` percent off it: 第二件半价 is { n: 2, pct: 50 }, 买二送一 { n: 3, pct: 100 }. */
export interface Multi {
  n: number;
  pct: number;
}

/** The ones a merchant picks from, the most asked for first. */
export const MULTI_CHOICES: readonly Multi[] = [
  { n: 2, pct: 50 },
  { n: 2, pct: 100 },
  { n: 3, pct: 100 },
  { n: 2, pct: 20 },
  { n: 2, pct: 30 },
  { n: 3, pct: 50 },
  { n: 4, pct: 100 },
];

const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** As a merchant's page sent it: null for none, undefined when it isn't one (every 2nd to 10th, 5% to 100% off, in fives). */
export function readMulti(raw: unknown): Multi | null | undefined {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const { n, pct } = raw as Record<string, unknown>;
  return whole(n, 2, 10) && whole(pct, 5, 100) && pct % 5 === 0 ? { n, pct } : undefined;
}

/** As kept in its two columns: both, or none. */
export const multiFrom = (n: unknown, pct: unknown): Multi | null => readMulti(n === null || n === undefined ? null : { n, pct }) ?? null;

/** As a phone says which it saw (an order checks it's still the one: src/engine/order.ts), and as the editor's list names it: "2:50"; "" for none. */
export const multiKey = (multi: Multi | null): string => (multi ? `${multi.n}:${multi.pct}` : "");

/** How many of `qty` (thousandths of a whole thing) come cheaper. */
export const multiCount = (multi: Multi, qty: number): number => Math.floor(Math.floor(qty / MILLI) / multi.n);

/** What it takes off `qty` of a good at `price` a unit (cents). */
export const multiCents = (multi: Multi, price: number, qty: number): number => Math.round((multiCount(multi, qty) * price * multi.pct) / 100);

/** How many more of it make the next one cheaper: 1 with one in the cart, for 第二件半价. */
export const multiNeed = (multi: Multi, qty: number): number => multi.n - (Math.floor(qty / MILLI) % multi.n);

/** A good as the rule reads it: its name as ordered (its option's whole name) and its price at the moment. */
export interface MultiGood {
  id: string;
  name: string;
  price: number;
  multi: Multi | null;
}

/** What an order of these goods gets off, a line a good that reaches its 多件优惠 (in the goods' order). */
export function multiFor(goods: readonly MultiGood[], qtyOf: (id: string) => number): Applied[] {
  const applied: Applied[] = [];
  for (const good of goods) {
    if (!good.multi) continue;
    const cents = multiCents(good.multi, good.price, qtyOf(good.id));
    if (cents > 0) applied.push({ kind: "multi", code: "", name: good.name, min: good.multi.n, off: 0, percent: good.multi.pct, cents });
  }
  return applied;
}

/** What they all take off together. */
export const centsOf = (applied: readonly Pick<Applied, "cents">[]): number => applied.reduce((sum, one) => sum + one.cents, 0);
