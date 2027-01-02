// The weather of the days shown (src/weather.ts): MET Norway's forecast read and kept, each day's over
// the city and in its list's heading, said where it's from.
import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import raw from "./fixtures/weather/met-2026-12-22.json?raw";
import { renderEventPage, renderPage } from "../src/hub";
import { lastStatus } from "../src/lastStatus";
import { slugOf } from "../src/share";
import { parseWeather, refreshWeather, WEATHER_KEY, type Weather, type WeatherKind } from "../src/weather";
import worker from "../src/worker";
import type { PublicEvent, Published } from "../src/types";
import { dayGrid } from "../src/view/parts";
import { worldOf } from "../src/hub";

afterEach(() => vi.restoreAllMocks());
// MET's answer for Vancouver at 18:44 on 22 December 2026 (cut down to what's read): a dry evening, then a week of rain
const ASKED = Date.parse("2026-12-23T01:44:00Z");
const HOUR = 3_600_000;

/** A made-up answer: each hour from `from` as [what MET calls it, °C], an hour apart. */
const hours = (from: string, list: [string, number][]) => ({
  properties: { timeseries: list.map(([symbol_code, air_temperature], i) => ({ time: new Date(Date.parse(from) + i * HOUR).toISOString(), data: { instant: { details: { air_temperature } }, next_1_hours: { summary: { symbol_code } } } })) },
});
/** A whole day from midnight in Vancouver (07:00 UTC) of `usual`, but for the hours named. */
const dayOf = (usual: string, but: Record<number, string> = {}, temp = 5) => hours("2026-12-24T07:00:00Z", Array.from({ length: 24 }, (_, h) => [but[h] ?? usual, temp]));
const kindOn24 = (answer: unknown) => parseWeather(answer, Date.parse("2026-12-24T07:05:00Z"))?.days["2026-12-24"].kind;

