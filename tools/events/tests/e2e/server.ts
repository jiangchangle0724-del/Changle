// What stands in for the Worker in the browser tests: the same pages (src/hub.ts, src/weekly.ts), the
// same files the phone downloads (dist/client), the hand-made list (list.ts), at an hour the test
// sets. No database, no network. `npm run test:e2e` starts it (playwright.config.ts); to look at the
// page by hand: node scripts/build.mjs && npx tsx tests/e2e/server.ts, then http://127.0.0.1:8796/go/
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { editionOf } from "../../src/edition";
import { deckFile, pickLang, renderEventPage, renderOffline, renderPage, renderPlan } from "../../src/hub";
import { policy } from "../../src/safety";
import { LEAFLET_CSS, LEAFLET_JS } from "../../src/vendor/leaflet";
import { renderWeekly } from "../../src/weekly";
import { pub, T0, weather } from "./list";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const TYPE: Record<string, string> = { ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png" };
const PORT = Number(process.env.PORT ?? 8796);
const CSP = await policy();

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  // the hour it is, as the test's own browser has it (help.ts sends it with every request)
  const now = Date.parse(`${(req.headers["x-now"] as string | undefined) ?? T0}:00-07:00`);
  const lang = pickLang(url.searchParams, req.headers["accept-language"] ?? null);
  const send = (body: string | Buffer, type = "text/html; charset=utf-8", status = 200) => {
    // (the pages' own policy: what it stops here it would stop on changle.ca)
    res.writeHead(status, { "content-type": type, "cache-control": "no-store", ...(type.startsWith("text/html") ? { "content-security-policy": CSP } : {}) });
    res.end(body);
  };
  try {
    if (path === "/go") return send(renderPage(pub, url.searchParams, lang, now, weather));
    if (path === "/go/api/deck") return send(deckFile(JSON.stringify(editionOf(pub, lang)), weather), "application/json");
    if (path === "/go/weekly") return send(renderWeekly(pub, lang, now, weather));
    if (path === "/go/offline") return send(renderOffline(lang));
    const one = /^\/go\/e\/([0-9a-z]{1,7})$/.exec(path);
    if (one) {
      const p = renderEventPage(pub, one[1], lang, now, weather);
      return send(p.html, undefined, p.status);
    }
    const plan = /^\/go\/s\/([0-9a-z,]+)$/.exec(path);
    if (plan) {
      const p = renderPlan(pub, plan[1].split(","), lang, now, weather);
      return send(p.html, undefined, p.status);
    }
    // what the phone downloads; an event's picture, whichever it is, is one of the toys
    if (path.startsWith("/go/a/")) return send(await readFile(join(ROOT, "dist/client", path)), TYPE[extname(path)] ?? "application/octet-stream");
    if (/^\/go\/(pic|img)\//.test(path)) return send(await readFile(join(ROOT, "assets/v1/toy/shows.webp")), "image/webp");
    if (/^\/go\/assets\/leaflet-.*\.js$/.test(path)) return send(LEAFLET_JS, "text/javascript");
    if (/^\/go\/assets\/leaflet-.*\.css$/.test(path)) return send(LEAFLET_CSS, "text/css");
    send("not found", "text/plain", 404);
  } catch (e) {
    send(String((e as Error).stack), "text/plain", 500);
  }
}).listen(PORT, "127.0.0.1", () => console.log(`玩什么 at http://127.0.0.1:${PORT}/go/`));
