import { xhsText as flat } from "./xhs";
import { caseFill } from "./cases";
import { spendSteps, type SpendDeal } from "./deals";
import type { Multi } from "./multi";
import { amountText, dollars } from "./money";
import { leftOf } from "./order";
import { labelAt } from "./label";
import { fullName, quantity, weighed, WEIGHTS, type WeightUnit, type OfferBook, type Order, type Unit } from "./types";

/** The words the text is written in (the page gives them in the merchant's language, filled in). */
export interface ChainWords {
  /** "截单：11月21日 周五 20:00" */
  closes: string;
  /** 定时开团, while it's still to open: "开团：11月19日 周三 10:00（到点才能下单）" (without it, no line) */
  opens?: string;
  askTime: string;
  stops: (count: number) => string;
  /** "接龙（3 单）" */
  joined: (n: number) => string;
  /** "1 磅起" */
  least: (amount: string) => string;
  /** "每人限 2" */
  perBuyer: (amount: string) => string;
  /** an item that comes only by the case, nothing ordered yet: "整箱 30 磅" */
  caseSize: (amount: string) => string;
  /** …and some ordered: "这一箱还差 6 磅" */
  caseShort: (amount: string) => string;
  /** an item on sale (src/engine/sale.ts), its price before and when the sale is over: "限时特价，原价 $12.00，12月5日 周五 20:00 截止" */
  sale?: (was: string, until: number) => string;
  /** the 满减 in one line, from the least goods up: "满减：满 $50.00 减 $5.00、满 $100.00 减 $12.00" (without it, no line) */
  deals?: (steps: readonly SpendDeal[]) => string;
  /** a good's 多件优惠 (src/engine/multi.ts), among what's said of it: "第二件半价" */
  multi?: (multi: Multi) => string;
  /** Between the goods of one order: "、", ", ". */
  and: string;
  unit: Record<Exclude<Unit, WeightUnit> | "lb", string> & Partial<Record<WeightUnit, string>>;
}

/**
 * A group buy as the text a merchant pastes into a WeChat group: what it is, when it closes, the
 * link, what can still be had (by section), and the 接龙 so far. The list shows buyers' names only
 * when the group buy's own page does (`roster: "names"`); "anon" lists the orders without names,
 * and "off" leaves the list out.
 */
export function chainText(book: Pick<OfferBook, "offer" | "items"> & Partial<Pick<OfferBook, "deals" | "points">>, shop: string, orders: readonly Order[], link: string, words: ChainWords, now?: number): string {
  const { offer } = book;
  const steps = spendSteps(book.deals ?? []);
  const zh = words.unit.lb === WEIGHTS.lb.zh;
  const available = book.items.filter(item => (leftOf(item) ?? Infinity) >= item.least);
  const first = available[0];
  const heading = `【${flat(shop)}】${flat(offer.title)}`;
  const out: string[] = [];
  if (first) {
    const quote = labelAt(first, now ?? -1, zh ? "zh" : "en");
    out.push(`${flat(fullName(first))} · ${dollars(quote.price).replace(/\.00$/, "")}/${zh ? quote.per.replace(" ", "") : quote.per}`);
  } else out.push(heading);
  if (words.opens) out.push(words.opens);
  out.push(words.closes);
  const points = book.points ?? [];
  if (points.length > 1) out.push(words.stops(points.length));
  if (points.length === 1) {
    const { name, hours } = points[0];
    out.push([flat(name), flat(hours) || words.askTime].filter(Boolean).join(" · "));
  }
  out.push(link);
  if (first) out.push("", heading);
  if (steps.length && words.deals) out.push(words.deals(steps));
  if (first) out.push("");

  const label = (unit: Unit) => words.unit[unit] ?? (weighed(unit) && zh ? WEIGHTS[unit].zh : unit);
  const qty = (unit: Unit, amount: number): string => (weighed(unit) ? `${quantity(unit, amount)} ${label(unit)}` : amountText(amount));
  const sections: string[] = [];
  for (const item of book.items) if (!sections.includes(item.section)) sections.push(item.section);
  for (const section of sections) {
    // what can still be had: an item with less left than one order's least is left out
    const here = available.filter((item) => item.section === section);
    if (!here.length) continue;
    if (sections.length > 1 && section) out.push(flat(section));
    for (const item of here) {
      // (a case: how much it holds while nobody has ordered, then what it still wants; nothing once it's just full)
      const fill = item.case === null ? null : caseFill(item.case, item.sold);
      const withUnit = (amount: number) => `${quantity(item.unit, amount)} ${label(item.unit)}`;
      const casing = !fill ? "" : fill.full === 0 && fill.part === 0 ? words.caseSize(withUnit(fill.size)) : fill.short > 0 ? words.caseShort(withUnit(fill.short)) : "";
      // (on sale as the text is made: its sale's price, and its price before and the sale's end first in what's said of it)
      const quote = labelAt(item, now ?? -1, zh ? "zh" : "en");
      const terms = [quote.was !== null && words.sale ? words.sale(dollars(quote.was), quote.until!) : "", item.multi && words.multi ? words.multi(item.multi) : "", item.least > item.step ? words.least(qty(item.unit, item.least)) : "", item.perBuyer !== null ? words.perBuyer(qty(item.unit, item.perBuyer)) : "", casing].filter(Boolean);
      out.push(`· ${flat(fullName(item))} ${dollars(quote.price)}/${zh ? quote.per.replace(" ", "") : quote.per}${terms.length ? `（${terms.join(words.and)}）` : ""}`);
    }
  }

  if (offer.roster !== "off") {
    const standing = orders.filter((order) => order.status !== "cancelled").sort((a, b) => a.seq - b.seq);
    if (standing.length) out.push("", words.joined(standing.length));
    for (const order of standing) {
      const goods = order.lines.map((line) => (weighed(line.unit) ? `${flat(line.name)} ${qty(line.unit, line.qty)}` : `${flat(line.name)}×${amountText(line.qty)}`)).join(words.and);
      out.push(`${order.seq}. ${offer.roster === "names" ? `${flat(order.name)} ` : ""}${goods}`);
    }
  }
  return out.join("\n");
}
