// 玩什么 as an app on the phone (src/pwa.ts): the manifest, the icons, the offline page, what each page
// carries for it, and the service worker itself, run here against a cache and a network of our own.
import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import names from "../dist/names.json";
import { renderAdmin, renderSubmit } from "../src/forms";
import { renderOffline, renderPage, TOKENS } from "../src/hub";
import { KEEP_PAGES, KEPT_PAGE, SERVICE_WORKER } from "../src/pwa";
import { LIVE_KEY } from "../src/publish";
import type { Published } from "../src/types";
import { renderWeekly } from "../src/weekly";

const NOW = Date.parse("2026-12-03T17:00:00Z");
const pub: Published = { runId: "2026-12-03", generatedAt: "2026-12-03T13:40:00Z", from: "2026-12-03", to: "2026-12-16", count: 0, events: [] };

describe("the manifest, the icons, the offline page", () => {
  it("a manifest in the page's language, scoped to /go/, night-coloured, three icons", async () => {
    const res = await SELF.fetch("https://changle.ca/go/manifest.webmanifest?lang=en");
    expect(res.headers.get("content-type")).toMatch(/^application\/manifest\+json/);
    const m = (await res.json()) as Record<string, unknown> & { icons: { src: string; sizes: string; purpose: string }[] };
    expect(m).toMatchObject({ id: "/go/", short_name: "What's On", lang: "en", start_url: "/go/?lang=en", scope: "/go/", display: "standalone", theme_color: TOKENS["--night"], background_color: TOKENS["--night"] });
    expect(m.icons.map((i) => `${i.src} ${i.sizes} ${i.purpose}`)).toEqual(["/go/icon-192.png 192x192 any", "/go/icon-512.png 512x512 any", "/go/icon-maskable-512.png 512x512 maskable"]);
    const zh = (await (await SELF.fetch("https://changle.ca/go/manifest.webmanifest")).json()) as Record<string, unknown>;
    expect(zh).toMatchObject({ short_name: "玩什么", lang: "zh-CN", start_url: "/go/?lang=zh" });
  });

  it("each icon a PNG of its size; a name there's none of, not found", async () => {
    for (const [name, size] of [["icon-192", 192], ["icon-512", 512], ["icon-maskable-512", 512], ["apple-touch-icon", 180]] as const) {
      const res = await SELF.fetch(`https://changle.ca/go/${name}.png`);
      expect(res.headers.get("content-type")).toBe("image/png");
      const b = new Uint8Array(await res.arrayBuffer());
      expect([...b.slice(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
      // the width and height in the PNG's header
      const dv = new DataView(b.buffer, b.byteOffset);
      expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([size, size]);
    }
    expect((await SELF.fetch("https://changle.ca/go/icon-64.png")).status).toBe(404);
  });

  it("the offline page: says so in each language, with the way to try again", async () => {
    expect(renderOffline("zh")).toContain("打开过的页面没网也能看，这一页还没存在手机上。");
    expect(renderOffline("en")).toContain("The pages you've opened can be read offline");
    // it needs nothing but what the service worker keeps with it: no script, no other picture
    const html = renderOffline("zh");
    expect(html).not.toContain("/go/a/app");
    expect([...html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1])).toEqual(["/go/a/v1/mascot/look.webp"]);
    const res = await SELF.fetch("https://changle.ca/go/offline?lang=en");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('href="/go/?lang=en">Try again</a>');
  });

  it("every page links the manifest and the iPhone's icon, and has the button to add it, hidden until it can be", async () => {
    const page = renderPage(pub, new URLSearchParams(), "zh", NOW);
    expect(page).toContain('<link rel="manifest" href="/go/manifest.webmanifest?lang=zh">');
    expect(page).toContain('<link rel="apple-touch-icon" href="/go/apple-touch-icon.png">');
    expect(page).toContain('<meta name="apple-mobile-web-app-title" content="玩什么">');
    expect(page).toContain('<button type="button" class="install" hidden>');
    expect(page).toContain("装到手机桌面，像 App 一样打开");
    expect(renderPage(pub, new URLSearchParams(), "en", NOW)).toContain("Add it to your home screen");
  });

  it("the page's script is asked for by what's in it, so a new page never runs an old one", () => {
    expect(names).toEqual({ app: expect.stringMatching(/^app-[A-Z0-9]{8}\.js$/), weekly: expect.stringMatching(/^weekly-[A-Z0-9]{8}\.js$/), plain: expect.stringMatching(/^plain-[A-Z0-9]{8}\.js$/) });
    expect(renderPage(pub, new URLSearchParams(), "zh", NOW)).toContain(`<script type="module" src="/go/a/${names.app}"></script>`);
  });

  it("whatever is pinned to an iPhone's screen stays where it is on every page: the app's script does that, and the small one where there's none of it", () => {
    const has = (page: string) => [names.app, names.plain].filter((name) => page.includes(`<script type="module" src="/go/a/${name}"></script></head>`));
    expect(has(renderPage(pub, new URLSearchParams(), "zh", NOW))).toEqual([names.app]);
    for (const page of [renderPage(null, new URLSearchParams(), "zh", NOW), renderSubmit("zh"), renderSubmit("en"), renderAdmin(), renderWeekly(pub, "zh", NOW), renderWeekly(null, "en", NOW), renderOffline("zh")]) expect(has(page)).toEqual([names.plain]);
  });
});

/** A cache store as a browser's (enough of it): each cache a list of [url, response], in the order put. */
function cacheStore() {
  const all = new Map<string, [string, Response][]>();
  const urlOf = (r: Request | string) => (typeof r === "string" ? new URL(r, "https://changle.ca").href : r.url);
  const open = async (name: string) => {
    if (!all.has(name)) all.set(name, []);
    const list = all.get(name)!;
    return {
      put: async (r: Request | string, res: Response) => {
        const u = urlOf(r);
        const i = list.findIndex(([k]) => k === u);
        if (i >= 0) list.splice(i, 1);
        list.push([u, res]);
      },
      match: async (r: Request | string) => list.find(([k]) => k === urlOf(r))?.[1].clone(),
      keys: async () => list.map(([k]) => new Request(k)),
      delete: async (r: Request | string) => {
        const i = list.findIndex(([k]) => k === urlOf(r));
        if (i >= 0) list.splice(i, 1);
        return i >= 0;
      },
      addAll: async (urls: string[]) => {
        for (const u of urls) list.push([urlOf(u), new Response(`offline ${u}`)]);
      },
    };
  };
  return {
    all,
    api: {
      open,
      keys: async () => [...all.keys()],
      delete: async (name: string) => all.delete(name),
      match: async (r: Request | string) => {
        for (const list of all.values()) {
          const hit = list.find(([k]) => k === urlOf(r));
          if (hit) return hit[1].clone();
        }
        return undefined;
      },
    },
  };
}

/** The service worker, loaded with its own self, caches and network; `go` sends it a request as the page would. */
function load(network: (r: Request) => Promise<Response>) {
  const on: Record<string, (e: unknown) => void> = {};
  const store = cacheStore();
  const self = { addEventListener: (t: string, f: (e: unknown) => void) => (on[t] = f), skipWaiting: async () => {}, clients: { claim: async () => {} } };
  const basic = async (r: Request) => {
    const res = await network(r);
    Object.defineProperty(res, "type", { value: "basic" });
    return res;
  };
  new Function("self", "caches", "location", "navigator", "fetch", SERVICE_WORKER)(self, store.api, { origin: "https://changle.ca" }, { language: "zh-CN" }, basic);
  const go = async (url: string, mode = "navigate") => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | null = null;
    const request = new Request(url);
    Object.defineProperty(request, "mode", { value: mode });
    on.fetch({ request, respondWith: (p: Promise<Response>) => (answer = p), waitUntil: (p: Promise<unknown>) => waits.push(p) });
    const res = answer ? await answer : null;
    await Promise.all(waits);
    return res as Response | null;
  };
  const life = async (t: "install" | "activate") => {
    const waits: Promise<unknown>[] = [];
    on[t]({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  return { go, life, store };
}

describe("the service worker", () => {
  it("keeps the list, an event's page, a saved list's and the weekend's; not the forms, the API or a calendar file", () => {
    for (const p of ["/go", "/go/", "/go/e/1hondef", "/go/s/1hondef,113weyt", "/go/weekly"]) expect(KEPT_PAGE.test(p), p).toBe(true);
    for (const p of ["/go/submit", "/go/admin", "/go/api/events", "/go/e/1hondef.ics", "/go/preview", "/go/offline", "/tools"]) expect(KEPT_PAGE.test(p), p).toBe(false);
  });

  it("from the network first; with none, the copy of that page, else the last list, else the offline page", async () => {
    let online = true;
    const sw = load(async (r) => {
      if (!online) throw new TypeError("Failed to fetch");
      return new Response(`page ${new URL(r.url).pathname}${new URL(r.url).search}`, { headers: { "content-type": "text/html" } });
    });
    await sw.life("install");
    await sw.life("activate");
    expect(await (await sw.go("https://changle.ca/go/?lang=zh&day=2026-12-05"))!.text()).toBe("page /go/?lang=zh&day=2026-12-05");
    expect(await (await sw.go("https://changle.ca/go/e/1hondef?lang=zh"))!.text()).toBe("page /go/e/1hondef?lang=zh");
    online = false;
    // the very page, kept
    expect(await (await sw.go("https://changle.ca/go/e/1hondef?lang=zh"))!.text()).toBe("page /go/e/1hondef?lang=zh");
    // another day's list, never opened: the last list opened
    expect(await (await sw.go("https://changle.ca/go/?lang=zh&day=2026-12-06"))!.text()).toBe("page /go/?lang=zh&day=2026-12-05");
    // a new phone, nothing kept: the offline page in its language
    const fresh = load(async () => {
      throw new TypeError("Failed to fetch");
    });
    await fresh.life("install");
    expect(await (await fresh.go("https://changle.ca/go/e/abc?lang=en"))!.text()).toBe("offline /go/offline?lang=en");
    expect(await (await fresh.go("https://changle.ca/go/weekly"))!.text()).toBe("offline /go/offline?lang=zh");
  });

  it("leaves alone what isn't its: a form, the API, another of the site's pages, a POST", async () => {
    const network = vi.fn(async () => new Response("x"));
    const sw = load(network);
    expect(await sw.go("https://changle.ca/go/submit")).toBeNull();
    expect(await sw.go("https://changle.ca/go/api/events", "cors")).toBeNull();
    expect(await sw.go("https://changle.ca/tools")).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });

  it("the two weeks' data from the network first, with the last copy when there's none; it isn't one of the forty pages", async () => {
    let online = true;
    const sw = load(async (r) => {
      if (!online) throw new TypeError("Failed to fetch");
      return new Response(`data ${new URL(r.url).search}`);
    });
    expect(await (await sw.go("https://changle.ca/go/api/deck?lang=zh", "cors"))!.text()).toBe("data ?lang=zh");
    online = false;
    expect(await (await sw.go("https://changle.ca/go/api/deck?lang=zh", "cors"))!.text()).toBe("data ?lang=zh");
    expect((await sw.go("https://changle.ca/go/api/deck?lang=en", "cors"))!.type).toBe("error");
    online = true;
    for (let i = 0; i < KEEP_PAGES + 3; i++) await sw.go(`https://changle.ca/go/e/e${i}`);
    online = false;
    expect(await (await sw.go("https://changle.ca/go/api/deck?lang=zh", "cors"))!.text()).toBe("data ?lang=zh");
  });

  it("the city and the toys are kept once; a new deploy's script takes the last one's place, its pieces with it", async () => {
    let asked = 0;
    const sw = load(async (r) => (asked++, new Response(`file ${new URL(r.url).pathname}`)));
    for (let i = 0; i < 2; i++) await sw.go("https://changle.ca/go/a/v1/city/w-m/12.webp", "no-cors");
    expect(asked).toBe(1);
    await sw.go("https://changle.ca/go/a/app-AAAAAAAA.js", "cors");
    await sw.go("https://changle.ca/go/a/c-AAAA.js", "cors");
    await sw.go("https://changle.ca/go/a/app-BBBBBBBB.js", "cors");
    expect(sw.store.all.get("go-files-v2")!.map(([u]) => u)).toEqual(["https://changle.ca/go/a/v1/city/w-m/12.webp", "https://changle.ca/go/a/app-BBBBBBBB.js"]);
  });

  it("keeps the map's library once; keeps at most forty pages, the oldest going first", async () => {
    let asked = 0;
    const sw = load(async (r) => (asked++, new Response(`file ${new URL(r.url).pathname}`)));
    await sw.go("https://changle.ca/go/assets/leaflet-1.9.4.js", "no-cors");
    await sw.go("https://changle.ca/go/assets/leaflet-1.9.4.js", "no-cors");
    expect(asked).toBe(1);
    for (let i = 0; i < KEEP_PAGES + 5; i++) await sw.go(`https://changle.ca/go/e/e${i}`);
    const pages = sw.store.all.get("go-pages-v2")!.map(([u]) => u);
    expect(pages.filter((u) => u.includes("/go/e/"))).toHaveLength(KEEP_PAGES);
    expect(pages).not.toContain("https://changle.ca/go/e/e0");
    expect(pages).toContain(`https://changle.ca/go/e/e${KEEP_PAGES + 4}`);
  });

  it("a new version's activation clears the old caches, never the site's", async () => {
    const sw = load(async () => new Response("x"));
    await (await sw.store.api.open("go-pages-v1")).put("https://changle.ca/go/", new Response("old"));
    await (await sw.store.api.open("lazysusan-v12")).put("https://changle.ca/", new Response("site"));
    await sw.life("activate");
    expect(await sw.store.api.keys()).toEqual(["lazysusan-v12"]);
  });
});

describe("the live list in the Worker", () => {
  it("is still the page, with the manifest linked", async () => {
    await env.CACHE.put(LIVE_KEY, JSON.stringify(pub));
    const res = await SELF.fetch("https://changle.ca/go/?lang=zh");
    expect(await res.text()).toContain('<link rel="manifest" href="/go/manifest.webmanifest?lang=zh">');
    const sw = await SELF.fetch("https://changle.ca/go/sw.js");
    expect(sw.headers.get("content-type")).toMatch(/^text\/javascript/);
    expect(sw.headers.get("cache-control")).toBe("no-cache");
    expect(await sw.text()).toBe(SERVICE_WORKER);
  });
});
