// The headers every answer goes out with (src/safety.ts).
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { CSP, safe } from "../src/safety";
import worker from "../src/worker";

const ask = (path: string, method = "GET") => worker.fetch(new Request(`https://changle.ca${path}`, { method }), env);

describe("every answer", () => {
  it("a page: nothing loaded from elsewhere but pictures, the map's tiles and Cloudflare's own; not framed by another site", async () => {
    for (const path of ["/go/", "/go/?lang=en&view=map", "/go/submit", "/go/admin", "/go/weekly", "/go/offline", "/go/preview", "/go/e/zzzzzz1"]) {
      const res = await ask(path);
      expect(/^text\/html/.test(res.headers.get("content-type") ?? ""), path).toBe(true);
      expect(res.headers.get("content-security-policy"), path).toBe(CSP);
      expect([res.headers.get("x-content-type-options"), res.headers.get("x-frame-options"), res.headers.get("referrer-policy")], path).toEqual(["nosniff", "SAMEORIGIN", "strict-origin-when-cross-origin"]);
      expect(res.headers.get("permissions-policy"), path).toContain("geolocation=(self)");
    }
    const parts = Object.fromEntries(CSP.split("; ").map((p) => [p.split(" ")[0], p.split(" ").slice(1)]));
    expect(parts["default-src"]).toEqual(["'self'"]);
    // the page's own scripts, and Cloudflare's statistics beacon: no other site's
    expect(parts["script-src"]).toEqual(["'self'", "'unsafe-inline'", "https://static.cloudflareinsights.com"]);
    // (the site's own counter of visits and shares, src/client/track.ts, is the rooms server's)
    expect(parts["connect-src"]).toEqual(["'self'", "https://rooms.changle.ca", "https://cloudflareinsights.com", "https://static.cloudflareinsights.com"]);
    expect(parts["img-src"]).toEqual(["'self'", "https:", "data:", "blob:"]);
    expect([parts["object-src"], parts["base-uri"], parts["form-action"], parts["frame-ancestors"]]).toEqual([["'none'"], ["'self'"], ["'self'"], ["'self'"]]);
  });

  it("the list, a file, an error: not sniffed; the policy is a page's", async () => {
    for (const [path, method] of [["/go/api/events", "GET"], ["/go/api/status", "GET"], ["/go/sw.js", "GET"], ["/go/manifest.webmanifest", "GET"], ["/go/nothing", "GET"], ["/go/", "DELETE"]] as const) {
      const res = await ask(path, method);
      expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(res.headers.get("content-security-policy"), path).toBeNull();
    }
  });

  it("an answer whose headers can't be set is copied, the same otherwise", async () => {
    const fixed = Response.redirect("https://changle.ca/go/", 302);
    const out = safe(fixed);
    expect([out.status, out.headers.get("location"), out.headers.get("x-content-type-options")]).toEqual([302, "https://changle.ca/go/", "nosniff"]);
    const page = safe(new Response("<p>x</p>", { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } }));
    expect([page.headers.get("cache-control"), await page.text()]).toEqual(["public, max-age=300", "<p>x</p>"]);
  });
});
