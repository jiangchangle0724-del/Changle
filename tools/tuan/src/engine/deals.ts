// What a group buy takes off an order (Steve, 2026-12-01: "满减和优惠码"): spend so much and save so
// much (满减, in steps: the biggest saving the goods reach), and codes the merchant hands out (优惠码:
// so much off, or a share off, from so much goods, so many times in all, once a phone number if they
// like; shown on the page as a coupon to claim with a tap, if they like: 公开领券, Steve 2026-12-02).
// The two add up, never to more than the goods. Reckoned on the goods as ordered (an estimate
// for anything weighed) when the order is placed or changed: weighing doesn't move it, as it doesn't
// move delivery's fee. A group buy's codes stay with its merchant: its page says only that it has
// some. Pure rules; the server counts a code's uses (src/server/store.ts) and keeps what an order got
// (orders.deals), so the order still says it when the merchant changes the deals.
import { asSeen } from "./text";

/** Deals one group buy may have. */
export const DEALS_MAX = 10;
/** A code: 3 to 20 capitals, digits or dashes (a buyer may type it in any case or width, with spaces). */
export const CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,19}$/;
/** The most a code may take off as a share of the goods, in percent. */
export const PERCENT_MAX = 90;
/** The most orders a code may be given. */
export const USES_MAX = 9999;

/** 满减: from so much goods, so much off (cents, less than the goods it needs). */
export interface SpendDeal {
  kind: "spend";
  min: number;
  off: number;
}

/** 优惠码. */
export interface CodeDeal {
  kind: "code";
  code: string;
  /** cents it takes off, or 0 where it takes a share */
  off: number;
  /** the share it takes off, in percent, or 0 where it takes cents */
  percent: number;
  /** cents of goods it needs (0: any) */
  min: number;
  /** how many orders may have it, or null: any number */
  uses: number | null;
  /** one order a phone number */
  once: boolean;
  /** shown on its group buy's page as a coupon buyers claim with a tap (公开领券); else a code the merchant hands out */
  shown: boolean;
}

export type Deal = SpendDeal | CodeDeal;

/** A coupon: a code shown on its group buy's page to claim, what it takes off and from how much, and whether it's all used up. */
export interface Coupon {
  code: string;
  off: number;
  percent: number;
  min: number;
  gone: boolean;
}

/** A group buy's coupons, with whether each is used up (`uses`: how many orders that stand have each code). */
export const couponsOf = (deals: readonly Deal[], uses: Readonly<Record<string, number>>): Coupon[] =>
  deals.filter((deal): deal is CodeDeal => deal.kind === "code" && deal.shown).map((deal) => ({ code: deal.code, off: deal.off, percent: deal.percent, min: deal.min, gone: deal.uses !== null && (uses[deal.code] ?? 0) >= deal.uses }));

/** Of the coupons this phone claimed, the one taking most off so much goods (that reach it, and not used up); null for none. */
export function bestCoupon(coupons: readonly Coupon[], claimed: readonly string[], goods: number): Coupon | null {
  let best: Coupon | null = null;
  for (const coupon of coupons) if (claimed.includes(coupon.code) && !coupon.gone && goods >= coupon.min && (!best || codeCents(coupon, goods) > codeCents(best, goods))) best = coupon;
  return best;
}

/**
 * A deal an order got: as it was set then, and the cents it took off this order. Its 多件优惠 are
 * among them (src/engine/multi.ts): kind "multi", the good's name, every `min`-th one `percent` off.
 * "shop": what the shop itself took off an order it wrote down (src/engine/write.ts).
 */
export interface Applied {
  kind: "spend" | "code" | "multi" | "shop";
  /** the code, for a code ("" for the others) */
  code: string;
  /** the good's name, for a 多件优惠 ("" for the others) */
  name: string;
  min: number;
  off: number;
  percent: number;
  cents: number;
}

