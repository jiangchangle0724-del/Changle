// The page at changle.ca/go: a day's events as tickets under a little Vancouver, by kind, area and
// price, in Chinese or English, with everything from a source escaped. Hand-made events, no network.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import siteTokens from "../../../site/src/styles/tokens.css?raw";
import { documentOf, pickLang, renderPage, TOKENS } from "../src/hub";
import { esc } from "../src/labels";
import { picKey } from "../src/pictures";
import { LIVE_KEY } from "../src/publish";
import { slugOf } from "../src/share";
import type { PublicEvent, Published } from "../src/types";
import { CSS } from "../src/view/style";
import worker from "../src/worker";
import { countOf, deckOf, ev, kinds, listOf, names, outline, tickets } from "./made";

const events: PublicEvent[] = [
  ev({ id: "tm:1", title: "Late Show", start: "2026-11-14T21:00:00-07:00", end: "2026-11-15T02:00:00-07:00", venue: "Commodore Ballroom", area: "vancouver", category: "shows", priceMin: 35.5, tags: ["tickets"] }),
  ev({
    id: "vpl:2",
    title: "Family Storytime",
    start: "2026-11-14T10:30:00-07:00",
    end: "2026-11-14T11:15:00-07:00",
    venue: "Kensington Branch",
    address: "1428 Cedar Cottage Mews, Vancouver, British Columbia, V5N 5Z6, Canada",
    area: "vancouver",
    category: "family",
    tags: ["free", "kids"],
    isFree: true,
    sourceName: "Vancouver Public Library",
  }),
  ev({ id: "rpl:3", title: "Craft Fair", start: "2026-11-14", allDay: true, venue: "Brighouse", area: "richmond", category: "food", priceMin: 12, sourceName: "Richmond Public Library" }),
  ev({ id: "luma:4", title: "<script>alert(1)</script>", start: "2026-11-14", allDay: true, timeTBD: true, url: "javascript:alert(1)", sourceName: "Luma" }),
  ev({ id: "ubc:5", title: "Lantern Walk", start: "2026-11-01", end: "2026-11-30", allDay: true, venue: "VanDusen Garden", area: "vancouver", category: "festivals", lang: "both", isFree: true }),
  ev({ id: "tm:6", title: "Night Before", start: "2026-11-13T22:00:00-07:00", end: "2026-11-14T02:00:00-07:00", venue: "Hollywood Theatre", area: "vancouver", category: "nightlife", status: "soldout" }),
  ev({ id: "tm:7", title: "Saturday Match", start: "2026-11-21T19:00:00-07:00", venue: "BC Place", area: "vancouver", category: "outdoors", priceMin: 25 }),
  ev({ id: "rpl:8", title: "春节书法课", start: "2026-11-14T14:00:00-07:00", venue: "Brighouse", area: "richmond", category: "arts", lang: "zh", isFree: true, sourceName: "Richmond Public Library" }),
];
const pub: Published = { runId: "2026-11-14", generatedAt: "2026-11-14T13:01:36Z", from: "2026-11-14", to: "2026-11-27", count: events.length, events };
const NOW = Date.parse("2026-11-14T16:00:00Z"); // 09:00 on Saturday 14 November in Vancouver
const EVENING = Date.parse("2026-11-15T02:00:00Z"); // 19:00 the same day

const render = (query = "", lang: "zh" | "en" = "zh", p: Published | null = pub, now = NOW) => renderPage(p, new URLSearchParams(query), lang, now);
const only = (list: PublicEvent[]): Published => ({ ...pub, events: list, count: list.length });
const EVIL = "&#60;script&#62;alert(1)&#60;/script&#62;";

