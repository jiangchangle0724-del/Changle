import { caseFill } from "./cases";
import { spendSteps, type SpendDeal } from "./deals";
import type { Multi } from "./multi";
import { amountText, dollars } from "./money";
import { leftOf } from "./order";
import { onSale } from "./sale";
import { fullName, priceUnit, quantity, weighed, WEIGHTS, type WeightUnit, type OfferBook, type Order, type Unit } from "./types";

/** The words the text is written in (the page gives them in the merchant's language, filled in). */
export interface ChainWords {
  /** "截单：11月21日 周五 20:00" */
  closes: string;
  /** 定时开团, while it's still to open: "开团：11月19日 周三 10:00（到点才能下单）" (without it, no line) */
  opens?: string;
  /** "下单：https://…" */
  link: (link: string) => string;
  /** "接龙（3 单）" */
  joined: (n: number) => string;
  /** "还没有人下单，点上面的链接就能跟团。" */
  none: string;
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

/** One line of text: what a merchant or a buyer typed never breaks the layout of the message. */
const flat = (value: string): string => value.replace(/\s+/g, " ").trim();

/**
 * A group buy as the text a merchant pastes into a WeChat group: what it is, when it closes, the
 * link, what can still be had (by section), and the 接龙 so far. The list shows buyers' names only
 * when the group buy's own page does (`roster: "names"`); "anon" lists the orders without names,
 * and "off" leaves the list out.
 */
export function chainText(book: Pick<OfferBook, "offer" | "items"> & Partial<Pick<OfferBook, "deals">>, shop: string, orders: readonly Order[], link: string, words: ChainWords, now?: number): string {
  const { offer } = book;
  const steps = spendSteps(book.deals ?? []);
  const out = [`【${flat(shop)}】${flat(offer.title)}`, ...(words.opens ? [words.opens] : []), words.closes, ...(steps.length && words.deals ? [words.deals(steps)] : []), words.link(link), ""];

  const zh = words.unit.lb === WEIGHTS.lb.zh;
  const label = (unit: Unit) => words.unit[unit] ?? (weighed(unit) && zh ? WEIGHTS[unit].zh : unit);
  const per = (unit: Unit) => (weighed(unit) ? priceUnit(unit, zh) : label(unit));
  const qty = (unit: Unit, amount: number): string => (weighed(unit) ? `${quantity(unit, amount)} ${label(unit)}` : amountText(amount));
  const sections: string[] = [];
  for (const item of book.items) if (!sections.includes(item.section)) sections.push(item.section);
  for (const section of sections) {
    // what can still be had: an item with less left than one order's least is left out
    const here = book.items.filter((item) => item.section === section && (leftOf(item) ?? Infinity) >= item.least);
    if (!here.length) continue;
    if (sections.length > 1 && section) out.push(flat(section));
    for (const item of here) {
      // (a case: how much it holds while nobody has ordered, then what it still wants; nothing once it's just full)
      const fill = item.case === null ? null : caseFill(item.case, item.sold);
      const withUnit = (amount: number) => `${quantity(item.unit, amount)} ${label(item.unit)}`;
      const casing = !fill ? "" : fill.full === 0 && fill.part === 0 ? words.caseSize(withUnit(fill.size)) : fill.short > 0 ? words.caseShort(withUnit(fill.short)) : "";
      // (on sale as the text is made: its sale's price, and its price before and the sale's end first in what's said of it)
      const on = now !== undefined && onSale(item, now);
      const terms = [on && words.sale ? words.sale(dollars(item.price), item.sale!.until) : "", item.multi && words.multi ? words.multi(item.multi) : "", item.least > item.step ? words.least(qty(item.unit, item.least)) : "", item.perBuyer !== null ? words.perBuyer(qty(item.unit, item.perBuyer)) : "", casing].filter(Boolean);
      out.push(`· ${flat(fullName(item))} ${dollars(on ? item.sale!.price : item.price)}/${per(item.unit)}${terms.length ? `（${terms.join(words.and)}）` : ""}`);
    }
  }

  if (offer.roster !== "off") {
    const standing = orders.filter((order) => order.status !== "cancelled").sort((a, b) => a.seq - b.seq);
    out.push("", words.joined(standing.length));
    if (!standing.length) out.push(words.none);
    for (const order of standing) {
      const goods = order.lines.map((line) => (weighed(line.unit) ? `${flat(line.name)} ${qty(line.unit, line.qty)}` : `${flat(line.name)}×${amountText(line.qty)}`)).join(words.and);
      out.push(`${order.seq}. ${offer.roster === "names" ? `${flat(order.name)} ` : ""}${goods}`);
    }
  }
  return out.join("\n");
}
