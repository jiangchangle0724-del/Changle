import { readEmail } from "./shop";

export const PAY_WAYS = ["cash", "etransfer", "wechat", "alipay", "card"] as const;
export type PayWay = (typeof PAY_WAYS)[number];
export interface PayWays {
  ways: PayWay[];
  email: string;
  /** Hundredths of a percent. This is information for buyers, never added to order totals. */
  cardFee: number;
}

export const NO_PAY: PayWays = { ways: [], email: "", cardFee: 0 };

export function readPayWays(input: unknown): PayWays | "bad" | "payemail" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const { ways, email, cardFee = 0 } = input as Record<string, unknown>;
  if (!Array.isArray(ways) || ways.some((way) => !PAY_WAYS.includes(way))) return "bad";
  const address = ways.includes("etransfer") ? readEmail(email) : "";
  if (address === null) return "payemail";
  const fee = ways.includes("card") ? cardFee : 0;
  if (typeof fee !== "number" || !Number.isInteger(fee) || fee < 0 || fee > 1000) return "bad";
  return { ways: PAY_WAYS.filter((way) => ways.includes(way)), email: address, cardFee: fee };
}
