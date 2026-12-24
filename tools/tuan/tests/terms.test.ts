// What a pasted list says besides its goods (T120, src/engine/terms.ts): until when, where and when, for how much. It's
// Wednesday the 23rd of December 2026, 6 in the evening in Vancouver, in every one of them.
import { describe, expect, it } from "vitest";
import { readList } from "../src/engine/paste";
import { termsOf } from "../src/engine/terms";
import { vancouverClock } from "../src/engine/time";

const NOW = Date.parse("2026-12-23T18:00:00-07:00");
const closes = (text: string): string | null => {
  const { closesAt } = termsOf(text, NOW);
  return closesAt === null ? null : vancouverClock(closesAt);
};
const places = (text: string): string[] => termsOf(text, NOW).points.map(({ name, area, address, hours }) => [name, area, address, hours].join(" | "));
const brings = (text: string): unknown[] => termsOf(text, NOW).delivery.map(({ areas, fee, min, freeFrom }) => [areas.join(" "), fee, min, freeFrom]);

describe("until when", () => {
  it("a day and an hour, as people write them", () => {
    for (const [text, when] of [
      ["⏰周五晚8点截单", "2026-12-25 20:00"], ["截单：12/27 晚8点半", "2026-12-27 20:30"], ["12月27日中午12点截止", "2026-12-27 12:00"], ["今晚10点截单", "2026-12-23 22:00"], ["8点截单", "2026-12-23 20:00"],
      ["下周三截单", "2026-12-30 23:59"], ["周四晚12点截单", "2026-12-24 23:59"], ["25号 20:00 截单", "2026-12-25 20:00"], ["Order by Friday 8pm", "2026-12-25 20:00"], ["Dec 26 10:30am deadline", "2026-12-26 10:30"],
      // (one that's gone by is the next one: this Wednesday at 5 has passed, and so has 5 today)
      ["周三下午5点截单", "2026-12-30 17:00"], ["下午5点截单", "2026-12-24 17:00"],
    ]) expect([text, closes(text)]).toEqual([text, when]);
  });
  it("the time by the word is the closing's; a date far off, or none, is none", () => {
    expect(closes("周四晚上10点截单，周六下午2点到5点在列治文自取")).toBe("2026-12-24 22:00");
    expect(closes("本周六取货，周四晚8点截单")).toBe("2026-12-24 20:00");
    expect(closes("水饺 $22\n周六 2-5点自取")).toBeNull();
    expect(closes("数量有限，满了就截单")).toBeNull();
  });
});

it("where and when it's picked up", () => {
  expect(places("周四晚上10点截单，周六下午2点到5点在列治文自取")).toEqual(["列治文 | richmond |  | 周六下午2点到5点"]);
  expect(places("取货地点：Richmond, No. 3 Rd & Cook\n取货时间：12月28日 2-5pm")).toEqual(["Richmond, No. 3 Rd & Cook | richmond |  | 12月28日 2-5pm"]);
  expect(places("取货：8181 Cambie Rd, Richmond 周六 14:00–17:00")).toEqual(["列治文 | richmond | 8181 Cambie Rd, Richmond | 周六 14:00–17:00"]);
  expect(places("自提：列治文/本拿比 周日 11:00-14:00")).toEqual(["列治文 | richmond |  | 周日 11:00-14:00", "本拿比 | burnaby |  | 周日 11:00-14:00"]);
  expect(places("Order by Friday 8pm. Pickup Saturday 2-5pm at Metrotown")).toEqual(["Metrotown | burnaby |  | Saturday 2-5pm"]);
  expect(places("取货点：Metrotown / Richmond Brighouse")).toEqual(["Metrotown | burnaby |  | ", "Richmond Brighouse | richmond |  | "]);
  // an area on one line, and where in it on another
  expect(places("Burnaby pickup Saturday 2-5pm\nPickup: Metrotown Burnaby")).toEqual(["Metrotown Burnaby | burnaby |  | Saturday 2-5pm"]);
  expect(places("周六列治文自取\n取货：8181 Cambie Rd, Richmond")).toEqual(["列治文 | richmond | 8181 Cambie Rd, Richmond | 周六"]);
  // nowhere said, and what's no place at all
  expect(places("【周末小厨房】周六自取\n订金$20，取货付清\n只自提，不送货")).toEqual([]);
});

it("what bringing it costs", () => {
  expect(brings("🚗满$60免费送货 列治文/温哥华")).toEqual([["richmond vancouver", 0, 0, 6000]]);
  expect(brings("运费$5，满$60免运")).toEqual([["", 500, 0, 6000]]);
  expect(brings("50刀起送，本拿比、列治文、素里可送")).toEqual([["richmond burnaby surrey-delta", 0, 5000, null]]);
  expect(brings("运费：列治文$5 温哥华$8\n满80包邮")).toEqual([["richmond", 500, 0, 8000], ["vancouver", 800, 0, 8000]]);
  expect(brings("Delivery $6, free over $80, min order $30")).toEqual([["", 600, 3000, 8000]]);
  expect(brings("Free local delivery on orders over $50 (Burnaby, Coquitlam)")).toEqual([["burnaby tri-cities", 0, 0, 5000]]);
  expect(brings("只自提，不送货\n可以送货，私信问价")).toEqual([]);
});

it("the goods and the rest of one list, each read by its own rules", () => {
  const list = "本周六海鲜团\n波士顿龙虾 $16.99/磅\n斑点虾 $35\n周五晚8点截单，周六2-5点列治文自取\n运费$5，满$100免运";
  expect(readList(list)).toMatchObject({ title: "本周六海鲜团", goods: [{ name: "波士顿龙虾", unit: "lb" }, { name: "斑点虾", price: 3500 }], left: ["周五晚8点截单，周六2-5点列治文自取", "运费$5，满$100免运"] });
  expect(termsOf(list, NOW)).toEqual({ closesAt: Date.parse("2026-12-25T20:00:00-07:00"), points: [{ name: "列治文", area: "richmond", address: "", hours: "周六2-5点" }], delivery: [{ areas: [], fee: 500, min: 0, freeFrom: 10_000 }] });
});
