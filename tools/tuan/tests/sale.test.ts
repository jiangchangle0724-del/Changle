import { describe, expect, it } from "vitest";
import { chainText, type ChainWords } from "../src/engine/chain";
import { readOffer } from "../src/engine/offer";
import { takeOrder } from "../src/engine/order";
import { onSale, priceAt, pricedAt, readSale, SALE_MAX_MS, type Sale } from "../src/engine/sale";
import type { OfferBook } from "../src/engine/types";
import { offerPage } from "../src/engine/view";
import { offerDoc, sampleBook } from "./sample";

const NOW = Date.UTC(2026, 11, 2, 20);
const HOUR = 3_600_000;
const sale = (more: Partial<Sale> = {}): Sale => ({ price: 2980, from: NOW - HOUR, until: NOW + 5 * HOUR, ...more });
/** The sample group buy with its rice (3800 a bag) on sale. */
const onSaleBook = (one: Sale | null = sale()): OfferBook => {
  const book = sampleBook(NOW);
  return { ...book, items: book.items.map((item) => (item.id === "rice" ? { ...item, sale: one } : item)) };
};
const sent = (lines: unknown[]) => ({ name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines });

describe("T44 · price labels at both sale boundaries", () => {
  it("keeps the quote unit separate from the quantity in both languages", async () => {
    const { labelAt } = await import("../src/engine/label");
    const deal = sale({ price: 300 });
    for (const [unit, zh, en] of [["g", "100 克", "100 g"], ["kg", "公斤", "kg"], ["lb", "磅", "lb"], ["oz", "盎司", "oz"], ["each", "个", "each"], ["box", "盒", "box"]] as const) {
      const good = { unit, sale: deal, price: 400 };
      for (const [lang, per] of [["zh", zh], ["en", en]] as const) {
        for (const time of [deal.from - 1, deal.until]) {
          expect(labelAt(good, time, lang)).toMatchObject({ price: 400, per, was: null, until: null });
        }
        expect(labelAt(good, deal.from, lang)).toMatchObject({ price: 300, per, was: 400, until: deal.until });
      }
    }
  });
});

