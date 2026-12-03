// Sharing one event (2 December 2026): its share button, its own page (/go/e/<slug>) with the link's
// preview, and the calendar file of one event or of the saved list. Hand-made events, no network.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";
import { renderEventPage, renderPage, renderPlan, SCRIPT } from "../src/page";
import { LIVE_KEY } from "../src/publish";
import { calendarOf, SLUG_JS, slugOf } from "../src/share";
import { addDays, vanParts } from "../src/time";
import worker from "../src/worker";
import { WEATHER_KEY, type Weather } from "../src/weather";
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
const page = (slug: string, lang: "zh" | "en" = "zh", p: Published | null = pub) => renderEventPage(p, slug, lang, NOW, weather);

describe("an event's short name (slugOf)", () => {
  it("is the same every time, at most 7 letters and digits, and the page's script works it out the same way", () => {
    const script = new Function(`${SLUG_JS};return slug;`)() as (id: string) => string;
    for (const id of ["tm:1", "vpl:s1", "meetup:event_317434832@meetup.com", "north-shore-tourism:圣诞市集|2026-12-05", "", "a".repeat(500)]) {
      expect(slugOf(id)).toMatch(/^[0-9a-z]{1,7}$/);
      expect(slugOf(id)).toBe(slugOf(id));
      expect(script(id)).toBe(slugOf(id));
    }
    expect(slugOf("tm:1")).not.toBe(slugOf("tm:2"));
  });
});

describe("the share buttons on the list", () => {
  it("every card and every one-name card has one, hidden until the script runs; a session under a name has none", () => {
    const html = renderPage(pub, new URLSearchParams(), "zh", NOW);
    expect(html).toContain(`data-s="${slugOf("tm:1")}"><p class="when"><span>21:00</span>`);
    const cards = (html.match(/<li class="ev[ "]/g) ?? []).length;
    const subs = (html.match(/<li class="ev sub"/g) ?? []).length;
    expect(subs).toBe(2);
    expect((html.match(/<button type="button" class="share" aria-label="分享" hidden>/g) ?? []).length).toBe(cards - subs);
    expect(renderPage(pub, new URLSearchParams(), "en", NOW)).toContain('<button type="button" class="share" aria-label="Share" hidden>');
    // what the copy says when there is no share sheet, and the line that says so
    expect(html).toContain('<p class="toast" role="status" aria-live="polite"></p>');
    expect(html).toContain("已复制，去微信粘贴");
    expect(html).toContain("MicroMessenger");
  });

  it("the saved list (想去) adds every saved event to the phone's calendar at once", () => {
    const html = renderPage(pub, new URLSearchParams(), "zh", NOW);
    expect(html).toContain('<a class="cal-all" hidden>');
    expect(html).toContain("全部加到手机日历");
    expect(html).toContain(SLUG_JS);
  });

  it("the language follows the site's without leaving an event's page", () => {
    expect(SCRIPT).toContain('if(u.pathname==="/go")u.pathname="/go/";');
  });
});

