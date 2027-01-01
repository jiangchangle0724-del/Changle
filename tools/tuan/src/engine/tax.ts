// 税和小费 (T73; Steve, 2026-12-20: "给商家选项是否开启 最新的GST，PST，以及小费"). A shop chooses to charge
// GST (5%, federal) and B.C. PST (7%), each good charges either, both or neither, and buyers may tip.
// Prices are shown before tax, as is usual in Canada: the taxes come at checkout, after any discount.
//   GST: prepared and heated food, snacks and most non-food goods are taxable; basic groceries are 0%.
//   PST: food for people is exempt in B.C. (restaurant meals too); most other goods are taxable.
// A shop with less than $30,000 a year in sales needn't register for GST, so nothing is charged
// unless the shop says so. Which goods are taxable is the merchant's call; the site only adds up.
// Rates are in hundredths of a percent and kept with each order, so a later change leaves old orders as they were.
import type { ShopKind } from "./types";
import { typedNumber } from "./text";

export const GST_RATE = 500;
export const PST_RATE = 700;

/** A good's taxes, as bits: GST, PST. */
export const TAX_GST = 1;
export const TAX_PST = 2;

export interface ShopTax {
  gst: boolean;
  /** its GST/HST registration number, shown on orders (optional) */
  gstNo: string;
  pst: boolean;
  /** its PST number (optional) */
  pstNo: string;
  /** buyers may add a tip at checkout */
  tips: boolean;
}

export const NO_TAX: ShopTax = { gst: false, gstNo: "", pst: false, pstNo: "", tips: false };

/** A registration number as people write one: letters, digits, spaces and dashes. */
const NUMBER_RE = /^[0-9A-Za-z -]{0,24}$/;

/** A shop's tax choices as sent, or "bad". Missing means none. */
export function readShopTax(input: unknown): ShopTax | "bad" {
  if (input === undefined || input === null) return NO_TAX;
  if (typeof input !== "object" || Array.isArray(input)) return "bad";
  const { gst = false, gstNo = "", pst = false, pstNo = "", tips = false } = input as Record<string, unknown>;
  if (typeof gst !== "boolean" || typeof pst !== "boolean" || typeof tips !== "boolean") return "bad";
  if (typeof gstNo !== "string" || typeof pstNo !== "string") return "bad";
  const [own, province] = [typedNumber(gstNo).toUpperCase(), typedNumber(pstNo).toUpperCase()];
  if (!NUMBER_RE.test(own) || !NUMBER_RE.test(province)) return "bad";
  return { gst, gstNo: gst ? own : "", pst, pstNo: pst ? province : "", tips };
}

/** Shops that sell food: their goods charge no PST unless the merchant ticks it (food for people is exempt in B.C.). */
const FOOD: readonly ShopKind[] = ["kitchen", "bakery", "farm", "leader"];
/** Whether a shop of this kind sells things to eat. */
export const sellsFood = (kind: ShopKind): boolean => FOOD.includes(kind);

/**
 * A good's taxes: as the merchant ticked them, or (never ticked) the shop's own way: GST wherever the shop
 * charges it, but not on a farm's produce (basic groceries are 0%); PST only at a shop that doesn't sell food.
 * Only taxes the shop charges count.
 */
export function goodTaxes(taxed: number | null | undefined, tax: ShopTax | undefined, kind: ShopKind): number {
  if (!tax || (!tax.gst && !tax.pst)) return 0;
  const chosen = taxed ?? ((kind === "farm" ? 0 : TAX_GST) | (sellsFood(kind) ? 0 : TAX_PST));
  return (tax.gst ? chosen & TAX_GST : 0) | (tax.pst ? chosen & TAX_PST : 0);
}

export interface Rates {
  gst: number;
  pst: number;
}
export const NO_RATES: Rates = { gst: 0, pst: 0 };
/** The rates a shop charges now. */
export const ratesOf = (tax: ShopTax | undefined): Rates => ({ gst: tax?.gst ? GST_RATE : 0, pst: tax?.pst ? PST_RATE : 0 });

export interface Taxes {
  gst: number;
  pst: number;
}

/**
 * An order's GST and PST, in cents. Each tax is charged on its goods after the order's discount (shared
 * out across all its goods by amount) and on the delivery fee in the same share as its goods (a fee for
 * taxable goods is taxed with them, in B.C. as federally). Rounded to the cent, once per tax.
 */
export function taxesOf(lines: readonly { amount: number; taxed: number }[], off: number, fee: number, rates: Rates): Taxes {
  const goods = lines.reduce((sum, line) => sum + line.amount, 0);
  if (goods <= 0 || (!rates.gst && !rates.pst)) return { gst: 0, pst: 0 };
  const left = Math.max(0, goods - off) / goods;
  const share = (bit: number) => lines.reduce((sum, line) => sum + (line.taxed & bit ? line.amount : 0), 0) / goods;
  const tax = (bit: number, rate: number) => {
    if (!rate) return 0;
    const part = share(bit);
    return Math.round(((goods * left + fee) * part * rate) / 10_000);
  };
  return { gst: tax(TAX_GST, rates.gst), pst: tax(TAX_PST, rates.pst) };
}

/** 小费: the choices at checkout, in percent of the goods after discount; and the most one may be. */
export const TIP_CHOICES = [10, 15, 18] as const;
export const TIP_MAX = 100_000;
/** A tip of `pct` percent on `base` cents, to the cent. */
export const tipOf = (base: number, pct: number): number => Math.round((Math.max(0, base) * pct) / 100);
/** A tip as sent: whole cents, none at a shop that takes none, no more than the goods (or TIP_MAX). */
export function readTip(input: unknown, tax: ShopTax | undefined, base: number): number | "bad" {
  if (input === undefined || input === null || input === 0) return 0;
  if (!tax?.tips || typeof input !== "number" || !Number.isInteger(input) || input < 0 || input > Math.min(TIP_MAX, Math.max(0, base))) return "bad";
  return input;
}
