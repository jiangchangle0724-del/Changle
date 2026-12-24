// 本周末去哪玩 (/go/weekly, 3 December 2026): this weekend's picks as pictures for WeChat and
// Xiaohongshu. Hand-made events, no network: the pictures' pass-through is given its answers.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import names from "../dist/names.json";
import { slugOf } from "../src/share";
import { pictureOf, QR_WEEKEND, renderWeekly, weeklyPicks } from "../src/weekly";
import worker from "../src/worker";
import type { PublicEvent, Published } from "../src/types";

const base: PublicEvent = {
  id: "x",
  title: "",
  titleZh: null,
  summaryZh: null,
  summaryEn: null,
  start: "2026-12-05T10:00:00-07:00",
  end: null,
  allDay: false,
  timeTBD: false,
  status: "scheduled",
  venue: null,
  address: null,
  area: "vancouver",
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
  updatedAt: "2026-12-03T13:01:00Z",
};
let n = 0;
const ev = (e: Partial<PublicEvent>): PublicEvent => ({ ...base, id: `tm:${++n}`, imageUrl: `https://img.example/${n}.jpg`, venue: `Hall ${n}`, ...e });
const events: PublicEvent[] = [
  ev({ id: "tm:lights", title: "Festival of Lights", titleZh: "灯光节", start: "2026-12-01", end: "2027-01-03", allDay: true, category: "festivals", venue: "VanDusen Botanical Garden" }),
  ev({ id: "tm:market", title: "Christmas Market", titleZh: "圣诞市集", start: "2026-12-05T11:00:00-07:00", end: "2026-12-05T19:00:00-07:00", category: "festivals", isFree: true, area: "north-shore" }),
  ev({ id: "tm:market2", title: "Christmas Market", start: "2026-12-06T11:00:00-07:00", category: "festivals", area: "north-shore" }),
  ev({ id: "tm:brunch", title: "Holiday Brunch", start: "2026-12-06T11:00:00-07:00", category: "food", priceMin: 35 }),
  ev({ id: "tm:show1", title: "Nutcracker", start: "2026-12-05T18:30:00-07:00", category: "shows", priceMin: 37, area: "burnaby" }),
  ev({ id: "tm:show2", title: "Jazz Night", start: "2026-12-05T20:00:00-07:00", category: "shows", area: "richmond" }),
  ev({ id: "tm:show3", title: "Choir", start: "2026-12-06T15:00:00-07:00", category: "shows", area: "surrey" }),
  ev({ id: "tm:talk", title: "A Lecture on Lights", start: "2026-12-05T13:00:00-07:00", category: "arts", area: "langley" }),
  ev({ id: "vpl:story", title: "Storytime", start: "2026-12-05T10:30:00-07:00", category: "family", area: "tri-cities" }),
  ev({ id: "tm:pass", title: "Season Pass 2026", start: "2026-12-05", allDay: true, category: "outdoors" }),
  ev({ id: "tm:pack", title: "12 Ticket Flex Pack", start: "2026-09-19", end: "2027-04-01", allDay: true, category: "outdoors" }),
  // a concert "until February": a series of dates, not a place to go this weekend
  ev({ id: "tm:series", title: "Candlelight Concerts", start: "2026-02-14", end: "2027-02-13", category: "shows" }),
  // Thursday, and Friday's morning: not the weekend
  ev({ id: "tm:thu", title: "Thursday Thing", start: "2026-12-03T19:00:00-07:00", category: "shows" }),
  // (and Thursday night's, over at four on Friday)
  ev({ id: "tm:thu-night", title: "Thursday Guest List", start: "2026-12-03T23:00:00-07:00", end: "2026-12-04T04:00:00-07:00", category: "festivals", isFree: true }),
  ev({ id: "tm:fri-am", title: "Friday Morning", start: "2026-12-04T09:00:00-07:00", category: "festivals" }),
  ev({ id: "tm:fri-pm", title: "Friday Night Lights", start: "2026-12-04T19:00:00-07:00", category: "festivals", area: "langley", featured: true }),
  ev({ id: "tm:gone", title: "Cancelled Thing", start: "2026-12-05T12:00:00-07:00", status: "cancelled", category: "festivals" }),
];
const pub: Published = { runId: "2026-12-03", generatedAt: "2026-12-03T13:01:36Z", from: "2026-12-03", to: "2026-12-16", count: events.length, events };
const WEDNESDAY = Date.parse("2026-12-03T05:00:00Z"); // 22:00 on Wednesday 2 December in Vancouver
const weather = { fetchedAt: "2026-12-03T04:05:00Z", days: { "2026-12-05": { kind: "rain" as const, hi: 8, lo: 4 }, "2026-12-06": { kind: "cloudy" as const, hi: 9, lo: 3 } } };

