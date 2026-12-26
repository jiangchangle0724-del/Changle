// The rules both sides of the page share (src/view): which events a view shows and counts, the few
// shown first, what a sentence asks for, and where the hour is on the turntable. Hand-made events.
import { describe, expect, it } from "vitest";
import { evsOf } from "../src/hub";
import type { PublicEvent, Published } from "../src/types";
import { degrees } from "../src/labels";
import { countOf, deckOf, href, inView, isOver, kindCounts, lasting, openDay, opensOn, passes, readView, rowsOf, shift, shownIn, weekendOf, type View, type World } from "../src/view/days";
import { eatLink, mealsOf } from "../src/view/eat";
import { candidates, findIn, understand } from "../src/view/find";
import { clock, eventHtml, farOf, period, placeOf, soonOf, whenOf } from "../src/view/parts";
import { cityAt, clamp, frameAt, FRAMES, FROM, hourOfFrame, isNight, onTable, project, skyAt, spotOf, TO } from "../src/view/sky";
import { ev } from "./made";

/** A world of these events, seen at a moment ("2026-12-22T14:10"). */
function world(events: PublicEvent[], now = "2026-12-22T14:10", lang: "zh" | "en" = "zh"): World {
  const today = now.slice(0, 10);
  const pub: Published = { runId: today, generatedAt: `${today}T13:00:00Z`, from: today, to: "2027-01-04", count: events.length, events };
  return { lang, today, now, first: today, to: pub.to, evs: evsOf(pub, lang), days: {} };
}
const view = (o: Partial<View> = {}): View => ({ lang: "zh", day: "2026-12-22", weekend: false, cat: null, area: null, price: null, q: null, map: false, ...o });
const at = (id: string, start: string, o: Partial<PublicEvent> = {}) => ev({ id: `tm:${id}`, title: id, start: `${start}:00-07:00`, ...o });
const ids = (list: { t: string }[]) => list.map((e) => e.t);

