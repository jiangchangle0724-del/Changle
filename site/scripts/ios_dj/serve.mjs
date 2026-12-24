// The built site for Safari on a Mac's simulated iPhone (run.sh): node serve.mjs PORT DIST LOG
// Every page gets a small script first (SAID, below): a line of LOG each time what only the page knows changes: where
// Safari says the screen is, where it lays the player at the bottom and an open sheet, how far the page is scrolled,
// and every error.
import { createServer } from "node:http";
import { appendFileSync, createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const [port, dist, log] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain" };

/* what runs in every page, before anything of the site's */
function SAID() {
  const say = (what) => navigator.sendBeacon("/__said", JSON.stringify({ page: location.pathname + location.hash, ...what }));
  addEventListener("error", (e) => say({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener("unhandledrejection", (e) => say({ error: `unhandled: ${e.reason?.stack ?? e.reason}` }));
  say({ app: navigator.standalone ? "from the home screen" : "in Safari", ua: navigator.userAgent });
  let was = "";
  const r = (n) => Math.round(n);
  const rect = (name, sel) => {
    const el = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length);
    if (!el) return "";
    const b = el.getBoundingClientRect();
    return `, ${name} ${r(b.top)}-${r(b.bottom)}`;
  };
  setInterval(() => {
    const v = window.visualViewport;
    if (!document.body || !v) return;
    const room = `inner ${innerHeight}, client ${document.documentElement.clientHeight}, seen ${r(v.offsetTop)}+${r(v.height)} (page ${r(v.pageTop)}), scrolled ${r(scrollY)} of ${document.documentElement.scrollHeight}${rect("player", ".djr-dock")}${rect("sheet", "dialog[open]")}${document.activeElement?.matches("input, textarea") ? ", typing" : ""}`;
    if (room === was) return;
    was = room;
    say({ room });
  }, 250);
}

createServer((q, s) => {
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  if (pathname === "/__said") {
    let said = "";
    q.on("data", (d) => (said += d));
    q.on("end", () => (appendFileSync(log, `${new Date().toISOString().slice(11, 21)} ${said}\n`), s.writeHead(204).end()));
    return;
  }
  const at = (p) => join(dist, normalize(p).replace(/^(\.\.[/\\])+/, ""));
  let file = [at(pathname), at(`${pathname}.html`), at(join(pathname, "index.html"))].find((f) => existsSync(f) && statSync(f).isFile());
  // (as Cloudflare Pages has it: an address that's no file is the site's one page)
  if (!file && !extname(pathname)) file = at("index.html");
  if (!file) return void s.writeHead(404).end();
  s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
  s.end(readFileSync(file, "utf8").replace("<head>", `<head><script>(${SAID})()</script>`));
}).listen(Number(port), "127.0.0.1");
