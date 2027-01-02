// The rules alone (src/engine): no database, no network.
import { pickupMatch } from "../src/engine/areas";
import { pickupDays, slotDays } from "../src/engine/slots";
import { LOOK, lookOf, onlyRepeats, photosOf, readLook } from "../src/engine/look";
import { describe, expect, it } from "vitest";
import { appliedNotice, DECLARATION, decidedNotice, declarationOf, NOTE_MAX, PLACE_DECLARATION, readApplication, readDecision, REPLY_MAX } from "../src/engine/apply";
import { caseFill } from "../src/engine/cases";
import { chainText, type ChainWords } from "../src/engine/chain";
import { makeCode, OFFER_RE, ORDER_RE, SLUG_RE, tidyOrderCode } from "../src/engine/ids";
import { amountText, dollars, finalGoods, goodsOf, lineAmount, piecesOf } from "../src/engine/money";
import { ordersNotice, SUBJECT_MAX } from "../src/engine/notice";
import { readOffer } from "../src/engine/offer";
import { quoteOf, sameQuote, buyerMayChange, deliveryFee, isOpen, leftOf, orderFound, ORDERS_PER_PHONE, takeOrder, without, type Taken } from "../src/engine/order";
import { dialled, phoneDigits, phoneKey, phoneText, tailOf, typedTail } from "../src/engine/phone";
import { readShop } from "../src/engine/shop";
import { dueOf, grossOf, summarize } from "../src/engine/summary";
import { cleanLine, cleanLines } from "../src/engine/text";
import { vancouverClock, vancouverDay, vancouverTime } from "../src/engine/time";
import { fullName, type OfferBook, type Order } from "../src/engine/types";
import { buyerOrder, offerPage, orderPage, stateOf } from "../src/engine/view";
import { offerDoc, sampleBook } from "./sample";

const NOW = vancouverTime("2026-11-13", 12);
const book = () => sampleBook(NOW);

/** An order as a phone sends it. */
const sent = (more: Record<string, unknown> = {}) => ({ name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty: 2000 }], ...more });
const taken = (input: unknown, b: OfferBook = book()): Taken => {
  const got = takeOrder(input, b, NOW);
  if (!got.ok) throw new Error(`refused: ${got.error}`);
  return got;
};
const refusal = (input: unknown, b: OfferBook = book(), now = NOW) => {
  const got = takeOrder(input, b, now);
  return got.ok ? "taken" : got.error;
};

/** A taken order as the server would keep it. */
function kept(t: Taken, seq: number, more: Partial<Order> = {}): Order {
  return {
    code: `ORD${seq}22`.slice(0, 6),
    offerId: "aaaa2222",
    seq,
    name: t.name,
    phone: t.phone,
    wechat: t.wechat,
    how: t.how,
    pickupId: t.pickupId,
    ruleId: t.ruleId,
    address: t.address,
    note: t.note,
    status: "new",
    paidAt: null,
    pickedAt: null,
    track: "",
    goods: t.goods,
    fee: t.fee,
    final: t.final,
    refunded: 0,
    off: t.off,
    deals: t.deals,
    dealCode: t.dealCode,
    pieces: t.pieces,
    rev: 0,
    createdAt: NOW,
    updatedAt: NOW,
    lines: t.lines.map((line) => ({ ...line, actual: null })),
    ...more,
  };
}

describe("money and amounts", () => {
  it("prices a line in whole cents, a half cent rounding up", () => {
    expect(lineAmount(3800, 2000)).toBe(7600);
    expect(lineAmount(1699, 1500)).toBe(2549); // $16.99 × 1.5 lb = $25.485
    expect(lineAmount(1699, 500)).toBe(850); // $8.495
    expect(lineAmount(999, 250)).toBe(250); // $2.4975
    expect(lineAmount(0, 5000)).toBe(0);
  });

  it("adds an order up line by line", () => {
    expect(goodsOf([{ price: 3800, qty: 2000 }, { price: 1350, qty: 1000 }])).toBe(8950);
    expect(goodsOf([])).toBe(0);
  });

  it("knows what an order comes to only once everything weighed is weighed", () => {
    const rice = { itemId: "rice", name: "米", unit: "bag" as const, price: 3800, qty: 1000, actual: null };
    const lamb = { itemId: "lamb", name: "羊肉", unit: "lb" as const, price: 1699, qty: 1500, actual: null };
    expect(finalGoods([rice])).toBe(3800);
    expect(finalGoods([rice, lamb])).toBeNull();
    expect(finalGoods([rice, { ...lamb, actual: 1620 }])).toBe(3800 + 2752); // 1.62 lb: $27.5238
    expect(finalGoods([rice, { ...lamb, actual: 0 }])).toBe(3800); // it wasn't there after all
  });

  it("counts pieces for the public list: things as counted, anything weighed as one", () => {
    expect(piecesOf([{ unit: "bag", qty: 3000 }, { unit: "lb", qty: 2500 }, { unit: "box", qty: 1000 }])).toBe(5);
  });

  it("writes money and amounts out", () => {
    expect(dollars(8950)).toBe("$89.50");
    expect(dollars(5)).toBe("$0.05");
    expect([dollars(99_999), dollars(100_000), dollars(4_999_995), dollars(123_456_789), dollars(-150_000)]).toEqual(["$999.99", "$1,000.00", "$49,999.95", "$1,234,567.89", "-$1,500.00"]);
    expect(amountText(1500)).toBe("1.5");
    expect(amountText(2000)).toBe("2");
  });
});

describe("codes, phone numbers, text and time", () => {
  it("finds an order by its name, its code or its phone's digits, and a code's digits never by a phone", () => {
    const wang = { name: "王小美", code: "K455AB", phone: "604 555 0101" };
    const zhang = { name: "张阿姨", code: "QRT2MN", phone: "778 455 0103" };
    const found = (typed: string) => [wang, zhang].filter((order) => orderFound(typed, order)).map((order) => order.name);
    expect(found("")).toEqual(["王小美", "张阿姨"]);
    expect(found(" 王小美 ")).toEqual(["王小美"]);
    expect(found("k455ab")).toEqual(["王小美"]);
    expect(found("455")).toEqual(["王小美", "张阿姨"]);
    expect(found("(778) 455")).toEqual(["张阿姨"]);
    expect(found("0103")).toEqual(["张阿姨"]);
    expect(found("01")).toEqual([]);
    expect(found("没有这个人")).toEqual([]);
  });
  it("makes codes people can read out", () => {
    let n = 0;
    const rand = () => (n++ % 31) / 31;
    const order = makeCode(rand, 6);
    expect(order).toMatch(ORDER_RE);
    expect(order).not.toMatch(/[01ILO]/);
    expect(makeCode(rand, 8, true)).toMatch(OFFER_RE);
    expect(makeCode(() => 0.999999, 6)).toBe("ZZZZZZ");
    expect(tidyOrderCode(" k7m 2pq ")).toBe("K7M2PQ");
  });

  it("takes a shop's address as lower-case letters, digits and hyphens", () => {
    for (const ok of ["rice", "rice-test", "a1", "8"]) expect(ok).toMatch(SLUG_RE);
    for (const bad of ["", "-rice", "rice-", "Rice", "rice test", "a".repeat(41)]) expect(bad).not.toMatch(SLUG_RE);
  });

  it("reads a phone number however it was typed", () => {
    expect(phoneDigits("(604) 555-0134")).toBe("6045550134");
    expect(phoneDigits("+1 604 555 0134")).toBe("16045550134");
    // a number from China is kept with its country, however it's typed: as it's written there, all in one, with a 00 or a +
    for (const china of ["138 0013 8000", "13800138000", "138-0013-8000", "+86 138 0013 8000", "008613800138000", "+13800138000"]) expect(phoneDigits(china), china).toBe("8613800138000");
    expect([phoneText("8613800138000"), dialled("8613800138000")]).toEqual(["+86 138-0013-8000", "+8613800138000"]);
    // (and one kept before its country was)
    expect([phoneText("13800138000"), dialled("13800138000")]).toEqual(["+86 138-0013-8000", "+8613800138000"]);
    // one of ours with a 1 before it isn't: by its area code, or by how it's written
    expect(["1 778 555 0199", "17785550199", "+1 360 555 0100", "1-360-555-0100", "177 8555 0199"].map(phoneDigits)).toEqual(["17785550199", "17785550199", "3605550100", "3605550100", "8617785550199"]);
    expect([phoneText("17785550199"), dialled("17785550199"), dialled("6045550134"), phoneText("85291234567")]).toEqual(["+1 778-555-0199", "+17785550199", "+16045550134", "+85291234567"]);
    // what's pressed once somebody answers is no part of it
    for (const inside of ["604-555-0134 ext 12", "604-555-0134 x12", "(604) 555-0134 分机 8", "604-555-0134转12", "604 555 0134 #4", "604-555-0134, 12"]) expect([phoneDigits(inside), typedTail(inside)], inside).toEqual(["6045550134", "0134"]);
    expect(phoneDigits("555-0134")).toBeNull();
    expect(phoneDigits("1".repeat(16))).toBeNull();
    expect(phoneDigits(6045550134)).toBeNull();
    expect(phoneKey("16045550134")).toBe(phoneKey("6045550134"));
    expect(tailOf("16045550134")).toBe("0134");
  });

  it("tidies what people type", () => {
    expect(cleanLine("  王\t阿姨\n ", 30)).toBe("王 阿姨");
    expect(cleanLine("😀😀😀😀", 3)).toBe("😀😀😀"); // counted in whole characters, never half of one
    expect(cleanLine("   ", 30)).toBeNull();
    expect(cleanLine(42, 30)).toBeNull();
    expect(cleanLines(" 门口有狗 \r\n\r\n\r\n\r\n 按门铃  两次 ", 300)).toBe("门口有狗\n\n按门铃 两次");
    expect(cleanLines(undefined, 300)).toBe("");
  });

  it("keeps Vancouver on UTC-7 all year", () => {
    expect(vancouverTime("2026-11-13", 18)).toBe(Date.UTC(2026, 10, 14, 1));
    expect(vancouverDay(Date.UTC(2026, 10, 14, 6, 59))).toBe("2026-11-13");
    expect(vancouverDay(Date.UTC(2026, 10, 14, 7, 0))).toBe("2026-11-14");
    // the clock a merchant reads, and back again
    expect(vancouverClock(Date.UTC(2026, 10, 14, 1, 26))).toBe("2026-11-13 18:26");
    expect(vancouverClock(vancouverTime("2026-11-20", 20, 0))).toBe("2026-11-20 20:00");
    expect(vancouverClock(vancouverTime("2027-07-01", 0, 5))).toBe("2027-07-01 00:05");
    expect(vancouverDay(vancouverTime("2027-01-15", 0))).toBe("2027-01-15");
  });
});

