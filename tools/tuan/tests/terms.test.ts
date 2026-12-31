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
  // (T164: more of the ways, each of which was read wrong or not at all)
  it("a day said twice, a time before its day, hours in Chinese numbers, noon, a date with a dot, before a day", () => {
    for (const [text, when] of [
      ["Orders close Wed Dec 30 at 9 pm", "2026-12-30 21:00"], ["Order cutoff: 8 PM Dec 28", "2026-12-28 20:00"], ["Deadline: Monday noon", "2026-12-28 12:00"], ["Preorder until Friday midnight. Pickup Sunday 1-4 pm, Mount Pleasant.", "2026-12-25 23:59"],
      ["order before 12/29 5PM, pick up 12/31 between 2pm and 5pm at Oakridge", "2026-12-29 17:00"], ["Orders due Sunday @ 6pm", "2026-12-27 18:00"], ["Closing tonight 11:59pm!", "2026-12-23 23:59"],
      ["周五晚八点截单", "2026-12-25 20:00"], ["接龙到周三晚12点结束", "2026-12-23 23:59"], ["周四前接龙", "2026-12-24 23:59"], ["周四晚上十点半前下单", "2026-12-24 22:30"], ["截团时间：12.28 晚9点", "2026-12-28 21:00"], ["27号中午截，28号下午取", "2026-12-27 12:00"],
      ["开团时间：周一早9点 截团：周二晚9点", "2026-12-29 21:00"], ["每周五截单周六送", "2026-12-25 23:59"],
    ]) expect([text, closes(text)]).toEqual([text, when]);
    // (no day it says: "the day before" each of them)
    expect(["We deliver Tue & Fri\nCut-off 5pm the day before", "提前一天截单", "每天截单"].map(closes)).toEqual([null, null, null]);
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
  // (what somebody does there, and no place)
  expect(places("Strawberry daifuku $18\nMade the morning you pick up")).toEqual([]);
  expect(places("Everything is ready for you to pick up at Metrotown, Saturday 2pm")).toEqual(["Metrotown | burnaby |  | Saturday 2pm"]);
  expect(places("周六列治文自取\n取货：8181 Cambie Rd, Richmond")).toEqual(["列治文 | richmond | 8181 Cambie Rd, Richmond | 周六"]);
  // (T164) each at its own time, under a heading, by what's near; what's said of when, by itself
  expect(places("自取：Coquitlam（1月4日 周一 17:30-19:00）；Surrey Central（1月5日 周二）")).toEqual(["Coquitlam | tri-cities |  | 1月4日 周一 17:30-19:00", "Surrey Central | surrey-delta |  | 1月5日 周二"]);
  expect(places("周日取货（上午10-12点 列治文 / 下午2-4点 温西）")).toEqual(["列治文 | richmond |  | 周日 上午10-12点", "温西 | vancouver-west |  | 周日 下午2-4点"]);
  expect(places("取货点：Metrotown 星巴克门口 / Brentwood Skytrain")).toEqual(["Metrotown 星巴克门口 | burnaby |  | ", "Brentwood Skytrain | burnaby |  | "]);
  expect(places("提货点①列治文公众市场 ②本拿比铁道镇")).toEqual(["列治文公众市场 | richmond |  | ", "本拿比铁道镇 | burnaby |  | "]);
  expect(places("📍取货地点\nRichmond: Lansdowne Mall 正门 周六2点-3点\nBurnaby: Crystal Mall 停车场 周六4点-5点")).toEqual(["Richmond: Lansdowne Mall 正门 | richmond |  | 周六2点-3点", "Burnaby: Crystal Mall 停车场 | burnaby |  | 周六4点-5点"]);
  expect(places("取餐时间：每天11:30-19:30\n地址：列治文 No.3 Rd 近Cook Rd")).toEqual(["列治文 No.3 Rd 近Cook Rd | richmond |  | 每天11:30-19:30"]);
  expect(places("Pick up only — Steveston Village, Richmond. Fri 4-7 / Sat 10-1")).toEqual(["Steveston Village, Richmond | richmond |  | Fri 4-7 Sat 10-1"]);
  expect(places("Pickup at 4500 Example St, Burnaby (Tue 5-7pm)")).toEqual(["Burnaby | burnaby | 4500 Example St, Burnaby | Tue 5-7pm"]);
  expect(places("周五晚7-8点 在Lansdowne站取")).toEqual(["Lansdowne站 | richmond |  | 周五晚7-8点"]);
  expect(places("自提点：本拿比Edmonds站\n每天下午4点后可取，周日休息")).toEqual(["本拿比Edmonds站 | burnaby |  | 每天下午4点后"]);
  expect(places("取货时间地点另行通知\nPickup within opening hours\n自提免费")).toEqual([]);
  // nowhere said, and what's no place at all
  expect(places("【周末小厨房】周六自取\n订金$20，取货付清\n只自提，不送货")).toEqual([]);
});

