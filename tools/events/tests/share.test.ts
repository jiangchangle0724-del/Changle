// Sharing one event: its own page (/go/e/<slug>) with the link's preview, a saved list as a page
// (/go/s/…), and the calendar file of one event or of the list. Hand-made events, no network.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";
import { renderEventPage, renderPlan } from "../src/hub";
import { LIVE_KEY } from "../src/publish";
import { calendarOf, slugOf } from "../src/share";
import { addDays, vanParts } from "../src/time";
import type { PublicEvent, Published } from "../src/types";
import { WEATHER_KEY, type Weather } from "../src/weather";
import worker from "../src/worker";
import { ev, sheetOf, tickets } from "./made";

const story = (id: string, start: string, venue: string): PublicEvent =>
  ev({ id, title: "Family Storytime", titleZh: "家庭故事时间", summaryZh: "适合 0-5 岁幼儿的故事时间。", start, venue, area: "vancouver", category: "family", isFree: true, tags: ["free"], sourceName: "Vancouver Public Library", url: `https://vpl.example/${id}` });

const events: PublicEvent[] = [
  ev({
    id: "tm:1",
    title: "Late Show",
    titleZh: "深夜演出",
    summaryZh: "在 Commodore 舞厅的现场演出。",
    summaryEn: "A live show at the Commodore.",
    start: "2026-11-14T21:00:00-07:00",
    end: "2026-11-15T02:00:00-07:00",
    venue: "Commodore Ballroom",
    address: "868 Granville St, Vancouver, BC",
    area: "vancouver",
    category: "shows",
    priceMin: 35.5,
    imageUrl: "http://img.example/late.jpg",
  }),
  story("vpl:s1", "2026-11-14T10:00:00-07:00", "Central Library"),
  story("vpl:s2", "2026-11-14T13:30:00-07:00", "Kitsilano Branch"),
  story("vpl:s3", "2026-11-21T10:00:00-07:00", "Central Library"),
  ev({ id: "ubc:5", title: "Lantern Walk", start: "2026-11-01", end: "2026-11-30", allDay: true, venue: "VanDusen Garden", area: "vancouver", category: "festivals", isFree: true }),
  ev({ id: "tm:gone", title: "Last Week", start: "2026-11-07T19:00:00-07:00" }),
];
const pub: Published = { runId: "2026-11-14", generatedAt: "2026-11-14T13:01:36Z", from: "2026-11-14", to: "2026-11-27", count: events.length, events };
const NOW = Date.parse("2026-11-14T16:00:00Z"); // 09:00 on Saturday 14 November in Vancouver
const weather: Weather = { fetchedAt: "2026-11-14T15:05:00Z", days: { "2026-11-14": { code: 61, hi: 9, lo: 4, rain: 80 } } };
/** What these ids' short names were on the first day they were shared. */
const KNOWN = ["lplewj", "sevsjh", "1d6cnn2"];
const page = (slug: string, lang: "zh" | "en" = "zh", p: Published | null = pub) => renderEventPage(p, slug, lang, NOW, weather);

describe("an event's short name (slugOf)", () => {
  it("is the same every time, at most 7 letters and digits, whatever the id", () => {
    for (const id of ["tm:1", "vpl:s1", "meetup:event_317434832@meetup.com", "north-shore-tourism:圣诞市集|2026-12-05", "", "a".repeat(500)]) {
      expect(slugOf(id)).toMatch(/^[0-9a-z]{1,7}$/);
      expect(slugOf(id)).toBe(slugOf(id));
    }
    expect(slugOf("tm:1")).not.toBe(slugOf("tm:2"));
    // the links already shared, and the lists people have kept since November, still find theirs
    expect(["tm:1", "vpl:2", "ubc:5"].map(slugOf)).toEqual(KNOWN);
  });
});

