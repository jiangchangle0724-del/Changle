// A price as it's quoted: on a group chat's list (chain.ts), a picture to send on (src/client/ui/flyers.ts), and what a
// search engine is told (src/server/worker.ts). Apart from label.ts, which every page of a buyer's has.
import { priceAt, type Priced, unitNames } from "./label";
import { dollars, lineAmount } from "./money";
import { priceUnit, quantity, weighed, type Unit } from "./types";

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