describe("the weekend's picks", () => {
  const { days, picks, more, total } = weeklyPicks(pub, WEDNESDAY, "zh");

  it("this weekend's days: Friday's evening, Saturday and Sunday; what runs through it counts", () => {
    expect(days).toEqual(["2026-12-04", "2026-12-05", "2026-12-06"]);
    const all = [...picks, ...more].map((p) => p.t);
    expect(all).not.toContain("Thursday Thing");
    expect(all).not.toContain("Thursday Guest List");
    expect(all).not.toContain("Friday Morning");
    expect(all).not.toContain("Cancelled Thing");
    // a pass, a pack of tickets, a series "until February": not outings
    for (const t of ["Season Pass 2026", "12 Ticket Flex Pack", "Candlelight Concerts"]) expect(all).not.toContain(t);
    expect(total).toBe(12);
  });

  it("Steve's featured first, a name once with how many sessions, a talk and a library's program last, a kind twice at most", () => {
    expect(picks[0].t).toBe("Friday Night Lights");
    const market = picks.find((p) => p.t === "圣诞市集")!;
    expect(market).toMatchObject({ w: "周六 11:00–19:00 等 2 场", p: "Hall 2 · 北岸", $: "免费", f: true, c: "festivals", img: `/go/img/${slugOf("tm:market")}` });
    expect(market.cap).toBe("圣诞市集｜周六 11:00–19:00 等 2 场｜Hall 2 · 北岸｜免费");
    expect(picks.find((p) => p.t === "灯光节")).toMatchObject({ w: "整个周末（至 1/3）", p: "VanDusen Botanical Garden · 温哥华市" });
    expect(picks.filter((p) => p.c === "shows")).toHaveLength(2);
    const rank = (t: string) => [...picks, ...more].find((p) => p.t === t)!.r;
    expect(rank("A Lecture on Lights")).toBeGreaterThan(rank("Holiday Brunch"));
    expect(rank("Storytime")).toBeGreaterThan(rank("A Lecture on Lights"));
    // the third show waits, for want of room for a kind's third
    expect(more.map((p) => p.t)).toEqual(["Choir"]);
    expect(picks.length).toBeLessThanOrEqual(8);
    // the pictures run by time, what runs through the weekend last; the cover takes the best ranked
    expect(picks.at(-1)!.t).toBe("灯光节");
    expect(picks.find((p) => p.t === "Friday Night Lights")!.r).toBe(0);
  });

  it("no weekend left in what's published: nothing to pick", () => {
    expect(weeklyPicks({ ...pub, to: "2026-12-03" }, WEDNESDAY, "zh").picks).toEqual([]);
  });
});

