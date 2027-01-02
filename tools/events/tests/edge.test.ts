// What everyone gets the same, kept at Cloudflare's edge (src/edge.ts): the key a page is kept
// under, what is and isn't kept, and a page asked for twice through the Worker itself.
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { edged, edgeKey } from "../src/edge";
import { LIVE_KEY } from "../src/publish";
import worker from "../src/worker";
import type { Published } from "../src/types";

const key = (address: string, lang: "zh" | "en" = "zh") => {
  const url = new URL(address);
  return edgeKey(url, url.pathname.replace(/\/+$/, "") || "/", lang);
};

describe("the key a page is kept under", () => {
  it("has the language picked and only what the pages read from the address", () => {
    expect(key("https://changle.ca/go/")).toBe("https://changle.ca/go?lang=zh");
    expect(key("https://changle.ca/go", "en")).toBe("https://changle.ca/go?lang=en");
    // however the parts are ordered, and whatever a share added
    expect(key("https://changle.ca/go/?day=2026-12-12&cat=concerts&from=timeline&utm_source=wechat")).toBe("https://changle.ca/go?cat=concerts&day=2026-12-12&lang=zh");
    expect(key("https://changle.ca/go/?utm_source=wechat&cat=concerts&day=2026-12-12")).toBe("https://changle.ca/go?cat=concerts&day=2026-12-12&lang=zh");
    // ?lang=en and an English browser are one page
    expect(key("https://changle.ca/go/?lang=en&q=jazz", "en")).toBe(key("https://changle.ca/go/?q=jazz", "en"));
    expect(key("https://changle.ca/go/?q=%E5%9C%A3%E8%AF%9E&view=map")).toBe("https://changle.ca/go?q=%E5%9C%A3%E8%AF%9E&view=map&lang=zh");
    // an event's page, a list's, the weekly pictures', the submission form: by the language alone
    expect(key("https://changle.ca/go/e/1a2b3c?x=1", "en")).toBe("https://changle.ca/go/e/1a2b3c?lang=en");
    expect(key("https://changle.ca/go/s/1a2b3c,4d5e6f")).toBe("https://changle.ca/go/s/1a2b3c,4d5e6f?lang=zh");
    expect(key("https://changle.ca/go/weekly")).toBe("https://changle.ca/go/weekly?lang=zh");
    expect(key("https://changle.ca/go/submit", "en")).toBe("https://changle.ca/go/submit?lang=en");
  });

  it("a page is a deploy's own, so nobody gets the last one's for five minutes after a new one; the data and the pictures aren't", () => {
    const of = (address: string, version: string, lang: "zh" | "en" = "zh") => {
      const url = new URL(address);
      return edgeKey(url, url.pathname.replace(/\/+$/, "") || "/", lang, version);
    };
    expect(of("https://changle.ca/go/", "one")).not.toBe(of("https://changle.ca/go/", "two"));
    expect(of("https://changle.ca/go/?day=weekend", "one")).toContain("day=weekend");
    expect(of("https://changle.ca/go/api/deck?lang=zh", "one")).not.toBe(of("https://changle.ca/go/api/deck?lang=en", "one", "en"));
    expect(of("https://changle.ca/go/pic/1x2y3z4a5b6c", "one")).toBe(of("https://changle.ca/go/pic/1x2y3z4a5b6c", "two"));
  });

  it("the list, a calendar file and a picture: by everything asked, in one order", () => {
    expect(key("https://changle.ca/go/api/events")).toBe("https://changle.ca/go/api/events");
    expect(key("https://changle.ca/go/api/events?cat=family&area=burnaby", "en")).toBe("https://changle.ca/go/api/events?area=burnaby&cat=family");
    expect(key("https://changle.ca/go/api/events?area=burnaby&cat=family")).toBe("https://changle.ca/go/api/events?area=burnaby&cat=family");
    expect(key("https://changle.ca/go/api/events.ics?tag=free")).toBe("https://changle.ca/go/api/events.ics?tag=free");
    expect(key("https://changle.ca/go/e/1a2b3c,4d5e6f.ics?lang=en")).toBe("https://changle.ca/go/e/1a2b3c,4d5e6f.ics?lang=en");
    expect(key("https://changle.ca/go/img/1a2b3c")).toBe("https://changle.ca/go/img/1a2b3c");
    expect(key("https://changle.ca/go/pic/1x2y3z4a5b6c")).toBe("https://changle.ca/go/pic/1x2y3z4a5b6c");
  });

  it("nothing of the owner's, the status, the preview or a file is kept", () => {
    for (const path of ["/go/admin", "/go/api/status", "/go/api/admin/submissions", "/go/preview", "/go/sw.js", "/go/manifest.webmanifest", "/go/poster/abc123", "/go/offline", "/go/nothing"])
      expect(key(`https://changle.ca${path}`), path).toBeNull();
  });
});