describe("the weather (src/weather.ts)", () => {
  it("reads MET's hours as days by Vancouver's calendar: what each is like, whole degrees", () => {
    const { days, fetchedAt } = parseWeather(JSON.parse(raw), ASKED)!;
    expect(fetchedAt).toBe("2026-12-23T01:44:00.000Z");
    expect(days).toEqual({
      "2026-12-22": { kind: "cloudy", hi: 2, lo: 2 },
      "2026-12-23": { kind: "rain", hi: 5, lo: 2 },
      "2026-12-24": { kind: "rain", hi: 7, lo: 4 },
      "2026-12-25": { kind: "rain", hi: 5, lo: 3 },
      "2026-12-26": { kind: "rain", hi: 8, lo: 2 },
      "2026-12-27": { kind: "rain", hi: 7, lo: 2 },
      "2026-12-28": { kind: "partly", hi: 7, lo: 2 },
      "2026-12-29": { kind: "rain", hi: 6, lo: 2 },
      "2026-12-30": { kind: "rain", hi: 7, lo: 3 },
      "2026-12-31": { kind: "rain", hi: 5, lo: 2 },
      // (New Year's Day, of which it has five in the morning, isn't one)
    });
    for (const junk of [null, "no", {}, { properties: { timeseries: "later" } }, { properties: { timeseries: [null, { time: "soon" }] } }]) expect(parseWeather(junk, ASKED)).toBeNull();
  });

  it("tells eight kinds of day apart, by its hours from seven to midnight", () => {
    const all: [string, WeatherKind][] = [
      ["clearsky_day", "clear"], ["fair_night", "clear"], ["partlycloudy_day", "partly"], ["cloudy", "cloudy"], ["fog", "fog"], ["lightrain", "drizzle"], ["lightrainshowers_day", "drizzle"],
      ["rain", "rain"], ["heavyrainshowers_night", "rain"], ["snow", "snow"], ["lightsleet", "snow"], ["heavyrainandthunder", "storm"],
    ];
    for (const [symbol, kind] of all) expect(kindOn24(dayOf(symbol)), symbol).toBe(kind);
    // rain before anyone's up, or for one hour, isn't a rainy day; two hours of it is, and one of thunder is a storm
    expect(kindOn24(dayOf("clearsky_day", { 2: "heavyrain", 3: "heavyrain", 4: "heavyrain" }))).toBe("clear");
    expect(kindOn24(dayOf("cloudy", { 15: "rain" }))).toBe("cloudy");
    expect(kindOn24(dayOf("cloudy", { 15: "rain", 16: "lightrain" }))).toBe("drizzle");
    expect(kindOn24(dayOf("cloudy", { 15: "rain", 21: "rain" }))).toBe("rain");
    expect(kindOn24(dayOf("fair_day", { 16: "rainshowersandthunder_day" }))).toBe("storm");
    // a foggy morning is said; half a day of sun and half of cloud is some of both
    expect(kindOn24(dayOf("fair_day", { 7: "fog", 8: "fog", 9: "fog" }))).toBe("fog");
    expect(kindOn24(dayOf("clearsky_day", Object.fromEntries(Array.from({ length: 9 }, (_, i) => [15 + i, "cloudy"]))))).toBe("partly");
  });

  it("today is what's left of it, but as warm and as cold as it has been", () => {
    const noon = Date.parse("2026-12-24T19:05:00Z");
    const night = Date.parse("2026-12-25T04:05:00Z");
    const a = parseWeather(hours("2026-12-24T19:00:00Z", [["rain", 8], ["rain", 9], ...Array.from({ length: 10 }, () => ["cloudy", 5] as [string, number])]), noon)!;
    expect(a.days["2026-12-24"]).toEqual({ kind: "rain", hi: 9, lo: 5 });
    // at nine in the evening the rain is over; it was 8° at noon (the 9° at one was only ever a forecast)
    const later = hours("2026-12-25T04:00:00Z", [["cloudy", 4], ["cloudy", 4], ["cloudy", 3]]);
    expect(parseWeather(later, night, a)!.days["2026-12-24"]).toEqual({ kind: "cloudy", hi: 8, lo: 3 });
    // the next day starts afresh, and at the very end of a day the forecast may begin with tomorrow
    const next = parseWeather(hours("2026-12-25T07:00:00Z", Array.from({ length: 24 }, () => ["snow", -1] as [string, number])), Date.parse("2026-12-25T06:59:00Z"), a)!;
    expect(next.days).toEqual({ "2026-12-24": a.days["2026-12-24"], "2026-12-25": { kind: "snow", hi: -1, lo: -1 } });
  });

  it("keeps what MET says, by its rules; a failed ask keeps what was kept", async () => {
    await env.CACHE.delete(WEATHER_KEY);
    const asked: { url: string; headers: Headers }[] = [];
    const answers = (...list: (Response | Error)[]) =>
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
        asked.push({ url: String(url), headers: new Headers(init?.headers) });
        const next = list.shift()!;
        if (next instanceof Error) throw next;
        return next;
      });
    const changed = "Wed, 23 Dec 2026 01:15:22 GMT";
    answers(new Response(raw, { headers: { "last-modified": changed } }), new Response(null, { status: 304 }), new Response("busy", { status: 503 }), new Error("timed out"), new Response("<html>"));
    const kept = () => env.CACHE.get<Weather>(WEATHER_KEY, "json");
    expect(await refreshWeather(env, ASKED)).toBe(true);
    expect((await kept())?.days["2026-12-23"]).toEqual({ kind: "rain", hi: 5, lo: 2 });
    // who's asking, and where; two decimals say enough
    expect(asked[0].headers.get("user-agent")).toBe("changle/1.0 (+https://changle.ca)");
    expect(asked[0].headers.get("if-modified-since")).toBeNull();
    expect(new URL(asked[0].url).search).toBe("?lat=49.26&lon=-123.12");
    // an hour later: only whether it has changed. It hasn't
    expect(await refreshWeather(env, ASKED + HOUR)).toBe(true);
    expect(asked[1].headers.get("if-modified-since")).toBe(changed);
    expect(await kept()).toMatchObject({ fetchedAt: "2026-12-23T02:44:00.000Z", modified: changed, days: { "2026-12-23": { kind: "rain" } } });
    for (let i = 2; i < 5; i++) expect(await refreshWeather(env, ASKED + i * HOUR)).toBe(false);
    expect((await kept())?.fetchedAt).toBe("2026-12-23T02:44:00.000Z");
  });
});