describe("taking an order", () => {
  it("prices a pickup order, listed in the group buy's own order", () => {
    const got = taken(sent({ name: " 王阿姨 ", wechat: " wang_ayi ", note: "下午来拿", lines: [{ itemId: "eggs", qty: 1000 }, { itemId: "rice", qty: 2000 }] }));
    expect(got).toMatchObject({ name: "王阿姨", phone: "6045550134", phoneKey: "6045550134", wechat: "wang_ayi", how: "pickup", pickupId: "west", ruleId: null, address: "", note: "下午来拿", goods: 8950, fee: 0, final: 8950, pieces: 3 });
    expect(got.lines).toEqual([
      { itemId: "rice", name: "五常大米 10kg", unit: "bag", price: 3800, qty: 2000 },
      { itemId: "eggs", name: "土鸡蛋 30 枚", unit: "box", price: 1350, qty: 1000 },
    ]);
  });

  it("names an option by its good and itself, on the order and in the group's text", () => {
    const b = book();
    b.items = b.items.map((item) => (item.id === "eggs" ? { ...item, name: "土鸡蛋", variant: "30 枚" } : item));
    expect(taken(sent({ lines: [{ itemId: "eggs", qty: 1000 }] }), b).lines).toEqual([{ itemId: "eggs", name: "土鸡蛋 · 30 枚", unit: "box", price: 1350, qty: 1000 }]);
    expect(chainText(b, b.shop.name, [], "https://changle.ca/tuan/t/aaaa2222", { closes: "", joined: (n) => String(n), askTime: "", stops: String, least: (n) => n, perBuyer: (n) => n, caseSize: (n) => n, caseShort: (n) => n, and: "、", unit: { bag: "袋", pack: "包", box: "盒", each: "个", portion: "份", lb: "磅" } })).toContain("· 土鸡蛋 · 30 枚 $13.50/盒");
  });

  it("sends by post only to a whole address: one with a postal code", () => {
    const b = book();
    b.rules = [...b.rules, { id: "post", kind: "post", label: "全加拿大", min: 0, fee: 1500, freeFrom: null, hours: "" }];
    const by = (address: string) => refusal(sent({ how: "delivery", ruleId: "post", address }), b);
    expect(by("1200 Main St, Calgary")).toBe("postcode");
    expect(by("1200 Main St, Calgary AB T2P 1J9")).toBe("taken");
    expect(by("1200 Main St\nCalgary AB\nt2p1j9")).toBe("taken");
    // (a code run into a word isn't one)
    expect(by("Unit A1B2C3D, Calgary")).toBe("postcode");
    // an area takes any address
    expect(refusal(sent({ how: "delivery", ruleId: "rmd", address: "1200 Main St", lines: [{ itemId: "rice", qty: 2000 }] }), b)).toBe("taken");
    expect(taken(sent({ how: "delivery", ruleId: "post", address: "1200 Main St, Calgary AB T2P 1J9" }), b)).toMatchObject({ how: "delivery", ruleId: "post", fee: 1500 });
  });

  it("adds up the same thing sent twice", () => {
    expect(taken(sent({ lines: [{ itemId: "rice", qty: 1000 }, { itemId: "rice", qty: 2000 }] })).lines).toEqual([{ itemId: "rice", name: "五常大米 10kg", unit: "bag", price: 3800, qty: 3000 }]);
  });

  it("leaves the final amount open while something waits for the scale", () => {
    const got = taken(sent({ lines: [{ itemId: "lamb", qty: 1500 }, { itemId: "eggs", qty: 2000 }] }));
    expect(got).toMatchObject({ goods: 2549 + 2700, final: null, pieces: 3 });
  });

  it("delivers where the goods reach that area's minimum", () => {
    const lines = [{ itemId: "rice", qty: 1000 }, { itemId: "pearl", qty: 1000 }, { itemId: "millet", qty: 2000 }]; // $78.10
    const richmond = taken(sent({ how: "delivery", ruleId: "rmd", address: " 8888 No. 3 Rd\n Richmond ", pickupId: "west", lines }));
    expect(richmond).toMatchObject({ how: "delivery", ruleId: "rmd", pickupId: null, address: "8888 No. 3 Rd\nRichmond", goods: 7810, fee: 0, final: 7810 });
    expect(takeOrder(sent({ how: "delivery", ruleId: "van", address: "2100 W 4th Ave", lines }), book(), NOW)).toEqual({ ok: false, error: "min", min: 9800 });
    expect(refusal(sent({ how: "delivery", ruleId: "rmd", address: "  ", lines }))).toBe("address");
    expect(refusal(sent({ how: "delivery", ruleId: "west", address: "x", lines }))).toBe("how");
  });

  it("charges the area's delivery fee on top of the goods, until they reach its free-delivery mark", () => {
    // Richmond: $5, free from $68
    const small = taken(sent({ how: "delivery", ruleId: "rmd", address: "8888 No. 3 Rd", lines: [{ itemId: "rice", qty: 1000 }] }));
    expect(small).toMatchObject({ goods: 3800, fee: 500, final: 4300 });
    const large = taken(sent({ how: "delivery", ruleId: "rmd", address: "8888 No. 3 Rd", lines: [{ itemId: "rice", qty: 2000 }] }));
    expect(large).toMatchObject({ goods: 7600, fee: 0, final: 7600 });
    expect(deliveryFee({ fee: 500, freeFrom: 6800 }, 6799)).toBe(500);
    expect(deliveryFee({ fee: 500, freeFrom: 6800 }, 6800)).toBe(0);
    expect(deliveryFee({ fee: 500, freeFrom: null }, 99_999)).toBe(500);
    // with something weighed in it, the fee is settled on the goods as ordered and the final amount waits
    const lamb = taken(sent({ how: "delivery", ruleId: "rmd", address: "8888 No. 3 Rd", lines: [{ itemId: "lamb", qty: 1000 }] }));
    expect(lamb).toMatchObject({ goods: 1699, fee: 500, final: null });
  });

  it("refuses what isn't an order", () => {
    expect(refusal(null)).toBe("bad");
    expect(refusal([])).toBe("bad");
    expect(refusal(sent({ lines: "rice" }))).toBe("bad");
    expect(refusal(sent({ lines: [null] }))).toBe("bad");
    expect(refusal(sent({ lines: [{ itemId: 7, qty: 1000 }] }))).toBe("bad");
    expect(refusal(sent({ lines: Array.from({ length: 61 }, () => ({ itemId: "rice", qty: 1000 })) }))).toBe("bad");
    expect(refusal(sent({ name: "  " }))).toBe("name");
    expect(refusal(sent({ phone: "555-0134" }))).toBe("phone");
    expect(refusal(sent({ lines: [] }))).toBe("empty");
    expect(refusal(sent({ lines: [{ itemId: "caviar", qty: 1000 }] }))).toBe("item");
    expect(refusal(sent({ how: "pickup", pickupId: "moon" }))).toBe("how");
    expect(refusal(sent({ how: "teleport" }))).toBe("how");
  });

  it("refuses amounts that can't be ordered", () => {
    for (const qty of [0, -1000, 1500, 0.5, "2", 100_000]) expect(refusal(sent({ lines: [{ itemId: "rice", qty }] }))).toBe("qty");
    // weight comes by the half pound here, and no less than a pound
    expect(refusal(sent({ lines: [{ itemId: "lamb", qty: 1250 }] }))).toBe("qty");
    expect(refusal(sent({ lines: [{ itemId: "lamb", qty: 500 }] }))).toBe("qty");
    expect(refusal(sent({ lines: [{ itemId: "lamb", qty: 1000 }] }))).toBe("taken");
    expect(refusal(sent({ lines: [{ itemId: "lamb", qty: 1500 }] }))).toBe("taken");
    expect(refusal(sent({ lines: [{ itemId: "lamb", qty: 500 }, { itemId: "lamb", qty: 500 }] }))).toBe("taken"); // a pound, sent as two halves
    // 99 of one thing at most, however it's split up
    expect(refusal(sent({ lines: [{ itemId: "pearl", qty: 99_000 }] }))).toBe("taken");
    expect(refusal(sent({ lines: [{ itemId: "pearl", qty: 98_000 }, { itemId: "pearl", qty: 2000 }] }))).toBe("qty");
  });

  it("refuses more than is left, and says how much is", () => {
    const b = book();
    b.items[3].sold = 9000; // 9 of 10 boxes of eggs gone
    expect(takeOrder(sent({ lines: [{ itemId: "eggs", qty: 2000 }, { itemId: "rice", qty: 1000 }] }), b, NOW)).toEqual({ ok: false, error: "soldout", items: [{ id: "eggs", left: 1000 }] });
    expect(refusal(sent({ lines: [{ itemId: "eggs", qty: 1000 }] }), b)).toBe("taken");
    expect(leftOf(b.items[3])).toBe(1000);
    expect(leftOf(b.items[1])).toBeNull();
  });

  it("holds one buyer to the limit, counting what their number already has", () => {
    expect(takeOrder(sent({ lines: [{ itemId: "millet", qty: 3000 }] }), book(), NOW)).toEqual({ ok: false, error: "perbuyer", items: [{ id: "millet", left: 2000 }] });
    const had = { orders: 1, items: new Map([["millet", 1000]]) };
    expect(takeOrder(sent({ lines: [{ itemId: "millet", qty: 2000 }] }), book(), NOW, had)).toEqual({ ok: false, error: "perbuyer", items: [{ id: "millet", left: 1000 }] });
    expect(takeOrder(sent({ lines: [{ itemId: "millet", qty: 1000 }] }), book(), NOW, had).ok).toBe(true);
    expect(takeOrder(sent(), book(), NOW, { orders: ORDERS_PER_PHONE, items: new Map() })).toEqual({ ok: false, error: "many" });
  });

  it("takes orders only while the group buy is open", () => {
    const b = book();
    expect(isOpen(b, NOW)).toBe(true);
    expect(refusal(sent(), b, b.offer.closesAt)).toBe("closed");
    expect(refusal(sent(), b, b.offer.closesAt - 1)).toBe("taken");
    expect(refusal(sent(), { ...b, offer: { ...b.offer, status: "closed" } })).toBe("closed");
    expect(refusal(sent(), { ...b, offer: { ...b.offer, status: "draft" } })).toBe("closed");
    expect(refusal(sent(), { ...b, shop: { ...b.shop, status: "paused" } })).toBe("closed");
  });

  it("lets a buyer change an order against the shelf as it would be without it", () => {
    const b = book();
    b.items[3].sold = 10_000; // every box of eggs is spoken for, two of them by this order
    const mine = kept(taken(sent({ lines: [{ itemId: "eggs", qty: 2000 }] }), book()), 1);
    expect(refusal(sent({ lines: [{ itemId: "eggs", qty: 2000 }] }), b)).toBe("soldout");
    const shelf = without(b, mine);
    expect(shelf.items[3].sold).toBe(8000);
    expect(refusal(sent({ lines: [{ itemId: "eggs", qty: 2000 }] }), shelf)).toBe("taken");
    expect(refusal(sent({ lines: [{ itemId: "eggs", qty: 3000 }] }), shelf)).toBe("soldout");
    // a cancelled order holds nothing
    expect(without(b, { ...mine, status: "cancelled" }).items[3].sold).toBe(10_000);
    expect(b.items[3].sold).toBe(10_000);
  });

  it("lets the buyer change it until the group buy closes, or it's paid for or handed over", () => {
    const b = book();
    const mine = kept(taken(sent()), 1);
    expect(buyerMayChange(b, mine, NOW)).toBe(true);
    expect(buyerMayChange(b, mine, b.offer.closesAt)).toBe(false);
    expect(buyerMayChange(b, { ...mine, paidAt: NOW }, NOW)).toBe(false);
    expect(buyerMayChange(b, { ...mine, pickedAt: NOW }, NOW)).toBe(false);
    expect(buyerMayChange(b, { ...mine, status: "cancelled" }, NOW)).toBe(false);
  });
});