describe("the page", () => {
  it("opens on today: the tickets by their hour, the list by the parts of the day, what's on every day folded", () => {
    const html = render();
    expect(html).toContain('<html lang="zh-CN" data-lang="zh" data-sky="day" data-today="2026-11-14" data-now="2026-11-14T09:00" data-off="-420" data-open="2026-11-14" data-day="2026-11-14"');
    expect(html).not.toContain('<meta name="robots"');
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    expect(outline(html)).toEqual([
      ["上午1", ["Family Storytime"]],
      ["下午1", ["春节书法课"]],
      ["晚上1", ["Late Show"]],
      ["全天1", ["Craft Fair"]],
      ["时间待定1", [EVIL]],
      ["还有 1 个这几天都在办", ["Lantern Walk"]],
    ]);
    expect(tickets(html)).toEqual(["Family Storytime", "春节书法课", "Late Show"]);
    // the night before ended at 2 am
    expect(html).not.toContain("Night Before");
    expect(countOf(html)).toBe(6);
  });

  it("in the evening, what's already over today is folded last, and what's under way comes first", () => {
    const html = render("", "zh", pub, EVENING);
    expect(outline(html).map(([h]) => h)).toEqual(["晚上1", "全天1", "时间待定1", "还有 1 个这几天都在办", "今天早些时候的 2 个"]);
    expect(outline(html).at(-1)![1]).toEqual(["Family Storytime", "春节书法课"]);
    expect(countOf(html)).toBe(4);
    expect(render("", "en", pub, EVENING)).toContain("<b>2 earlier today</b>");
    // at half past ten in the morning the storytime is on: go now, until a quarter past eleven
    const on = render("", "zh", pub, Date.parse("2026-11-14T17:40:00Z"));
    expect(outline(on)[0]).toEqual(["现在就能去1", ["Family Storytime"]]);
    expect(listOf(on)).toContain("<i>正在进行</i><small>到 上午 11:15</small>");
    expect(deckOf(on)).toContain('data-h="10.67"');
  });

  it("late in the evening, with next to nothing left, it opens on tomorrow and says so; today is one tap away", () => {
    const two = { ...pub, to: "2026-11-28", events: [...events, ev({ id: "tm:9", title: "Sunday Roast", start: "2026-11-15T12:00:00-07:00", category: "food" })] };
    const late = Date.parse("2026-11-15T04:30:00Z"); // 21:30
    const html = render("", "zh", two, late);
    expect(html).toContain('data-open="2026-11-15" data-day="2026-11-15"');
    expect(html).toContain("今晚差不多了，先给你看明天的。");
    expect(names(listOf(html))[0]).toBe("Sunday Roast");
    expect(html).toContain('<a href="/go/?lang=zh&#38;day=2026-11-14">今天</a><a href="/go/?lang=zh" aria-current="page">明天</a>');
    // with an evening still to come it stays on today
    const full = { ...two, events: [...two.events, ...[1, 2, 3].map((i) => ev({ id: `tm:n${i}`, title: `Night ${i}`, start: "2026-11-14T22:00:00-07:00", category: "nightlife" }))] };
    expect(render("", "zh", full, late)).toContain('data-open="2026-11-14"');
    // and by day nothing is said
    expect(render()).not.toContain('class="note');
  });

  it("shows what people need to decide, in the page's language", () => {
    const zh = render();
    expect(zh).toContain('<span class="ev-when"><b>上午 10:30</b><i>1.5 小时后</i></span><span class="ev-name" lang="en">Family Storytime</span><span class="ev-where"><span class="free">免费</span>Kensington Branch · 温哥华市</span>');
    // a night that ends by 5 am ends at a time, not on a day
    expect(zh).toContain('<b>晚上 9:00</b><small>到 凌晨 2:00</small></span><span class="ev-name" lang="en">Late Show</span><span class="ev-where"><span class="price">$35.50 起</span>Commodore Ballroom · 温哥华市</span>');
    expect(zh).toContain('<b>天天都在</b><small>到 11/30</small></span><span class="ev-name" lang="en">Lantern Walk</span>');
    // an English title on the Chinese page is marked, so it's read in an English voice; a Chinese one isn't
    expect(zh).toContain('<span class="ev-name">春节书法课</span>');
    const en = render("lang=en", "en");
    expect(en).toContain('<html lang="en" data-lang="en"');
    expect(en).toContain("<h2>Today, Sat 14 Nov</h2>");
    expect(en).toContain('<b>10:30 am</b><i>in 1.5 h</i></span><span class="ev-name">Family Storytime</span><span class="ev-where"><span class="free">Free</span>Kensington Branch · Vancouver</span>');
    expect(en).toContain('<span class="ev-name" lang="zh-CN">春节书法课</span>');
  });

  it("on the Chinese page the name in Chinese; on the English one the source's own", () => {
    const p = only([...events, ev({ id: "vpl:9", title: "PAWS 4 Stories", titleZh: "与狗狗共读故事", summaryZh: "孩子们和治疗犬一对一练习朗读。", start: "2026-11-14T15:00:00-07:00", venue: "West Point Grey Branch", area: "vancouver" })]);
    expect(names(render("", "zh", p))).toContain("与狗狗共读故事");
    const en = render("", "en", p);
    expect(names(en)).toContain("PAWS 4 Stories");
    expect(en).not.toContain("与狗狗共读故事");
    expect(en).not.toContain("孩子们和治疗犬");
  });

  it("a place named only by its area is said once; a night with only the date of its end isn't said to go on till the next day", () => {
    const html = render("", "zh", only([ev({ id: "m:1", title: "Language Exchange", start: "2026-11-14T19:00:00-07:00", end: "2026-11-15", venue: "Vancouver", area: "vancouver", category: "social" })]));
    expect(listOf(html)).toContain('<b>晚上 7:00</b></span><span class="ev-name" lang="en">Language Exchange</span><span class="ev-where">温哥华市</span>');
  });

  it("a picture over https, lazily, without saying where it's shown; its kind's toy when there's none", () => {
    const banner = "https://doavub8d2uzrx.cloudfront.net/media/images/events/showpass-events/img-banner/de1c12cc-e41.png";
    const html = render("", "zh", only([
      ev({ ...events[0], imageUrl: "http://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg" }),
      ev({ ...events[1], imageUrl: "javascript:alert(1)" }),
      ev({ ...events[2], imageUrl: 'https://img.example/a"b.png' }),
      ev({ id: "showpass:1", title: "Gala", start: "2026-11-14T20:00:00-07:00", imageUrl: banner }),
    ]));
    const pics = [...listOf(html).matchAll(/<span class="ev-pic"><img ([^>]*)>/g)].map((m) => m[1]);
    const rest = 'alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"';
    // Ticketmaster's is light as it comes; Showpass's own thumbnails' host fits its 1.4 MB PNGs in 800 x 800;
    // another site's is asked for through /go/pic; each with the picture itself to fall back on
    expect(pics).toEqual([
      `src="https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/images/events/showpass-events/img-banner/de1c12cc-e41.png" data-full="${banner}" ${rest}`,
      `src="https://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg" ${rest}`,
      `src="/go/pic/${picKey('https://img.example/a"b.png')}" data-full="https://img.example/a&#34;b.png" ${rest}`,
    ]);
    // (the javascript: one has none)
    expect(listOf(html)).toContain('<span class="ev-pic no-pic k-family"><img class="toy" src="/go/a/v1/toy/family-s.webp"');
    // a script in the head, on its way down, puts the picture itself back
    expect(html).toMatch(/<head>.*?<script>.*?addEventListener\("error",.*?getAttribute\("data-full"\).*?,true\)/s);
  });

  it("the first ticket's picture is asked for at once, the others as they come near", () => {
    const html = render("", "zh", only([11, 12, 13].map((h) => ev({ id: `tm:p${h}`, title: `Show ${h}`, start: `2026-11-14T${h}:00:00-07:00`, category: "shows", venue: `Hall ${h}`, imageUrl: `https://img.example/${h}.jpg` }))));
    const pics = [...deckOf(html).matchAll(/<span class="tk-pic"><img ([^>]*)>/g)].map((m) => m[1]);
    expect(pics.map((p) => [p.includes('fetchpriority="high"'), p.includes('loading="lazy"')])).toEqual([[true, false], [false, true], [false, true]]);
  });

  it("a picture several different events share (a library's banner) isn't shown; a show's own poster on each date is", () => {
    const banner = "https://vpl.example/banner.png";
    const poster = "https://img.example/nutcracker.jpg";
    const html = render("", "zh", only([
      ...["Babytime", "Family Storytime", "LEGO Club"].map((t, i) => ev({ id: `vpl:${i}`, title: t, imageUrl: banner, sourceName: "Vancouver Public Library" })),
      ...["14", "15", "16"].map((d) => ev({ id: `tm:${d}`, title: "The Nutcracker", start: `2026-11-${d}T19:00:00-07:00`, imageUrl: poster })),
    ]));
    expect(html).not.toContain(picKey(banner));
    expect(html).toContain(`src="/go/pic/${picKey(poster)}" data-full="${poster}"`);
  });

  it("links only to web pages and escapes what the sources wrote", () => {
    const evil = ev({ id: "x:9", title: "<b>A</b>", venue: '<img src=x onerror="1">', address: "<b>1 Main</b>, X", summaryZh: "<i>hi</i>", sourceName: "<s>src</s>", imageUrl: 'https://x.example/"><u>.png' });
    const html = render("", "zh", only([evil]));
    for (const bad of ["<b>A", "<img src=x", "<s>", "<u>"]) expect(html, bad).not.toContain(bad);
    expect(html).toContain("&#60;img src=x onerror=&#34;1&#34;&#62;");
    expect(render()).not.toContain("<script>alert(1)</script>");
    expect(render()).not.toContain("javascript:");
  });

  it("filters by day, kind, area and price, and says how many each kind has", () => {
    const sat = render("day=2026-11-21");
    expect(sat).toContain("<h2>11月21日 周六</h2>");
    expect(outline(sat).map(([, n]) => n)).toEqual([["Saturday Match"], ["Lantern Walk"]]);
    // a day of its own is on the pill, by name
    expect(sat).toContain('<a class="when-cal" href="#days" aria-current="page" aria-haspopup="dialog">11/21 周六</a>');
    expect(kinds(render())).toEqual(["all 6", "free 3", "festivals 1", "shows 1", "food 1", "family 1", "arts 1"]);
    expect(names(listOf(render("cat=family")))).toEqual(["Family Storytime"]);
    expect(names(listOf(render("area=richmond")))).toEqual(["春节书法课", "Craft Fair"]);
    expect(names(listOf(render("price=free")))).toEqual(["Family Storytime", "春节书法课", "Lantern Walk"]);
    expect(names(listOf(render("price=20")))).toEqual(["Family Storytime", "春节书法课", "Craft Fair", "Lantern Walk"]);
    // the kinds count what's in the area and the price chosen; "everything" what there is with neither
    expect(kinds(render("area=richmond"))).toEqual(["all 6", "free 1", "food 1", "arts 1"]);
    expect(listOf(render("cat=family"))).toContain('<a class="clear" href="/go/?lang=zh">看全部</a>');
    expect(render()).not.toContain('class="clear"');
  });

  it("every kind's count is what its link shows", () => {
    for (const query of ["", "day=2026-11-21", "area=richmond", "price=20", "price=free&area=vancouver", "day=weekend"]) {
      const links = [...render(query).matchAll(/<a class="want-a [^"]*" href="([^"]+)" data-k="\w+">.*?<small>(\d+)/g)];
      expect(links.length, query).toBeGreaterThan(2);
      for (const [, link, n] of links) {
        const to = new URLSearchParams(link.replace(/&#38;/g, "&").replace(/^\/go\/\?/, ""));
        expect(countOf(renderPage(pub, to, "zh", NOW)), `${query} → ${link}`).toBe(+n);
      }
    }
  });

  it("the kind chosen is lit, and tapping it again lets it go", () => {
    const html = render("cat=arts&area=richmond");
    expect(html).toContain('<a class="want-a k-arts" href="/go/?lang=zh&#38;area=richmond" data-k="arts" aria-current="true">');
    expect(html).toContain('<section class="want wrap on">');
    // the area, lit and named; "$20 以内" and "离我近的" as they were
    expect(html).toMatch(/<a class="pill" href="#areas" data-open="areas" aria-haspopup="dialog" aria-current="true">.*?<span>列治文<\/span><\/a><a class="pill" href="[^"]*price=20"><svg/);
  });

  it("keeps to the published days and our own names, and says when nothing matches", () => {
    for (const q of ["day=2026-12-25", "day=2026-11-13", "day=2026-11-31", "day=2026-11-99", "day=tomorrow", "cat=gaming", "area=seattle", "price=10"]) {
      const html = render(q);
      expect(html, q).toContain("<h2>今天 11月14日 周六</h2>");
      expect(html, q).not.toContain('class="clear"');
    }
    const none = render("cat=nightlife&area=richmond");
    expect(none).toContain("这样挑，一个都没有。");
    expect(none).toContain('<a class="btn" href="/go/?lang=zh">放宽一点，看全部</a>');
    expect(render("cat=nightlife", "en")).toContain("Nothing matches that.");
  });

  it("says so when the runs have stopped, rather than showing an old list as today's", () => {
    expect(render("", "zh", pub, Date.parse("2026-11-15T16:00:00Z"))).not.toContain("这几天没有更新");
    expect(render("", "zh", pub, Date.parse("2026-11-16T16:00:00Z"))).toContain("这几天没有更新，下面是 11月14日 抓到的");
    expect(render("", "en", pub, Date.parse("2026-11-29T16:00:00Z"))).toContain("No update for a few days");
  });

  it("carries the language in every link, and switches it keeping the view", () => {
    const html = render("day=2026-11-21&cat=outdoors");
    expect(html).toContain('<a class="round lang" href="/go/?lang=en&#38;day=2026-11-21&#38;cat=outdoors" data-lang="en" lang="en" aria-label="EN, English">EN</a>');
    expect(render("", "en")).toContain('href="/go/?lang=zh" data-lang="zh" lang="zh-CN" aria-label="中文">中</a>');
    // every link people follow (the head's manifest and icon aren't: they're for the phone)
    for (const m of html.matchAll(/<a\b[^>]*\shref="(\/go[^"]*)"/g)) expect(m[1]).toMatch(/^\/go\/(submit|weekly|e\/[0-9a-z]+)?\?lang=(zh|en)/);
    expect(html).toContain('<a href="/go/submit?lang=zh">');
  });

  it("offers the calendar feed for the kind and area shown", () => {
    const html = render("cat=family&area=vancouver&price=free&day=2026-11-21");
    expect(html).toContain('href="webcal://changle.ca/go/api/events.ics?cat=family&#38;area=vancouver&#38;tag=free"');
    expect(html).toContain(`href="https://calendar.google.com/calendar/render?cid=${encodeURIComponent("webcal://changle.ca/go/api/events.ics?cat=family&area=vancouver&tag=free")}"`);
    expect(render()).toContain('href="webcal://changle.ca/go/api/events.ics"');
  });

  it("before the first run, or with nothing published, says so", () => {
    expect(render("", "zh", null)).toContain("第一轮还没跑完，过一会儿再来看");
    expect(render("", "en", null)).toContain("the first run isn't done yet");
    const empty = render("", "en", only([]));
    expect(empty).toContain("Nothing on that day yet.");
    expect(empty).not.toContain("From .");
  });

  it("with nothing to show, a blank ticket says why, and has the way out", () => {
    const blank = (html: string) => /<p>([^<]*)<\/p><a class="btn" href="([^"]*)"/.exec(deckOf(html))?.slice(1);
    // a kind and an area with nothing in common
    expect(blank(render("cat=career&area=richmond"))).toEqual(["这样挑，一个都没有。", "/go/?lang=zh"]);
    expect(blank(render("cat=career&area=richmond&day=2026-11-21", "en"))).toEqual(["Nothing matches that.", "/go/?lang=en&#38;day=2026-11-21"]);
    // a day with nothing found yet
    expect(blank(render("day=2026-11-20", "zh", only([])))).toEqual(["这天还没有活动。", "#days"]);
    // what there was today is over: tomorrow's, of the same kind
    const morning = only([ev({ id: "a:9", title: "Craft Hour", start: "2026-11-14T08:00:00-07:00", end: "2026-11-14T08:30:00-07:00", category: "family" }), ev({ id: "a:10", title: "Craft Hour", start: "2026-11-15T08:00:00-07:00", category: "family" })]);
    expect(blank(render("cat=family", "zh", morning))).toEqual(["今天的都结束了。", "/go/?lang=zh&#38;day=2026-11-15&#38;cat=family"]);
    expect(deckOf(render("cat=family", "zh", morning))).not.toContain('class="tk-a"');
  });

  it("reads and works without script: the days and areas as links, what only a script does not shown", () => {
    const html = render();
    const no = html.match(/<noscript>(.*?)<\/noscript>/s)![1];
    expect(no).toContain('id="days"');
    expect((no.match(/<a class="area" href="\/go\/\?lang=zh&#38;day=/g) ?? []).length).toBe(13);
    expect(no).toContain('href="/go/?lang=zh&#38;area=burnaby"');
    expect(CSS).toContain("html:not(.js) .save,html:not(.js) .save-big,html:not(.js) [data-do],html:not(.js) .dk-roll,html:not(.js) [data-go=mine]{display:none}");
    // every script written in a page parses
    for (const m of html.matchAll(/<script>(.*?)<\/script>/gs)) expect(() => new Function(m[1])).not.toThrow();
  });

  it("what one ticket needs to be read out: the hearts say what they do, pictures and toys say nothing", () => {
    const html = render();
    expect(html).toContain('<button type="button" class="save" aria-pressed="false" aria-label="加到想去">');
    for (const m of html.matchAll(/<img\b[^>]*>/g)) expect(m[0], m[0]).toMatch(/ alt="/);
    for (const m of html.matchAll(/<nav\b[^>]*>/g)) expect(m[0]).toMatch(/aria-label="/);
  });

  it("picks the language as changle.ca does on a first visit", () => {
    const p = (q: string) => new URLSearchParams(q);
    expect(pickLang(p(""), null)).toBe("zh");
    expect(pickLang(p(""), "zh-CN,zh;q=0.9,en;q=0.8")).toBe("zh");
    expect(pickLang(p(""), "zh-Hant-TW")).toBe("zh");
    expect(pickLang(p(""), "en-CA,en;q=0.9,zh;q=0.8")).toBe("en");
    expect(pickLang(p(""), "fr-CA")).toBe("en");
    expect(pickLang(p("lang=zh"), "en-CA")).toBe("zh");
    expect(pickLang(p("lang=en"), "zh-CN")).toBe("en");
    expect(pickLang(p("lang=fr"), "zh-CN")).toBe("zh");
  });
});

describe("how it looks", () => {
  it("uses changle.ca's own colors and sizes (site/src/styles/tokens.css)", () => {
    expect(siteTokens.length).toBeGreaterThan(1000);
    for (const [name, value] of Object.entries(TOKENS)) {
      const m = siteTokens.match(new RegExp(`\\n\\s*${name}:\\s*([^;]+);`));
      expect(m?.[1].trim(), name).toBe(value);
    }
    // and every token it asks for is one it has
    // (--sky-top is on <html>, the hour's own; --n a bar's length in the calendar)
    const own = new Set(["--sky-top", "--n", ...[...CSS.matchAll(/(--[\w-]+):/g)].map((m) => m[1])]);
    for (const [, name] of CSS.matchAll(/var\((--[\w-]+)/g)) expect(own.has(name), name).toBe(true);
  });

  it("takes the hour's colours: the day's in daylight, the site's night once the windows are lit", () => {
    expect(render()).toContain('data-sky="day"');
    expect(render("", "zh", pub, EVENING)).toContain('data-sky="night"');
    // on another day it's the first ticket's hour; with none, the late morning's
    expect(render("day=2026-11-21")).toContain('data-sky="night"');
    expect(render("day=2026-11-22")).toContain('data-sky="day"');
  });

  it("the city's picture of the hour comes with the page, and is the first thing asked for", () => {
    const html = render();
    expect(html).toContain('<link rel="preload" as="image" href="/go/a/v1/city/w-s/05.webp" fetchpriority="high">');
    expect(html).toContain('<img class="still" src="/go/a/v1/city/w-s/05.webp" width="1320" height="924" alt=""');
  });

  it("nothing slides with reduced motion; text can be zoomed; nothing but a field can be selected", () => {
    expect(CSS).toMatch(/@media ?\(prefers-reduced-motion:reduce\)\{\*[^}]*animation[^}]*!important/);
    expect(render()).toContain('content="width=device-width,initial-scale=1,viewport-fit=cover"');
    expect(CSS).toContain("*{box-sizing:border-box;touch-action:manipulation}");
    expect(CSS).toMatch(/body\{[^}]*user-select:none/);
    expect(CSS).toMatch(/input\{[^}]*user-select:text/);
  });
});

describe("GET /go", () => {
  const get = (path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://changle.ca${path}`, { headers }) as Request<unknown, IncomingRequestCfProperties>, env);
  afterEach(async () => {
    vi.restoreAllMocks();
    await env.CACHE.delete(LIVE_KEY);
  });

  it("serves the page from what's published, in the language asked for or the browser's own", async () => {
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const res = await get("/go/?area=richmond", { "accept-language": "en-CA,en;q=0.9" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(res.headers.get("vary")).toBe("Accept-Language");
    expect(await res.text()).toMatch(/<html lang="en" data-lang="en" data-sky="(day|night)" data-today="\d{4}-\d{2}-\d{2}"/);
    expect(await (await get("/go/?lang=zh", { "accept-language": "en-CA" })).text()).toContain('<html lang="zh-CN" data-lang="zh"');
  });

  it("the two weeks as the page's script has them: one language, nothing over by an earlier day, short names", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const res = await get("/go/api/deck?lang=en");
    expect([res.status, res.headers.get("content-type"), res.headers.get("cache-control")]).toEqual([200, "application/json; charset=utf-8", "public, max-age=300, stale-while-revalidate=3600"]);
    const deck = (await res.json()) as { at: string; from: string; to: string; evs: Record<string, unknown>[] };
    expect([deck.at, deck.from, deck.to]).toEqual([pub.generatedAt, "2026-11-14", "2026-11-27"]);
    expect(deck.evs.find((e) => e.id === "tm:1")).toEqual({ s: slugOf("tm:1"), id: "tm:1", t: "Late Show", a: "2026-11-14T21:00", b: "2026-11-15T02:00", v: "Commodore Ballroom", r: "vancouver", c: "shows", p: 35.5, u: "https://example.com/e", n: "Ticketmaster" });
    // a link that isn't a web page's isn't one at all
    expect(deck.evs.find((e) => e.id === "luma:4")).not.toHaveProperty("u");
    // the night that ended this morning is still in it: it ended today
    expect(deck.evs.map((e) => e.id)).toContain("tm:6");
    const zh = (await (await get("/go/api/deck?lang=zh")).json()) as typeof deck;
    expect(zh.evs.find((e) => e.id === "vpl:2")).toMatchObject({ n: "温哥华公共图书馆", f: 1, lib: 1, d: "1428 Cedar Cottage Mews" });
  });

  it("before the first run: the page says so, and there's no deck", async () => {
    const res = await get("/go/");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("第一轮还没跑完");
    expect((await get("/go/api/deck")).status).toBe(503);
  });

  it("the bare address moves to /go/: passed on from WeChat it gains ?from=…, and changle.ca/go?… isn't routed here", async () => {
    const res = await get("/go");
    expect([res.status, res.headers.get("location"), res.headers.get("cache-control")]).toEqual([301, "/go/", "public, max-age=86400"]);
    // (what a test or the Worker's own address can still send with a query keeps it)
    expect((await get("/go?day=weekend&lang=en")).headers.get("location")).toBe("/go/?day=weekend&lang=en");
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    for (const path of ["/go/", "/go/?lang=en", "/go/api/events"]) expect((await get(path)).status, path).toBe(200);
    // and only for reading
    const post = await worker.fetch(new Request("https://changle.ca/go", { method: "POST" }) as Request<unknown, IncomingRequestCfProperties>, env);
    expect(post.status).toBe(405);
  });
});

describe("searching the two weeks (?q=)", () => {
  const sheet = (html: string) => html.slice(html.indexOf('<dialog open class="sheet" id="s-find"'));

  it("comes with the search already open, over the day it was made from", () => {
    const html = render("q=storytime");
    expect(sheet(html)).toContain('<input id="q" type="search" name="q" value="storytime"');
    expect(names(sheet(html))).toEqual(["Family Storytime"]);
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    // closing it without script is a link
    expect(sheet(html)).toContain('<a class="x" href="/go/?lang=zh" data-close aria-label="关上">');
    expect(sheet(html)).toContain('<form class="find" role="search" action="/go/" method="get">');
    expect(sheet(html)).toContain('<input type="hidden" name="lang" value="zh">');
  });

  it("nothing found: other ways to say it; what was typed is escaped", () => {
    const none = render("q=hollywood", "en");
    expect(sheet(none)).toContain("Nothing found.");
    expect(sheet(none)).toContain('<a href="/go/?lang=en&#38;q=free+tonight">free tonight</a>');
    // the season's own words only in its season
    expect(sheet(none)).not.toContain("christmas lights");
    const december = renderPage({ ...pub, from: "2026-12-05", to: "2026-12-18" }, new URLSearchParams("q=zzz"), "zh", Date.parse("2026-12-05T17:00:00Z"));
    expect(sheet(december)).toContain("圣诞灯展");
    const evil = render("q=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
    expect(evil).not.toContain("<script>alert(1)</script>");
    expect(evil).toContain('value="&#60;script&#62;alert(1)&#60;/script&#62;"');
  });
});

describe("one name's several sessions as one row", () => {
  const story = (id: string, start: string, venue: string): PublicEvent =>
    ev({ id, title: "Family Storytime", titleZh: "家庭故事时间", start, venue, area: "vancouver", category: "family", isFree: true, tags: ["free"], sourceName: "Vancouver Public Library", url: `https://vpl.example/${id}` });
  const many = only([...events, story("vpl:s1", "2026-11-14T10:00:00-07:00", "Central Library"), story("vpl:s2", "2026-11-14T13:30:00-07:00", "Kitsilano Branch"), story("vpl:s3", "2026-11-14T10:15:00-07:00", "Britannia Branch")]);
  // (the hand-made list already has a "Family Storytime" at Kensington at 10:30: four in all)

  it("the libraries' storytime at four branches is one row: the first time, how many, how many places", () => {
    const html = render("", "zh", many);
    const row = listOf(html).match(/<li class="ev many".*?<\/li>/)![0];
    expect(listOf(html).match(/<li class="ev many"/g)).toHaveLength(1);
    expect(row).toContain(`data-s="${slugOf("vpl:s1")}"`);
    expect(row).toContain("<b>上午 10:00</b>");
    expect(row).toContain("<small>共 4 场</small>");
    expect(row).toContain('<span class="free">免费</span>4 个地方');
    // the morning's count still counts each session
    expect(outline(html)[0][0]).toBe("上午4");
  });

  it("a full day folds the libraries' many small ones, unless they're what was asked for", () => {
    const full = only([...many.events, ...[1, 2, 3, 4].map((i) => ev({ id: `tm:f${i}`, title: `Show ${i}`, start: `2026-11-14T1${i}:00:00-07:00`, category: "shows" }))]);
    const html = render("", "zh", full);
    const fold = outline(html).find(([h]) => h.startsWith("图书馆的"))!;
    expect(fold[0]).toBe("图书馆的 6 个小活动");
    expect(fold[1]).toEqual(["家庭故事时间", "春节书法课", "Craft Fair"]);
    expect(outline(render("cat=family", "zh", full)).map(([h]) => h)).toEqual(["上午4"]);
  });
});

describe("本周末, this weekend at once", () => {
  const wed: Published = {
    ...pub,
    runId: "2026-11-11",
    from: "2026-11-11",
    to: "2026-11-24",
    events: [
      ev({ id: "a:1", title: "Friday Lunch Talk", start: "2026-11-13T12:00:00-07:00", venue: "Hall", area: "vancouver", category: "arts" }),
      ev({ id: "a:2", title: "Friday Night Jazz", start: "2026-11-13T20:00:00-07:00", venue: "Club", area: "vancouver", category: "shows" }),
      ev({ id: "a:3", title: "Saturday Market", start: "2026-11-14T10:00:00-07:00", venue: "Square", area: "richmond", category: "food", isFree: true }),
      ev({ id: "a:4", title: "Sunday Run", start: "2026-11-15T08:00:00-07:00", venue: "Park", area: "burnaby", category: "outdoors" }),
      ev({ id: "a:5", title: "Monday Class", start: "2026-11-16T18:00:00-07:00", venue: "Hall", area: "vancouver", category: "arts" }),
    ],
  };
  const wednesday = Date.parse("2026-11-11T17:00:00Z");

  it("its days one after another, Friday only from the evening; the kinds keep to it", () => {
    const html = renderPage(wed, new URLSearchParams("day=weekend"), "zh", wednesday);
    expect(html).toContain('<a href="/go/?lang=zh&#38;day=weekend" aria-current="page">周末</a>');
    expect(html).toContain("<h2>这个周末</h2>");
    expect(countOf(html)).toBe(3);
    expect(names(listOf(html))).toEqual(["Friday Night Jazz", "Saturday Market", "Sunday Run"]);
    expect([...listOf(html).matchAll(/<h3 class="day-h">([^<]+)/g)].map((m) => m[1])).toEqual(["11月13日 周五", "11月14日 周六", "11月15日 周日"]);
    expect([...deckOf(html).matchAll(/data-day="([\d-]+)"/g)].map((m) => m[1])).toEqual(["2026-11-13", "2026-11-14", "2026-11-15"]);
    expect(html).toContain('href="/go/?lang=zh&#38;day=weekend&#38;cat=food"');
    expect(names(listOf(renderPage(wed, new URLSearchParams("day=weekend&price=free"), "zh", wednesday)))).toEqual(["Saturday Market"]);
  });
});

describe("in a search engine: the hub and the weekend, in both languages", () => {
  const meta = (html: string) => html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
  const get = (path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://changle.ca${path}`, { headers }) as Request<unknown, IncomingRequestCfProperties>, env);
  const views = [
    { day: "", lang: "zh", title: `大温这两周去哪玩：${events.length} 个活动 · 玩什么`, description: "温哥华、列治文、本拿比……演唱会、市集、展览、亲子，每天早上更新，中英双语，免费看。" },
    { day: "", lang: "en", title: `Things to do in Greater Vancouver: ${events.length} events · What's On`, description: "Concerts, markets, shows, family days and more across Vancouver, Richmond, Burnaby and beyond, updated every morning, free." },
    { day: "weekend", lang: "zh", title: "温哥华这周末去哪玩：5 个活动 · 玩什么", description: "这个周末（11月14日–15日）大温的演唱会、市集、展览、亲子活动，按时间排好，每天早上更新。" },
    { day: "weekend", lang: "en", title: "Things to do in Vancouver this weekend: 5 events · What's On", description: "This weekend (14 Nov–15 Nov) around Greater Vancouver: concerts, markets, shows and family days, in order, updated every morning." },
  ] as const;

  afterEach(async () => {
    vi.restoreAllMocks();
    await env.CACHE.delete(LIVE_KEY);
  });

  it.each(views)("$day / $lang has its clean canonical, alternates and counted metadata", ({ day, lang, title, description }) => {
    const query = day ? `day=${day}&lang=${lang}` : `lang=${lang}`;
    const head = meta(render(query, lang));
    const base = `https://changle.ca/go/${day ? "?day=weekend" : ""}`;
    const address = (l: string) => `${base}${day ? "&" : "?"}lang=${l}`;
    expect(head).not.toContain('<meta name="robots"');
    expect(head).toContain(`<link rel="canonical" href="${esc(address(lang))}">`);
    expect(head.split('<link rel="alternate"').length - 1).toBe(3);
    for (const l of ["zh", "en", "x-default"]) expect(head).toContain(`<link rel="alternate" hreflang="${l}" href="${esc(l === "x-default" ? base : address(l))}">`);
    expect(head).toContain(`<title>${esc(title)}</title>`);
    expect(head).toContain(`<meta name="description" content="${esc(description)}">`);
    for (const [property, value] of [["title", title], ["description", description], ["url", address(lang)], ["image", "https://changle.ca/go/a/v1/og.jpg"]]) {
      expect(head).toContain(`<meta property="og:${property}" content="${esc(value)}">`);
    }
    for (const extra of ["from=qr", "from=singlemessage", "utm_source=x&utm_campaign=search", "isappinstalled=0"]) expect(meta(render(`${query}&${extra}`, lang))).toBe(head);
    if (!day) expect(meta(render(`${query}&day=2026-11-14`, lang))).toBe(head);
  });

  it("the hub's title counts the two weeks' events (its words say 这两周); the day's head still counts the day", () => {
    const later = { ...events[0], id: "x:later", start: "2026-11-20T19:00:00-08:00", end: "2026-11-20T21:00:00-08:00" };
    const html = render("lang=zh", "zh", only([...events, later]));
    expect(meta(html)).toContain(`<title>大温这两周去哪玩：${events.length + 1} 个活动 · 玩什么</title>`);
    expect(countOf(html)).toBe(countOf(render("lang=zh")));
  });

  it("uses the served language, including when the browser picks it, with no noindex header", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    for (const { day, lang, title } of views) {
      const res = await get(`/go/${day ? "?day=weekend" : ""}`, { "accept-language": lang });
      expect(res.status).toBe(200);
      expect(res.headers.get("x-robots-tag")).toBeNull();
      expect(meta(await res.text())).toContain(`<title>${esc(title)}</title>`);
    }
  });

  it.each(["cat=concerts", "area=richmond", "price=free", "price=20", "q=jazz", "q=%21", "view=map", "day=2026-11-15"])("keeps %s out of search in both languages", (query) => {
    for (const lang of ["zh", "en"] as const) {
      for (const prefix of ["", "day=weekend&"]) {
        // A weekend's own day wins if supplied first, so test a later day on its own.
        if (prefix && query.startsWith("day=")) continue;
        const head = meta(render(`${prefix}${query}`, lang));
        expect(head).toContain('<meta name="robots" content="noindex">');
        expect(head).not.toContain('rel="alternate"');
        expect(head).toContain(`<title>${lang === "zh" ? "玩什么 · 大温这两周去哪玩" : "What&#39;s On · Greater Vancouver"}</title>`);
      }
    }
  });

  it("keeps the first-run, event, saved-list, weekly, form, admin, offline and preview pages private from search", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    for (const lang of ["zh", "en"] as const) {
      for (const path of [`/go/e/${slugOf("vpl:2")}`, `/go/e/missing`, `/go/s/${slugOf("vpl:2")}`, "/go/weekly", "/go/submit", "/go/admin", "/go/offline", "/go/preview"]) {
        const res = await get(`${path}?lang=${lang}`);
        expect(meta(await res.text()), path).toContain('<meta name="robots" content="noindex');
      }
      for (const query of ["", "day=weekend"]) expect(meta(render(query, lang, null))).toContain('<meta name="robots" content="noindex">');
    }
  });

  it("counts an empty published view as zero, keeps the weekend's existing dates, and escapes head values", () => {
    for (const lang of ["zh", "en"] as const) {
      for (const day of ["", "day=weekend"]) {
        const head = meta(render(day, lang, { ...pub, events: [], count: 999 }));
        expect(head).not.toContain('<meta name="robots"');
        expect(head).toContain(lang === "zh" ? "：0 个活动" : ": 0 events");
      }
      const sunday = Date.parse("2026-11-15T16:00:00Z");
      expect(meta(render("day=weekend", lang, pub, sunday))).toContain(lang === "zh" ? "这个周末（11月15日）" : "This weekend (15 Nov)");
    }
    const html = documentOf({ lang: "en", body: "", head: { alternates: [['zh"<', 'https://example.com/?a=1&b="<']] } });
    expect(meta(html)).toContain('<meta name="robots" content="noindex">');
    expect(meta(html)).toContain('<link rel="alternate" hreflang="zh&#34;&#60;" href="https://example.com/?a=1&#38;b=&#34;&#60;">');
  });

  it.each([true, false])("sitemap has only the four addresses, their alternates, and lastmod only when published (%s)", async (published) => {
    if (published) await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const res = await get("/go/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
    const xml = await res.text();
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?><urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9" xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml">/);
    expect(xml.endsWith("</urlset>")).toBe(true);
    const entries = xml.split("<url>").slice(1);
    expect(entries).toHaveLength(4);
    expect(xml.split("</url>").length - 1).toBe(4);
    const expected = ["https://changle.ca/go/?lang=zh", "https://changle.ca/go/?lang=en", "https://changle.ca/go/?day=weekend&amp;lang=zh", "https://changle.ca/go/?day=weekend&amp;lang=en"];
    expect(entries.map((entry) => entry.split("<loc>")[1].split("</loc>")[0])).toEqual(expected);
    for (const [i, entry] of entries.entries()) {
      const base = `https://changle.ca/go/${i >= 2 ? "?day=weekend" : ""}`;
      expect(entry.split("<xhtml:link ").length - 1).toBe(3);
      for (const lang of ["zh", "en", "x-default"]) {
        const href = lang === "x-default" ? base : `${base}${i >= 2 ? "&amp;" : "?"}lang=${lang}`;
        expect(entry).toContain(`<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`);
      }
      if (published) expect(entry).toContain("<lastmod>2026-11-14</lastmod>");
      else expect(entry).not.toContain("<lastmod>");
    }
    expect(xml.replaceAll("&amp;", "")).not.toContain("&");
  });
});