describe("限时特价: a good's price for a while", () => {
  it("is read from the merchant's page: a price, a start and a later end, a month at most", () => {
    expect(readSale(undefined)).toBeNull();
    expect(readSale(null)).toBeNull();
    expect(readSale({ price: 2980, from: NOW, until: NOW + HOUR })).toEqual({ price: 2980, from: NOW, until: NOW + HOUR });
    expect(readSale({ price: 2980, from: NOW, until: NOW + SALE_MAX_MS })).not.toBeUndefined();
    for (const bad of [{ price: 0, from: NOW, until: NOW + HOUR }, { price: 29.8, from: NOW, until: NOW + HOUR }, { price: 2980, from: NOW, until: NOW }, { price: 2980, from: NOW, until: NOW + SALE_MAX_MS + 1 }, { price: "2980", from: NOW, until: NOW + HOUR }, { price: 2980 }, [2980], "2980"]) {
      expect(readSale(bad)).toBeUndefined();
    }
  });

  it("goes with an item only under its price; a wrong one refuses the item", () => {
    const withSale = (one: unknown) => readOffer({ ...offerDoc(NOW + 72 * HOUR), items: [{ ...offerDoc(NOW + 72 * HOUR).items[0], sale: one }] }, NOW);
    const kept = (result: ReturnType<typeof readOffer>) => (result.ok ? result.offer.items[0].sale : "refused");
    expect(kept(withSale({ price: 2980, from: NOW, until: NOW + HOUR }))).toEqual({ price: 2980, from: NOW, until: NOW + HOUR });
    expect(kept(withSale({ price: 3800, from: NOW, until: NOW + HOUR }))).toBeNull();
    expect(kept(withSale(undefined))).toBeNull();
    expect(withSale({ price: 2980, from: NOW + HOUR, until: NOW })).toEqual({ ok: false, error: "item", at: 0 });
  });

  it("is on from its start until its end, and not one that isn't under the price", () => {
    const rice = { price: 3800, compareAt: null, sale: sale() };
    expect([NOW - 2 * HOUR, NOW - HOUR, NOW, NOW + 5 * HOUR - 1, NOW + 5 * HOUR].map((at) => onSale(rice, at))).toEqual([false, true, true, true, false]);
    expect(priceAt(rice, NOW)).toBe(2980);
    expect(priceAt(rice, NOW + 5 * HOUR)).toBe(3800);
    expect(onSale({ ...rice, sale: sale({ price: 3800 }) }, NOW)).toBe(false);
    // as buyers see it: on, the sale's price with the price struck through; to come, the price and the sale; over, neither
    expect(pricedAt(rice, NOW)).toEqual({ price: 2980, compareAt: 3800, sale: sale() });
    expect(pricedAt({ ...rice, compareAt: 4500 }, NOW - 2 * HOUR)).toEqual({ price: 3800, compareAt: 4500, sale: sale() });
    expect(pricedAt({ ...rice, compareAt: 4500 }, NOW + 5 * HOUR)).toEqual({ price: 3800, compareAt: 4500, sale: null });
  });

  it("prices an order at the moment it goes in, and the public page as it is", () => {
    const got = takeOrder(sent([{ itemId: "rice", qty: 2000 }]), onSaleBook(), NOW);
    expect(got.ok && got.lines[0].price).toBe(2980);
    expect(got.ok && got.goods).toBe(5960);
    const after = takeOrder(sent([{ itemId: "rice", qty: 2000 }]), onSaleBook(), NOW + 5 * HOUR);
    expect(after.ok && after.lines[0].price).toBe(3800);
    const page = offerPage(onSaleBook(), [], NOW);
    expect(page.items[0]).toMatchObject({ id: "rice", price: 2980, compareAt: 3800, sale: sale() });
    expect(page.items[1]).toMatchObject({ id: "pearl", price: 2250, compareAt: null, sale: null });
  });

  it("refuses an order whose price moved since the phone showed it, saying what it is now", () => {
    expect(takeOrder(sent([{ itemId: "rice", qty: 1000, price: 2980 }]), onSaleBook(), NOW).ok).toBe(true);
    // the sale over as the order went in
    expect(takeOrder(sent([{ itemId: "rice", qty: 1000, price: 2980 }, { itemId: "pearl", qty: 1000, price: 2250 }]), onSaleBook(), NOW + 5 * HOUR)).toEqual({ ok: false, error: "price", prices: [{ id: "rice", price: 3800 }] });
    // a phone that says nothing of prices is priced as things stand
    expect(takeOrder(sent([{ itemId: "rice", qty: 1000 }]), onSaleBook(), NOW + 5 * HOUR).ok).toBe(true);
  });

  it("says so in the 接龙 text while it's on", () => {
    const words: ChainWords = {
      closes: "截单",
      link: (link) => link,
      joined: (n) => `接龙（${n} 单）`,
      none: "还没有人",
      least: (n) => `${n} 起`,
      perBuyer: (n) => `每人限 ${n}`,
      caseSize: (n) => `整箱 ${n}`,
      caseShort: (n) => `还差 ${n}`,
      sale: (was) => `限时特价，原价 ${was}`,
      and: "、",
      unit: { each: "个", box: "盒", bag: "袋", pack: "包", portion: "份", lb: "磅" },
    };
    const line = (now?: number) => chainText(onSaleBook(), "大米团", [], "https://changle.ca/tuan/t/x", words, now).split("\n").find((one) => one.includes("五常大米"));
    expect(line(NOW)).toBe("· 五常大米 10kg $29.80/袋（限时特价，原价 $38.00）");
    expect(line(NOW + 5 * HOUR)).toBe("· 五常大米 10kg $38.00/袋");
    expect(line()).toBe("· 五常大米 10kg $38.00/袋");
  });
});