describe("starting a group buy", () => {
  const doc = (more: Record<string, unknown> = {}) => ({ ...offerDoc(NOW + 86_400_000), ...more });
  const error = (input: unknown) => {
    const got = readOffer(input, NOW);
    return got.ok ? "ok" : got.at === undefined ? got.error : `${got.error} ${got.at}`;
  };

  it("reads the sample group buy", () => {
    const got = readOffer(doc(), NOW);
    if (!got.ok) throw new Error(got.error);
    expect(got.offer).toMatchObject({ title: "本周大米团 · 周五到货", roster: "names", open: true, closesAt: NOW + 86_400_000 });
    expect(got.offer.items).toHaveLength(5);
    expect(got.offer.items[0]).toEqual({ section: "米面", name: "五常大米 10kg", variant: "", detail: "当季新米", photo: null, photos: [], price: 3800, compareAt: null, sale: null, multi: null, unit: "bag", step: 1000, least: 1000, stock: 40_000, perBuyer: null, case: null, allergens: "" });
    // weight comes by the half pound unless the merchant says otherwise; this merchant sells no less than a pound
    expect(got.offer.items[4]).toMatchObject({ unit: "lb", step: 500, least: 1000, stock: null });
    expect(got.offer.points.map((p) => p.name)).toEqual(["温哥华西区", "大学区", "本拿比"]);
    expect(got.offer.rules.map((r) => [r.label, r.min, r.fee, r.freeFrom])).toEqual([["温哥华（Downtown 除外）", 9800, 0, null], ["本拿比", 9800, 0, null], ["列治文", 0, 500, 6800]]);
  });

  it("keeps a good's pictures in order, its first where it was, none twice, five at most", () => {
    const sample = doc();
    const p = (n: number) => `${String(n).repeat(2)}${"a".repeat(30)}`.slice(0, 32);
    const read = (photo: unknown, photos: unknown) => {
      const got = readOffer({ ...sample, items: [{ ...sample.items[0], photo, photos }] }, NOW);
      return got.ok ? [got.offer.items[0].photo, got.offer.items[0].photos] : "refused";
    };
    expect(read(p(1), [p(2), p(3)])).toEqual([p(1), [p(2), p(3)]]);
    // (its first again among the others, or one twice: once)
    expect(read(p(1), [p(1), p(2), p(2)])).toEqual([p(1), [p(2)]]);
    // (no first: the first of the others is)
    expect(read(null, [p(2), p(3)])).toEqual([p(2), [p(3)]]);
    expect(read(null, undefined)).toEqual([null, []]);
    expect(read(p(1), [p(2), p(3), p(4), p(5)])).toEqual([p(1), [p(2), p(3), p(4), p(5)]]);
    expect(read(p(1), [p(2), p(3), p(4), p(5), p(6)])).toBe("refused");
    expect(read(p(1), ["not a picture"])).toBe("refused");
    expect(read(p(1), p(2))).toBe("refused");
  });

  it("keeps a good's price before only above its price, and refuses one that isn't money", () => {
    const sample = doc();
    const withBefore = (compareAt: unknown) => readOffer({ ...sample, items: [{ ...sample.items[0], compareAt }] }, NOW);
    const kept = (result: ReturnType<typeof readOffer>) => (result.ok ? result.offer.items[0].compareAt : "refused");
    expect(kept(withBefore(4500))).toBe(4500);
    // (at the price or under it: none, as when the price has gone up past it)
    expect(kept(withBefore(3800))).toBe(null);
    expect(kept(withBefore(2000))).toBe(null);
    expect(kept(withBefore(null))).toBe(null);
    expect(kept(withBefore(12.5))).toBe("refused");
    expect(kept(withBefore("45"))).toBe("refused");
    expect(kept(withBefore(0))).toBe("refused");
  });

  it("keeps a good's option, one line, no longer than allowed", () => {
    const items = [{ name: "淡水珍珠项链", variant: "  45cm\n", price: 6200, unit: "each" }, { name: "淡水珍珠项链", variant: "长".repeat(30), price: 5800, unit: "each" }, { name: "薰衣草皂", price: 1200, unit: "each" }];
    const got = readOffer({ ...doc(), items }, NOW);
    if (!got.ok) throw new Error(got.error);
    expect(got.offer.items.map((item) => item.variant)).toEqual(["45cm", "长".repeat(20), ""]);
    expect(got.offer.items.map(fullName)).toEqual(["淡水珍珠项链 · 45cm", `淡水珍珠项链 · ${"长".repeat(20)}`, "薰衣草皂"]);
  });

  it("takes what a case holds, for what comes only by the case: whole steps, more than one", () => {
    const one = (item: Record<string, unknown>) => doc({ items: [{ name: "手切羊肉片", price: 1699, unit: "lb", ...item }] });
    const got = readOffer(one({ case: 30_000 }), NOW);
    expect(got.ok && got.offer.items[0].case).toBe(30_000);
    const plain = readOffer(one({}), NOW);
    expect(plain.ok && plain.offer.items[0].case).toBeNull();
    // one half pound is no case; a case holds whole half pounds; a number
    for (const size of [500, 30_250, -1000, 0, "30"]) expect([size, error(one({ case: size }))]).toEqual([size, "item 0"]);
    expect(error(doc({ items: [{ name: "土鸡蛋 30 枚", price: 1350, unit: "box", case: 1000 }] }))).toBe("item 0");
    expect(error(doc({ items: [{ name: "土鸡蛋 30 枚", price: 1350, unit: "box", case: 12_000 }] }))).toBe("ok");
  });

  it("can be kept as a draft, and lists who's in by name unless told otherwise", () => {
    const got = readOffer(doc({ open: false, roster: "anon" }), NOW);
    expect(got.ok && got.offer.open).toBe(false);
    expect(got.ok && got.offer.roster).toBe("anon");
    expect(error(doc({ roster: "everyone" }))).toBe("bad");
  });

  it("refuses what can't be a group buy", () => {
    expect(error("rice")).toBe("bad");
    expect(error(doc({ title: " " }))).toBe("title");
    expect(error(doc({ closesAt: NOW }))).toBe("closes");
    expect(error(doc({ closesAt: NOW + 91 * 86_400_000 }))).toBe("closes");
    expect(error(doc({ closesAt: "tomorrow" }))).toBe("closes");
    expect(error(doc({ items: [] }))).toBe("items");
    expect(error(doc({ items: Array.from({ length: 201 }, () => ({ name: "米", price: 100 })) }))).toBe("items");
    expect(error(doc({ points: [], rules: [] }))).toBe("places");
    expect(error(doc({ points: undefined, rules: [{ label: "列治文" }] }))).toBe("ok");
    expect(error(doc({ points: [{ name: "" }] }))).toBe("place 0");
    expect(error(doc({ rules: [{ label: "列治文", min: -1 }] }))).toBe("place 3");
    expect(error(doc({ rules: [{ label: "列治文", fee: 500, freeFrom: 0 }] }))).toBe("place 3");
    // free delivery from so much means nothing where delivery is free anyway
    const free = readOffer(doc({ rules: [{ label: "列治文", freeFrom: 6800 }] }), NOW);
    expect(free.ok && free.offer.rules[0]).toEqual({ kind: "area", label: "列治文", min: 0, fee: 0, freeFrom: null, hours: "" });
  });

  it("keeps a way of sending by post as such, and anything else as an area", () => {
    const got = readOffer(doc({ rules: [{ kind: "post", label: "全加拿大", fee: 1500, freeFrom: 10_000, hours: "下单后 3 天内寄出" }, { kind: "drone", label: "列治文" }] }), NOW);
    expect(got.ok && got.offer.rules.map((rule) => [rule.kind, rule.label])).toEqual([["post", "全加拿大"], ["area", "列治文"]]);
  });

  it("refuses goods that can't be sold as written", () => {
    const item = (more: Record<string, unknown>) => error(doc({ items: [{ name: "米", price: 100 }, { name: "肉", price: 1699, ...more }] }));
    expect(item({})).toBe("ok");
    expect(item({ name: " " })).toBe("item 1");
    expect(item({ price: 16.99 })).toBe("item 1");
    expect(item({ price: -1 })).toBe("item 1");
    expect(item({ unit: "mg" })).toBe("item 1");
    expect(item({ unit: "bag", step: 500 })).toBe("item 1"); // half a bag
    expect(item({ unit: "lb", step: 250 })).toBe("ok");
    expect(item({ unit: "lb", step: 100 })).toBe("item 1");
    expect(item({ unit: "lb", stock: 1250 })).toBe("item 1"); // not a whole number of half pounds
    expect(item({ unit: "lb", stock: 1500 })).toBe("ok");
    expect(item({ unit: "lb", least: 1000 })).toBe("ok"); // by the half pound, no less than a pound
    expect(item({ unit: "lb", least: 750 })).toBe("item 1");
    expect(item({ unit: "lb", least: 0 })).toBe("item 1");
    expect(item({ unit: "lb", least: 2000, perBuyer: 1000 })).toBe("item 1"); // nobody could order it
    expect(item({ stock: 0 })).toBe("ok"); // listed, none to sell yet
    expect(item({ perBuyer: 0 })).toBe("item 1");
    expect(item({ perBuyer: 100_000 })).toBe("item 1");
  });
});