describe("the days a view shows", () => {
  it("this weekend is Friday evening, Saturday and Sunday from a weekday; Saturday and Sunday on a Saturday; Sunday on a Sunday", () => {
    expect(weekendOf("2026-12-02", "2026-12-15")).toEqual({ friday: "2026-12-04", days: ["2026-12-04", "2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-04", "2026-12-15")).toEqual({ friday: "2026-12-04", days: ["2026-12-04", "2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-05", "2026-12-15")).toEqual({ friday: null, days: ["2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-06", "2026-12-15")).toEqual({ friday: null, days: ["2026-12-06"] });
    expect(weekendOf("2026-12-02", "2026-12-05").days).toEqual(["2026-12-04", "2026-12-05"]);
  });

  it("over: ended, or with no end given started three hours ago; all-day ones not until the day is", () => {
    const w = world([at("a", "2026-12-22T11:10"), at("b", "2026-12-22T11:11"), at("c", "2026-12-22T09:00", { end: "2026-12-22T14:10:00-07:00" }), at("d", "2026-12-22T09:00", { end: "2026-12-22T14:11:00-07:00" }), ev({ id: "x:e", title: "e", start: "2026-12-22", allDay: true })]);
    expect(w.evs.filter((e) => isOver(e, w.now)).map((e) => e.t)).toEqual(["a", "c"]);
    // the same rule for another moment straight after (it keeps the last one worked out)
    expect(w.evs.filter((e) => isOver(e, "2026-12-22T14:09")).map((e) => e.t)).toEqual([]);
    expect(shift("2026-12-22T01:10", -180)).toBe("2026-12-21T22:10");
  });

  it("counting without putting in order says the same as the list, for every view", () => {
    const kinds = ["concerts", "shows", "festivals", "family", "arts"] as const;
    const many = Array.from({ length: 120 }, (_, i) => {
      const day = 20 + (i % 9);
      const h = String((i * 7) % 24).padStart(2, "0");
      const start = `2026-12-${day}T${h}:${i % 2 ? "30" : "00"}`;
      return at(`e${i}`, start, { category: kinds[i % 5], area: i % 3 ? "vancouver" : "richmond", isFree: i % 4 === 0 ? true : null, priceMin: i % 4 === 1 ? 15 : i % 4 === 2 ? 60 : null, ...(i % 6 === 0 ? { end: `2026-12-${Math.min(31, day + (i % 5))}T23:00:00-07:00` } : {}), ...(i % 11 === 0 ? { allDay: true, start: `2026-12-${day}` } : {}) });
    });
    for (const now of ["2026-12-22T14:10", "2026-12-26T20:40", "2026-12-24T07:00"]) {
      const w = world(many, now);
      for (const day of ["2026-12-22", "2026-12-24", "2026-12-26", "2026-12-28"]) {
        if (day < w.today) continue;
        for (const weekend of [false, true]) {
          for (const change of [{}, { area: "richmond" }, { price: "20" }, { price: "free", cat: "shows" }] as Partial<View>[]) {
            const v = view({ day, weekend, ...change });
            const n = countOf(shownIn(w, v));
            expect(w.evs.filter((e) => passes(e, v)).filter(inView(w, v)).length, `${now} ${day} ${weekend} ${JSON.stringify(change)}`).toBe(n);
            expect(kindCounts(w, { ...v, cat: null }).all).toBe(countOf(shownIn(w, { ...v, cat: null })));
            expect(kindCounts(w, v).every).toBe(countOf(shownIn(w, view({ day, weekend }))));
          }
        }
      }
    }
  });

  it("an address and a view are each other's; the day it opens on isn't in it, so a shared link stays current", () => {
    const w = world([]);
    for (const v of [view(), view({ day: "2026-12-24", cat: "shows" }), view({ weekend: true, area: "north-shore", price: "20" }), view({ q: "圣诞 市集" })]) {
      const to = href(v, {}, "2026-12-22");
      expect(to).toMatch(/^\/go\/\?lang=zh/);
      expect(readView(new URLSearchParams(to.slice(5)), w, "2026-12-22")).toEqual(v);
    }
    expect(href(view(), {}, "2026-12-22")).toBe("/go/?lang=zh");
    expect(href(view(), {}, "2026-12-23")).toBe("/go/?lang=zh&day=2026-12-22");
  });

  it("a weekend to come opens on its best, not on Friday's first; one under way, on now", () => {
    const list = [
      at("Dinner for six", "2026-12-25T17:00", { category: "social" }),
      at("Matinee", "2026-12-26T13:00", { category: "arts", imageUrl: "https://i.example/1.jpg" }),
      at("The big night", "2026-12-26T21:00", { category: "concerts", imageUrl: "https://i.example/2.jpg" }),
      at("Brunch", "2026-12-27T11:00", { category: "food", imageUrl: "https://i.example/3.jpg" }),
    ];
    const on = (now: string) => {
      const w = world(list, now);
      const cards = deckOf(w, view({ weekend: true }));
      return cards[opensOn(cards, w, view({ weekend: true }))].e.t;
    };
    expect(on("2026-12-22T09:46")).toBe("The big night");
    expect(on("2026-12-25T12:00")).toBe("Dinner for six");
    expect(on("2026-12-26T10:00")).toBe("Matinee");
  });

  it("a day's temperatures: below zero, no dash that reads as one more minus", () => {
    expect([degrees(0, 4, "zh"), degrees(-2, 2, "zh"), degrees(-5, -2, "en"), degrees(3, 3, "zh")]).toEqual(["0–4°", "-2~2°", "-5 to -2°", "3°"]);
  });

  it("opens on tomorrow only late, with fewer than three things left that aren't a library's", () => {
    const tonight = [1, 2, 3].map((i) => at(`n${i}`, "2026-12-22T22:00"));
    expect(openDay(world(tonight.slice(1), "2026-12-22T21:00"))).toBe("2026-12-23");
    expect(openDay(world(tonight, "2026-12-22T21:00"))).toBe("2026-12-22");
    expect(openDay(world([], "2026-12-22T19:59"))).toBe("2026-12-22");
    // the last day published: nowhere to go on to
    expect(openDay({ ...world([], "2026-12-22T22:00"), to: "2026-12-22" })).toBe("2026-12-22");
  });

  it("one name's sessions are one row, whatever the case and the punctuation", () => {
    const w = world([at("Baby Stay & Play", "2026-12-22T15:00"), at("Baby Stay and Play", "2026-12-22T15:00"), at("BABY STAY  PLAY", "2026-12-22T16:00")]);
    expect(rowsOf(w.evs).map((r) => r.length)).toEqual([2, 1]);
  });
});

describe("the few shown first", () => {
  const pic = (n: number | string) => `https://img.example/${encodeURIComponent(n)}.jpg`;

  it("Steve's own first, then those with a picture; in the order of the day; not the libraries' many", () => {
    const w = world([
      at("lib", "2026-12-22T16:00", { id: "vpl:1", category: "family", imageUrl: pic(1) }),
      at("plain", "2026-12-22T19:00", { category: "social" }),
      at("poster", "2026-12-22T20:00", { category: "shows", imageUrl: pic(2) }),
      at("steve", "2026-12-22T17:00", { category: "food", featured: true }),
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => at(`c${i}`, `2026-12-22T${10 + i}:30`.replace("T21:30", "T21:15"), { category: i % 2 ? "concerts" : "arts", venue: `V${i}`, imageUrl: pic(`c${i}`) })),
    ]);
    const deck = deckOf(w, view());
    expect(deck.map((c) => c.h)).toEqual([...deck.map((c) => c.h)].sort((a, b) => a - b));
    expect(ids(deck.map((c) => c.e))).toContain("steve");
    expect(ids(deck.map((c) => c.e))).toContain("poster");
    expect(ids(deck.map((c) => c.e))).not.toContain("lib");
    expect(deck.length).toBeLessThanOrEqual(12);
  });

  it("what's under way is at this hour, not the one it started; what's been on for weeks at the hour it's best", () => {
    const w = world([
      at("matinee", "2026-12-22T13:00", { end: "2026-12-22T15:30:00-07:00", category: "shows", imageUrl: pic(1) }),
      at("lights", "2026-11-20T17:00", { end: "2027-01-03T22:00:00-07:00", category: "festivals", imageUrl: pic(2) }),
      at("museum", "2026-11-01T10:00", { end: "2027-02-01T17:00:00-07:00", category: "arts", imageUrl: pic(3) }),
    ]);
    const deck = deckOf(w, view());
    expect(deck.map((c) => [c.e.t, +c.h.toFixed(2), c.soft])).toEqual([["matinee", 14.17, false], ["museum", 14.17, true], ["lights", 17.5, true]]);
    // at nine in the evening the museum is shut
    expect(ids(deckOf({ ...w, now: "2026-12-22T21:00" }, view()).map((c) => c.e))).toEqual([]);
  });

  it("a shared link's own event is always there", () => {
    const w = world([...Array.from({ length: 16 }, (_, i) => at(`s${i}`, `2026-12-22T${15 + (i % 8)}:00`, { category: "shows", venue: `V${i}`, imageUrl: pic(i) })), at("tiny", "2026-12-22T18:00", { id: "vpl:tiny", category: "family", title: "Baby course" })]);
    const v = view();
    expect(ids(deckOf(w, v).map((c) => c.e))).not.toContain("Baby course");
    const mine = w.evs.find((e) => e.t === "Baby course")!.s;
    expect(ids(deckOf(w, v, shownIn(w, v), mine).map((c) => c.e))).toContain("Baby course");
  });

  it("on for weeks: the season's draws first, no pass, no library, nothing without a picture of its own", () => {
    const on = (id: string, category: PublicEvent["category"], end: string, o: Partial<PublicEvent> = {}) => at(id, "2026-11-12T11:00", { category, end: `${end}T21:00:00-07:00`, imageUrl: pic(id), ...o });
    const w = world([on("Astra Lumina", "shows", "2026-12-31"), on("Christmas Market", "festivals", "2026-12-24"), on("2026/27 Season", "shows", "2027-05-10"), on("Art in the Library", "arts", "2026-12-30", { id: "vpl:4" }), on("No picture", "festivals", "2026-12-30", { imageUrl: null }), at("Last night", "2026-12-21T22:00", { end: "2026-12-22T15:00:00-07:00", imageUrl: pic("l") })]);
    expect(ids(lasting(shownIn(w, view()).running))).toEqual(["Christmas Market", "Astra Lumina"]);
  });
});

describe("said the way people say it", () => {
  it("the parts of the day, and the hour as on the table's edge", () => {
    expect([0, 1, 5, 9, 12, 13, 18, 23].map(period)).toEqual(["半夜", "凌晨", "早上", "上午", "中午", "下午", "晚上", "晚上"]);
    expect(clock("2026-12-22T19:30", "zh")).toBe("晚上 7:30");
    expect(clock("2026-12-22T00:00", "zh")).toBe("半夜 12:00");
    expect([clock("2026-12-22T19:30", "en"), clock("2026-12-22T12:00", "en")]).toEqual(["7:30 pm", "12 pm"]);
  });

  it("when it is, how soon, how far", () => {
    const w = world([at("a", "2026-12-22T14:50", { end: "2026-12-22T16:00:00-07:00" }), at("b", "2026-12-22T17:10"), at("c", "2026-12-22T13:00"), at("d", "2026-12-22T22:00", { end: "2026-12-26T02:00:00-07:00" }), ev({ id: "x:t", title: "t", start: "2026-12-22", allDay: true, timeTBD: true })]);
    const [a, b, c, d, t] = w.evs;
    expect(whenOf(a, "2026-12-22", "zh")).toEqual({ big: "下午 2:50", small: "到 下午 4:00" });
    expect(whenOf(d, "2026-12-22", "zh")).toEqual({ big: "晚上 10:00", small: "到 12/26" });
    expect(whenOf(d, "2026-12-24", "en")).toEqual({ big: "On now", small: "until 26 Dec" });
    expect(whenOf(t, "2026-12-22", "zh")).toEqual({ big: "时间待定", small: "" });
    expect([a, b, c, d].map((e) => soonOf(e, w))).toEqual(["40 分钟后", "3 小时后", "正在进行", ""]);
    const me = { ...w, me: { lat: 49.2827, lon: -123.1207 } };
    expect(farOf({ ...a, y: 49.2797, z: -123.1205 }, me)).toBe("300 米");
    expect(farOf({ ...a, y: 49.1666, z: -123.1336 }, me)).toBe("13 公里");
    expect(farOf(a, me)).toBe("");
    expect(placeOf({ ...a, v: "Vancouver", r: "vancouver" }, "zh")).toBe("温哥华市");
  });

  it("a career talk on a screen says so, with no way there and no dinner after (26 December 2026)", () => {
    const talk = ev({ id: "rpl:n", title: "Pathway to Becoming a Nurse in BC (in Mandarin)", titleZh: "卑诗省护士职业入行指南（国语）", start: "2026-12-22T17:30:00-07:00", category: "career", online: true, lang: "zh" });
    const [zh, en] = [world([talk]), world([talk], "2026-12-22T14:10", "en")];
    expect([placeOf(zh.evs[0], "zh"), placeOf(en.evs[0], "en")]).toEqual(["线上", "Online"]);
    const page = eventHtml(zh.evs[0], "2026-12-22", zh, 2);
    expect(page).toContain("怎么参加见主办方的页面");
    expect(page).not.toContain("google.com/maps");
    expect(eventHtml(en.evs[0], "2026-12-22", en, 2)).toContain("How to join is on the organiser's page");
    expect(mealsOf(zh.evs[0], "2026-12-22", "2026-12-22T14:10")).toEqual([]);
  });
});

describe("a sentence, understood by rules (src/view/find.ts)", () => {
  // Tuesday 22 December 2026
  const w = world([], "2026-12-22T14:10");
  const en = world([], "2026-12-22T14:10", "en");
  const said = (q: string, x = w) => understand(q, x).said.map((s) => s.label);

  it.each([
    ["周六晚上带娃，免费的，列治文", { days: ["2026-12-26"], part: [17, 30], tag: "k", max: 0, area: "richmond", words: [] }],
    ["今晚有什么好玩的", { days: ["2026-12-22"], part: [17, 30], words: [] }],
    ["明晚 看演出", { days: ["2026-12-23"], part: [17, 30], words: ["演出"] }],
    ["周末去哪玩", { days: ["2026-12-25", "2026-12-26", "2026-12-27"], words: [] }],
    ["下周三下午", { days: ["2026-12-30"], part: [12, 18], words: [] }],
    ["跨年夜 蹦迪", { days: ["2026-12-31"], cats: ["nightlife"], words: [] }],
    ["平安夜市中心", { days: ["2026-12-24"], area: "vancouver", words: [] }],
    ["26号 $30以内", { days: ["2026-12-26"], max: 30, words: [] }],
    ["12月28日 圣诞市集", { days: ["2026-12-28"], words: ["圣诞"] }],
    ["爵士", { days: null, words: ["爵士"] }],
  ] as const)("%s", (q, want) => {
    expect(understand(q, w)).toMatchObject(want);
  });

  it.each([
    ["free music tomorrow night in burnaby", { days: ["2026-12-23"], part: [17, 30], max: 0, area: "burnaby", words: ["music"] }],
    ["what's on this weekend with kids", { days: ["2026-12-25", "2026-12-26", "2026-12-27"], tag: "k", words: [] }],
    ["new year's eve under $50", { days: ["2026-12-31"], max: 50, words: [] }],
    ["saturday jazz", { days: ["2026-12-26"], words: ["jazz"] }],
  ] as const)("%s", (q, want) => {
    expect(understand(q, en)).toMatchObject(want);
  });

  it("says back what it understood, each a chip to take off", () => {
    expect(said("周六晚上带娃，免费的，列治文")).toEqual(["周六 12/26", "晚上", "免费", "列治文", "带娃"]);
    expect(said("free jazz tonight", en)).toEqual(["tonight", "free", "jazz"]);
    // a day not in the two weeks isn't taken for one
    expect(understand("7月1日 烟花", w)).toMatchObject({ days: null, late: true });
    expect(understand("1日", w)).toMatchObject({ days: ["2027-01-01"] });
    // nothing but asking words: nothing asked for
    expect(understand("有什么好玩的", w).said).toEqual([]);
  });

  it("finds by all of it at once, in either language, without what's over", () => {
    const x = world([
      at("Jazz at Frankie's", "2026-12-26T19:00", { category: "concerts", area: "vancouver", priceMin: 25, titleZh: "弗兰基爵士之夜" }),
      at("Kids Carnival", "2026-12-26T10:00", { category: "family", area: "richmond", isFree: true, tags: ["kids"] }),
      at("Late Kids Movie", "2026-12-26T18:00", { category: "family", area: "richmond", isFree: true, tags: ["kids"] }),
      at("Morning Jazz", "2026-12-22T09:00", { category: "concerts" }),
      at("Free Exhibit", "2026-12-01T10:00", { end: "2027-01-03T17:00:00-07:00", category: "arts", isFree: true }),
    ]);
    const find = (q: string) => ids(findIn(x, understand(q, x)));
    expect(find("周六晚上带娃，免费的，列治文")).toEqual(["Late Kids Movie"]);
    expect(find("jazz")).toEqual(["弗兰基爵士之夜"]);
    expect(find("爵士 $20 以内")).toEqual([]);
    expect(find("看展")).toEqual(["Free Exhibit"]);
    expect(find("周六 免费")).toEqual(["Kids Carnival", "Late Kids Movie", "Free Exhibit"]);
  });
});

describe("the die (帮我挑)", () => {
  const list = world([
    at("puppets", "2026-12-26T10:00", { category: "family", tags: ["kids"] }),
    at("club", "2026-12-26T22:00", { category: "nightlife" }),
    at("ballet", "2026-12-26T19:00", { category: "shows", isFree: true }),
    at("sold out", "2026-12-26T19:00", { category: "shows", status: "soldout" }),
    at("ten classes", "2026-12-26T19:00", { category: "arts", title: "Pottery course" }),
  ]).evs;

  it("lands only on what suits whom it's for, never on what's sold out or a course", () => {
    const can = (m: Parameters<typeof candidates>[1]) => ids(candidates(list, m).map((c) => c.e));
    expect(can("any")).toEqual(["puppets", "club", "ballet"]);
    expect(can("kids")).toEqual(["puppets"]);
    expect(can("date")).toEqual(["ballet"]);
    expect(can("friends")).toEqual(["club"]);
    expect(can("free")).toEqual(["ballet"]);
  });

  it("likelier on Steve's picks and on what's near", () => {
    const near = { lat: 49.28, lon: -123.12 };
    const [a, b] = candidates([{ ...list[0], y: 49.28, z: -123.12 }, { ...list[0], s: "far", y: 49.05, z: -122.3 }], "any", near);
    expect(a.w).toBeGreaterThan(b.w * 3);
    expect(candidates([{ ...list[0], w: 1 }], "any")[0].w).toBe(4 * candidates([list[0]], "any")[0].w);
  });
});

describe("去哪吃, a meal by an event (src/view/eat.ts)", () => {
  const D = "2026-12-23";
  const meals = (start: string, end: string | null, o: Partial<PublicEvent> = {}, now = "2026-12-22T14:10", day = D) => {
    const w = world([at("e", start, { end: end && `${end}:00-07:00`, category: "shows", ...o })], now);
    return mealsOf(w.evs[0], day, w.now).map((m) => `${m.way} ${m.at.slice(11)}`);
  };

  it("dinner before what starts in the evening, a bite after what's over by eleven", () => {
    expect(meals(`${D}T19:00`, `${D}T21:00`)).toEqual(["before 17:30", "after 21:30"]);
    expect(meals(`${D}T20:00`, `${D}T22:30`)).toEqual(["before 18:30", "after 23:00"]);
    // a club night: dinner first, and nothing at three in the morning
    expect(meals(`${D}T22:00`, "2026-12-24T03:00")).toEqual(["before 19:30"]);
    // two hours when nobody says
    expect(meals(`${D}T18:30`, null)).toEqual(["before 17:00", "after 21:00"]);
    expect(meals(`${D}T14:00`, null)).toEqual(["after 16:30"]);
    // storytime: lunch, not at eleven
    expect(meals(`${D}T10:15`, `${D}T10:45`)).toEqual(["after 11:30"]);
  });

  it("come and go as you like (a market, the lights, an exhibition): dinner once you've seen it", () => {
    expect(meals(`${D}T11:00`, `${D}T21:30`)).toEqual(["after 18:30"]);
    expect(meals("2026-12-20T16:00", "2027-01-03T22:00")).toEqual(["after 18:30"]);
    expect(meals(D, "2026-12-30", { allDay: true, start: D, end: "2026-12-30" })).toEqual(["after 18:30"]);
  });

  it("once it shuts, when that's before dinner; a show's run gives its shows' hour, not when it shuts", () => {
    expect(meals("2026-12-01T10:00", "2027-01-10T17:00")).toEqual(["after 17:30"]);
    expect(meals(`${D}T10:00`, `${D}T16:00`)).toEqual(["after 16:30"]);
    // a fair from Monday evening to Wednesday afternoon: only Wednesday ends then
    expect(meals("2026-12-21T17:00", `${D}T15:00`)).toEqual(["after 15:30"]);
    expect(meals("2026-12-21T17:00", "2026-12-24T15:00")).toEqual(["after 18:30"]);
    expect(meals("2026-12-22T14:00", "2026-12-24T14:00")).toEqual(["after 18:30"]);
  });

  it("a night out that opens at five: dinner first, and nothing by last night's party", () => {
    expect(meals(`${D}T17:00`, "2026-12-24T02:00")).toEqual(["before 18:30"]);
    expect(meals("2026-11-08T17:45", "2026-12-31T21:15")).toEqual(["before 18:30"]);
    expect(meals("2026-12-22T21:00", `${D}T03:00`)).toEqual([]);
  });

  it("none by a dinner whatever its kind, by its own name in either language", () => {
    for (const title of ["New Years Eve Banquet", "Glitz and Glamour Dinner and Dance Party", "New Year's Eve Three Course Menu", "Breakfast with Santa", "跨年晚宴"]) expect(meals(`${D}T19:00`, `${D}T21:00`, { title, category: "festivals" })).toEqual([]);
    expect(meals(`${D}T19:00`, `${D}T21:00`, { title: "New Year's Eve Gala" })).toEqual(["before 17:30", "after 21:30"]);
    expect(meals(`${D}T19:00`, `${D}T21:00`, { title: "New Year's Eve Gala", titleZh: "跨年晚宴" })).toEqual(["before 17:30", "after 21:30"]);
  });

  it("none by a meal, a night called off, or once its hour has gone by", () => {
    expect(meals(`${D}T18:30`, `${D}T21:00`, { category: "food" })).toEqual([]);
    expect(meals(`${D}T18:30`, `${D}T21:00`, { status: "cancelled" })).toEqual([]);
    expect(meals(`${D}T19:00`, `${D}T21:00`, {}, `${D}T18:10`)).toEqual(["after 21:30"]);
    expect(meals(`${D}T19:00`, `${D}T21:00`, {}, `${D}T21:20`)).toEqual([]);
  });

  it("takes the day, the hour and who's coming along to 随便, in the page's language", () => {
    const show = at("show", `${D}T19:00`, { end: `${D}T21:00:00-07:00`, category: "shows" });
    const html = (lang: "zh" | "en", e: PublicEvent) => (({ evs, ...w }) => eventHtml(evs[0], D, { evs, ...w }, 2))(world([e], "2026-12-22T14:10", lang));
    expect(html("zh", show)).toContain('<a class="btn" href="/eat/?from=go&#38;date=2026-12-23&#38;time=17%3A30&#38;occasion=friends"><span>先吃再去</span><small>下午 5:30</small></a>');
    expect(html("zh", show)).toContain('<a class="btn" href="/eat/?from=go&#38;date=2026-12-23&#38;time=21%3A30&#38;occasion=latenight"><span>看完去吃</span><small>晚上 9:30</small></a>');
    expect(html("en", show)).toContain("<span>Afterwards</span><small>9:30 pm</small>");
    expect(html("en", show)).toContain("Where to eat");
    const story = world([at("story", `${D}T10:15`, { category: "family" })]).evs[0];
    expect(eatLink(story, { way: "after", at: `${D}T12:30` })).toBe("/eat/?from=go&date=2026-12-23&time=12%3A30&occasion=family");
    // a dinner has none
    expect(html("zh", at("dinner", `${D}T19:00`, { category: "food" }))).not.toContain("/eat/");
  });
});

describe("the hour on the turntable (src/view/sky.ts, art/shots.py)", () => {
  it("48 pictures from 07:00, one every 24 minutes; the small hours are the end of the evening", () => {
    expect([FRAMES, hourOfFrame(0), +hourOfFrame(FRAMES - 1).toFixed(1)]).toEqual([48, 7, 25.8]);
    expect([onTable(1.5), onTable(23), onTable(5), onTable(12.2)]).toEqual([25.5, 23, FROM, 12.2]);
    for (let h = FROM; h <= TO; h += 0.1) {
      const i = frameAt(h);
      expect(i).toBe(clamp(i, 0, FRAMES - 1));
      expect(Math.abs(hourOfFrame(i) - h)).toBeLessThan(0.21);
    }
    expect(cityAt(13)).toBe("/go/a/v1/city/w-s/13.webp");
    expect(cityAt(3, "m")).toBe("/go/a/v1/city/w-m/03.webp");
  });

  it("night is the hours the windows are lit, and the sky has a colour for every hour", () => {
    expect([10, 12, 16, 18, 22, 25].map(isNight)).toEqual([false, false, false, true, true, true]);
    for (let h = FROM; h <= TO; h += 0.25) for (const c of skyAt(h, 0.5)) expect(c).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
  });

  it("puts an event on the city where it is: Stanley Park to the left of BC Place, Richmond in front of downtown, far places at the edge", () => {
    const place = (lat: number, lon: number) => spotOf(lat, lon);
    const park = place(49.3017, -123.1417);
    const bcPlace = place(49.2768, -123.1119);
    expect(park.x).toBeLessThan(bcPlace.x);
    const richmond = place(49.1666, -123.1336);
    expect(richmond.y).toBeLessThan(bcPlace.y);
    // Abbotsford is still on the table
    const far = place(49.05, -122.3);
    expect(Math.hypot(far.x, far.y)).toBeLessThan(2);
    // nearer the front, lower on the picture
    expect(project(0, -1.6, 0.4, 16.5).v).toBeGreaterThan(project(0, 1.2, 0.4, 16.5).v);
  });
});
