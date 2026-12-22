// The weather of the days shown (src/weather.ts): Open-Meteo's forecast read and kept, each day's over
// the city and in its list's heading, said where it's from.
import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import raw from "./fixtures/weather/open-meteo-2026-12-02.json?raw";
import { renderEventPage, renderPage } from "../src/hub";
import { slugOf } from "../src/share";
import { kindOf, parseWeather, refreshWeather, WEATHER_KEY, type Weather } from "../src/weather";
import worker from "../src/worker";
import type { PublicEvent, Published } from "../src/types";
import { dayGrid } from "../src/view/parts";
import { worldOf } from "../src/hub";

afterEach(() => vi.restoreAllMocks());
const AT = "2026-12-02T15:05:00.000Z";
// Open-Meteo's answer on 2 December 2026: rain today and tomorrow, fog on Friday
const weather = parseWeather(JSON.parse(raw), AT)!;

describe("the weather (src/weather.ts)", () => {
  it("reads Open-Meteo's days: the code, whole degrees, how likely rain is", () => {
    expect(Object.keys(weather.days)).toHaveLength(16);
    expect(weather.days["2026-12-02"]).toEqual({ code: 61, hi: 8, lo: expect.any(Number), rain: 82 });
    expect(weather.fetchedAt).toBe(AT);
    expect(parseWeather({ error: true, reason: "no" }, AT)).toBeNull();
    expect(parseWeather({ daily: { time: ["2026-12-02"], weather_code: [null], temperature_2m_max: [8], temperature_2m_min: [4] } }, AT)).toBeNull();
  });

  it("tells eight kinds of weather apart by their WMO codes", () => {
    expect([0, 2, 3, 45, 53, 61, 81, 73, 95, 42].map(kindOf)).toEqual(["clear", "partly", "cloudy", "fog", "drizzle", "rain", "rain", "snow", "storm", "cloudy"]);
  });

  it("keeps what Open-Meteo says; a failed ask keeps what was kept", async () => {
    await env.CACHE.delete(WEATHER_KEY);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(raw, { headers: { "content-type": "application/json" } }));
    expect(await refreshWeather(env, Date.parse(AT))).toBe(true);
    const kept = await env.CACHE.get<Weather>(WEATHER_KEY, "json");
    expect(kept?.days["2026-12-03"]).toMatchObject({ code: 61, rain: 93 });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("busy", { status: 503 }));
    expect(await refreshWeather(env)).toBe(false);
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("timed out"));
    expect(await refreshWeather(env)).toBe(false);
    expect((await env.CACHE.get<Weather>(WEATHER_KEY, "json"))?.fetchedAt).toBe(AT);
  });
});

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
    expect(zh).toContain('天气来自 <a href="https://open-meteo.com/"');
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
    expect((html.match(/<span class="dg-wx"><svg/g) ?? []).length).toBe(14);
    expect(html).toMatch(/今天 12月2日 周三，1 个活动，有雨 \d+–8°/);
    // Monday first: Wednesday the 2nd in the third column
    expect(html).toMatch(/日<\/li><li aria-hidden="true"><\/li><li aria-hidden="true"><\/li><li><a class="dg"/);
  });

  it("without the weather, none is shown", () => {
    const html = page("zh", null);
    expect(html).not.toContain('class="wx"');
    expect(html).not.toContain("Open-Meteo");
  });
});

describe("the status says how old the weather is", () => {
  it("when it was asked and how many days it has; null when none is kept", async () => {
    const status = async () => (await (await worker.fetch(new Request("https://changle.ca/go/api/status"), env)).json()) as { weather: unknown };
    await env.CACHE.put(WEATHER_KEY, JSON.stringify(weather));
    expect((await status()).weather).toEqual({ fetchedAt: AT, days: 16 });
    await env.CACHE.delete(WEATHER_KEY);
    expect((await status()).weather).toBeNull();
  });
});