describe("setting a shop up", () => {
  const shop = (more: Record<string, unknown> = {}) => ({ slug: "rice-test", name: "大米团（测试）", members: ["Leader@Example.com", " leader@example.com "], ...more });

  it("reads a shop, its accounts in lower case and once each", () => {
    expect(readShop(shop({ pay: " e-Transfer: pay@example.com \n 备注订单号 " }))).toEqual({
      ok: true,
      shop: { slug: "rice-test", name: "大米团（测试）", kind: "leader", about: "", contact: "", pay: "e-Transfer: pay@example.com\n备注订单号", permit: "", tagline: "", status: "live", members: ["leader@example.com"] },
    });
  });

  it("refuses a shop with no address, no name or nobody to run it", () => {
    const error = (input: unknown) => {
      const got = readShop(input);
      return got.ok ? "ok" : got.error;
    };
    expect(error(null)).toBe("bad");
    expect(error(shop({ slug: "Rice Test" }))).toBe("slug");
    expect(error(shop({ name: "" }))).toBe("name");
    expect(error(shop({ kind: "bank" }))).toBe("bad");
    expect(error(shop({ status: "gone" }))).toBe("bad");
    expect(error(shop({ members: [] }))).toBe("members");
    expect(error(shop({ members: ["not an email"] }))).toBe("members");
    expect(error(shop({ kind: "farm", status: "pending" }))).toBe("ok");
  });
});