/** A code as a buyer typed it, as codes are kept (capitals, no width, no spaces); null when nothing was typed. */
export function typedCode(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const code = asSeen(typed).normalize("NFKC").replace(/\s+/g, "").toUpperCase();
  return code ? code.slice(0, 40) : null;
}

/** The 满减 steps, from the least goods up. */
export const spendSteps = (deals: readonly Deal[]): SpendDeal[] => deals.filter((deal): deal is SpendDeal => deal.kind === "spend").sort((a, b) => a.min - b.min);

/** Whether a group buy has codes (its page says so, so checkout has a place to type one). */
export const hasCodes = (deals: readonly Deal[]): boolean => deals.some((deal) => deal.kind === "code");

/** The code a group buy has by that name. */
export const codeDeal = (deals: readonly Deal[], code: string): CodeDeal | null => deals.find((deal): deal is CodeDeal => deal.kind === "code" && deal.code === code) ?? null;

/** The best 满减 so much goods reach: the one taking most off. */
export function bestSpend(deals: readonly Deal[], goods: number): SpendDeal | null {
  let best: SpendDeal | null = null;
  for (const deal of deals) if (deal.kind === "spend" && goods >= deal.min && (!best || deal.off > best.off)) best = deal;
  return best;
}

/** What a code takes off so much goods: its cents, or its share to the nearest cent. */
export const codeCents = (deal: Pick<CodeDeal, "off" | "percent">, goods: number): number => (deal.percent ? Math.round((goods * deal.percent) / 100) : deal.off);

/**
 * What an order of so much goods gets off: the best 满减 it reaches, and the code it brings (checked
 * already: it's the group buy's and has uses left), each listed, together never more than the goods.
 */
export function dealsFor(deals: readonly Deal[], goods: number, code: CodeDeal | null): { off: number; applied: Applied[] } {
  const applied: Applied[] = [];
  let left = goods;
  const take = (deal: Applied) => {
    const cents = Math.min(deal.cents, left);
    left -= cents;
    applied.push({ ...deal, cents });
  };
  const spend = bestSpend(deals, goods);
  if (spend) take({ kind: "spend", code: "", name: "", min: spend.min, off: spend.off, percent: 0, cents: spend.off });
  if (code && goods >= code.min) take({ kind: "code", code: code.code, name: "", min: code.min, off: code.off, percent: code.percent, cents: codeCents(code, goods) });
  return { off: goods - left, applied };
}

/** The next 满减 up from so much goods: how much more it needs, and what it would then take off; null at the top, or with none. */
export function nextSpend(deals: readonly Deal[], goods: number): { need: number; off: number } | null {
  const now = bestSpend(deals, goods)?.off ?? 0;
  let next: SpendDeal | null = null;
  for (const deal of deals) if (deal.kind === "spend" && deal.min > goods && deal.off > now && (!next || deal.min < next.min)) next = deal;
  return next && { need: next.min - goods, off: next.off };
}

/**
 * 凑单: what a cart is a little short of, the nearer of the next 满减 up and a coupon this phone
 * claimed that the goods don't reach yet (one that would take off more than the best they reach):
 * how much more it needs, what it would then take off, and whether it's a coupon. Null: nothing near.
 */
export function fillGoal(deals: readonly Deal[], coupons: readonly Coupon[], claimed: readonly string[], goods: number): { need: number; off: number; coupon: boolean } | null {
  const spend = nextSpend(deals, goods);
  let goal = spend && { ...spend, coupon: false };
  const now = bestCoupon(coupons, claimed, goods);
  for (const coupon of coupons) {
    if (!claimed.includes(coupon.code) || coupon.gone || coupon.min <= goods) continue;
    const off = codeCents(coupon, coupon.min);
    if (off <= 0 || (now && codeCents(now, coupon.min) >= off)) continue;
    const need = coupon.min - goods;
    if (!goal || need < goal.need) goal = { need, off, coupon: true };
  }
  return goal;
}