it("what bringing it costs", () => {
  expect(brings("🚗满$60免费送货 列治文/温哥华")).toEqual([["richmond vancouver", 0, 0, 6000]]);
  expect(brings("运费$5，满$60免运")).toEqual([["", 500, 0, 6000]]);
  expect(brings("50刀起送，本拿比、列治文、素里可送")).toEqual([["burnaby richmond surrey-delta", 0, 5000, null]]);
  expect(brings("运费：列治文$5 温哥华$8\n满80包邮")).toEqual([["richmond", 500, 0, 8000], ["vancouver", 800, 0, 8000]]);
  expect(brings("Delivery $6, free over $80, min order $30")).toEqual([["", 600, 3000, 8000]]);
  expect(brings("Free local delivery on orders over $50 (Burnaby, Coquitlam)")).toEqual([["burnaby tri-cities", 0, 0, 5000]]);
  expect(brings("只自提，不送货\n可以送货，私信问价")).toEqual([]);
  // (T164) areas that share a fee, everywhere else, a fee under the free amount, two sentences; and by how far, no one fee
  expect(brings("周一送货，温哥华、本拿比$5，列治文$8，满$80免运费")).toEqual([["vancouver burnaby", 500, 0, 8000], ["richmond", 800, 0, 8000]]);
  expect(brings("We deliver every Tuesday & Friday (North Van, West Van $10; Vancouver $7)")).toEqual([["north-shore", 1000, 0, null], ["vancouver", 700, 0, null]]);
  expect(brings("运费列治文内免费，其他$5")).toEqual([["richmond", 0, 0, null], ["", 500, 0, null]]);
  expect(brings("列治文温哥华满$60包邮，不足收$6")).toEqual([["richmond vancouver", 600, 0, 6000]]);
  expect(brings("满$50免费送 Richmond/温西")).toEqual([["richmond vancouver-west", 0, 0, 5000]]);
  expect(brings("Free delivery in Vancouver on orders $45+. $7 delivery to Burnaby and New West.")).toEqual([["vancouver", 0, 0, 4500], ["burnaby new-westminster", 700, 0, null]]);
  expect(brings("Delivery within 10 km $6, free over $75.")).toEqual([["", 600, 0, 7500]]);
  expect(brings("送货：5km内$5，10km内$8\n满$50免费送小菜一份\n付款后24小时内送达")).toEqual([]);
});

it("the goods and the rest of one list, each read by its own rules", () => {
  const list = "本周六海鲜团\n波士顿龙虾 $16.99/磅\n斑点虾 $35\n周五晚8点截单，周六2-5点列治文自取\n运费$5，满$100免运";
  expect(readList(list)).toMatchObject({ title: "本周六海鲜团", goods: [{ name: "波士顿龙虾", unit: "lb" }, { name: "斑点虾", price: 3500 }], left: ["周五晚8点截单，周六2-5点列治文自取", "运费$5，满$100免运"] });
  expect(termsOf(list, NOW)).toEqual({ closesAt: Date.parse("2026-12-25T20:00:00-07:00"), points: [{ name: "列治文", area: "richmond", address: "", hours: "周六2-5点" }], delivery: [{ areas: [], fee: 500, min: 0, freeFrom: 10_000 }] });
});