describe("asking to open a shop", () => {
  const asked = (more: Record<string, unknown> = {}) => ({ slug: "xiao-chu", name: "  小厨房 ", kind: "kitchen", about: "每周三\n\n\n\n开团", note: "群里 80 人", declared: DECLARATION, ...more });

  it("reads the shop's words as ever, its address, a note for the owner, and the declaration of now", () => {
    expect(readApplication(asked())).toEqual({ ok: true, application: { slug: "xiao-chu", words: { name: "小厨房", kind: "kitchen", about: "每周三\n\n开团", contact: "", pay: "", permit: "", tagline: "" }, note: "群里 80 人", declared: DECLARATION } });
    expect(readApplication(null)).toEqual({ ok: false, error: "bad" });
    expect(readApplication([asked()])).toEqual({ ok: false, error: "bad" });
    expect(readApplication(asked({ name: "" }))).toEqual({ ok: false, error: "name" });
    expect(readApplication(asked({ slug: "-xiao" }))).toEqual({ ok: false, error: "slug" });
    expect(readApplication(asked({ slug: "Xiao" }))).toEqual({ ok: false, error: "slug" });
    expect(readApplication(asked({ declared: true }))).toEqual({ ok: false, error: "declare" });
    const long = readApplication(asked({ note: "长".repeat(NOTE_MAX + 50) }));
    expect(long.ok && Array.from(long.application.note).length).toBe(NOTE_MAX);
  });

  it("keeps which declaration was ticked: a place people come to has words of its own (T106)", () => {
    expect(declarationOf("play")).toBe(PLACE_DECLARATION);
    expect(declarationOf("salon")).toBe(PLACE_DECLARATION);
    expect(declarationOf("kitchen")).toBe(DECLARATION);
    expect(readApplication(asked({ kind: "play", declared: PLACE_DECLARATION }))).toMatchObject({ ok: true, application: { declared: PLACE_DECLARATION } });
    // a page from before there were two still sends the first; a kitchen can't tick a hall's
    expect(readApplication(asked({ kind: "salon" }))).toMatchObject({ ok: true, application: { declared: DECLARATION } });
    expect(readApplication(asked({ declared: PLACE_DECLARATION }))).toEqual({ ok: false, error: "declare" });
  });

  it("reads the owner's answer: sending it back says what to change, saying no may say why", () => {
    expect(readDecision({ do: "accept", reply: "ignored" })).toEqual({ ok: true, decision: { do: "accept" } });
    expect(readDecision({ do: "return", reply: " 写上许可号 " })).toEqual({ ok: true, decision: { do: "return", reply: "写上许可号" } });
    expect(readDecision({ do: "return" })).toEqual({ ok: false, error: "reply" });
    expect(readDecision({ do: "decline" })).toEqual({ ok: true, decision: { do: "decline", reply: "" } });
    expect(readDecision({ do: "pause" })).toEqual({ ok: false, error: "bad" });
    expect(readDecision("accept")).toEqual({ ok: false, error: "bad" });
    const long = readDecision({ do: "decline", reply: "因".repeat(REPLY_MAX + 9) });
    expect(long.ok && long.decision.do === "decline" && Array.from(long.decision.reply).length).toBe(REPLY_MAX);
  });

  it("mails in both languages, a long name cut to fit the subject", () => {
    const told = appliedNotice("小厨房", "farm", "a@example.com", false);
    expect(told.subject).toBe("温村好物 开店申请 · Shop application · 小厨房");
    expect(told.text).toBe(["新的开店申请：「小厨房」（农场），申请人 a@example.com。", "打开审核：通过、退回或不通过。", "", 'A new shop application: "小厨房" (farm), from a@example.com.', "Open it to approve it, send it back or decline it."].join("\n"));
    expect(appliedNotice("小厨房", "leader", "a@example.com", true).text).toMatch(/^改过以后又交来的开店申请：「小厨房」（团长）/);
    expect(Array.from(appliedNotice("长".repeat(200), "leader", "a@example.com", false).subject).length).toBe(SUBJECT_MAX);
    expect(decidedNotice({ do: "accept" }, "小厨房").subject).toBe("温村好物 「小厨房」开通了 · Your shop is open");
    expect(decidedNotice({ do: "accept" }, "小厨房", "kitchen").text).toContain("现在可以上商品、开团");
    // (a hall's first thing is its bookings, T106)
    expect(decidedNotice({ do: "accept" }, "老陈台球", "play").text).toContain("把在线预约设好，客人就能自己看空位、约时间");
    expect(decidedNotice({ do: "accept" }, "老陈台球", "play").text).not.toContain("开团");
    expect(decidedNotice({ do: "return", reply: "写上许可号" }, "小厨房").text).toContain("\n\n写上许可号\n\n");
    expect(decidedNotice({ do: "decline", reply: "" }, "小厨房").text).toBe(["「小厨房」的开店申请没有通过。", "", 'The application for "小厨房" was not approved.'].join("\n"));
  });
});

describe("amounts due on marked orders", () => {
  it("uses estimates until weighing, and counts the new amount as marked only after another check", () => {
    const lamb = taken(sent({ lines: [{ itemId: "lamb", qty: 1000 }] }));
    const estimate = kept(lamb, 1, { paidAt: NOW });
    const waiting = kept(lamb, 2);
    const marked = kept(taken(sent()), 3, { paidAt: NOW, off: 200, refunded: 100 });
    expect(summarize(book(), [estimate, waiting, marked])).toMatchObject({
      total: 1699 + 1699 + 7300, paid: 2, paidTotal: 1699 + 7300, unweighed: 2,
    });

    const weighed = { ...estimate, final: 2039, lines: estimate.lines.map((line) => ({ ...line, actual: 1200 })), paidAt: null };
    expect(summarize(book(), [weighed, waiting, marked])).toMatchObject({
      total: 2039 + 1699 + 7300, paid: 1, paidTotal: 7300, unweighed: 1,
    });
    expect(summarize(book(), [{ ...weighed, paidAt: NOW + 1 }, waiting, marked])).toMatchObject({
      total: 2039 + 1699 + 7300, paid: 2, paidTotal: 2039 + 7300,
    });
  });
});

describe("T36 · the buyer’s quote", () => {
  it("compares every part, including places and deals with the same total", () => {
    const q = quoteOf(taken(sent()));
    expect(sameQuote({ ...q }, q)).toBe(true);
    expect(sameQuote(undefined, q)).toBe(false);
    expect(sameQuote({ ...q, point: { ...q.point!, address: "36 Test Lane" } }, q)).toBe(false);
    expect(sameQuote({ ...q, point: { ...q.point!, id: "east" } }, q)).toBe(false);
    expect(sameQuote({ ...q, fee: 500, deals: [{ cents: 500 }] }, q)).toBe(false);
    expect(sameQuote({ ...q, lines: q.lines.map(line => ({ ...line, price: 1 })) }, q)).toBe(false);
  });
});

describe("T42 · what can be picked up this week", () => {
  const friday = "2026-12-04";
  const saturday = "2026-12-05";
  const now = vancouverTime(friday, 23, 59);
  const source = { state: "open", closesAt: now + 3600000, inStock: true, points: [{ area: "burnaby" }], rules: [{ kind: "area" }], slots: null };

  it("uses only the pickup area's code and keeps unscheduled hours unknown", () => {
    expect(pickupMatch(source, { area: "burnaby", method: "pickup", day: saturday }, now)).toEqual({ closesAt: source.closesAt, slot: null });
    expect(pickupMatch(source, { area: "richmond" }, now)).toBeNull();
    expect(pickupMatch({ ...source, points: [{}] }, { area: "other" }, now)).toBeTruthy();
    expect(pickupMatch({ ...source, points: [] }, { method: "pickup" }, now)).toBeNull();
    expect(pickupMatch(source, { method: "delivery" }, now)).toBeTruthy();
    expect(pickupMatch({ ...source, rules: [{ kind: "post" }] }, { method: "delivery" }, now)).toBeNull();
    expect(pickupMatch(source, { method: "delivery", area: "burnaby" }, now)).toBeNull();
  });

  it("requires an open offer before cutoff and enough stock", () => {
    for (const change of [{ state: "soon" }, { state: "paused" }, { state: "closed" }, { closesAt: now }, { inStock: false }]) {
      expect(pickupMatch({ ...source, ...change }, { method: "pickup" }, now)).toBeNull();
    }
  });

  it("rolls the eight dates over at Vancouver midnight and skips too-soon and full slots", () => {
    const midnight = vancouverTime(saturday, 0);
    expect(pickupDays(now)).toHaveLength(8);
    expect(pickupDays(now)[0]).toBe(friday);
    expect(pickupDays(midnight)[0]).toBe(saturday);
    expect(pickupDays(midnight)[7]).toBe("2026-12-12");
    expect(pickupMatch(source, { day: friday }, midnight)).toBeNull();
    const plan = { days: [6], from: 0, to: 90, length: 30, cap: 3, lead: 15, ahead: 2 };
    const one = vancouverTime(saturday, 1);
    const taken = new Map([[vancouverTime(saturday, 0, 30), 3], [one, 1]]);
    const scheduled = { ...source, slots: slotDays(plan, now, taken, true) };
    expect(pickupMatch(scheduled, { day: friday }, now)).toBeNull();
    expect(pickupMatch(scheduled, { day: saturday }, now)?.slot).toMatchObject({ at: one, left: 2 });
    taken.set(one, 3);
    expect(pickupMatch({ ...source, slots: slotDays(plan, now, taken, true) }, {}, now)).toBeNull();
  });
});

