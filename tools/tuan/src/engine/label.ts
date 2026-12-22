import { dollars, lineAmount, MILLI } from "./money";
import type { Sale } from "./sale";
import { priceUnit, quantity, weighed, type Unit } from "./types";

type Priced = { price: number; sale: Sale | null; pack?: string };

/** On at this moment, and under the good's price. */
export const onSale = (item: Priced, now: number): boolean => item.sale !== null && item.sale.price < item.price && item.sale.from <= now && now < item.sale.until;

/** What one unit costs at this moment. */
export const priceAt = (item: Priced, now: number): number => (onSale(item, now) ? item.sale!.price : item.price);

/**
 * A good's price as buyers see it at this moment: on sale, the sale's price, with its price struck
 * through beside it; and its sale while it's to come or on (none once it's over, or one that isn't
 * under its price).
 */
export function pricedAt(item: Priced & { compareAt: number | null }, now: number): { price: number; compareAt: number | null; sale: Sale | null; pack?: string } {
  const sale = item.sale !== null && item.sale.price < item.price && now < item.sale.until ? item.sale : null;
  const active = sale !== null && onSale(item, now);
  return {
    price: active ? sale.price : item.price,
    compareAt: active ? item.price : item.compareAt,
    sale,
    ...(item.pack && { pack: item.pack }),
  };
}

export const unitNames: Record<Unit, { zh: string; en: string }> = {
  each: { zh: "个", en: "each" },
  box: { zh: "盒", en: "box" },
  bag: { zh: "袋", en: "bag" },
  pack: { zh: "包", en: "pack" },
  portion: { zh: "份", en: "portion" },
  lb: { zh: "磅", en: "lb" },
  kg: { zh: "公斤", en: "kg" },
  g: { zh: "克", en: "g" },
  oz: { zh: "盎司", en: "oz" },
};

const MANY: Partial<Record<Unit, string>> = { box: "boxes", bag: "bags", pack: "packs", portion: "portions" };
/** An amount with its unit, as it's said: "2 袋", "1.5 lb"; in English "1 bag", "2 bags", and only "2" of what's sold each. */
export function amountIn(unit: Unit, qty: number, lang: "zh" | "en"): string {
  const n = quantity(unit, qty);
  if (weighed(unit)) return `${n} ${unit}`;
  if (lang === "zh") return `${n} ${unitNames[unit].zh}`;
  return unit === "each" ? n : `${n} ${qty === MILLI ? unitNames[unit].en : MANY[unit]}`;
}

const codes = { g: "GRM", kg: "KGM", lb: "LBR", oz: "ONZ" };

/** Raw goods have their regular price. Public pages already put it in compareAt during a sale. */
export function labelAt(item: Priced & { unit: Unit; compareAt?: number | null }, now: number, lang: "zh" | "en") {
  const { unit, sale } = item;
  const regular = sale && sale.price === item.price && item.compareAt != null ? item.compareAt : item.price;
  const price = priceAt({ price: regular, sale }, now);
  const was = price < regular ? regular : null;
  const until = was === null ? null : sale!.until;
  const zh = lang === "zh";
  const name = unitNames[unit][lang];
  const per = weighed(unit) ? (unit === "g" && zh ? "100 克" : priceUnit(unit, zh)) : name;
  const compact = (amount: number) => dollars(amount).replace(/\.00$/, "");
  const estimate = (qty: number) => {
    const amount = `${quantity(unit, qty)} ${name}`;
    const total = compact(lineAmount(price, qty));
    return `${compact(price)} / ${per}` + (zh ? `，${amount}预估 ${total}` : `, ${amount} estimated at ${total}`);
  };
  return { price, per, was, until, estimate, unitCode: weighed(unit) ? codes[unit] : undefined };
}
