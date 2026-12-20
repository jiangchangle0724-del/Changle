import { describe, expect, it } from "vitest";
import { chainText, type ChainWords } from "../src/engine/chain";
import { sampleBook } from "./sample";

describe("T65 09 · group preview", () => {
  const words: ChainWords = {
    closes: "周五前下单", joined: n => "接龙" + n,
    askTime: "取货时间问店家", stops: n => n + " 个取货点，点链接选",
    least: n => n + "起", perBuyer: n => n, caseSize: n => n, caseShort: n => n,
    and: "、", unit: { bag: "袋", pack: "包", box: "盒", each: "个", portion: "份", lb: "磅" },
  };
  const link = "https://example.com/group";
  it("starts with an available item, schedule, public stop and link, skipping private fields and the empty list", () => {
    const book = sampleBook(0);
    book.items[0].sold = book.items[0].stock!;
    book.offer.note = "Private note";
    book.points = [{ id: "west", name: "Maple", hours: "周六 10–11", address: "Private 6045550100" }];
    const text = chainText(book, "Test", [], link, { ...words, opens: "周一开团" });
    expect(text.split("\n").slice(0, 5)).toEqual(["东北珍珠米 15lb · $22.50/袋", "周一开团", words.closes, "Maple · 周六 10–11", link]);
    expect(text).not.toMatch(/Private|604555|五常|接龙/);
    book.points[0].hours = "";
    expect(chainText(book, "Test", [], link, words)).toContain("Maple · 取货时间问店家");
  });
  it("uses the shop schedule for everyday goods and summarizes multiple stops", () => {
    const book = sampleBook(0);
    book.offer.kind = "store";
    book.offer.title = "每日商品";
    const text = chainText(book, "Test", [], link, { ...words, closes: "随时下单" });
    expect(text).toContain("随时下单\n3 个取货点，点链接选\n" + link);
    expect(text).not.toMatch(/接龙|周五|温哥华西区/);
  });
});
