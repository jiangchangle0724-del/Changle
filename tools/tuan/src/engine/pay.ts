import { readShopTax, type ShopTax } from "./tax";
import { readEmail } from "./shop";

export const PAY_WAYS = ["cash", "etransfer", "wechat", "alipay", "card"] as const;
export type PayWay = (typeof PAY_WAYS)[number];
export interface PayWays {
  ways: PayWay[];
  email: string;
  /** Hundredths of a percent. This is information for buyers, never added to order totals. */
  cardFee: number;
  /** 税和小费 (T73, src/engine/tax.ts): GST, PST and tips, when the shop charges or takes any */
  tax?: ShopTax;
}

export const NO_PAY: PayWays = { ways: [], email: "", cardFee: 0 };

/** What a shop says of how it's paid: the ways, and its own words. */
export interface Paid {
  pay: string;
  pays?: PayWays;
}
/** Whether money would go another way than before. */
export const paidAnew = (was: Paid, now: Paid): boolean => was.pay !== now.pay || JSON.stringify(was.pays ?? NO_PAY) !== JSON.stringify(now.pays ?? NO_PAY);

export function readPayWays(input: unknown): PayWays | "bad" | "payemail" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const { ways, email, cardFee = 0, tax } = input as Record<string, unknown>;
  const taxes = readShopTax(tax);
  if (taxes === "bad") return "bad";
  if (!Array.isArray(ways) || ways.some((way) => !PAY_WAYS.includes(way))) return "bad";
  const address = ways.includes("etransfer") ? readEmail(email) : "";
  if (address === null) return "payemail";
  const fee = ways.includes("card") ? cardFee : 0;
  if (typeof fee !== "number" || !Number.isInteger(fee) || fee < 0 || fee > 1000) return "bad";
  return { ways: PAY_WAYS.filter((way) => ways.includes(way)), email: address, cardFee: fee, ...(taxes.gst || taxes.pst || taxes.tips ? { tax: taxes } : {}) };
}