describe("an event's own page (/go/e/<slug>)", () => {
  it("its sheet over its day with the city at its hour, and the link's preview", () => {
    const { status, html } = page(slugOf("tm:1"));
    expect(status).toBe(200);
    expect(html).toContain("<title>深夜演出 · 玩什么</title>");
    expect(html).toContain(`<link rel="canonical" href="https://changle.ca/go/e/${slugOf("tm:1")}">`);
    expect(html).toContain('<meta property="og:title" content="深夜演出 · 玩什么">');
    expect(html).toContain('<meta property="og:description" content="11/14 周六 晚上 9:00 · Commodore Ballroom · 温哥华市 · 在 Commodore 舞厅的现场演出。">');
    // its own picture, over https; and it's still not for search engines (docs/briefs/events.md)
    expect(html).toContain('<meta property="og:image" content="https://img.example/late.jpg">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="robots" content="noindex">');
    // the sheet: open without script, closed by a link to its day
    const sheet = sheetOf(html);
    expect(html).toContain('<dialog open class="sheet" id="s-one">');
    expect(sheet).toContain('<a class="x" href="/go/?lang=zh" data-close aria-label="关上">');
    expect(sheet).toContain('<h2 class="one-name">深夜演出</h2><p class="one-orig" lang="en">Late Show</p><p class="one-sum">在 Commodore 舞厅的现场演出。</p>');
    // under it the day it's on, its hour on the city, its ticket among the first
    expect(html).toContain('data-sky="night"');
    expect(html).toContain("/go/a/v1/city/w-s/35.webp");
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    expect(tickets(html)).toContain("深夜演出");
  });

  it("when, where and how much, with the way there; the organiser's page, the phone's calendar, a friend", () => {
    const slug = slugOf("tm:1");
    const sheet = sheetOf(page(slug).html);
    expect(sheet).toContain("<b>晚上 9:00 <span>到 凌晨 2:00</span></b><small>今天 11月14日 周六</small>");
    expect(sheet).toContain(`<a href="https://www.google.com/maps/search/?api=1&#38;query=${encodeURIComponent("Commodore Ballroom, 868 Granville St, Vancouver")}" target="_blank" rel="noopener noreferrer">`);
    expect(sheet).toContain("<b>Commodore Ballroom</b><small>868 Granville St · 温哥华市</small>");
    expect(sheet).toContain('<b class="">$35.50 起</b><small>舞台演出</small>');
    expect(sheet).toContain('<a class="btn wide" href="https://example.com/e" target="_blank" rel="noopener noreferrer"><span>去 Ticketmaster 买票</span>');
    expect(sheet).toContain(`<a class="act" href="/go/e/${slug}.ics?lang=zh">`);
    expect(sheet).toContain('<button type="button" class="act" data-do="share">');
    const en = sheetOf(page(slug, "en").html);
    expect(en).toContain("<span>Tickets on Ticketmaster</span>");
    expect(en).toContain("A live show at the Commodore.");
    // free: nothing to buy
    expect(sheetOf(page(slugOf("vpl:s1")).html)).toContain("<span>去温哥华公共图书馆看详情</span>");
  });

  it("one name's other sessions, each to its own page; the city's picture when it has none", () => {
    const { html } = page(slugOf("vpl:s2"));
    const sheet = sheetOf(html);
    expect(sheet).toContain("<h3>还有 2 场</h3>");
    expect([...sheet.matchAll(/<li><a href="\/go\/e\/(\w+)\?lang=zh" data-s="\w+"><b>([^<]+)<\/b><small>([^<]+)/g)].map((m) => [m[1], m[2], m[3]])).toEqual([
      [slugOf("vpl:s1"), "11/14 周六 上午 10:00", "Central Library · 温哥华市"],
      [slugOf("vpl:s3"), "11/21 周六 上午 10:00", "Central Library · 温哥华市"],
    ]);
    expect(html).toContain('<meta property="og:image" content="https://changle.ca/go/a/v1/og.jpg">');
    // with no picture of its own, its kind's toy
    expect(sheet).toContain('<div class="hero"><img class="toy" src="/go/a/v1/toy/family.webp"');
  });

  it("on for weeks: over today, and until when", () => {
    const { status, html } = page(slugOf("ubc:5"));
    expect(status).toBe(200);
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    expect(sheetOf(html)).toContain("<b>天天都在 <span>到 11/30</span></b>");
  });

  it("over, changed at its source, or never listed: a 404 that says so, over what's on now", () => {
    for (const slug of [slugOf("tm:gone"), slugOf("tm:never"), "zzzzzzz"]) {
      const { status, html } = page(slug);
      expect(status).toBe(404);
      expect(sheetOf(html)).toContain("这个活动已经结束了，或者主办方改了它的信息。");
      expect(sheetOf(html)).toContain('<a class="btn" href="/go/?lang=zh" data-close>看看现在有什么</a>');
      expect(tickets(html).length).toBeGreaterThan(0);
      expect(html).not.toContain('property="og:');
    }
    expect(page(slugOf("tm:1"), "zh", null).status).toBe(404);
  });
});

describe("the calendar file of one event or of the saved list", () => {
  const props = (ics: string) => ics.split("\r\n").filter((l) => /^(SUMMARY|DESCRIPTION|X-WR-CALNAME|UID):/.test(l));

  it("the Chinese names first on the Chinese page, the source's own in the description; null when none is listed", () => {
    const one = calendarOf(pub, [slugOf("tm:1")], "zh", new Date(NOW))!;
    expect(props(one)).toContain("X-WR-CALNAME:深夜演出");
    expect(props(one)).toContain("SUMMARY:深夜演出");
    expect(one).toContain("DESCRIPTION:Late Show\\n在 Commodore 舞厅的现场演出。");
    const two = calendarOf(pub, [slugOf("tm:1"), slugOf("vpl:s1"), "zzzzzzz"], "en", new Date(NOW))!;
    expect(props(two)).toEqual(expect.arrayContaining(["X-WR-CALNAME:What's On · Saved", "SUMMARY:Late Show", "SUMMARY:Family Storytime"]));
    expect((two.match(/BEGIN:VEVENT/g) ?? []).length).toBe(2);
    expect(calendarOf(pub, ["zzzzzzz"], "zh", new Date(NOW))).toBeNull();
    expect(calendarOf(null, [slugOf("tm:1")], "zh", new Date(NOW))).toBeNull();
  });
});

