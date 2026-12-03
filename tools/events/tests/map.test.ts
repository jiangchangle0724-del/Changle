// The map (3 December 2026): ?view=map shows the same events as the list by place, on Leaflet with
// OpenStreetMap's tiles; a button at the foot of the screen goes between the two. Hand-made events
// with coordinates (src/geo.ts), no network.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import leafletJs from "leaflet/dist/leaflet.js?raw";
import { renderPage } from "../src/page";
import { slugOf } from "../src/share";
import { LEAFLET_CSS, LEAFLET_JS, LEAFLET_VERSION } from "../src/vendor/leaflet";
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
const ev = (e: Partial<PublicEvent>): PublicEvent => ({ ...base, ...e });
const at = { lat: 49.2844923, lon: -123.1203305 };
const events: PublicEvent[] = [
  ev({ id: "tm:1", title: "Carols", titleZh: "圣诞颂歌", start: "2026-12-05T19:00:00-07:00", venue: "Christ Church Cathedral", address: "690 Burrard St", ...at, isFree: true }),
  ev({ id: "tm:2", title: "Organ <Hour>", start: "2026-12-05T12:00:00-07:00", venue: "Christ Church Cathedral", address: "690 Burrard St", ...at }),
  // the same place by another name, a few metres off: one place, named as most of its events name it
  ev({ id: "tm:3", title: "Choir", start: "2026-12-05T15:00:00-07:00", venue: "Cathedral Hall", address: "690 Burrard St", lat: 49.28451, lon: -123.12035 }),
  ev({ id: "tm:4", title: "Gala", start: "2026-12-05T20:00:00-07:00", venue: "Orpheum", address: "601 Smithe St", lat: 49.2797, lon: -123.1205, area: "vancouver" }),
  // nowhere to put it
  ev({ id: "tm:5", title: "Somewhere", start: "2026-12-05T18:00:00-07:00", venue: "Vancouver" }),
  ev({ id: "tm:6", title: "Sunday Brunch", start: "2026-12-06T11:00:00-07:00", venue: "Orpheum", address: "601 Smithe St", lat: 49.2797, lon: -123.1205 }),
  // over by the evening
  ev({ id: "tm:7", title: "Morning Run", start: "2026-12-05T08:00:00-07:00", end: "2026-12-05T09:00:00-07:00", venue: "Orpheum", lat: 49.2797, lon: -123.1205 }),
];
const pub: Published = { runId: "2026-12-05", generatedAt: "2026-12-05T13:01:36Z", from: "2026-12-05", to: "2026-12-18", count: events.length, events };
const MORNING = Date.parse("2026-12-05T16:00:00Z"); // 09:00 on Saturday 5 December in Vancouver: the run at 08:00 is over
const render = (query: string, lang: "zh" | "en" = "zh") => renderPage(pub, new URLSearchParams(query), lang, MORNING);
const dataOf = (html: string) => JSON.parse(html.match(/<script type="application\/json" id="map-data">(.*?)<\/script>/s)![1]) as { places: { name: string; lat: number; lon: number; where: string; map: string; events: { s: string; t: string; w: string; d: string; f: boolean }[] }[] };