/**
 * 凑单 goods, to fill so much (`need`): of the goods to choose from, with what one tap of each adds,
 * the ones that fill it, the nearest above it first; then the ones under it, the biggest first; so
 * many at most.
 */
export function fillOrder<T>(choices: readonly { item: T; adds: number }[], need: number, most: number): T[] {
  const fills = choices.filter((one) => one.adds >= need).sort((a, b) => a.adds - b.adds);
  const short = choices.filter((one) => one.adds > 0 && one.adds < need).sort((a, b) => b.adds - a.adds);
  return [...fills, ...short].slice(0, most).map((one) => one.item);
}

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** One deal as a merchant sent it, checked; null when it's wrong. `moneyMax`: the most cents a minimum or a saving may be. */
export function readDeal(input: unknown, moneyMax: number): Deal | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const min = raw.min ?? 0;
  if (raw.kind === "spend") {
    // (so much off from so much goods: less than all of it)
    if (!whole(min, 2, moneyMax) || !whole(raw.off, 1, min - 1)) return null;
    return { kind: "spend", min, off: raw.off };
  }
  if (raw.kind !== "code") return null;
  const code = typedCode(raw.code) ?? "";
  if (!CODE_RE.test(code) || !whole(min, 0, moneyMax)) return null;
  const off = raw.off ?? 0;
  const percent = raw.percent ?? 0;
  // so much off, or a share off: one of them
  if (!whole(off, 0, moneyMax) || !whole(percent, 0, PERCENT_MAX) || (off > 0) === (percent > 0)) return null;
  const uses = raw.uses ?? null;
  if (uses !== null && !whole(uses, 1, USES_MAX)) return null;
  return { kind: "code", code, off, percent, min, uses, once: raw.once === true, shown: raw.shown === true };
}

/**
 * A group buy's deals as a merchant sent them: the list, or which one is wrong (counting from 0):
 * wrong in itself, a second 满减 from the same goods, a second code by the same name, or too many.
 */
export function readDeals(input: unknown, moneyMax: number): Deal[] | { at: number } {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) return { at: 0 };
  const deals: Deal[] = [];
  for (const [at, one] of input.entries()) {
    const deal = at < DEALS_MAX ? readDeal(one, moneyMax) : null;
    if (!deal) return { at };
    const twice = deals.some((other) => (deal.kind === "spend" ? other.kind === "spend" && other.min === deal.min : other.kind === "code" && other.code === deal.code));
    if (twice) return { at };
    deals.push(deal);
  }
  return deals;
}

/** Deals as kept (JSON), read back: any that wouldn't pass now are left out. */
export function dealsIn(kept: unknown, moneyMax: number): Deal[] {
  try {
    const list: unknown = typeof kept === "string" ? JSON.parse(kept) : kept;
    return Array.isArray(list) ? list.map((one) => readDeal(one, moneyMax)).filter((deal): deal is Deal => deal !== null) : [];
  } catch {
    return [];
  }
}

/** What an order got, as kept (JSON), read back. */
export function appliedIn(kept: unknown): Applied[] {
  try {
    const list: unknown = typeof kept === "string" ? JSON.parse(kept) : kept;
    if (!Array.isArray(list)) return [];
    return list
      .filter((one): one is Record<string, unknown> => !!one && typeof one === "object")
      .map((one) => ({
        kind: one.kind === "code" || one.kind === "multi" || one.kind === "shop" ? one.kind : ("spend" as const),
        code: typeof one.code === "string" ? one.code : "",
        name: typeof one.name === "string" ? one.name : "",
        min: whole(one.min, 0, Number.MAX_SAFE_INTEGER) ? one.min : 0,
        off: whole(one.off, 0, Number.MAX_SAFE_INTEGER) ? one.off : 0,
        percent: whole(one.percent, 0, 100) ? one.percent : 0,
        cents: whole(one.cents, 0, Number.MAX_SAFE_INTEGER) ? one.cents : 0,
      }));
  } catch {
    return [];
  }
}
