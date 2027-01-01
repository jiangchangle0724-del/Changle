// What's in a text and can't be seen (T226, src/engine/text.ts): a phone number copied from an iPhone's contacts has a mark on
// either side of it, a name out of a chat a space of no width, an email's own words half a page of them. Each reader of a
// typed or pasted thing reads it as it does the same thing without them.
import { describe, expect, it } from "vitest";
import { cents } from "../src/client/cents";
import { readRoster } from "../src/engine/chain-read";
import { typedCode } from "../src/engine/deals";
import { tidyOrderCode } from "../src/engine/ids";
import { readList } from "../src/engine/paste";
import { phoneDigits, typedTail } from "../src/engine/phone";
import { readNotices } from "../src/engine/reconcile";
import { readEmail } from "../src/engine/shop";
import { readLeft } from "../src/engine/stock";
import { readShopTax } from "../src/engine/tax";
import { termsOf } from "../src/engine/terms";
import { asCompared, asSeen, cleanLine, cleanLines, typedDigits, typedEmail } from "../src/engine/text";

/** What comes with what's copied: each around the whole of it, and between its words. */
const WITH: [string, (text: string) => string][] = [
  ["the marks a contact's number has", (text) => `\u202d${text}\u202c`],
  ["the marks a browser writes round a name", (text) => `\u2068${text}\u2069`],
  ["a space of no width at its end", (text) => `${text}\u200b`],
  ["the mark a file begins with", (text) => `\ufeff${text}`],
  ["a joiner of words in the middle", (text) => `${text.slice(0, 2)}\u2060${text.slice(2)}`],
  ["a soft hyphen in the middle", (text) => `${text.slice(0, 3)}\u00ad${text.slice(3)}`],
  ["what an email has before its words", (text) => `\u034f\u200c\u00ad\u034f\u200c\u00ad${text}`],
];

describe.each(WITH)("with %s", (_, as) => {
  it("a phone number, an email, a code, an amount and a name are what they are", () => {
    expect(phoneDigits(as("604 555 0123"))).toBe("6045550123");
    expect(readEmail(as("Weekend.Kitchen@Example.com"))).toBe("weekend.kitchen@example.com");
    expect(typedEmail(as("weekend@example.com"))).toBe("weekend@example.com");
    expect(typedCode(as("spring10"))).toBe("SPRING10");
    expect(tidyOrderCode(as("k7 m2qx"))).toBe("K7M2QX");
    expect(cents(as("$12.50"))).toBe(1250);
    expect(readLeft(as("120"), "each", 1000)).toBe(120_000);
    expect(readShopTax({ gst: true, gstNo: as("12345 6789 RT0001") })).toMatchObject({ gst: true, gstNo: "12345 6789 RT0001" });
    expect(cleanLine(as("冬瓜排骨汤"), 40)).toBe("冬瓜排骨汤");
    expect(cleanLines(as("周六 自取\n门口有停车位"), 200)).toBe("周六 自取\n门口有停车位");
    expect(asCompared(as("Roast Duck"))).toBe("roast duck");
  });

  it("a pasted list, a roster, a notice and the terms read the same", () => {
    const list = ["冬瓜排骨汤 $12", "腊味糯米鸡 3只 $10", "梅菜扣肉 $15.50"];
    expect(readList(list.map(as).join("\n")).goods).toEqual(readList(list.join("\n")).goods);
    const table = [["品名", "规格", "价格"], ["冬瓜排骨汤", "大份", "$12"], ["梅菜扣肉", "500g", "15.50"]];
    expect(readList(table.map((row) => row.map(as).join("\t")).join("\n")).goods).toEqual(readList(table.map((row) => row.join("\t")).join("\n")).goods);
    const goods = [{ id: "a", name: "冬瓜排骨汤" }, { id: "b", name: "梅菜扣肉" }].map((good) => ({ ...good, variant: "", unit: "each" as const, price: 1200 }));
    const roster = ["1. 王小美 604-555-0123 冬瓜排骨汤2", "2. Amy 梅菜扣肉x1"];
    // (each row also keeps its line as it was pasted, to be looked at beside it)
    const rows = (text: string) => readRoster(text, goods as never, []).rows.map(({ raw, ...row }) => ({ ...row, raw: asSeen(raw) }));
    expect(rows(roster.map(as).join("\n"))).toEqual(rows(roster.join("\n")));
    const notice = ["INTERAC e-Transfer", "XIAOMEI WANG sent you $45.00", "Message: K7M2QX"];
    expect(readNotices(notice.map(as).join("\n"), new Set(["K7M2QX"]))).toEqual(readNotices(notice.join("\n"), new Set(["K7M2QX"])));
    const now = Date.parse("2027-01-04T18:00:00Z");
    const terms = ["周五晚上8点截单", "周六自取：本拿比 Metrotown", "满50免运费，不满送货5元"];
    expect(termsOf(terms.map(as).join("\n"), now)).toEqual(termsOf(terms.join("\n"), now));
  });
});