describe("the merchant's sheets", () => {
  // three friends, one order each
  const orders = () => {
    const wang = kept(taken(sent({ lines: [{ itemId: "rice", qty: 2000 }, { itemId: "eggs", qty: 1000 }] })), 1);
    const leo = kept(taken(sent({ name: "Leo", phone: "778-555-0199", how: "delivery", ruleId: "rmd", address: "8888 No. 3 Rd", lines: [{ itemId: "rice", qty: 1000 }, { itemId: "pearl", qty: 1000 }, { itemId: "millet", qty: 2000 }] })), 2);
    const chen = kept(taken(sent({ name: "陈太", phone: "236-555-0111", pickupId: "campus", lines: [{ itemId: "lamb", qty: 1500 }, { itemId: "eggs", qty: 2000 }] })), 3);
    return [wang, leo, chen];
  };

  it("adds up to what a hand count gives", () => {
    const sum = summarize(book(), orders());
    // by hand: rice 3 bags $114.00, pearl rice 1 bag $22.50, millet 2 packs $17.60, eggs 3 boxes $40.50, lamb 1.5 lb $25.49
    expect(sum.items.map((i) => [i.name, i.qty, i.orders, i.amount])).toEqual([
      ["五常大米 10kg", 3000, 2, 11400],
      ["东北珍珠米 15lb", 1000, 1, 2250],
      ["黄小米 2lb", 2000, 1, 1760],
      ["土鸡蛋 30 枚", 3000, 2, 4050],
      ["手切羊肉片", 1500, 1, 2549],
    ]);
    expect(sum).toMatchObject({ orders: 3, cancelled: 0, pieces: 10, goods: 22009, fee: 0, total: 22009, paid: 0, paidTotal: 0, picked: 0, unweighed: 1 });
    // $89.50 + $78.10 + $52.49
    expect(sum.goods).toBe(8950 + 7810 + 5249);
    expect(sum.items.reduce((all, i) => all + i.amount, 0)).toBe(sum.goods);
  });

  it("sorts the same goods by where they go", () => {
    const sum = summarize(book(), orders());
    expect(sum.places.map((p) => [p.how, p.name, p.orders, p.goods])).toEqual([
      ["pickup", "温哥华西区", 1, 8950],
      ["pickup", "大学区", 1, 5249],
      ["delivery", "列治文", 1, 7810],
    ]);
    expect(sum.places[1].items.map((i) => [i.name, i.qty])).toEqual([["土鸡蛋 30 枚", 2000], ["手切羊肉片", 1500]]);
    expect(sum.places.reduce((all, p) => all + p.goods, 0)).toBe(sum.goods);
  });

  it("leaves cancelled orders out, and counts what's paid at its weighed amount", () => {
    const [wang, leo, chen] = orders();
    const weighedChen: Order = { ...chen, paidAt: NOW, final: 2752 + 2700, lines: chen.lines.map((line) => (line.itemId === "lamb" ? { ...line, actual: 1620 } : line)) };
    const sum = summarize(book(), [wang, { ...leo, status: "cancelled" }, weighedChen]);
    expect(sum).toMatchObject({ orders: 2, cancelled: 1, goods: 8950 + 5249, paid: 1, paidTotal: 5452, unweighed: 0 });
    expect(sum.items.find((i) => i.itemId === "lamb")).toMatchObject({ qty: 1500, actual: 1620 });
    expect(sum.items.find((i) => i.itemId === "rice")).toMatchObject({ qty: 2000, actual: null, orders: 1 });
    expect(sum.items.some((i) => i.itemId === "millet")).toBe(false);
    expect(sum.places.map((p) => p.name)).toEqual(["温哥华西区", "大学区"]);
    expect(dueOf(wang)).toBe(8950);
    expect(dueOf(weighedChen)).toBe(5452);
  });

  it("退款入账: what a shop gave back comes off what the order comes to and off the group buy's sums", () => {
    const [wang, leo, chen] = orders();
    const back: Order = { ...wang, paidAt: NOW, refunded: 1350 };
    expect(grossOf(back)).toBe(8950);
    expect(dueOf(back)).toBe(8950 - 1350);
    // (never below nothing, whatever was written down)
    expect(dueOf({ ...wang, refunded: 99_999 })).toBe(0);
    const sum = summarize(book(), [back, { ...leo, status: "cancelled", refunded: 500 }, chen]);
    expect(sum).toMatchObject({ refunded: 1350, total: sum.goods + sum.fee - sum.off - 1350, paid: 1, paidTotal: 8950 - 1350 });
    expect(summarize(book(), orders()).refunded).toBe(0);
  });

  it("doesn't give a weighed total until every share of it is weighed", () => {
    const [wang, , chen] = orders();
    const more = kept(taken(sent({ name: "小林", phone: "604-555-0177", lines: [{ itemId: "lamb", qty: 1000 }] })), 4);
    const one = { ...chen, lines: chen.lines.map((line) => (line.itemId === "lamb" ? { ...line, actual: 1620 } : line)) };
    expect(summarize(book(), [wang, one, more]).items.find((i) => i.itemId === "lamb")).toMatchObject({ qty: 2500, actual: null, orders: 2 });
  });
});

describe("filling cases", () => {
  it("says how far what's ordered fills cases, and what the one being filled still wants", () => {
    expect(caseFill(30_000, 0)).toEqual({ size: 30_000, full: 0, part: 0, short: 30_000 });
    expect(caseFill(30_000, 24_000)).toEqual({ size: 30_000, full: 0, part: 24_000, short: 6_000 });
    expect(caseFill(30_000, 30_000)).toEqual({ size: 30_000, full: 1, part: 0, short: 0 });
    expect(caseFill(30_000, 54_500)).toEqual({ size: 30_000, full: 1, part: 24_500, short: 5_500 });
    expect(caseFill(12_000, 36_000)).toEqual({ size: 12_000, full: 3, part: 0, short: 0 });
  });

  it("is on the list of what to get ready, for what comes by the case only", () => {
    const b = book();
    const cased = { ...b, items: b.items.map((item) => (item.id === "lamb" ? { ...item, case: 2000 } : item)) };
    const wang = kept(taken(sent({ lines: [{ itemId: "rice", qty: 1000 }, { itemId: "lamb", qty: 1500 }] }), cased), 1);
    const sum = summarize(cased, [wang]);
    expect(sum.items.map((item) => [item.itemId, item.case])).toEqual([["rice", null], ["lamb", { size: 2000, full: 0, part: 1500, short: 500 }]]);
    expect(sum.places.flatMap((place) => place.items).every((item) => item.case === null)).toBe(true);
  });

  it("shows buyers how much is ordered only of what comes by the case", () => {
    const b = book();
    const page = offerPage({ ...b, items: b.items.map((item) => (item.id === "lamb" ? { ...item, case: 30_000, sold: 24_000 } : { ...item, sold: 3000 })) }, [], NOW);
    expect(page.items.map((item) => [item.id, item.case, item.held])).toEqual([["rice", null, null], ["pearl", null, null], ["millet", null, null], ["eggs", null, null], ["lamb", 30_000, 24_000]]);
  });
});

