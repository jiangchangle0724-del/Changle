// 商家发券 (src/engine/gifts.ts): a sending as the merchant's sheet sends it, how long a coupon is
// good for, an order that uses one (src/engine/order.ts takeOrder), and its push (src/engine/push.ts).
import { describe, expect, it } from "vitest";
import { GIFT_CODE, giftUntil, readGift } from "../src/engine/gifts";
import { inviteBatch, inviteTermsIn, isInviteBatch, readInviteTerms } from "../src/engine/invite";
import { takeOrder } from "../src/engine/order";
import { giftMessage } from "../src/engine/push";
import { vancouverClock, vancouverTime } from "../src/engine/time";
import { sampleBook } from "./sample";

const NOW = vancouverTime("2026-12-04", 18, 20);
const TERMS = { who: "again", off: 500, min: 3000, days: 14, note: "谢谢支持！" };

describe("商家发券", () => {
  it("takes a sending only as it holds: someone to send to, a coupon that takes something off (less than its minimum), one of the lengths, a line cut to its length", () => {
    expect(readGift(TERMS)).toEqual({ ...TERMS, phones: [] });
    expect(readGift({ ...TERMS, min: 0, note: undefined })).toEqual({ ...TERMS, phones: [], min: 0, note: "" });
    // 顾客名单: to the numbers picked, each a key (the last ten digits), each once, one at least
    expect(readGift({ ...TERMS, who: "picked", phones: ["6045550171", "7785550102"] })).toMatchObject({ who: "picked", phones: ["6045550171", "7785550102"] });
    for (const phones of [[], ["604555017"], ["6045550171", "6045550171"], [6045550171], "6045550171", Array.from({ length: 501 }, (_, n) => `${6045550000 + n}`)]) expect(readGift({ ...TERMS, who: "picked", phones })).toBe("bad");
    // (the others' phones aren't kept)
    expect(readGift({ ...TERMS, phones: ["6045550171"] })).toMatchObject({ who: "again", phones: [] });
    expect(readGift({ ...TERMS, note: `  谢谢\n${"好".repeat(80)}` })).toMatchObject({ note: `谢谢 ${"好".repeat(57)}` });
    for (const bad of [{ ...TERMS, who: "vip" }, { ...TERMS, off: 0 }, { ...TERMS, min: 500 }, { ...TERMS, days: 10 }, { ...TERMS, note: 5 }, { ...TERMS, off: "5" }, null, "all", [TERMS]]) expect(readGift(bad)).toBe("bad");
  });

  it("is good through the last of its days, on Vancouver's clock", () => {
    expect(vancouverClock(giftUntil(NOW, 7))).toBe("2026-12-11 23:59");
    expect(vancouverClock(giftUntil(vancouverTime("2026-12-04", 0, 5), 14))).toBe("2026-12-18 23:59");
  });

  it("an order takes the shop's coupon as its code only where its number has one to use, and from its minimum", () => {
    const book = sampleBook(NOW);
    const order = (had: Parameters<typeof takeOrder>[3], qty = 1000) => takeOrder({ name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty }], code: GIFT_CODE }, book, NOW, had);
    expect(order({ orders: 0, items: new Map() })).toMatchObject({ ok: false, error: "code" });
    expect(order({ orders: 0, items: new Map(), gift: { off: 500, min: 0 } })).toMatchObject({ ok: true, off: 500, dealCode: GIFT_CODE });
    expect(order({ orders: 0, items: new Map(), gift: { off: 500, min: 5000 } })).toMatchObject({ ok: false, error: "codemin", min: 5000 });
    expect(order({ orders: 0, items: new Map(), gift: { off: 500, min: 5000 } }, 2000)).toMatchObject({ ok: true, off: 500 });
  });

  it("tells a phone what it was sent, in its language, and opens 我的", () => {
    const gift = { id: "0123456789abcdef", off: 500, min: 3000, until: giftUntil(NOW, 14), note: "谢谢支持！", name: "大米团" };
    expect(giftMessage("zh", gift)).toEqual({ t: "大米团 送你一张券", b: "减 $5.00 · 满 $30.00 可用 · 有效期至 12月18日 · 谢谢支持！", u: "/tuan/me", g: "gift-0123456789abcdef" });
    expect(giftMessage("en", { ...gift, min: 0, note: "" })).toEqual({ t: "大米团 sent you a coupon", b: "$5.00 off · good through Dec 18", u: "/tuan/me", g: "gift-0123456789abcdef" });
  });
});

describe("邀请有礼 (src/engine/invite.ts)", () => {
  it("a reward holds when it takes something off, less than its minimum, for one of the lengths; none is none", () => {
    expect(readInviteTerms({ off: 500, min: 3000, days: 14 })).toEqual({ off: 500, min: 3000, days: 14 });
    expect(readInviteTerms({ off: 500, min: 0, days: 7 })).toEqual({ off: 500, min: 0, days: 7 });
    for (const bad of [{ off: 0, min: 0, days: 7 }, { off: 500, min: 500, days: 7 }, { off: 500, min: 0, days: 10 }, { off: 5.5, min: 0, days: 7 }, [], "yes"]) expect(readInviteTerms(bad)).toBe("bad");
    for (const none of [null, undefined, ""]) expect(readInviteTerms(none)).toBeNull();
    expect(inviteTermsIn(JSON.stringify({ off: 500, min: 0, days: 30 }))).toEqual({ off: 500, min: 0, days: 30 });
    expect(inviteTermsIn("")).toBeNull();
    expect(inviteTermsIn("{not json")).toBeNull();
    expect(inviteTermsIn(JSON.stringify({ off: 500, min: 100, days: 7 }))).toBeNull();
    expect(inviteBatch("ABC234")).toBe("invite:ABC234");
    expect(isInviteBatch(inviteBatch("ABC234"))).toBe(true);
    expect(isInviteBatch("0123abcd")).toBe(false);
  });

  it("its coupon's push says why, in the phone's language", () => {
    const gift = { id: "0123456789abcdef", off: 500, min: 0, until: NOW + 7 * 86_400_000, note: "", name: "大米团", invite: true };
    expect(giftMessage("zh", gift).b).toMatch(/^减 \$5\.00 · 有效期至 \d{1,2}月\d{1,2}日 · 谢谢你邀请朋友来下单$/);
    expect(giftMessage("en", gift).b).toMatch(/^\$5\.00 off · good through [A-Z][a-z]{2} \d{1,2} · Thanks for bringing a friend$/);
  });
});