describe("as people see it", () => {
  it("an emoji made of several stays one, and what's loose of it goes", () => {
    for (const whole of ["👨‍👩‍👧 一家三口", "❤️‍🔥辣", "👩🏽‍🍳 主厨", "🏳️‍🌈", "🏴‍☠️", "1️⃣ 号", "🇨🇦"]) expect(asSeen(whole)).toBe(whole);
    expect(asSeen("牛肉\u200d")).toBe("牛肉");
    expect(asSeen("a\u200db")).toBe("ab");
    // (half of one, cut by a field that counts otherwise; and one cut by the length it may have)
    expect(asSeen("好吃\ud83d")).toBe("好吃");
    expect(cleanLine("好吃👨‍👩‍👧", 4)).toBe("好吃👨");
  });

  it("a name of nothing seen is no name", () => {
    for (const nothing of ["\u200b", "\u3164", "\u2800\u2800", " \u2060 ", "\u202e\u202c"]) expect(cleanLine(nothing, 20)).toBeNull();
  });

  it("marks can't be piled over the lines around, and a language's own stay", () => {
    expect(asSeen(`Z${"\u0337\u0321\u0322\u034e\u0318".repeat(6)}a`).length).toBeLessThanOrEqual(6);
    for (const word of ["Tiếng Việt".normalize("NFD"), "ที่นี่", "שָׁלוֹם"]) expect(asSeen(word)).toBe(word);
  });

  it("nothing turns what's after it round", () => {
    expect(cleanLine("好吃\u202e的牛肉", 20)).toBe("好吃的牛肉");
  });
});

describe("as a Chinese keyboard types it", () => {
  it("wide digits and marks are what they stand for", () => {
    expect(phoneDigits("６０４－５５５－０１２３")).toBe("6045550123");
    expect(typedDigits("１２３４５６")).toBe("123456");
    expect(cents("１２。５")).toBe(1250);
    expect(cents("１２．５０")).toBe(1250);
    expect(readEmail("weekend＠example。com")).toBe("weekend@example.com");
  });

  it("an amount with a thousand's comma is that amount, and one for the cents is cents", () => {
    expect(cents("1,200")).toBe(120_000);
    expect(cents("$1,200.50")).toBe(120_050);
    expect(cents("12,50")).toBe(1250);
    expect(cents("12,5")).toBe(1250);
    expect(cents("1,2345")).toBeNull();
  });

  it("the last four: no more than four typed, and a whole number's own when it's pasted", () => {
    expect(typedTail("0123")).toBe("0123");
    expect(typedTail("01234")).toBe("0123");
    expect(typedTail("\u202d+1 (604) 555-0123\u202c")).toBe("0123");
    expect(typedTail("０１２３")).toBe("0123");
  });
});