describe("T44 · a weighed quote", () => {
  it("estimates five 100 g units at the current price", async () => {
    const { labelAt } = await import("../src/engine/quote");
    const good = { unit: "g" as const, price: 400, sale: { from: 1, until: 3, price: 300 } };
    expect(labelAt(good, 2, "zh").estimate(5000)).toBe("$3 / 100 克，500 克预估 $15");
    expect(labelAt(good, 2, "en").estimate(5000)).toBe("$3 / 100 g, 500 g estimated at $15");
  });
});

describe("the 接龙 text a merchant pastes into a group", () => {
  const words: ChainWords = { closes: "截单：11月21日 周五 20:00", joined: (n) => `接龙（${n} 单）`, askTime: "取货时间问店家", stops: n => n + " 个取货点，点链接选", least: (n) => `${n}起`, perBuyer: (n) => `每人限 ${n}`, caseSize: (n) => `整箱 ${n}`, caseShort: (n) => `这一箱还差 ${n}`, and: "、", unit: { bag: "袋", pack: "包", box: "盒", each: "个", portion: "份", lb: "磅" } };
  const link = "https://changle.ca/tuan/t/aaaa2222";
  const write = (b: OfferBook, orders: Order[]) => chainText(b, b.shop.name, orders, link, words);

  it("says what it is, when it closes, the link, and what can be had, by section", () => {
    const text = write(book(), []);
    expect(text.split("\n")).toEqual([
      "五常大米 10kg · $38/袋",
      "截单：11月21日 周五 20:00",
      "3 个取货点，点链接选",
      "https://changle.ca/tuan/t/aaaa2222",
      "",
      "【大米团（测试）】本周大米团 · 周五到货",
      "",
      "米面",
      "· 五常大米 10kg $38.00/袋",
      "· 东北珍珠米 15lb $22.50/袋",
      "· 黄小米 2lb $8.80/包（每人限 2）",
      "蛋肉",
      "· 土鸡蛋 30 枚 $13.50/盒",
      "· 手切羊肉片 $16.99/磅（1 磅起）",
    ]);
  });

  it("says its 满减 before the goods, from the least goods up", () => {
    const withDeals = { ...book(), deals: [{ kind: "spend" as const, min: 10000, off: 1200 }, { kind: "spend" as const, min: 5000, off: 500 }, { kind: "code" as const, code: "NEW10", off: 0, percent: 10, min: 0, uses: null, once: false, shown: false }] };
    const spend = (deal: { min: number; off: number }) => `满 $${deal.min / 100} 减 $${deal.off / 100}`;
    const lines = chainText(withDeals, "大米团（测试）", [], link, { ...words, deals: (steps) => `满减：${steps.map(spend).join("、")}` }).split("\n");
    expect(lines.slice(5, 7)).toEqual(["【大米团（测试）】本周大米团 · 周五到货", "满减：满 $50 减 $5、满 $100 减 $12"]);
    // (no words for it: no line; and no code ever shows)
    expect(chainText(withDeals, "大米团（测试）", [], link, words)).not.toMatch(/满减|NEW10/);
  });

  it("定时开团: says when it opens above when it closes, while the page gives the words for it", () => {
    const lines = chainText(book(), "大米团（测试）", [], link, { ...words, opens: "开团：11月19日 周三 10:00（到点才能下单，可以先点链接设提醒）" }).split("\n");
    expect(lines.slice(0, 5)).toEqual(["五常大米 10kg · $38/袋", "开团：11月19日 周三 10:00（到点才能下单，可以先点链接设提醒）", "截单：11月21日 周五 20:00", "3 个取货点，点链接选", link]);
    expect(chainText(book(), "大米团（测试）", [], link, words).split("\n")[1]).toBe("截单：11月21日 周五 20:00");
  });

  it("says what a case holds before anyone orders, then what it still wants, and nothing once it's just full", () => {
    const b = book();
    const cased = (sold: number) => ({ ...b, items: b.items.map((item) => (item.id === "lamb" ? { ...item, case: 30_000, sold } : item)) });
    expect(write(cased(0), []).split("\n")).toContain("· 手切羊肉片 $16.99/磅（1 磅起、整箱 30 磅）");
    expect(write(cased(24_000), []).split("\n")).toContain("· 手切羊肉片 $16.99/磅（1 磅起、这一箱还差 6 磅）");
    expect(write(cased(30_000), []).split("\n")).toContain("· 手切羊肉片 $16.99/磅（1 磅起）");
  });

  it("lists the orders that stand, in order, with names only when the page shows them, and nothing when the list is off", () => {
    const wang = kept(taken(sent({ lines: [{ itemId: "rice", qty: 2000 }, { itemId: "lamb", qty: 1500 }] })), 1);
    const gone = kept(taken(sent({ name: "小林" })), 2, { status: "cancelled" });
    const chen = kept(taken(sent({ name: "陈\n先生 ", lines: [{ itemId: "eggs", qty: 1000 }] })), 3);
    const named = write(book(), [chen, gone, wang]);
    expect(named).toContain("接龙（2 单）\n1. 王阿姨 五常大米 10kg×2、手切羊肉片 1.5 磅\n3. 陈 先生 土鸡蛋 30 枚×1");
    expect(named).not.toContain("小林");
    expect(named).not.toMatch(/604/);
    const b = book();
    const anon = write({ ...b, offer: { ...b.offer, roster: "anon" } }, [wang, chen]);
    expect(anon).toContain("1. 五常大米 10kg×2、手切羊肉片 1.5 磅\n3. 土鸡蛋 30 枚×1");
    expect(anon).not.toContain("王阿姨");
    const off = write({ ...b, offer: { ...b.offer, roster: "off" } }, [wang, chen]);
    expect(off).not.toContain("接龙");
    expect(off).not.toContain("王阿姨");
  });

  it("leaves out what's sold out, and a title or a name typed over several lines stays on one", () => {
    const b = book();
    const text = write({ ...b, offer: { ...b.offer, title: "本周\n大米团" }, items: b.items.map((item) => (item.id === "eggs" ? { ...item, sold: 10_000 } : item)) }, []);
    expect(text.split("\n")).toContain("【大米团（测试）】本周 大米团");
    expect(text).not.toContain("土鸡蛋");
    expect(text).toContain("蛋肉\n· 手切羊肉片");
  });
});

describe("the mail that tells the merchant", () => {
  const order = (seq: number, more: Record<string, unknown> = {}) => kept(taken(sent({ name: `买家${seq}`, phone: `604-555-${String(1000 + seq)}`, ...more })), seq);

  it("writes out the first eight orders and counts the rest", () => {
    const fresh = Array.from({ length: 8 }, (_, n) => order(n + 5));
    const { subject, text } = ordersNotice(book(), fresh, 12, 16);
    expect(subject).toBe("温村好物 新订单 12 张 · 12 new orders · 本周大米团 · 周五到货");
    expect(text).toContain("新来了 12 张订单，现在一共 16 张。");
    expect(text).toContain("第 5 位 买家5：五常大米 10kg ×2，$76.00，自提 温哥华西区");
    expect(text).toContain("第 12 位 买家12");
    expect(text).toContain("还有 4 张没列出来。");
    expect(text).toContain("4 more not listed here.");
    expect(text).not.toMatch(/604-?555/);
    // 预约时间: a booked time is said after the place
    const booked = { ...order(5), slotAt: vancouverTime("2026-12-05", 11, 0), slotEnd: vancouverTime("2026-12-05", 11, 30) };
    const told = ordersNotice(book(), [booked], 1, 1).text;
    expect(told).toContain("第 5 位 买家5：五常大米 10kg ×2，$76.00，自提 温哥华西区，约 12月5日 周六 11:00–11:30");
    expect(told).toContain("pickup at 温哥华西区, booked Sat Dec 5, 11–11:30 am");
  });

  it("shortens long orders, and never passes the door's limits", () => {
    const long = order(1, { name: "名".repeat(30), lines: [{ itemId: "rice", qty: 1000 }, { itemId: "pearl", qty: 1000 }, { itemId: "millet", qty: 1000 }, { itemId: "eggs", qty: 1000 }, { itemId: "lamb", qty: 1500 }] });
    const b = book();
    b.offer.title = "题".repeat(60);
    for (const item of b.items) item.name = `${item.name}${"长".repeat(50)}`;
    const many = Array.from({ length: 8 }, (_, n) => ({ ...long, seq: n + 1, lines: long.lines.map((l) => ({ ...l, name: `${l.name}${"长".repeat(50)}` })) }));
    const { subject, text } = ordersNotice(b, many, 300, 300);
    expect(Array.from(subject).length).toBeLessThanOrEqual(120);
    expect(text.length).toBeLessThanOrEqual(2000);
    // fewer are written out, but each still says how many things, what it comes to and where it goes
    const lines = text.split("\n").filter((line) => line.startsWith("第 "));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThan(8);
    for (const line of lines) expect(line).toMatch(/等 5 样，预估 \$\d+\.\d\d，自提 温哥华西区$/);
    expect(text).toContain("and 2 more, about $");
    expect(text).toMatch(/还有 \d+ 张没列出来。/);
  });
});