describe("GET /go/e/…", () => {
  const get = (path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://changle.ca${path}`, { headers }) as Request<unknown, IncomingRequestCfProperties>, env);
  // tomorrow in Vancouver, whenever the test runs
  const today = vanParts(Date.now()).date;
  const soon = ev({ id: "tm:soon", title: "Soon Show", titleZh: "快到的演出", start: `${addDays(today, 1)}T19:00:00-07:00`, venue: "Orpheum", area: "vancouver" });
  const live: Published = { runId: today, generatedAt: `${today}T13:01:36Z`, from: today, to: addDays(today, 13), count: 1, events: [soon] };
  afterEach(async () => {
    await env.CACHE.delete(LIVE_KEY);
    await env.CACHE.delete(WEATHER_KEY);
  });

  it("the page, in the language asked for or the browser's; a 404 for one not listed", async () => {
    await env.CACHE.put(LIVE_KEY, JSON.stringify(live));
    const res = await get(`/go/e/${slugOf("tm:soon")}`, { "accept-language": "en-CA" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(await res.text()).toContain("<title>Soon Show · What&#39;s On</title>");
    expect(await (await get(`/go/e/${slugOf("tm:soon")}?lang=zh`)).text()).toContain("<title>快到的演出 · 玩什么</title>");
    expect((await get("/go/e/zzzzzzz")).status).toBe(404);
    // not a slug: not this page
    expect((await get("/go/e/Not-A-Slug")).status).toBe(404);
  });

  it("the calendar file: one event, or several at once; a 404 when none is listed", async () => {
    await env.CACHE.put(LIVE_KEY, JSON.stringify(live));
    const res = await get(`/go/e/${slugOf("tm:soon")}.ics?lang=zh`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(await res.text()).toContain("SUMMARY:快到的演出");
    expect(await (await get(`/go/e/${slugOf("tm:soon")},zzzzzzz.ics?lang=en`)).text()).toContain("SUMMARY:Soon Show");
    const none = await get("/go/e/zzzzzzz.ics");
    expect(none.status).toBe(404);
    expect(await none.text()).toContain("这些活动已经不在清单上了");
  });
});

describe("a saved list as a page (/go/s/<slug>,…)", () => {
  const slugs = [slugOf("tm:1"), slugOf("vpl:s3"), slugOf("ubc:5"), "zzzzzzz"];

  it("its tickets in the order of their days, kept or put in the calendar at once, sent on as this page", () => {
    const { status, html } = renderPlan(pub, slugs, "zh", NOW, weather);
    expect(status).toBe(200);
    const sheet = sheetOf(html);
    expect(html).toContain("<title>朋友约你去这 3 场 · 玩什么</title>");
    expect(html).toContain('<meta property="og:description" content="11/14 深夜演出；11/14 Lantern Walk；11/21 家庭故事时间">');
    expect(html).toContain(`<link rel="canonical" href="https://changle.ca/go/s/${slugs.join(",")}">`);
    expect([...sheet.matchAll(/<li class="stub" data-s="(\w+)" data-day="([\d-]+)">/g)].map((m) => [m[1], m[2]])).toEqual([
      [slugOf("tm:1"), "2026-11-14"],
      [slugOf("ubc:5"), "2026-11-14"],
      [slugOf("vpl:s3"), "2026-11-21"],
    ]);
    expect(sheet).toContain(`href="/go/e/${slugs.join(",")}.ics?lang=zh"`);
    expect(sheet).toContain('data-do="keep-all"');
    expect(sheet).toContain('data-do="share-plan"');
    expect((sheet.match(/class="save"/g) ?? []).length).toBe(3);
    expect(sheetOf(renderPlan(pub, slugs.slice(0, 1), "en", NOW).html)).toContain("1 thing to go to together");
    const none = renderPlan(pub, ["zzzzzzz"], "zh", NOW);
    expect(none.status).toBe(404);
    expect(none.html).toContain("这份票夹里的活动都已经结束了。");
  });

  it("served at /go/s/…; anything else there isn't a list", async () => {
    const day = vanParts(Date.now()).date;
    const live: Published = { ...pub, runId: day, from: day, to: addDays(day, 13), events: [ev({ id: "tm:soon", title: "Soon", start: `${addDays(day, 1)}T19:00:00-07:00` })] };
    await env.CACHE.put(LIVE_KEY, JSON.stringify(live));
    const get = (path: string) => worker.fetch(new Request(`https://changle.ca${path}`) as Request<unknown, IncomingRequestCfProperties>, env);
    const res = await get(`/go/s/${slugOf("tm:soon")},zzzzzzz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("朋友约你去这 1 场");
    expect((await get("/go/s/")).status).toBe(404);
    expect((await get(`/go/s/${Array.from({ length: 31 }, () => "a").join(",")}`)).status).toBe(404);
    await env.CACHE.delete(LIVE_KEY);
  });
});