describe("the map's library", () => {
  it("is Leaflet as the package has it, served from here, for a year (a new version, a new address)", async () => {
    expect(LEAFLET_VERSION).toBe("1.9.4");
    expect(LEAFLET_JS).toBe(leafletJs);
    // (a stylesheet comes to a test empty: its copy is checked by what it starts with; npm run vendor writes both)
    expect(LEAFLET_CSS.startsWith("/* required styles */")).toBe(true);
    expect(LEAFLET_CSS).toContain(".leaflet-pane");
    const js = await worker.fetch(new Request(`https://changle.ca/go/assets/leaflet-${LEAFLET_VERSION}.js`) as Request<unknown, IncomingRequestCfProperties>, env);
    expect(js.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(js.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(await js.text()).toBe(leafletJs);
    const css = await worker.fetch(new Request(`https://changle.ca/go/assets/leaflet-${LEAFLET_VERSION}.css`) as Request<unknown, IncomingRequestCfProperties>, env);
    expect(css.headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect((await worker.fetch(new Request("https://changle.ca/go/assets/leaflet-1.9.3.js") as Request<unknown, IncomingRequestCfProperties>, env)).status).toBe(404);
  });
});

describe("between the list and the map", () => {
  it("a button at the foot of the screen, a link that keeps the day, the filters and the search", () => {
    expect(render("day=2026-12-05&cat=shows")).toContain('<a class="fab" href="/go/?lang=zh&#38;cat=shows&#38;view=map">');
    expect(render("day=2026-12-06")).toContain('<a class="fab" href="/go/?lang=zh&#38;day=2026-12-06&#38;view=map">');
    expect(render("day=weekend", "en")).toContain('<a class="fab" href="/go/?lang=en&#38;day=weekend&#38;view=map">');
    expect(render("q=carols")).toContain('<a class="fab" href="/go/?lang=zh&#38;q=carols&#38;view=map">');
    const map = render("view=map&day=2026-12-06");
    expect(map).toContain('<a class="fab" href="/go/?lang=zh&#38;day=2026-12-06">');
    // the day chips and the search keep the map
    expect(map).toContain('href="/go/?lang=zh&#38;day=2026-12-07&#38;view=map"');
    expect(map).toContain('<input type="hidden" name="view" value="map">');
    // only the map's page loads Leaflet
    expect(map).toContain(`<link rel="stylesheet" href="/go/assets/leaflet-${LEAFLET_VERSION}.css"><script src="/go/assets/leaflet-${LEAFLET_VERSION}.js" defer></script>`);
    expect(render("day=2026-12-06")).not.toContain("/go/assets/leaflet");
  });
});

describe("the map's style and the cards' address links", () => {
  // 3 December 2026 (Steve's screenshot): the map's ".map{height:min(68vh,640px)}" also took each
  // card's address link (a.map), a tall dark box under every address on every list
  it("the map has a class of its own; no rule of the map's reaches a card's a.map", () => {
    const map = render("view=map");
    expect(map).toContain('<div id="map" class="mapview" role="region"');
    const list = render("");
    expect(list).toContain('<a class="map" href="https://www.google.com/maps/search/');
    const css = list.match(/<style>([\s\S]*?)<\/style>/)![1];
    // a rule whose selector starts with ".map" (".map{", ".map.leaflet-…", ".map .leaflet-…"), not .map-off, .map-note, .mapwrap
    expect(css.match(/(^|[\n,{}])\.map(?=[{.\s])/g)).toBeNull();
    expect(css).toContain(".mapview{height:min(68vh,640px);background:var(--dusk)}");
  });
});

describe("the map's page", () => {
  it("the day's events by place, what's over by now left out; how many name no place", () => {
    const html = render("view=map");
    const { places } = dataOf(html);
    expect(places.map((p) => [p.name, p.events.map((e) => e.t)])).toEqual([
      ["Christ Church Cathedral", ["Organ <Hour>", "Choir", "圣诞颂歌"]],
      ["Orpheum", ["Gala"]],
    ]);
    expect(places[0]).toMatchObject({ lat: 49.2844923, lon: -123.1203305, where: "690 Burrard St · 温哥华市", map: "https://www.google.com/maps/search/?api=1&query=Christ%20Church%20Cathedral%2C%20690%20Burrard%20St" });
    expect(places[0].events[2]).toEqual({ s: slugOf("tm:1"), t: "圣诞颂歌", w: "19:00", d: "", f: true });
    expect(html).toContain('<p class="map-note">地图上 4 个活动，在 2 个地方；另有 1 个没写地点，清单里有。</p>');
    expect(html).toMatch(/<div class="head"><h2>今天 12月5日 周六<\/h2><p>5 个活动<\/p><\/div>/);
    // nothing in the data can close its script tag early
    expect(html).not.toContain("Organ <Hour>");
    expect(html).toContain("Organ \\u003cHour>");
    // without script: the places, listed, each event to its own page
    expect(html).toContain(`<details class="more pl"><summary>按地点看（2 个地方）</summary>`);
    expect(html).toContain(`<li><a href="/go/e/${slugOf("tm:1")}?lang=zh">19:00 圣诞颂歌</a></li>`);
    expect(html).toContain('<p class="map-off">地图要打开 JavaScript 才能看，下面按地点列出。</p>');
    // the map's tiles and the places' coordinates, said where they're from
    expect(html).toContain('地图 © <a href="https://www.openstreetmap.org/copyright"');
    expect(html).toContain("Open Government Licence – British Columbia");
  });

  it("the weekend: each event with its day; a search: what's found, by place", () => {
    const wk = dataOf(render("view=map&day=weekend", "en")).places;
    expect(wk.find((p) => p.name === "Orpheum")!.events.map((e) => [e.d, e.w, e.t])).toEqual([
      ["Sat 5 Dec", "8 pm", "Gala"],
      ["Sun 6 Dec", "11 am", "Sunday Brunch"],
    ]);
    const found = dataOf(render("view=map&q=brunch")).places;
    expect(found.map((p) => p.events.map((e) => e.t))).toEqual([["Sunday Brunch"]]);
    expect(render("view=map&q=brunch")).toContain("<h2>搜索「brunch」</h2>");
  });

  it("the card over the map and the script that draws it; the button that finds you", () => {
    const html = render("view=map", "en");
    expect(html).toContain('<div class="mapcard" hidden role="dialog" aria-labelledby="mapcard-h">');
    expect(html).toContain('<button type="button" class="x" aria-label="Close">');
    expect(html).toContain("Open in a maps app");
    expect(html).toContain("tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(html).toContain("navigator.geolocation.getCurrentPosition");
    // with reduced motion nothing glides
    expect(html).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(html).toContain("zoomAnimation:!still");
    // every script on the page parses
    for (const m of html.matchAll(/<script>(.*?)<\/script>/gs)) expect(() => new Function(m[1])).not.toThrow();
  });
});