// 2 to 11 December 2026: rain today and tomorrow, fog on Friday, then clouds; nothing for the last four days
const AT = "2026-12-02T15:05:00.000Z";
const weather: Weather = {
  fetchedAt: AT,
  days: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2026-12-${String(2 + i).padStart(2, "0")}`, { kind: (["rain", "rain", "fog"] as const)[i] ?? "cloudy", hi: 8, lo: 4 + (i % 2) }])),
};

describe("the weather on the page", () => {
  const ev: PublicEvent = {
    id: "tm:1", title: "Late Show", titleZh: null, summaryZh: null, summaryEn: null, start: "2026-12-02T21:00:00-07:00", end: null, allDay: false, timeTBD: false,
    status: "scheduled", venue: "Commodore Ballroom", address: null, area: "vancouver", areaCheck: false, category: "shows", tags: [], priceMin: 30, isFree: null,
    lang: "en", url: "https://example.com/e", imageUrl: null, sourceName: "Ticketmaster", featured: false, updatedAt: AT,
  };
  const pub: Published = { runId: "2026-12-02", generatedAt: "2026-12-02T13:42:00Z", from: "2026-12-02", to: "2026-12-15", count: 1, events: [ev] };
  const NOW = Date.parse("2026-12-02T17:00:00Z");
  const page = (lang: "zh" | "en", w: Weather | null = weather) => renderPage(pub, new URLSearchParams(), lang, NOW, w);

  it("over the city and in the day's heading: its icon, its words, its lowest and highest", () => {
    const zh = page("zh");
    const wx = '<span class="wx"><svg viewBox="0 0 24 24"';
    expect(zh).toMatch(/<div class="hour"[^>]*><p class="where"><span>现在<\/span><span>·<\/span><span><span class="wx"><svg[^]*?<\/svg>有雨 \d+–8°<\/span>/);
    expect(zh.split(wx).length - 1).toBe(2);
    expect(page("en")).toMatch(/<h2>Today, Wed 2 Dec<\/h2><p><span class="wx"><svg[^]*?<\/svg>Rain \d+–8°<\/span><span>1 event<\/span>/);
    expect(zh).toContain('天气来自<a href="https://www.met.no/en"');
    // fog on Friday
    expect(renderPage(pub, new URLSearchParams("day=2026-12-04"), "zh", NOW, weather)).toMatch(/<h2>12月4日 周五<\/h2><p><span class="wx"><svg[^]*?<\/svg>有雾 \d+–8°<\/span>/);
    // the city's sky is as grey as the day (src/view/sky.ts)
    const sky = (html: string) => html.match(/style="--sky-top:(rgb[^"]+)"/)![1];
    expect(sky(zh)).not.toBe(sky(page("zh", null)));
    // and an event's own page has its day's
    expect(renderEventPage(pub, slugOf("tm:1"), "zh", NOW, weather).html).toMatch(/<\/svg>有雨 \d+–8°/);
  });

  it("each day of the calendar has its own, and in words for a screen reader", () => {
    const w = worldOf(pub, "zh", NOW, weather);
    const html = dayGrid({ lang: "zh", day: "2026-12-02", weekend: false, cat: null, area: null, price: null, q: null, map: false }, w, "2026-12-02");
    expect((html.match(/<span class="dg-wx"><svg/g) ?? []).length).toBe(10);
    expect(html).toMatch(/今天 12月2日 周三，1 个活动，有雨 \d+–8°/);
    // Monday first: Wednesday the 2nd in the third column
    expect(html).toMatch(/日<\/li><li aria-hidden="true"><\/li><li aria-hidden="true"><\/li><li><a class="dg"/);
  });

  it("without the weather, none is shown", () => {
    const html = page("zh", null);
    expect(html).not.toContain('class="wx"');
    expect(html).not.toContain("MET Norway");
  });
});

describe("the status says how old the weather is", () => {
  it("when it was asked and how many days it has; null when none is kept", async () => {
    const status = async () => ((lastStatus.at = 0), await (await worker.fetch(new Request("https://changle.ca/go/api/status"), env)).json()) as { weather: unknown };
    await env.CACHE.put(WEATHER_KEY, JSON.stringify(weather));
    expect((await status()).weather).toEqual({ fetchedAt: AT, days: 10 });
    await env.CACHE.delete(WEATHER_KEY);
    expect((await status()).weather).toBeNull();
  });
});
