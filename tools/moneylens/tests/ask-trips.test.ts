/** Questions about somebody's trips (asktrips.ts; ACC-13), asked of an invented year: by the words for a trip, or by the name of a place. What only sounds like one is asked about as before. */
import assert from "node:assert/strict";
import test from "node:test";
import { ask, ideasOf } from "../src/app/ask";
import type { TripsTold } from "../src/app/asktrips";
import { aYear, emptyBook, atHome, inChinaFor, withAlipay } from "./triphelp";

const TODAY = "2026-12-30", ALL = ["Greater Toronto", "Tokyo", "Seattle", "Tofino", "Kelowna", "Whistler"];
type Want = [what: TripsTold["what"], places: readonly string[], more?: string];
const WANT: readonly (readonly [Want, readonly string[]])[] = [
  [["cost", ["Greater Toronto"], "last"], ["上次旅行花了多少", "最近一次旅行花了多少钱？", "上次出去玩花了多少", "上次去旅行使咗幾多", "how much was my last trip", "last vacation", "How much did our last trip cost?"]],
  [["cost", ["Tofino"]], ["去托菲诺花了多少", "托菲诺那次花了多少", "托菲诺", "how much did the Tofino trip cost", "how much did I spend in Tofino", "Ucluelet trip"]],
  [["cost", ["Tokyo"]], ["在日本花了多少", "日本之行花了多少", "日本花了多少钱", "喺日本使咗幾多", "在日本平均每天花多少", "how much did I spend in Japan", "Japan trip", "Japan total", "how much did the trip to Japan cost in total"]],
  [["cost", ["Tokyo"], "part"], ["在东京花了多少", "京都花了多少", "how much did I spend in Kyoto"]],
  [["cost", ["Kelowna"], "part"], ["在彭蒂克顿花了多少"]],
  [["cost", ["Tokyo"], "only"], ["在日本吃饭花了多少", "在日本坐车花了多少", "how much did I spend on food in Japan", "how much on restaurants in Japan"]],
  [["cost", ["Greater Toronto"]], ["在多伦多花了多少", "Toronto trip"]],
  [["cost", ["Seattle"]], ["去西雅图花了多少", "在美国花了多少", "trip to Seattle", "what did I spend in the US"]],
  [["cost", ["Tofino"], "most"], ["最贵的一次旅行", "哪次旅行花得最多？", "most expensive trip", "Which was my most expensive trip?"]],
  [["cost", ["Tokyo"], "longest"], ["最长的旅行是哪次", "what was my longest trip"]],
  [["where", ALL], ["今年去了哪", "今年去了哪些地方", "我去过哪些地方", "去过哪些地方？", "旅行地图", "去咗邊度", "where did I go this year", "where have I been", "my trips", "show me my trips"]],
  [["where", ["Tofino"]], ["七月去了哪", "where did we go in July"]],
  [["where", []], ["去年去了哪里", "国庆去了哪"]],
  [["count", ALL], ["今年出门几次", "今年旅游了几次", "how many trips did I take this year"]],
  [["count", ["Seattle"]], ["去过几次西雅图", "how many times did I go to Seattle"]],
  [["when", ["Tokyo"]], ["什么时候去的日本", "when did I go to Japan"]],
  [["when", ["Whistler"], "last"], ["上次去惠斯勒是什么时候"]],
  [["when", ["Whistler"], "first"], ["第一次旅行是什么时候"]],
  [["when", ["Greater Toronto"], "last"], ["多久没旅行了", "多久没出门了"]],
  [["days", ["Tokyo"]], ["在日本待了几天", "日本去了几天", "how long was I in Japan"]],
  [["days", ALL], ["离开家几天", "how many days was I away"]],
  [["cost", []], ["去过韩国吗", "去维多利亚花了多少", "在上海花了多少", "did I go to Korea"]],
];

test("some eighty ways of asking about a trip, each understood for which, and for what of it", async () => {
  const { store } = await aYear();
  for (const [[what, places, more], questions] of WANT) for (const q of questions) {
    const r = ask(q, store, TODAY);
    assert.ok(r.status === "told" && r.told.about === "trips", `${q}: ${JSON.stringify(r).slice(0, 120)}`);
    if (r.status !== "told" || r.told.about !== "trips") continue;
    assert.deepEqual([r.told.what, r.told.trips.map((t) => t.places[0]!.en)], [what, places], q);
    assert.equal(r.told.part ? "part" : r.told.only ? "only" : r.told.one, more, q);
  }
});

test("going back to China is asked about as people from there say it", async () => {
  const book = await emptyBook(), pay = withAlipay(book);
  atHome(book, "2026-01-02", "2026-12-29", [["2026-05-10", "2026-05-29"]]);
  inChinaFor(pay, "2026-05-10", "2026-05-29", () => "北京地铁");
  for (const [q, what, more] of [["上次回国花了多少", "cost", "last"], ["回国花了多少钱", "cost"], ["回国一共花了多少", "cost"], ["今年回国花了多少", "cost"], ["回国待了几天", "days"], ["什么时候回国的", "when"], ["回国吃饭花了多少", "cost", "only"], ["在国内吃饭花了多少", "cost", "only"], ["在中国花了多少", "cost"], ["在北京花了多少", "cost"]] as const) {
    const r = ask(q, book.store, TODAY);
    assert.ok(r.status === "told" && r.told.about === "trips", `${q}: ${JSON.stringify(r).slice(0, 160)}`);
    if (r.status === "told" && r.told.about === "trips") assert.deepEqual([r.told.what, r.told.trips.length, r.told.only ? "only" : r.told.one], [what, 1, more], q);
  }
});

test("a part of a trip, and one kind of spending of it, to the cent", async () => {
  const { store } = await aYear(), told = (q: string): TripsTold => { const r = ask(q, store, TODAY); assert.ok(r.status === "told" && r.told.about === "trips", q); return r.told as TripsTold; };
  assert.deepEqual([told("京都花了多少").part!.amount, told("京都花了多少").part!.ids.length], [2 * (1800 + 900), 4]);
  assert.deepEqual([told("在日本吃饭花了多少").only!.amount, told("在日本坐车花了多少").only!.amount], [6 * 1800, 6 * 900]);
});

test("a restaurant named after a place, a shop gone to, and what travel cost are asked about as before; and so is everything, of somebody who went nowhere", async () => {
  const { store, put } = await aYear();
  put("2026-10-20", 4200, "TOKYO LANTERN RESTAURANT VANCOUVER BC", { category: "dining" });
  for (const q of ["旅行花了多少", "今年旅行花了多少", "how much did I spend on travel", "上海饭店花了多少", "Tokyo Lantern 花了多少", "how much did I spend at Tokyo Lantern", "上个月去了几次 Sproutlamp", "去得最多的是哪家店", "上个月花了多少"]) {
    const r = ask(q, store, TODAY);
    assert.ok(r.status !== "told" || r.told.about !== "trips", q);
  }
  const home = await emptyBook();
  atHome(home, "2026-01-02", "2026-12-28");
  for (const q of ["上次旅行花了多少", "在日本花了多少", "how many trips did I take this year"]) { const r = ask(q, home.store, TODAY); assert.ok(r.status !== "told" || r.told.about !== "trips", q); }
});

test("for some weeks after a trip it is among what there is to ask", async () => {
  const { store } = await aYear();
  assert.ok(ideasOf(store, "2026-11-25").some((i) => i.idea === "trips"));
  assert.ok(!ideasOf(store, "2027-02-20").some((i) => i.idea === "trips"));
});