describe("the page", () => {
  const html = renderWeekly(pub, "zh", WEDNESDAY, weather);
  const data = JSON.parse(html.match(/<script type="application\/json" id="weekly-data">(.*?)<\/script>/s)![1]);

  it("the picks to tick (12 at most), the caption to copy, the data the pictures are drawn from", () => {
    expect(html).toContain("<title>本周末精选图 · 玩什么</title>");
    expect(html).toMatch(/<a class="round" href="\/go\/\?lang=zh&#38;day=weekend" aria-label="[^"]*本周末[^"]*">/);
    expect(html).toContain(`<input type="checkbox" name="pick" value="${slugOf("tm:fri-pm")}" checked>`);
    expect(html).toContain('<button type="button" class="btn2 copy-cap">复制配文</button>');
    expect(html).toMatch(/<textarea readonly rows="12" aria-label="配文">本周末去哪玩｜大温 12月4日–6日 精选 \d 个\n\n1\. /);
    expect(html).toContain("#温哥华周末");
    expect(data).toMatchObject({ lang: "zh", title: "本周末去哪玩", span: "12月4日–6日", weather: "周六 有雨 4–8° · 周日 阴 3–9°", total: 12 });
    expect(data.qr).toEqual(QR_WEEKEND);
    // a long-pressed picture can be saved (the page's rule leaves nothing else to select)
    expect(html).toContain("-webkit-touch-callout:default");
    for (const m of html.matchAll(/<script>(.*?)<\/script>/gs)) expect(() => new Function(m[1])).not.toThrow();
    // drawn by the deploy's own script (src/client/weekly.ts)
    expect(renderWeekly(pub, "zh", WEDNESDAY, weather)).toContain(`<script type="module" src="/go/a/${names.weekly}"></script>`);
    expect(renderWeekly(pub, "en", WEDNESDAY, weather)).toContain("Copy the caption");
    expect(renderWeekly(null, "zh", WEDNESDAY)).toContain("第一轮还没跑完");
  });

  it("the QR code: 29 by 29, with its three corner squares", () => {
    expect(QR_WEEKEND).toHaveLength(29);
    for (const row of QR_WEEKEND) expect(row).toMatch(/^[01]{29}$/);
    const finder = ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"];
    finder.forEach((f, i) => {
      expect(QR_WEEKEND[i].slice(0, 7)).toBe(f);
      expect(QR_WEEKEND[i].slice(22)).toBe(f);
      expect(QR_WEEKEND[22 + i].slice(0, 7)).toBe(f);
    });
  });

  it("served at /go/weekly, not for search engines", async () => {
    const res = await worker.fetch(new Request("https://changle.ca/go/weekly?lang=zh") as Request<unknown, IncomingRequestCfProperties>, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
  });
});

describe("an event's picture through this Worker", () => {
  const answer = (body: BodyInit | null, headers: Record<string, string>, status = 200) => (async () => new Response(body, { status, headers })) as unknown as typeof fetch;

  it("a listed event's own JPEG, PNG, WebP, GIF or AVIF, kept a day", async () => {
    const asked: string[] = [];
    const f = (async (url: string) => {
      asked.push(url);
      return new Response("jpeg bytes", { headers: { "content-type": "image/jpeg; charset=binary", "content-length": "10" } });
    }) as unknown as typeof fetch;
    const res = await pictureOf({ ...pub, events: [{ ...events[0], imageUrl: "http://img.example/lights.jpg" }] }, slugOf("tm:lights"), f);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(await res.text()).toBe("jpeg bytes");
    // over https
    expect(asked).toEqual(["https://img.example/lights.jpg"]);
  });

  it("the lighter one where its host makes one; the picture itself if that doesn't come", async () => {
    const banner = "https://doavub8d2uzrx.cloudfront.net/media/images/events/x/img-banner/a.png";
    const light = "https://dcm1eeuyachdi.cloudfront.net/fit-in/800x800/filters:format(jpeg)/media/images/events/x/img-banner/a.png";
    const listed = { ...pub, events: [{ ...events[0], imageUrl: banner }] };
    const asked: string[] = [];
    const both = (async (url: string) => {
      asked.push(url);
      return new Response(url === light ? "small" : "big", { headers: { "content-type": url === light ? "image/jpeg" : "image/png" } });
    }) as unknown as typeof fetch;
    expect(await (await pictureOf(listed, slugOf("tm:lights"), both)).text()).toBe("small");
    expect(asked).toEqual([light]);
    asked.length = 0;
    const lightGone = (async (url: string) => {
      asked.push(url);
      return url === light ? new Response("gone", { status: 403 }) : new Response("big", { headers: { "content-type": "image/png" } });
    }) as unknown as typeof fetch;
    const res = await pictureOf(listed, slugOf("tm:lights"), lightGone);
    expect([res.status, res.headers.get("content-type"), await res.text()]).toEqual([200, "image/png", "big"]);
    expect(asked).toEqual([light, banner]);
  });

  it("not an SVG (it could carry a script), not a page, not too big, not a failure; nothing for a slug not listed", async () => {
    for (const f of [
      answer("<svg/>", { "content-type": "image/svg+xml" }),
      answer("<html>", { "content-type": "text/html" }),
      answer("x", { "content-type": "image/png", "content-length": "9000000" }),
      answer("x", { "content-type": "image/png" }, 404),
    ])
      expect((await pictureOf(pub, slugOf("tm:lights"), f)).status).toBe(404);
    expect((await pictureOf(pub, "zzzzzzz", answer("x", { "content-type": "image/png" }))).status).toBe(404);
    expect((await pictureOf(null, slugOf("tm:lights"), answer("x", { "content-type": "image/png" }))).status).toBe(404);
  });
});