/**
 * A cache of its own, as Cloudflare's keeps answers: by address, given back with how old the copy is
 * (`age`) and with the zone's own browser time in `cache-control`, four hours on changle.ca.
 */
function store(age = 0) {
  const kept = new Map<string, Response>();
  const cache = {
    match: async (req: Request) => {
      const res = kept.get(req.url)?.clone();
      if (!res) return undefined;
      const out = new Response(res.body, res);
      out.headers.set("cache-control", "public, max-age=14400");
      out.headers.set("age", String(age));
      return out;
    },
    put: async (req: Request, res: Response) => void kept.set(req.url, res),
  } as unknown as Cache;
  return { kept, cache };
}
const page = (cache: string, status = 200) => async () => new Response("<p>page</p>", { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": cache, vary: "Accept-Language" } });

describe("an answer kept at the edge", () => {
  it("is made once, then given again with its vary back; the copy kept has none (its key says the language)", async () => {
    const { kept, cache } = store();
    const later: Promise<unknown>[] = [];
    const make = vi.fn(page("public, max-age=300"));
    const first = await edged(cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
    expect([first.status, first.headers.get("x-go-kept"), await first.text()]).toEqual([200, null, "<p>page</p>"]);
    await Promise.all(later);
    expect(kept.get("https://changle.ca/go?lang=zh")!.headers.get("vary")).toBeNull();
    const again = await edged(cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
    expect([again.status, again.headers.get("x-go-kept"), again.headers.get("vary"), again.headers.get("cache-control"), await again.text()]).toEqual([200, "1", "Accept-Language", "public, max-age=300", "<p>page</p>"]);
    expect([again.headers.get("age"), again.headers.get("x-go-said")]).toEqual([null, null]);
    expect(make).toHaveBeenCalledTimes(1);
    // the other language is another page
    await edged(cache, "https://changle.ca/go?lang=en", (p) => later.push(p), make);
    expect(make).toHaveBeenCalledTimes(2);
  });

  it("says how long is left of its own five minutes, not the cache's four hours; past them it's made again", async () => {
    const make = vi.fn(page("public, max-age=300"));
    const later: Promise<unknown>[] = [];
    const young = store(0);
    await edged(young.cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
    await Promise.all(later);
    // two minutes on: three left
    const mid = store(120);
    mid.kept.set("https://changle.ca/go?lang=zh", young.kept.get("https://changle.ca/go?lang=zh")!.clone());
    const res = await edged(mid.cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
    expect([res.headers.get("x-go-kept"), res.headers.get("cache-control"), res.headers.get("age")]).toEqual(["1", "public, max-age=180", null]);
    expect(make).toHaveBeenCalledTimes(1);
    // five minutes on (a cache that kept it longer than it said): made again, and that one kept
    const old = store(300);
    old.kept.set("https://changle.ca/go?lang=zh", young.kept.get("https://changle.ca/go?lang=zh")!.clone());
    const fresh = await edged(old.cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
    expect([fresh.headers.get("x-go-kept"), fresh.headers.get("cache-control")]).toEqual([null, "public, max-age=300"]);
    expect(make).toHaveBeenCalledTimes(2);
    // a copy that doesn't say (kept by the first version, for a few minutes of 10 December): made again
    const bare = store(10);
    bare.kept.set("https://changle.ca/go?lang=zh", new Response("<p>old</p>", { headers: { "content-type": "text/html", "cache-control": "public, max-age=300" } }));
    expect(await (await edged(bare.cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make)).text()).toBe("<p>page</p>");
    await Promise.all(later);
  });

  it("not a page that says not to keep it, and not one that isn't there", async () => {
    for (const make of [page("no-store"), page("private, max-age=300"), page("public, max-age=0"), page("public, max-age=300", 404), page("public, max-age=300", 503)]) {
      const { kept, cache } = store();
      const later: Promise<unknown>[] = [];
      await edged(cache, "https://changle.ca/go?lang=zh", (p) => later.push(p), make);
      await Promise.all(later);
      expect(kept.size).toBe(0);
    }
  });

  it("a cache that fails is no reason not to answer", async () => {
    const broken = { match: async () => Promise.reject(new Error("down")), put: async () => Promise.reject(new Error("down")) } as unknown as Cache;
    const later: Promise<unknown>[] = [];
    const res = await edged(broken, "https://changle.ca/go?lang=zh", (p) => later.push(p), page("public, max-age=300"));
    expect(await res.text()).toBe("<p>page</p>");
    await expect(Promise.all(later)).resolves.toBeDefined();
  });
});

describe("through the Worker", () => {
  const list = (title: string): Published => ({
    runId: "2026-12-10",
    generatedAt: "2026-12-10T14:21:00.000Z",
    from: "2026-12-10",
    to: "2026-12-23",
    count: 1,
    events: [
      { id: "tm:1", title, titleZh: null, summaryZh: null, summaryEn: null, start: "2026-12-10T19:00:00-07:00", end: null, allDay: false, timeTBD: false, status: "scheduled", venue: "Rogers Arena", address: "800 Griffiths Way", area: "vancouver", areaCheck: false, category: "concerts", tags: [], priceMin: null, isFree: null, lang: "en", url: "https://example.com/1", imageUrl: null, sourceName: "Ticketmaster", featured: false, updatedAt: "2026-12-10T14:21:00Z" },
    ],
  });
  const ask = async (address: string, headers: Record<string, string> = {}) => {
    const ctx = createExecutionContext();
    const res = await worker.fetch(new Request(address, { headers }), env, ctx);
    const text = await res.text();
    await waitOnExecutionContext(ctx);
    return { res, text };
  };

  it("a page asked for again within its five minutes is the one kept, whatever a share added to its address; the status never", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-10T16:00:00Z"), toFake: ["Date"] });
    try {
      await env.CACHE.put(LIVE_KEY, JSON.stringify(list("The First Show")));
      const first = await ask("https://changle.ca/go/?lang=en&cat=concerts");
      expect(first.res.headers.get("x-go-kept")).toBeNull();
      expect(first.text).toContain("The First Show");
      // the list is published again; the page kept is still the one given
      await env.CACHE.put(LIVE_KEY, JSON.stringify(list("The Second Show")));
      const again = await ask("https://changle.ca/go/?cat=concerts&utm_source=wechat", { "accept-language": "en-CA,en;q=0.9" });
      expect([again.res.status, again.res.headers.get("x-go-kept"), again.res.headers.get("vary")]).toEqual([200, "1", "Accept-Language"]);
      expect(Number(/^public, max-age=(\d+)$/.exec(again.res.headers.get("cache-control") ?? "")?.[1])).toBeLessThanOrEqual(300);
      expect(again.text).toBe(first.text);
      // in Chinese it's another page: drawn now (from the list this Worker read a moment ago)
      const zh = await ask("https://changle.ca/go/?cat=concerts", { "accept-language": "zh-CN" });
      expect(zh.res.headers.get("x-go-kept")).toBeNull();
      expect(zh.text).toContain('lang="zh-CN"');
      const status = await ask("https://changle.ca/go/api/status");
      expect([status.res.headers.get("x-go-kept"), status.res.headers.get("cache-control")]).toEqual([null, "no-store"]);
      // a minute on, this Worker reads the list again: a page not yet kept has the new one
      vi.setSystemTime(Date.parse("2026-12-10T16:01:05Z"));
      expect((await ask("https://changle.ca/go/?lang=en&cat=concerts&day=2026-12-10")).text).toContain("The Second Show");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a robot gets the whole list, the weekend's and each event; for a mix of the filters nothing is read or drawn", async () => {
    const meta = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))";
    const google = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
    const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
    vi.useFakeTimers({ now: Date.parse("2026-12-11T20:00:00Z"), toFake: ["Date"] });
    await env.CACHE.put(LIVE_KEY, JSON.stringify(list("The Robot Show")));
    const read = vi.spyOn(env.CACHE, "get");
    try {
      for (const agent of [meta, google, "Mozilla/5.0 (compatible; Epochal-Search/1.0; +https://crawler.epochal.com)"])
        for (const mix of ["?lang=zh&day=2026-12-11", "?cat=concerts&lang=en", "?lang=en&day=weekend&q=lights", "?view=map", "?price=free"]) {
          const { res, text } = await ask(`https://changle.ca/go/${mix}`, { "user-agent": agent });
          expect([mix, res.status, res.headers.get("x-robots-tag"), text.length < 100]).toEqual([mix, 404, "noindex, nofollow", true]);
        }
      expect(read).not.toHaveBeenCalled();
      for (const whole of ["", "?lang=en", "?lang=zh&day=weekend", "?utm_source=wechat"]) expect([whole, (await ask(`https://changle.ca/go/${whole}`, { "user-agent": meta })).res.status]).toEqual([whole, 200]);
      // somebody's phone, and what draws a link's picture in a chat
      for (const agent of [phone, "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "TelegramBot (like TwitterBot)", "WhatsApp/2.23.20.0", `${phone} MicroMessenger/8.0.50`, ""])
        expect([agent, (await ask("https://changle.ca/go/?lang=en&cat=family", agent ? { "user-agent": agent } : {})).res.status]).toEqual([agent, 200]);
    } finally {
      read.mockRestore();
      vi.useRealTimers();
    }
  });
});