describe("an event's own page (/go/e/<slug>)", () => {
  it("its card as the day's list shows it, under its day and weather, with the link's preview", () => {
    const { status, html } = page(slugOf("tm:1"));
    expect(status).toBe(200);
    expect(html).toContain("<title>深夜演出 · 玩什么</title>");
    expect(html).toContain(`<link rel="canonical" href="https://changle.ca/go/e/${slugOf("tm:1")}">`);
    expect(html).toContain('<meta property="og:title" content="深夜演出 · 玩什么">');
    expect(html).toContain('<meta property="og:description" content="11/14 周六 21:00 · Commodore Ballroom · 温哥华市 · 在 Commodore 舞厅的现场演出。">');
    // its own picture, over https; and it's still not for search engines (docs/briefs/events.md)
    expect(html).toContain('<meta property="og:image" content="https://img.example/late.jpg">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain('<div class="head"><h2>今天 11月14日 周六</h2><p><span class="wx">');
    expect(html).toContain('<h3 class="title"><a href="https://example.com/e" target="_blank" rel="noopener noreferrer">深夜演出</a></h3>');
    // back to the list, and the same page in English
    expect(html).toContain('<a href="/go/?lang=zh">‹ 玩什么</a>');
    expect(html).toContain(`<a class="lang" href="/go/e/${slugOf("tm:1")}?lang=en" data-lang="en" lang="en">English</a>`);
    // the saved list works here too
    expect(html).toContain('data-today="2026-11-14"');
    expect(html).toContain('<dialog id="saved"');
  });

  it("buttons to the organiser's page, to the phone's calendar and to share it on; the rest of its day", () => {
    const { html } = page(slugOf("tm:1"));
    const slug = slugOf("tm:1");
    expect(html).toContain(`<div class="acts" data-s="${slug}" data-d="2026-11-14" data-w="21:00" data-t="深夜演出" data-v="Commodore Ballroom · 温哥华市">`);
    expect(html).toContain('<a class="btn" href="https://example.com/e" target="_blank" rel="noopener noreferrer">去 Ticketmaster 看详情</a>');
    expect(html).toContain(`<a class="btn2" href="/go/e/${slug}.ics?lang=zh">`);
    expect(html).toContain('<button type="button" class="btn2 share" hidden>');
    expect(html).toContain('<p class="day-all"><a href="/go/?lang=zh">看今天的全部 4 个活动</a></p>');
    const en = page(slug, "en").html;
    expect(en).toContain(">See it on Ticketmaster</a>");
    expect(en).toContain('<p class="day-all"><a href="/go/?lang=en">All 4 events today</a></p>');
  });

  it("one name's sessions that day as one card, and its other days through a search", () => {
    const { html } = page(slugOf("vpl:s2"));
    expect(html).toContain(`<li class="ev grp" data-s="${slugOf("vpl:s1")}"`);
    expect((html.match(/<li class="ev sub"/g) ?? []).length).toBe(2);
    expect(html).toContain('<p class="also-days"><a href="/go/?lang=zh&#38;q=Family+Storytime">以后几天也有：11/21 周六</a></p>');
    expect(html).toContain("<title>家庭故事时间 · 玩什么</title>");
    // no picture of its own: the site's, and a small preview
    expect(html).toContain('<meta property="og:image" content="https://changle.ca/og/default.png">');
    expect(html).toContain('<meta name="twitter:card" content="summary">');
  });

  it("on for weeks: shown on the first day listed, its own card", () => {
    const { status, html } = page(slugOf("ubc:5"));
    expect(status).toBe(200);
    expect(html).toContain("<h2>今天 11月14日 周六</h2>");
    expect(html).toContain(`data-id="ubc:5"`);
  });

  it("over, changed at its source, or never listed: a 404 that says so, with the way to what's on", () => {
    for (const slug of [slugOf("tm:gone"), slugOf("tm:never"), "zzzzzzz"]) {
      const { status, html } = page(slug);
      expect(status).toBe(404);
      expect(html).toContain("这个活动已经结束了，或者主办方改了它的信息，清单上找不到了。");
      expect(html).toContain('<a class="btn" href="/go/?lang=zh">看看大温这两周还有什么</a>');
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

describe("a saved list as a page (/go/s/<slug>,…, 3 December 2026)", () => {
  const slugs = [slugOf("tm:1"), slugOf("vpl:s3"), slugOf("ubc:5"), "zzzzzzz"];

  it("its events by day, each card with its heart; all to the calendar at once; sent on as this page", () => {
    const { status, html } = renderPlan(pub, slugs, "zh", NOW, weather);
    expect(status).toBe(200);
    expect(html).toContain("<title>想去清单（3 个活动） · 玩什么</title>");
    expect(html).toContain('<meta property="og:description" content="11/14 深夜演出；11/14 Lantern Walk；11/21 家庭故事时间">');
    expect([...html.matchAll(/<section class="part"><h3>([^<]+)/g)].map((m) => m[1].trim())).toEqual(["今天 11月14日 周六", "11月21日 周六"]);
    expect(html).toContain(`<a class="btn" href="/go/e/${slugs.join(",")}.ics?lang=zh">`);
    expect(html).toContain(`data-u="/go/s/${slugs.join(",")}" data-t="想去清单（3 个活动）" data-w="" data-v="深夜演出、Lantern Walk、家庭故事时间">`);
    expect((html.match(/class="save"/g) ?? []).length).toBe(3);
    expect(html).toContain('<div id="saved"'.replace("div", "dialog"));
    const none = renderPlan(pub, ["zzzzzzz"], "zh", NOW);
    expect(none.status).toBe(404);
    expect(none.html).toContain("这份清单里的活动都已经结束了");
  });

  it("the saved list sends its link, and its copied text ends with it", () => {
    const html = renderPage(pub, new URLSearchParams(), "zh", NOW);
    expect(html).toContain('<button type="button" class="share-plan" hidden>');
    expect(html).toContain("发清单链接给朋友");
    expect(html).toContain('function plan(){return location.origin+"/go/s/"+');
    expect(html).toContain('(zh?"一起看：":"All of them: ")+plan()');
    // a share button sends its own page when it names one
    expect(html).toContain('location.origin+(c.getAttribute("data-u")||"/go/e/"+c.getAttribute("data-s"))');
  });

  it("served at /go/s/…; anything else there isn't a list", async () => {
    const day = vanParts(Date.now()).date;
    const live: Published = { ...pub, runId: day, from: day, to: addDays(day, 13), events: [ev({ id: "tm:soon", title: "Soon", start: `${addDays(day, 1)}T19:00:00-07:00` })] };
    await env.CACHE.put(LIVE_KEY, JSON.stringify(live));
    const get = (path: string) => worker.fetch(new Request(`https://changle.ca${path}`) as Request<unknown, IncomingRequestCfProperties>, env);
    const res = await get(`/go/s/${slugOf("tm:soon")},zzzzzzz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("想去清单（1 个活动）");
    expect((await get("/go/s/")).status).toBe(404);
    expect((await get(`/go/s/${Array.from({ length: 31 }, () => "a").join(",")}`)).status).toBe(404);
    await env.CACHE.delete(LIVE_KEY);
  });
});

describe("the filters last used (3 December 2026)", () => {
  it("offered back on a page without filters, by the script, in the page's language; not on a filtered one", () => {
    const html = renderPage(pub, new URLSearchParams(), "zh", NOW);
    const chip = html.match(/<p class="lastf" hidden data-labels="([^"]+)">/);
    expect(chip).not.toBeNull();
    const labels = JSON.parse(chip![1].replace(/&#34;/g, '"').replace(/&#38;/g, "&"));
    expect(labels.cat.family).toBe("亲子家庭");
    expect(labels.area.richmond).toBe("列治文");
    expect(labels.price).toEqual({ free: "免费", "20": "$20 以内" });
    expect(html).toContain('var K="changle.go.filters.v1"');
    const filtered = renderPage(pub, new URLSearchParams("area=richmond"), "zh", NOW);
    expect(filtered).not.toContain('class="lastf"');
    // where they're kept: the script runs on every page with the filters
    expect(filtered).toContain('var K="changle.go.filters.v1"');
    // it still keeps them: its script runs where the chip is, and the filtered page's links lead back to one
    const en = renderPage(pub, new URLSearchParams(), "en", NOW).match(/<p class="lastf" hidden data-labels="([^"]+)">/)![1];
    expect(JSON.parse(en.replace(/&#34;/g, '"').replace(/&#38;/g, "&")).cat.social).toBe("Social & Meetups");
  });
});
