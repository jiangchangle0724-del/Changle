// The headers every answer goes out with (src/safety.ts).
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { policy, safe } from "../src/safety";
import worker from "../src/worker";

const ask = (path: string, method = "GET") => worker.fetch(new Request(`https://changle.ca${path}`, { method }), env);

describe("every answer", () => {
  it("a page: nothing loaded from elsewhere but pictures, the map's tiles and Cloudflare's own; not framed by another site", async () => {
    for (const path of ["/go/", "/go/?lang=en&view=map", "/go/submit", "/go/admin", "/go/weekly", "/go/offline", "/go/preview", "/go/e/zzzzzz1"]) {
      const res = await ask(path);
      expect(/^text\/html/.test(res.headers.get("content-type") ?? ""), path).toBe(true);
      expect(res.headers.get("content-security-policy"), path).toBe(await policy());
      expect([res.headers.get("x-content-type-options"), res.headers.get("x-frame-options"), res.headers.get("referrer-policy")], path).toEqual(["nosniff", "SAMEORIGIN", "strict-origin-when-cross-origin"]);
      expect(res.headers.get("permissions-policy"), path).toContain("geolocation=(self)");
    }
    const parts = Object.fromEntries((await policy()).split("; ").map((p) => [p.split(" ")[0], p.split(" ").slice(1)]));
    expect(parts["default-src"]).toEqual(["'self'"]);
    // the page's own scripts, each by its fingerprint, and Cloudflare's statistics beacon: no other
    expect([parts["script-src"][0], parts["script-src"].at(-1)]).toEqual(["'self'", "https://static.cloudflareinsights.com"]);
    expect(parts["script-src"].slice(1, -1).every((s) => /^'sha256-[A-Za-z0-9+/]{43}='$/.test(s))).toBe(true);
    expect(parts["connect-src"]).toEqual(["'self'", "https://rooms.changle.ca", "https://cloudflareinsights.com", "https://static.cloudflareinsights.com"]);
    expect(parts["img-src"]).toEqual(["'self'", "https:", "data:", "blob:"]);
    expect([parts["object-src"], parts["base-uri"], parts["form-action"], parts["frame-ancestors"]]).toEqual([["'none'"], ["'none'"], ["'self'"], ["'self'"]]);
  });

  it("every script a page carries is one of ours, and nothing in a page waits for a script written on it", async () => {
    const said = await policy();
    const pages = ["/go/", "/go/?lang=en", "/go/?view=map", "/go/submit", "/go/submit?lang=en", "/go/admin", "/go/weekly", "/go/offline", "/go/offline?lang=en", "/go/preview"];
    let seen = 0;
    for (const path of pages) {
      const text = await (await ask(path)).text();
      for (const [, script] of text.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
        expect(said, `${path}: ${script.slice(0, 80)}`).toContain(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
        seen++;
      }
      expect(text.replace(/<script[\s\S]*?<\/script>/g, ""), path).not.toMatch(/<[^>]+\son[a-z]+\s*=/i);
    }
    expect(seen).toBeGreaterThan(10);
  });

  it("the list, a file, an error: not sniffed; the policy is a page's", async () => {
    for (const [path, method] of [["/go/api/events", "GET"], ["/go/api/status", "GET"], ["/go/sw.js", "GET"], ["/go/manifest.webmanifest", "GET"], ["/go/nothing", "GET"], ["/go/", "DELETE"]] as const) {
      const res = await ask(path, method);
      expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
      // (the list says it's data; a script keeps no policy of its own: a service worker would live by it)
      const data = /json/.test(res.headers.get("content-type") ?? "") && !path.endsWith(".webmanifest");
      expect(res.headers.get("content-security-policy"), path).toBe(data ? "default-src 'none'; frame-ancestors 'none'" : null);
      expect(res.headers.get("access-control-allow-origin"), path).toBeNull();
    }
  });

  it("an answer whose headers can't be set is copied, the same otherwise", async () => {
    const fixed = Response.redirect("https://changle.ca/go/", 302);
    const out = await safe(fixed);
    expect([out.status, out.headers.get("location"), out.headers.get("x-content-type-options")]).toEqual([302, "https://changle.ca/go/", "nosniff"]);
    const page = await safe(new Response("<p>x</p>", { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } }));
    expect([page.headers.get("cache-control"), await page.text()]).toEqual(["public, max-age=300", "<p>x</p>"]);
  });
});
