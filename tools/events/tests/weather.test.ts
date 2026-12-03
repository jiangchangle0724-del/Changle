// The weather of the days shown (src/weather.ts): Open-Meteo's forecast read and kept, each day's in
// the day strip and the day's heading, said where it's from.
import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import raw from "./fixtures/weather/open-meteo-2026-12-02.json?raw";
import { renderPage } from "../src/page";
import { kindOf, parseWeather, refreshWeather, WEATHER_KEY, type Weather } from "../src/weather";
import worker from "../src/worker";
import type { PublicEvent, Published } from "../src/types";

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

  it("each day in the strip has its weather's icon and the highest temperature, and its words for a screen reader", () => {
    const html = page("zh");
    const today = html.match(/<a class="dayc[^>]*aria-current="date">(.*?)<\/a>/)![1];
    expect(today).toContain('<span class="wx"><svg viewBox="0 0 24 24"');
    expect(today).toMatch(/<\/svg>8°<span class="vh">，有雨 \d+–8°<\/span><\/span>/);
    expect((html.match(/<span class="wx"><svg/g) ?? []).length).toBe(14 + 1);
  });

  it("the day's heading says its weather in words; the foot says where it's from", () => {
    expect(page("en")).toMatch(/<h2>Today, Wed 2 Dec<\/h2><p><span class="wx"><svg[^]*?<\/svg>Rain \d+–8°<\/span> · 1 event/);
    expect(page("zh")).toContain('天气预报来自 <a href="https://open-meteo.com/"');
    // fog on Friday, with how likely rain is when it may come
    expect(renderPage(pub, new URLSearchParams("day=2026-12-04"), "zh", NOW, weather)).toMatch(/有雾 \d+–8°(，降雨 \d+%)?<\/span> · /);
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