describe("who is shown what", () => {
  const b = book();
  const mine = kept(taken(sent({ wechat: "wang_ayi", note: "下午来拿" })), 7);

  it("shows the public the goods, what's left and who's in, never a phone number", () => {
    b.items[0].sold = 38_000;
    const page = offerPage(b, [{ seq: 7, name: "王阿姨", pieces: 2 }], NOW);
    expect(page.offer).toEqual({ id: "aaaa2222", kind: "group", title: "本周大米团 · 周五到货", note: "", closesAt: NOW + 86_400_000, opensAt: null, state: "open", roster: "names", arrived: null });
    expect(page.items[0]).toEqual({ id: "rice", section: "米面", name: "五常大米 10kg", variant: "", detail: "当季新米", photo: null, photos: [], price: 3800, compareAt: null, sale: null, multi: null, unit: "bag", step: 1000, least: 1000, left: 2000, perBuyer: null, case: null, held: null, allergens: "", ordered: 0 });
    expect(page.items[1].left).toBeNull();
    expect(page.roster).toEqual([{ seq: 7, name: "王阿姨", pieces: 2 }]);
    expect(page.orders).toBe(1);
    expect(JSON.stringify(page)).not.toContain("6045550134");
    expect(Object.keys(page.items[0])).not.toContain("sold");
  });

  it("lists who's in without names, or not at all, as the merchant chose", () => {
    const anon = offerPage({ ...b, offer: { ...b.offer, roster: "anon" } }, [{ seq: 7, name: "王阿姨", pieces: 2 }], NOW);
    expect(anon.roster).toEqual([{ seq: 7, name: null, pieces: 2 }]);
    const off = offerPage({ ...b, offer: { ...b.offer, roster: "off" } }, [{ seq: 7, name: "王阿姨", pieces: 2 }], NOW);
    expect(off.roster).toEqual([]);
    expect(off.orders).toBe(1);
  });

  it("says whether a group buy is open, closed, or its shop isn't taking orders", () => {
    expect(stateOf(b, NOW)).toBe("open");
    expect(stateOf(b, b.offer.closesAt)).toBe("closed");
    expect(stateOf({ ...b, offer: { ...b.offer, status: "closed" } }, NOW)).toBe("closed");
    expect(stateOf({ ...b, shop: { ...b.shop, status: "paused" } }, NOW)).toBe("paused");
  });

  it("shows a buyer their own order, with only the end of their number", () => {
    const view = buyerOrder(mine);
    expect(view).toMatchObject({ seq: 7, name: "王阿姨", tail: "0134", wechat: "wang_ayi", note: "下午来拿", status: "new", paid: false, picked: false, goods: 7600, fee: 0, final: 7600 });
    expect(view.lines).toEqual([{ itemId: "rice", name: "五常大米 10kg", unit: "bag", price: 3800, qty: 2000, actual: null, amount: 7600 }]);
    expect(JSON.stringify(view)).not.toContain("6045550134");
    // (weighed, each line is what the scale says, so they add up to its total; and it's paid when the shop said so)
    const weighed = buyerOrder({ ...mine, paidAt: NOW, final: 6270, lines: [{ ...mine.lines[0], unit: "lb", price: 3000, qty: 2000, actual: 2090 }] });
    expect([weighed.lines[0].amount, weighed.paid, weighed.paidAt]).toEqual([6270, true, NOW]);
    const page = orderPage(b, mine, NOW);
    expect(page.point).toMatchObject({ id: "west", name: "温哥华西区" });
    expect(page.rule).toBeNull();
    // (its color and logo, for the ticket: T78)
    expect(page.shop).toEqual({ slug: "rice-test", name: "大米团（测试）", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com", invite: null, color: b.shop.look.color, logo: b.shop.look.logo });
    expect(page.mayChange).toBe(true);
    expect(orderPage(b, { ...mine, paidAt: NOW }, NOW).mayChange).toBe(false);
  });

  it("tells buyers the goods are in, on the group buy's page and their order's, with the merchant's line", () => {
    const arrived = { at: NOW, note: "周六下午 2 点以后来取" };
    const there = { ...b, offer: { ...b.offer, status: "closed" as const, arrived } };
    expect(offerPage(there, [], NOW).offer.arrived).toEqual(arrived);
    expect(orderPage(there, mine, NOW).offer).toMatchObject({ state: "closed", arrived });
    expect(orderPage(b, mine, NOW).offer.arrived).toBeNull();
  });
});

describe("a shop's look (src/engine/look.ts)", () => {
  it("reads a row leniently: what doesn't fit is the default, the rest kept", () => {
    expect(lookOf("not json")).toEqual(LOOK);
    expect(lookOf('{"theme":"neon","color":"jade","parts":["hours"],"gallery":"x","v":2}')).toEqual({ ...LOOK, color: "jade", parts: ["hours"] });
    // saved before the shop's own goods were a part: they show, first
    expect(lookOf('{"parts":["about"]}').parts).toEqual(["goods", "about"]);
  });
  it("reads what a shop sends strictly, and names its pictures once", () => {
    const cover = "a".repeat(32);
    const read = readLook({ theme: "bold", cover, logo: cover, gallery: [cover], instagram: "https://www.instagram.com/rice.shop/", phone: "+1 (604) 555-0199" });
    expect(read).toEqual({ ok: true, look: { ...LOOK, theme: "bold", cover, logo: cover, gallery: [cover], instagram: "rice.shop", phone: "16045550199" } });
    expect(read.ok && photosOf(read.look)).toEqual([cover]);
    expect(readLook({ font: "comic" })).toEqual({ ok: false });
    expect(readLook([])).toEqual({ ok: false });
  });
});

describe("T28 · store and group limits", () => {
  it("uses Vancouver midnight for store quantities alone", async () => {
    const { orderLimits } = await import("../src/engine/order");
    const midnight = vancouverTime("2027-01-01", 0);
    expect(orderLimits("store", midnight - 1)).toEqual({
      max: null, outstandingOnly: true, day: { from: vancouverTime("2026-12-31", 0), until: midnight },
    });
    expect(orderLimits("store", midnight).day?.from).toBe(midnight);
    expect(orderLimits("group", midnight)).toEqual({ max: 500, outstandingOnly: false, day: null });
  });

  it.each(["group", "store"] as const)("checks standing orders and counted quantities for %s", (kind) => {
    const b = book();
    b.offer.kind = kind;
    const input = sent({ lines: [{ itemId: "millet", qty: 1000 }] });
    const take = (orders: number, qty: number) => takeOrder(input, b, NOW, { orders, items: new Map([["millet", qty]]) });
    expect(take(4, 1000).ok).toBe(true);
    expect(take(5, 1000)).toMatchObject({ error: "many" });
    expect(take(4, 2000)).toMatchObject({ error: "perbuyer", items: [{ id: "millet", left: 0 }] });
  });
});

describe("a shop's contact line beside its buttons", () => {
  const look = { wechat: "eightball-demo", instagram: "eight.ball", phone: "6045550100", email: "hi@example.com" };
  it("isn't shown when it says the same WeChat or number again, however it's typed", () => {
    for (const line of ["微信 eightball-demo", "微信：EightBall-Demo", "加微信号 eightball-demo", "电话 604-555-0100", "Call or text (604) 555 0100", "+1 604.555.0100", "微信 eightball-demo，电话 6045550100", "Email: hi@example.com / Instagram @eight.ball"]) expect(onlyRepeats(line, look), line).toBe(true);
  });
  it("is, when there's anything more in it, or nothing to press", () => {
    for (const line of ["微信 eightball-demo，请备注台球", "微信 eightball-demo2", "微信 another-one", "电话 604-555-0199", "店里找老王"]) expect(onlyRepeats(line, look), line).toBe(false);
    expect(onlyRepeats("微信 eightball-demo", { wechat: "", instagram: "", phone: "", email: "" })).toBe(false);
  });
});
