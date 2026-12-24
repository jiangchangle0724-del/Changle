// The built site and 两清's server behind one address, for a phone's own browser (iphone.sh, android.sh).
//   node serve.mjs PORT SERVER_PORT DIST LOG
// Every page gets a small script of ours first (SAID, below). It tells this one what only the page knows, a line of
// LOG each: an error, and how much of the phone Safari leaves the page as its bars and the keyboard come and go. And
// an address with ?wiped in it empties what the page keeps before 两清 starts, as Safari does after a week away.
import { createServer, request } from "node:http";
import { appendFileSync, createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const [port, server, dist, log] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".xml": "application/xml", ".txt": "text/plain" };

/* what runs in every page, before anything of 两清's */
function SAID() {
  if (location.search.includes("wiped")) localStorage.clear();
  const say = (what) => navigator.sendBeacon("/__said", JSON.stringify({ page: location.pathname.replace(/^(\/split\/).+/, "$1…"), ...what }));
  addEventListener("error", (e) => say({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener("unhandledrejection", (e) => say({ error: `unhandled: ${e.reason?.stack ?? e.reason}` }));
  const loud = console.error;
  console.error = (...a) => (say({ error: a.map(String).join(" ") }), loud(...a));
  const ruler = document.createElement("i");
  ruler.style.cssText = "position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none";
  const tall = (height) => ((ruler.style.height = height), Math.round(ruler.getBoundingClientRect().height));
  let was = "";
  setInterval(() => {
    if (!document.body) return;
    if (!ruler.isConnected) document.body.append(ruler);
    const v = window.visualViewport;
    const sheet = document.querySelector("dialog[open]")?.getBoundingClientRect();
    const room = `page ${innerWidth}x${innerHeight}, seen ${Math.round(v.offsetTop)} to ${Math.round(v.offsetTop + v.height)}, svh ${tall("100svh")}, dvh ${tall("100dvh")}, lvh ${tall("100lvh")}, safe foot ${tall("env(safe-area-inset-bottom)")}, safe top ${tall("env(safe-area-inset-top)")}, scrolled ${Math.round(scrollY)}${sheet ? `, sheet ${Math.round(sheet.top)} to ${Math.round(sheet.bottom)}` : ""}${document.activeElement?.matches("input, textarea") ? ", typing" : ""}`;
    // (once it has stood still: what it passes on the way is a frame each)
    if (room === was) return;
    was = room;
    say({ room });
  }, 400);
}

/* A link, a link the phone may not drag and a button with nothing of 两清 around them, set as changle.ca sets every
   element (styles/global.css): what this phone tells a page of a finger that stays down on them. */
const HOLD = `<!doctype html><meta name="viewport" content="width=device-width"><title>hold</title>
<style>*{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}body{font:22px sans-serif}a,button{display:block;box-sizing:border-box;width:300px;height:80px;margin:0 0 24px;font:inherit}</style>
<a href="/plain-hold?on">a link</a><a href="/plain-hold?on" draggable="false">a link that stays put</a><button>a button</button><p id="p">heard nothing</p>
<script>let heard=[],from=0;for(const t of ["touchstart","touchend","touchcancel","pointercancel","contextmenu","dragstart","click"])addEventListener(t,(e)=>{if(t==="touchstart")heard=[],from=e.timeStamp;if(t==="click")e.preventDefault();heard.push(t+" at "+Math.round(e.timeStamp-from));p.textContent="heard "+heard.join(", ")},{capture:true,passive:t!=="click"})</script>`;

const onward = (q) => ({ host: "127.0.0.1", port: Number(server), method: q.method, path: q.url, headers: q.headers });
createServer((q, s) => {
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  if (pathname === "/__said") {
    let said = "";
    q.on("data", (d) => (said += d));
    q.on("end", () => (appendFileSync(log, `${new Date().toISOString().slice(11, 19)} ${said}\n`), s.writeHead(204).end()));
    return;
  }
  if (pathname === "/plain-hold") return void (s.setHeader("content-type", TYPES[".html"]), s.end(HOLD));
  if (pathname.startsWith("/split/api/")) {
    const r = request(onward(q), (a) => (s.writeHead(a.statusCode, a.headers), a.pipe(s)));
    r.on("error", () => (s.writeHead(502), s.end()));
    q.pipe(r);
    return;
  }
  const at = (p) => join(dist, normalize(p).replace(/^(\.\.[/\\])+/, ""));
  // (as Cloudflare Pages has it: /split and every ledger's address are 两清's page)
  const file = /^\/split(\/|$)/.test(pathname) ? at("split.html") : [at(pathname), at(`${pathname}.html`), at(join(pathname, "index.html"))].find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) return void s.writeHead(404).end();
  s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
  s.end(readFileSync(file, "utf8").replace("<head>", `<head><script>(${SAID})()</script>`));
})
  .on("upgrade", (q, socket, head) => {
    const r = request(onward(q));
    r.on("upgrade", (a, up, first) => {
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(a.headers).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
      if (first.length) socket.write(first);
      if (head.length) up.write(head);
      up.pipe(socket).pipe(up);
      up.on("error", () => socket.destroy());
      socket.on("error", () => up.destroy());
    });
    r.on("response", (a) => (socket.end(`HTTP/1.1 ${a.statusCode} \r\n\r\n`), a.resume()));
    r.on("error", () => socket.destroy());
    r.end();
  })
  .listen(Number(port), "127.0.0.1");
