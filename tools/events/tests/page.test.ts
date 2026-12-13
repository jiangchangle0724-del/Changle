// The page at changle.ca/go: one day at a time, filtered by category, area and price, in Chinese or
// English, with everything from a source escaped. Hand-made events, no network.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import siteTokens from "../../../site/src/styles/tokens.css?raw";
import { CSS, pickLang, renderPage, SCRIPT, shell, TOKENS, weekendOf } from "../src/page";
import { esc } from "../src/labels";
import { picKey } from "../src/pictures";
import { slugOf } from "../src/share";
import { LIVE_KEY } from "../src/publish";
import worker from "../src/worker";
import type { PublicEvent, Published } from "../src/types";

const base: PublicEvent = {
  id: "x",
  title: "",
  titleZh: null,
  summaryZh: null,
  summaryEn: null,
  start: "2026-11-14T10:00:00-07:00",
  end: null,
  allDay: false,
  timeTBD: false,
  status: "scheduled",
  venue: null,
  address: null,
  area: null,
  areaCheck: false,
  category: null,
  tags: [],
  priceMin: null,
  isFree: null,
  lang: "en",
  url: "https://example.com/e",
  imageUrl: null,
  sourceName: "Ticketmaster",
  featured: false,
  updatedAt: "2026-11-14T13:01:00Z",
};
const ev = (e: Partial<PublicEvent>): PublicEvent => ({ ...base, ...e });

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
const titles = (html: string) => [...html.matchAll(/<h3 class="title"[^>]*>(.*?)<\/h3>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
/** The titles before the first fold, and those in each fold. */
const parts = (html: string) => html.split('<details class="more"').map(titles);
const count = (html: string) => (html.match(/<h2>.*?<\/h2><p>(\d+) (个活动|events?)/) ?? [])[1];
const chips = (html: string, row: string) =>
  [...(html.match(new RegExp(`<nav class="row" aria-label="${row}">(.*?)</nav>`))?.[1] ?? "").matchAll(/<a class="chip"[^>]*>(.*?)<\/a>/g)].map((m) =>
    m[1].replace(/<span class="n">(\d+)<span class="vh">[^<]*<\/span><\/span>/, " $1"),
  );

describe("the page", () => {
  it("opens on today, in time order, with the ones running since an earlier day folded below", () => {
    const html = render();
    expect(html).toContain('<html lang="zh-CN" data-lang="zh" data-today="2026-11-14">');
    expect(html).not.toContain('<meta name="robots"');
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    // timed by time, then all day, then time to be announced; the night before ended at 2 am
    expect(parts(html)).toEqual([["Family Storytime", "春节书法课", "Late Show", "Craft Fair", "&#60;script&#62;alert(1)&#60;/script&#62;"], ["Lantern Walk"]]);
    expect(html).toContain("还有 1 个活动这几天一直在办");
    expect(html).not.toContain("Night Before");
    expect(count(html)).toBe("6");
  });

  it("in the evening, what's already over today is folded last", () => {
    const html = render("", "zh", pub, EVENING);
    // the storytime and the calligraphy class are over; the late show is still to come
    expect(parts(html)).toEqual([["Late Show", "Craft Fair", "&#60;script&#62;alert(1)&#60;/script&#62;"], ["Lantern Walk"], ["Family Storytime", "春节书法课"]]);
    expect(html).toContain("今天早些时候的 2 个（已经结束或开始很久了）");
    expect(count(html)).toBe("6");
    // only today: the same events on another day aren't folded as over
    expect(render("", "en", pub, EVENING)).toContain("2 earlier today");
  });

  it("shows what people need to decide, in the page's language", () => {
    const html = render();
    expect(html).toContain('<p class="when"><span>10:30</span><span>至 11:15</span><button type="button" class="save" aria-pressed="false" aria-label="加到想去" hidden>');
    // a night that ends by 5 am ends at a time, not on a day
    expect(html).toContain('<p class="when"><span>21:00</span><span>至 02:00</span><button type="button" class="save"');
    // the street, not the city, province and postcode the area already says; it opens a map
    expect(html).toContain('<p class="place">Kensington Branch · 温哥华市<span class="addr"><a class="map" href="https://www.google.com/maps/search/?api=1&#38;query=');
    expect(html).toContain(`query=${encodeURIComponent("Kensington Branch, 1428 Cedar Cottage Mews, Vancouver, British Columbia, V5N 5Z6, Canada")}" target="_blank" rel="noopener noreferrer">1428 Cedar Cottage Mews<span class="vh">（地图）</span></a></span></p>`);
    expect(html).toContain('<span class="free">免费</span><span>亲子家庭</span><span>温哥华公共图书馆</span>');
    expect(html).toContain("<span>$35.50 起</span><span>舞台演出</span><span>Ticketmaster</span>");
    expect(html).toContain('<p class="when"><span>进行中</span><span>至 11/30</span><button type="button" class="save"');
    expect(html).toContain("<span>中英双语</span>");
    // an English title on the Chinese page is marked, so it's read in an English voice
    expect(html).toContain('<h3 class="title" lang="en"><a href="https://example.com/e" target="_blank" rel="noopener noreferrer">Late Show</a></h3>');
    expect(html).toContain('<h3 class="title"><a href="https://example.com/e" target="_blank" rel="noopener noreferrer">春节书法课</a></h3>');
    const en = render("lang=en", "en");
    expect(en).toContain('<html lang="en" data-lang="en" data-today="2026-11-14">');
    expect(en).toContain("<h2>Today, Sat 14 Nov</h2>");
    expect(en).toContain('<p class="when"><span>10:30 am</span><span>to 11:15 am</span><button type="button" class="save"');
    expect(en).toContain('<span class="free">Free</span><span>Family &#38; Kids</span><span>Vancouver Public Library</span>');
    expect(en).toContain('<h3 class="title" lang="zh-CN">');
    expect(en).toContain("1 more running since an earlier day");
  });

  it("on the Chinese page: the name in Chinese, the source's own under it, and the sentence on what it is", () => {
    const zhOne = ev({
      id: "vpl:9",
      title: "PAWS 4 Stories",
      titleZh: "与狗狗共读故事",
      summaryZh: "孩子们和治疗犬一对一练习朗读，培养阅读的信心。",
      start: "2026-11-14T15:00:00-07:00",
      venue: "West Point Grey Branch",
      area: "vancouver",
    });
    const p = { ...pub, events: [...events, zhOne], count: events.length + 1 };
    const zh = render("", "zh", p);
    expect(zh).toContain('<h3 class="title"><a href="https://example.com/e" target="_blank" rel="noopener noreferrer">与狗狗共读故事</a></h3><p class="orig" lang="en">PAWS 4 Stories</p><p class="sum">孩子们和治疗犬一对一练习朗读，培养阅读的信心。</p>');
    // the English page: the source's own name only, and no Chinese sentence
    const en = render("", "en", p);
    expect(titles(en)).toContain("PAWS 4 Stories");
    expect(en).not.toContain("与狗狗共读故事");
    expect(en).not.toContain("孩子们和治疗犬");
    // no Chinese name yet: the source's, with no second line
    expect(zh).toContain('<h3 class="title" lang="en"><a href="https://example.com/e" target="_blank" rel="noopener noreferrer">Late Show</a></h3><p class="place">');
  });

  it("shows the source's picture over https, lazily and without saying where it's shown; none when there's none", () => {
    const withPic = [
      ev({ ...events[0], imageUrl: "http://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg" }),
      ev({ ...events[1], imageUrl: "javascript:alert(1)" }),
      ev({ ...events[2], imageUrl: 'https://img.example/a"b.png' }),
    ];
    const html = render("", "zh", { ...pub, events: withPic, count: 3 });
    const pics = [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]).sort();
    // (and none for the javascript: one). Ticketmaster's is light as it comes; another site's, with
    // no smaller one of its own, is asked for through /go/pic (12 December 2026), itself to fall back on
    expect(pics).toEqual([
      `<img class="pic" src="/go/pic/${picKey('https://img.example/a"b.png')}" data-full="https://img.example/a&#34;b.png" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`,
      '<img class="pic" src="https://s1.ticketm.net/dam/a/1/x_RETINA_PORTRAIT_16_9.jpg" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">',
    ]);
  });

  it("a picture whose host makes a lighter one is asked for lighter, with the picture itself to fall back on", () => {
    // Showpass's banners are 1.4 MB PNGs (10 December 2026); its own thumbnails' host fits them in 800 x 800
    const banner = "https://doavub8d2uzrx.cloudfront.net/media/images/events/showpass-events/img-banner/de1c12cc-e41.png";
    const html = render("", "zh", { ...pub, events: [ev({ ...events[0], imageUrl: banner })], count: 1 });
    expect(html).toContain(
      `<img class="pic" src="https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/images/events/showpass-events/img-banner/de1c12cc-e41.png" data-full="${banner}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`,
    );
    // the page's own script puts the picture itself back if the lighter one doesn't come, once
    expect(SCRIPT).toContain('var f=t.getAttribute("data-full");if(f){t.removeAttribute("data-full");t.src=f;return}');
  });

  it("links only to web pages and escapes what the sources wrote", () => {
    const evil = ev({ id: "x:9", title: "A", venue: '<img src=x onerror="1">', address: "<b>1 Main</b>, X", summaryZh: "<i>hi</i>", sourceName: "<s>src</s>" });
    const html = render("", "zh", { ...pub, events: [evil] });
    expect(html).not.toMatch(/<img|<b>|<i>|<s>/);
    expect(html).toContain("&#60;img src=x onerror=&#34;1&#34;&#62;");
    expect(html).toContain('<p class="sum">&#60;i&#62;hi&#60;/i&#62;</p>');
    expect(render()).not.toContain("<script>alert(1)</script>");
    expect(render()).not.toContain("javascript:");
  });

  it("filters by day, category, area and price, with each choice's count", () => {
    const sat = render("day=2026-11-21");
    expect(sat).toContain("<h2>11月21日 周六</h2>");
    expect(parts(sat)).toEqual([["Saturday Match"], ["Lantern Walk"]]);
    expect(sat).toContain('href="/go/?lang=zh&#38;day=2026-11-21" aria-current="date"');

    expect(chips(render(), "分类")).toEqual(["全部分类", "舞台演出 1", "吃喝市集 1", "文化展览 1", "节日庆典 1", "亲子家庭 1"]);
    expect(chips(render(), "地区")).toEqual(["全部地区", "温哥华市 3", "列治文 2"]);
    expect(chips(render(), "价格")).toEqual(["价格不限", "免费 3", "$20 以内 4"]);
    expect(render("lang=en", "en")).toContain("$20 or less");

    expect(parts(render("cat=family"))).toEqual([["Family Storytime"]]);
    expect(parts(render("area=richmond"))).toEqual([["春节书法课", "Craft Fair"]]);
    expect(parts(render("price=free"))).toEqual([["Family Storytime", "春节书法课"], ["Lantern Walk"]]);
    expect(parts(render("price=20"))).toEqual([["Family Storytime", "春节书法课", "Craft Fair"], ["Lantern Walk"]]);
    expect(chips(render("area=richmond"), "价格")).toEqual(["价格不限", "免费 1", "$20 以内 2"]);
    expect(render("cat=family")).toContain("清除筛选");
    expect(render()).not.toContain("清除筛选");
  });

  it("every count is what its link shows", () => {
    for (const query of ["", "day=2026-11-21", "area=richmond", "cat=family&price=20", "price=free&area=vancouver"]) {
      const html = render(query);
      // (a chosen chip's link takes the choice off again, so only the others are checked)
      const links = [...html.matchAll(/<a class="(?:chip|dayc[^"]*)" href="([^"]+)">(?:(?!<\/a>).)*?<span class="n">(\d+)<span class="vh">/g)];
      expect(links.length, query).toBeGreaterThan(3);
      for (const [, link, n] of links) {
        const target = new URLSearchParams(link.replace(/&#38;/g, "&").replace(/^\/go\/\?/, ""));
        expect(count(renderPage(pub, target, "zh", NOW)), `${query} → ${link}`).toBe(n);
      }
    }
  });

  it("keeps to the published days and our own names, and says when nothing matches", () => {
    for (const q of ["day=2026-12-25", "day=2026-11-13", "day=2026-11-31", "day=2026-11-99", "day=tomorrow", "cat=gaming", "area=seattle", "price=10"]) {
      const html = render(q);
      expect(html, q).toContain("<h2>今天 11月14日 周六</h2>");
      expect(html, q).not.toContain("清除筛选");
    }
    const none = render("cat=nightlife&area=richmond");
    expect(none).toContain('<p class="empty">这天没有符合的活动。');
    expect(none).toContain('<a href="/go/?lang=zh">清除筛选</a>');
  });

  it("says so when the runs have stopped, rather than showing an old list as today's", () => {
    expect(render()).not.toContain('class="stale"');
    expect(render("", "zh", pub, Date.parse("2026-11-15T16:00:00Z"))).not.toContain('class="stale"');
    expect(render("", "zh", pub, Date.parse("2026-11-16T16:00:00Z"))).toContain("这几天没有更新，下面是 11月14日 抓到的");
    expect(render("", "en", pub, Date.parse("2026-11-29T16:00:00Z"))).toContain("No update for a few days");
  });

  it("carries the language in every link, and switches it keeping the view", () => {
    const html = render("day=2026-11-21&cat=outdoors");
    expect(html).toContain('<a class="lang" href="/go/?lang=en&#38;day=2026-11-21&#38;cat=outdoors" data-lang="en" lang="en">English</a>');
    // every link people follow (the head's manifest and icon aren't: they're for the phone)
    for (const m of html.matchAll(/<a\b[^>]*\shref="(\/go[^"]*)"/g)) expect(m[1]).toMatch(/^\/go\/(submit)?\?lang=(zh|en)/);
    // and the way to send an event in
    expect(html).toContain('<a href="/go/submit?lang=zh">知道一个活动清单上没有？投稿给我们</a>');
    expect(render("", "en")).toContain('<a class="lang" href="/go/?lang=zh" data-lang="zh" lang="zh-CN">中文</a>');
  });

  it("offers the calendar feed for the category and area shown, and says what it keeps", () => {
    const html = render("cat=family&area=vancouver&price=free&day=2026-11-21");
    expect(html).toContain("订阅到手机日历，每天自动更新（只含亲子家庭 · 温哥华市 · 免费）：");
    expect(html).toContain('href="webcal://changle.ca/go/api/events.ics?cat=family&#38;area=vancouver&#38;tag=free"');
    expect(html).toContain(`href="https://calendar.google.com/calendar/render?cid=${encodeURIComponent("webcal://changle.ca/go/api/events.ics?cat=family&area=vancouver&tag=free")}"`);
    expect(render()).toContain('href="webcal://changle.ca/go/api/events.ics"');
    expect(render("", "en")).toContain("Subscribe in your calendar and it updates every day: ");
  });

  it("before the first run, or with nothing published, says so", () => {
    expect(render("", "zh", null)).toContain("第一轮还没跑完，过一会儿再来看");
    expect(render("", "en", null)).toContain("the first run isn't done yet");
    const empty = render("", "en", { ...pub, events: [], count: 0 });
    expect(empty).toContain("Nothing matches on this day.");
    expect(empty).not.toContain("From .");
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

  it("uses changle.ca's own colors and sizes (site/src/styles/tokens.css)", () => {
    expect(siteTokens.length).toBeGreaterThan(1000);
    for (const [name, value] of Object.entries(TOKENS)) {
      const m = siteTokens.match(new RegExp(`\\n\\s*${name}:\\s*([^;]+);`));
      expect(m?.[1].trim(), name).toBe(value);
    }
  });
});

describe("GET /go", () => {
  const get = (path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://changle.ca${path}`, { headers }) as Request<unknown, IncomingRequestCfProperties>, env);
  afterEach(async () => {
    await env.CACHE.delete(LIVE_KEY);
  });

  it("serves the page from what's published, in the language asked for or the browser's own", async () => {
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const res = await get("/go/?area=richmond", { "accept-language": "en-CA,en;q=0.9" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(res.headers.get("vary")).toBe("Accept-Language");
    expect(await res.text()).toMatch(/<html lang="en" data-lang="en" data-today="\d{4}-\d{2}-\d{2}">/);
    expect(await (await get("/go/?lang=zh", { "accept-language": "en-CA" })).text()).toMatch(/<html lang="zh-CN" data-lang="zh" data-today="\d{4}-\d{2}-\d{2}">/);
  });

  it("before the first run: the page says so", async () => {
    const res = await get("/go/");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("第一轮还没跑完");
  });

  it("the bare address moves to /go/: passed on from WeChat it gains ?from=…, and changle.ca/go?… isn't routed here", async () => {
    const res = await get("/go");
    expect([res.status, res.headers.get("location"), res.headers.get("cache-control")]).toEqual([301, "/go/", "public, max-age=86400"]);
    // (what a test or the Worker's own address can still send with a query keeps it)
    expect((await get("/go?day=weekend&lang=en")).headers.get("location")).toBe("/go/?day=weekend&lang=en");
    // only the bare address: the page itself, an event's page and the list stay where they are
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    for (const path of ["/go/", "/go/?lang=en", "/go/api/events"]) expect((await get(path)).status, path).toBe(200);
    // and only for reading
    const post = await worker.fetch(new Request("https://changle.ca/go", { method: "POST" }) as Request<unknown, IncomingRequestCfProperties>, env);
    expect(post.status).toBe(405);
  });
});

describe("the page's look (29 November 2026)", () => {
  it("free is a tag of its own, first; the start time stands out; a wide screen has every filter in the side column", () => {
    const html = render();
    expect(html).toContain('<p class="facts"><span class="free">免费</span><span>亲子家庭</span>');
    expect(html).toContain(".when span:first-child{color:var(--moon);font-size:var(--text-md);font-weight:600}");
    // the same choices twice: as menus for a phone, and always shown for a wide screen (CSS picks one)
    expect([...html.matchAll(/<nav class="group" aria-label="(.*?)"><h3>/g)].map((m) => m[1])).toEqual(["分类", "地区", "价格"]);
    expect(html).toContain('<div class="side"><form class="find"');
    expect(html).toContain('</form><nav class="days"');
    expect(html).toMatch(/<\/div><div class="list"><div class="head">/);
  });

  const at = (title: string, extra: Partial<PublicEvent> = {}) => ev({ id: `luma:${title}`, title, start: "2026-11-14T19:00:00-07:00", venue: "The Pearl", area: "vancouver", category: "shows", sourceName: "Luma", ...extra });

  it("the three filters are one row of menus, the one chosen lit and named", () => {
    const html = render();
    expect([...html.matchAll(/<details class="pick" name="filter"><summary>(.*?)<span class="caret"/g)].map((m) => m[1])).toEqual(["分类", "地区", "价格"]);
    expect(render("cat=shows")).toContain('<summary class="on">舞台演出<span class="vh"> (分类)</span><span class="caret" aria-hidden="true"></span></summary>');
    expect(render("area=richmond", "en")).toContain('<summary class="on">Richmond<span class="vh"> (Area)</span>');
  });

  it("the day's own events come by part of the day, each part with how many", () => {
    const heads = [...render().matchAll(/<section class="part"><h3>(.*?)<span class="n">(\d+)/g)].map((m) => `${m[1]} ${m[2]}`);
    expect(heads).toEqual(["上午 1", "下午 1", "晚上 1", "全天 1", "时间待定 1"]);
    expect([...render("", "en").matchAll(/<section class="part"><h3>(.*?)<span/g)].map((m) => m[1])).toEqual(["Morning", "Afternoon", "Evening", "All day", "Time to be announced"]);
  });

  it("a picture several different events share (a library's banner) isn't shown; a show's own poster on each date is", () => {
    const banner = "https://vpl.example/banner.png";
    const poster = "https://img.example/nutcracker.jpg";
    const list = [
      ...["Babytime", "Family Storytime", "LEGO Club"].map((t, i) => ev({ id: `vpl:${i}`, title: t, start: "2026-11-14T10:00:00-07:00", imageUrl: banner, sourceName: "Vancouver Public Library" })),
      ev({ id: "tm:a", title: "The Nutcracker", start: "2026-11-14T19:00:00-07:00", imageUrl: poster }),
      ev({ id: "tm:b", title: "The Nutcracker", start: "2026-11-15T19:00:00-07:00", imageUrl: poster }),
      ev({ id: "tm:c", title: "The Nutcracker", start: "2026-11-16T19:00:00-07:00", imageUrl: poster }),
    ];
    const html = render("", "zh", { ...pub, events: list, count: list.length });
    expect(html).not.toContain(banner);
    expect(html).toContain(`<img class="pic" src="/go/pic/${picKey(poster)}" data-full="${poster}"`);
  });

  it("a place named by its street is said once, and that's the map's link", () => {
    const html = render("", "zh", { ...pub, events: [at("Open Mic", { venue: "322 Water St", address: "322 Water St., Vancouver, BC" })], count: 1 });
    expect(html).toContain('<p class="place"><a class="map" href="https://www.google.com/maps/search/?api=1&#38;query=');
    expect(html).toContain('>322 Water St<span class="vh">（地图）</span></a> · 温哥华市</p>');
    expect(html).not.toContain('class="addr"');
  });

  it("highlights: a few with their own pictures, not the libraries' programs first; only on a full day", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      i < 7
        ? ev({ id: `vpl:${i}`, title: `Program ${i}`, start: `2026-11-14T1${i}:00:00-07:00`, imageUrl: `https://vpl.example/${i}.png`, sourceName: "Vancouver Public Library", category: "family" })
        : at(`Show ${i}`, { start: `2026-11-14T1${i - 7}:30:00-07:00`, imageUrl: `https://img.example/${i}.jpg`, url: `https://example.com/${i}` }),
    );
    const html = render("", "zh", { ...pub, events: many, count: many.length });
    const cards = [...html.matchAll(/<a class="hlc" href="([^"]+)"/g)].map((m) => m[1]);
    expect(cards).toEqual(["https://example.com/7", "https://example.com/8", "https://example.com/9", "https://example.com/10", "https://example.com/11"]);
    expect(html).toContain('<section class="hl today" aria-label="看点"><h3>看点</h3>');
    // the first highlight is the page's first picture: asked for at once, ahead of the others (lazy)
    const hl = [...html.matchAll(/<a class="hlc"[^>]*><img ([^>]*)>/g)].map((m) => m[1]);
    expect(hl[0]).toBe(`src="/go/pic/${picKey("https://img.example/7.jpg")}" data-full="https://img.example/7.jpg" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer"`);
    expect(hl.slice(1).every((a) => a.includes('loading="lazy"') && !a.includes("fetchpriority"))).toBe(true);
    // a short day: no highlights, the list is short enough
    expect(render("", "zh", { ...pub, events: many.slice(0, 11), count: 11 })).not.toContain('class="hl today"');
  });

  it("what has been on for weeks gets a row of its own, the season's draws first, so Astra Lumina isn't only folded away", () => {
    const on = (id: string, title: string, category: PublicEvent["category"], start: string, end: string) =>
      ev({ id, title, category, start, end, venue: "Stanley Park", area: "vancouver", imageUrl: `https://img.example/${id}.jpg`, url: `https://example.com/${id}` });
    const list = [
      on("showpass-season:1", "Astra Lumina at Stanley Park", "shows", "2026-11-08T17:45:00-07:00", "2026-12-31T22:00:00-07:00"),
      on("showpass-season:2", "Vancouver Christmas Market 2026", "festivals", "2026-11-12T11:00:00-07:00", "2026-12-24T21:00:00-07:00"),
      on("showpass-season:3", "Ballet Vancouver's 2026/27 Season", "shows", "2026-10-01T19:00:00-07:00", "2027-05-10T21:00:00-07:00"),
      on("vpl:4", "Art in the Library", "arts", "2026-11-01T10:00:00-07:00", "2026-12-20T17:00:00-07:00"),
      on("showpass:5", "Late Show", "nightlife", "2026-11-13T22:00:00-07:00", "2026-11-14T03:00:00-07:00"),
    ];
    const html = render("", "zh", { ...pub, events: list, count: list.length });
    expect(html).toContain('<section class="hl ongoing" aria-label="这几周一直在办"><h3>这几周一直在办</h3>');
    // the market (a festival) before the light walk (a show); "until", not the hour it opened; no pass, no library, nothing of a night
    expect([...html.matchAll(/<a class="hlc" href="([^"]+)"[^>]*>.*?<span class="w">(.*?)<\/span>/g)].map((m) => [m[1], m[2]])).toEqual([
      ["https://example.com/showpass-season:2", "至 12/24 · Stanley Park"],
      ["https://example.com/showpass-season:1", "至 12/31 · Stanley Park"],
    ]);
    // one alone isn't a row
    expect(render("", "zh", { ...pub, events: list.slice(0, 1), count: 1 })).not.toContain('class="hl ongoing"');
  });
});

describe("searching the two weeks (?q=, 2 December 2026)", () => {
  const heads = (html: string) => [...html.matchAll(/<section class="part"><h3>(.*?)<span class="n">/g)].map((m) => m[1]);

  it("finds every word in either language over all the days shown, by day, without what's over", () => {
    expect(titles(render("q=storytime"))).toEqual(["Family Storytime"]);
    expect(titles(render("q=春节"))).toEqual(["春节书法课"]);
    expect(titles(render("q=免费")).sort()).toEqual(["Family Storytime", "Lantern Walk", "春节书法课"].sort());
    // a week ahead, under its own day
    const match = render("q=match");
    expect(titles(match)).toEqual(["Saturday Match"]);
    expect(heads(match)).toEqual(["11月21日 周六"]);
    // what has ended by now isn't found (the night before, over at 02:00)
    expect(titles(render("q=hollywood"))).toEqual([]);
  });

  it("says what was searched and how many, offers to clear it, and when nothing's found, words to try", () => {
    const html = render("q=storytime");
    expect(html).toContain("<h2>搜索「storytime」</h2><p>1 个活动 · ");
    expect(html).toContain('href="/go/?lang=zh">清除搜索</a>');
    const none = render("q=hollywood", "en");
    expect(none).toContain("Nothing found.");
    expect(none).toContain('<a class="chip" href="/go/?lang=en&#38;q=christmas">christmas</a>');
  });

  it("escapes what was typed, keeps it in the language switch and the filters, and a day chip leaves the search", () => {
    const html = render("q=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain('value="&#60;script&#62;alert(1)&#60;/script&#62;"');
    const story = render("q=story");
    expect(story).toContain('href="/go/?lang=en&#38;q=story"');
    expect(story).toMatch(/<a class="chip" href="\/go\/\?lang=zh&#38;cat=family&#38;q=story"/);
    expect(story).toMatch(/<a class="dayc[^"]*" href="\/go\/\?lang=zh&#38;day=2026-11-15">/);
    expect(story).not.toContain('aria-current="date"');
  });

  it("the search box keeps the language and the filters chosen", () => {
    const html = render("cat=family&price=free", "en");
    expect(html).toContain('<form class="find" role="search" action="/go/" method="get"><input type="hidden" name="lang" value="en"><input type="hidden" name="cat" value="family"><input type="hidden" name="price" value="free">');
    expect(html).toContain('<input id="q" type="search" name="q" value=""');
  });
});

describe("想去, the events someone saves (2 December 2026)", () => {
  it("each event says what the saved list keeps of it, with a heart the script shows", () => {
    const html = render();
    expect(html).toContain(`<li class="ev" data-id="vpl:2" data-d="2026-11-14" data-e="2026-11-14" data-v="Kensington Branch · 温哥华市" data-s="${slugOf("vpl:2")}">`);
    // running since an earlier day: kept as seen today, gone after its last day
    expect(html).toContain(`<li class="ev" data-id="ubc:5" data-d="2026-11-14" data-e="2026-11-30" data-v="VanDusen Garden · 温哥华市" data-s="${slugOf("ubc:5")}">`);
    expect((html.match(/<button type="button" class="save" aria-pressed="false" aria-label="加到想去" hidden>/g) ?? []).length).toBe((html.match(/<li class="ev"/g) ?? []).length);
  });

  it("the top bar opens the list in a sheet; the sheet copies it as text; both hidden until the script runs", () => {
    const html = render("", "en");
    expect(html).toContain('<span class="bar-r"><button type="button" class="saved-open" aria-haspopup="dialog" hidden>');
    expect(html).toContain('<dialog id="saved" class="sheet" aria-labelledby="saved-h">');
    expect(html).toContain('<button type="button" class="copy">Copy the list to send</button>');
    expect(html).toContain("changle.go.saved.v1");
    // before the first run there's nothing to save
    expect(render("", "zh", null)).not.toContain('class="saved-open"');
  });
});

describe("one name's several sessions as one card (2 December 2026)", () => {
  const story = (id: string, start: string, venue: string): PublicEvent =>
    ev({ id, title: "Family Storytime", titleZh: "家庭故事时间", summaryZh: "适合 0-5 岁幼儿的故事时间。", start, venue, area: "vancouver", category: "family", isFree: true, tags: ["free"], sourceName: "Vancouver Public Library", url: `https://vpl.example/${id}` });
  const many: Published = { ...pub, events: [...events, story("vpl:s1", "2026-11-14T10:00:00-07:00", "Central Library"), story("vpl:s2", "2026-11-14T13:30:00-07:00", "Kitsilano Branch"), story("vpl:s3", "2026-11-14T10:15:00-07:00", "Britannia Branch")] };
  // (the hand-made list already has a "Family Storytime" at Kensington at 10:30: four in all)

  it("the libraries' storytime at four branches is one card: the first time, how many, each session's time, place and link", () => {
    const html = render("", "zh", many);
    expect((html.match(/<li class="ev grp"/g) ?? []).length).toBe(1);
    const card = html.match(/<li class="ev grp".*?<\/ol><p class="facts">.*?<\/li>/)![0];
    // shared as its first session (src/share.ts)
    expect(card).toContain(`<li class="ev grp" data-s="${slugOf("vpl:s1")}" data-d="2026-11-14" data-t="家庭故事时间" data-v="Central Library · 温哥华市">`);
    expect(card).toContain('<p class="when"><span>10:00</span><span>共 4 场</span><button type="button" class="share" aria-label="分享" hidden>');
    expect(card).toContain('<h3 class="title">家庭故事时间</h3><p class="orig" lang="en">Family Storytime</p><p class="sum">适合 0-5 岁幼儿的故事时间。</p>');
    expect([...card.matchAll(/<li class="ev sub" data-id="([^"]+)"[^>]*><p class="when"><span>([^<]+)<\/span><\/p><a class="go" href="([^"]+)"/g)].map((m) => [m[1], m[2], m[3]])).toEqual([
      ["vpl:s1", "10:00", "https://vpl.example/vpl:s1"],
      ["vpl:s3", "10:15", "https://vpl.example/vpl:s3"],
      ["vpl:2", "10:30", "https://example.com/e"],
      ["vpl:s2", "13:30", "https://vpl.example/vpl:s2"],
    ]);
    // each session saves on its own, under the name
    expect(card).toContain('data-v="Central Library · 温哥华市" data-t="家庭故事时间"');
    expect((card.match(/class="save"/g) ?? []).length).toBe(4);
    expect(card).toContain('<p class="facts"><span class="free">免费</span><span>亲子家庭</span><span>温哥华公共图书馆</span></p>');
    // the morning's count still counts each session
    expect(html).toMatch(/<h3>上午<span class="n">4<span class="vh">/);
  });

  it("an event of its own is still its own card, and a search's results are grouped the same way", () => {
    const html = render("", "zh", many);
    expect(titles(html)).toContain("春节书法课");
    expect((render("q=storytime", "en", many).match(/<li class="ev grp"/g) ?? []).length).toBe(1);
  });
});

describe("本周末, this weekend at once (2 December 2026)", () => {
  it("is Friday evening, Saturday and Sunday from a weekday; Saturday and Sunday on a Saturday; Sunday on a Sunday", () => {
    expect(weekendOf("2026-12-02", "2026-12-15")).toEqual({ friday: "2026-12-04", days: ["2026-12-04", "2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-04", "2026-12-15")).toEqual({ friday: "2026-12-04", days: ["2026-12-04", "2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-05", "2026-12-15")).toEqual({ friday: null, days: ["2026-12-05", "2026-12-06"] });
    expect(weekendOf("2026-12-06", "2026-12-15")).toEqual({ friday: null, days: ["2026-12-06"] });
    // only the days published
    expect(weekendOf("2026-12-02", "2026-12-05").days).toEqual(["2026-12-04", "2026-12-05"]);
  });

  it("the first chip of the day strip; its days by day, Friday only from the evening, without what's over", () => {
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
    const html = renderPage(wed, new URLSearchParams("day=weekend"), "zh", wednesday);
    expect(html).toMatch(/<nav class="days" aria-label="日期"><ul><li><a class="dayc wk" href="\/go\/\?lang=zh&#38;day=weekend" aria-current="page"><span>本周末<\/span><span class="d">11\/13–15<\/span><\/a><\/li>/);
    expect(html).toContain("<h2>本周末 11月13日–15日</h2><p>3 个活动");
    expect(titles(html)).toEqual(["Friday Night Jazz", "Saturday Market", "Sunday Run"]);
    expect([...html.matchAll(/<section class="part"><h3>([^<]+)<span class="n">/g)].map((m) => m[1])).toEqual(["周五晚上 11月13日", "周六 11月14日", "周日 11月15日"]);
    // the filters count the weekend, and keep it
    expect(html).toContain('href="/go/?lang=zh&#38;day=weekend&#38;cat=food"');
    expect(titles(renderPage(wed, new URLSearchParams("day=weekend&price=free"), "zh", wednesday))).toEqual(["Saturday Market"]);
    // a day's chip leaves the weekend
    expect(html).toContain('<a class="dayc" href="/go/?lang=zh&#38;day=2026-11-16">');
  });
});

describe("pictures that don't come, and moving between pages (3 December 2026)", () => {
  it("a picture its site won't give is left out, not shown broken; a highlight without one leaves its row", () => {
    // in the head, so it listens before the first picture asks; errors don't bubble: caught on the way down
    expect(render()).toMatch(/<head>.*<script>document\.documentElement\.addEventListener\("click",function\(\)\{\}\);document\.addEventListener\("error",.*,true\);/s);
    expect(CSS).toContain(".pic[hidden],.hl li[hidden],.hl[hidden]{display:none}");
  });

  it("a day, a filter or a search fades into the next in the browsers that can (with token timing), and not with reduced motion", () => {
    expect(CSS).toContain("@view-transition{navigation:auto}");
    expect(CSS).toContain("::view-transition-old(root),::view-transition-new(root){animation-duration:var(--dur-enter);animation-timing-function:var(--ease-out)}");
    expect(CSS).toContain("@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}");
  });
});

describe("C13: the bilingual hub and weekend in search", () => {
  const meta = (html: string) => html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
  const get = (path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://changle.ca${path}`, { headers }) as Request<unknown, IncomingRequestCfProperties>, env);
  const views = [
    { day: "", lang: "zh", n: 6, title: `大温这两周去哪玩：${events.length} 个活动 · 玩什么`, description: "温哥华、列治文、本拿比……演唱会、市集、展览、亲子，每天早上更新，中英双语，免费看。" },
    { day: "", lang: "en", n: 6, title: `Things to do in Greater Vancouver: ${events.length} events · What's On`, description: "Concerts, markets, shows, family days and more across Vancouver, Richmond, Burnaby and beyond, updated every morning, free." },
    { day: "weekend", lang: "zh", n: 5, title: "温哥华这周末去哪玩：5 个活动 · 玩什么", description: "这个周末（11月14日–15日）大温的演唱会、市集、展览、亲子活动，按时间排好，每天早上更新。" },
    { day: "weekend", lang: "en", n: 5, title: "Things to do in Vancouver this weekend: 5 events · What's On", description: "This weekend (14 Nov–15 Nov) around Greater Vancouver: concerts, markets, shows and family days, in order, updated every morning." },
  ] as const;

  afterEach(async () => {
    vi.restoreAllMocks();
    await env.CACHE.delete(LIVE_KEY);
  });

  it.each(views)("$day / $lang has its clean canonical, alternates and counted metadata", ({ day, lang, n, title, description }) => {
    const query = day ? `day=${day}&lang=${lang}` : `lang=${lang}`;
    const html = render(query, lang);
    const head = meta(html);
    const base = `https://changle.ca/go/${day ? "?day=weekend" : ""}`;
    const address = (l: string) => `${base}${day ? "&" : "?"}lang=${l}`;
    expect(head).not.toContain('<meta name="robots"');
    expect(head).toContain(`<link rel="canonical" href="${esc(address(lang))}">`);
    expect(head.split('<link rel="alternate"').length - 1).toBe(3);
    for (const l of ["zh", "en", "x-default"]) {
      expect(head).toContain(`<link rel="alternate" hreflang="${l}" href="${esc(l === "x-default" ? base : address(l))}">`);
    }
    expect(head).toContain(`<title>${esc(title)}</title>`);
    expect(head).toContain(`<meta name="description" content="${esc(description)}">`);
    for (const [property, value] of [["title", title], ["description", description], ["url", address(lang)], ["image", "https://changle.ca/og/default.png"]]) {
      expect(head).toContain(`<meta property="og:${property}" content="${esc(value)}">`);
    }
    expect(count(html)).toBe(String(n));
    for (const extra of ["from=qr", "from=singlemessage", "utm_source=x&utm_campaign=search", "isappinstalled=0"]) {
      expect(meta(render(`${query}&${extra}`, lang))).toBe(head);
    }
    if (!day) expect(meta(render(`${query}&day=2026-11-14`, lang))).toBe(head);
  });

  it("the hub's title counts the two weeks' events (its words say 这两周); the day's head still counts the day", () => {
    const later = { ...events[0], id: "x:later", start: "2026-11-20T19:00:00-08:00", end: "2026-11-20T21:00:00-08:00" };
    const html = render("lang=zh", "zh", { ...pub, events: [...events, later], count: events.length + 1 });
    expect(meta(html)).toContain(`<title>大温这两周去哪玩：${events.length + 1} 个活动 · 玩什么</title>`);
    expect(count(html)).toBe(count(render("lang=zh")));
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
      for (const query of ["", "day=weekend"]) {
        expect(meta(render(query, lang, null))).toContain('<meta name="robots" content="noindex">');
      }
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
      const html = render("day=weekend", lang, pub, sunday);
      expect(meta(html)).toContain(lang === "zh" ? "这个周末（11月15日）" : "This weekend (15 Nov)");
    }
    const html = shell("en", "/go/", "", "", { alternates: [['zh\"<', 'https://example.com/?a=1&b=\"<']] });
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
    // Balanced entries and XML-safe ampersands, checked without a regex parser.
    const entries = xml.split("<url>").slice(1);
    expect(entries).toHaveLength(4);
    expect(xml.split("</url>").length - 1).toBe(4);
    const expected = ["https://changle.ca/go/?lang=zh", "https://changle.ca/go/?lang=en", "https://changle.ca/go/?day=weekend&amp;lang=zh", "https://changle.ca/go/?day=weekend&amp;lang=en"];
    expect(entries.map((entry) => entry.split("<loc>")[1].split("</loc>")[0])).toEqual(expected);
    for (const [i, entry] of entries.entries()) {
      const base = `https://changle.ca/go/${i >= 2 ? "?day=weekend" : ""}`;
      expect(entry.split('<xhtml:link ').length - 1).toBe(3);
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
