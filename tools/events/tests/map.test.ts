// The map (?view=map): the same events by place, as toys on OpenStreetMap's tiles. Its library is served
// from here and asked for only when someone opens it. (The map itself is the phone's: src/client/map.ts.)
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import leafletJs from "leaflet/dist/leaflet.js?raw";
import { renderPage } from "../src/hub";
import type { Published } from "../src/types";
import { LEAFLET_CSS, LEAFLET_JS, LEAFLET_VERSION } from "../src/vendor/leaflet";
import worker from "../src/worker";
import { ev } from "./made";

const events = [ev({ id: "tm:1", title: "Carols", start: "2026-12-05T19:00:00-07:00", venue: "Christ Church Cathedral", address: "690 Burrard St", lat: 49.2844923, lon: -123.1203305, isFree: true })];
const pub: Published = { runId: "2026-12-05", generatedAt: "2026-12-05T13:01:36Z", from: "2026-12-05", to: "2026-12-18", count: events.length, events };
const MORNING = Date.parse("2026-12-05T16:00:00Z"); // 09:00 on Saturday 5 December in Vancouver
const render = (query: string, lang: "zh" | "en" = "zh") => renderPage(pub, new URLSearchParams(query), lang, MORNING);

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
  it("the dock's link keeps the day, the kind and the area; the list's leaves the map", () => {
    expect(render("day=2026-12-05&cat=shows")).toContain('<a class="dk" data-go="map" href="/go/?lang=zh&#38;cat=shows&#38;view=map">');
    expect(render("day=2026-12-06")).toContain('data-go="map" href="/go/?lang=zh&#38;day=2026-12-06&#38;view=map">');
    expect(render("day=weekend", "en")).toContain('data-go="map" href="/go/?lang=en&#38;day=weekend&#38;view=map">');
    const map = render("view=map&day=2026-12-06");
    expect(map).toContain('<a class="dk" data-go="map" href="/go/?lang=zh&#38;day=2026-12-06&#38;view=map" aria-current="page">');
    expect(map).toContain('<a class="dk" data-go="home" href="/go/?lang=zh&#38;day=2026-12-06">');
    // the days keep the map
    expect(map).toContain('href="/go/?lang=zh&#38;day=weekend&#38;view=map"');
  });

  it("nothing of it comes with the page: neither the library nor a tile", () => {
    for (const q of ["", "view=map"]) {
      expect(render(q)).not.toContain("/go/assets/leaflet");
      expect(render(q)).not.toContain("tile.openstreetmap.org");
    }
  });

  it("where the places come from is said at the foot of the page", () => {
    expect(render("")).toContain('地图 © <a href="https://www.openstreetmap.org/copyright"');
    expect(render("", "en")).toContain("Open Government Licence – British Columbia");
  });
});
