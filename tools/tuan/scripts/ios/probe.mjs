// A page that says what an iPhone tells a page: which Safari, whose language, how tall the page is with Safari's bar
// large and small, and what a page's app on the home screen starts with (its cookies? its storage? its address?).
//   node probe.mjs PORT LOG
import { createServer } from "node:https";
import { appendFileSync, readFileSync } from "node:fs";

const [port, log, key, cert] = process.argv.slice(2);
const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>探路</title><link rel="manifest" href="/m.webmanifest"><meta name="apple-mobile-web-app-title" content="温村好物商家"><meta name="apple-mobile-web-app-capable" content="yes">
<style>body{margin:0;font:20px system-ui;background:#fff}i{position:absolute;visibility:hidden;width:1px;top:0}main{height:3000px;padding:60px 16px}footer{position:fixed;left:0;right:0;bottom:0;background:#fd8;padding:8px 8px calc(8px + env(safe-area-inset-bottom))}</style>
<i id="s" style="height:100svh"></i><i id="l" style="height:100lvh"></i><i id="d" style="height:100dvh"></i><i id="b" style="height:env(safe-area-inset-bottom)"></i>
<main><h1>探路</h1><p id="t"></p><p><a href="/else">去外面</a></p></main><footer>底</footer>
<script>
const say = (what) => fetch("/said", { method: "POST", body: JSON.stringify({ at: location.pathname + location.search, ...what }), keepalive: true });
const rooms = (path) => fetch("https://rooms.changle.test:8799/api/auth/" + path, { method: "POST", credentials: "include" }).then((r) => r.text(), (e) => "failed: " + e);
const h = (id) => document.getElementById(id).offsetHeight;
const room = () => ({ inner: innerHeight, wide: innerWidth, seen: Math.round(visualViewport.height), svh: h("s"), lvh: h("l"), dvh: h("d"), foot: h("b"), screen: screen.width + "x" + screen.height, scrolled: Math.round(scrollY) });
const app = navigator.standalone === true;
say({ app, ua: navigator.userAgent, lang: navigator.language, langs: navigator.languages, platform: navigator.platform, touch: navigator.maxTouchPoints, push: "PushManager" in window, note: "Notification" in window ? Notification.permission : "none", room: room(), cookies: document.cookie, server: "__COOKIE__", kept: localStorage.getItem("kept") });
rooms(app ? "restore" : "code").then((is) => { say({ app, rooms: is }); document.getElementById("t").textContent += " · " + is; });
if (!app) { document.cookie = "seen=here; path=/; max-age=8640000; SameSite=Lax; Secure"; localStorage.setItem("kept", "here"); }
document.getElementById("t").textContent = app ? "从桌面打开" : "在浏览器里";
let was = "";
const look = () => { return; const r = room(); const k = [r.inner, r.seen, r.dvh, r.foot].join(); if (k === was) return; was = k; say({ app, room: r }); };
addEventListener("resize", look); visualViewport.addEventListener("resize", look); addEventListener("scroll", look); 
document.addEventListener("visibilitychange", () => say({ app, seen: document.visibilityState }));
</script></html>`;

createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (q, s) => {
  const host = String(q.headers.host ?? "");
  if (host.startsWith("rooms.")) {
    const cors = { "access-control-allow-origin": String(q.headers.origin ?? "*"), "access-control-allow-credentials": "true", "content-type": "text/plain", "cache-control": "no-store" };
    q.resume().on("end", () => {
      // (the site's own: host only, HttpOnly, its own path; and one for the whole of the site beside it)
      if (q.url === "/api/auth/code") return s.writeHead(200, { ...cors, "set-cookie": ["cs=here; Max-Age=8640000; Path=/api/auth; HttpOnly; SameSite=Lax; Secure", "wide=here; Domain=changle.test; Max-Age=8640000; Path=/; HttpOnly; SameSite=Lax; Secure"] }).end("kept");
      s.writeHead(200, cors).end("sent: " + (q.headers.cookie ?? "nothing"));
    });
    return;
  }
  if (q.url === "/said") {
    let said = "";
    q.on("data", (d) => (said += d));
    q.on("end", () => { appendFileSync(log, `${new Date().toISOString().slice(11, 19)} ${said}\n`); s.writeHead(204).end(); });
    return;
  }
  if (q.url === "/m.webmanifest") return s.writeHead(200, { "content-type": "application/manifest+json" }).end(JSON.stringify({ id: "/my", name: "温村好物 商家后台", short_name: "好物商家", start_url: "/my?from=home", scope: "/", display: "standalone", icons: [] }));
  // (a cookie only the server sees, as the rooms server's sign-in is)
  s.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "set-cookie": "secret=here; Path=/; Max-Age=8640000; HttpOnly; SameSite=Lax; Secure" }).end(page.replace("__COOKIE__", String(q.headers.cookie ?? "").replace(/[^\w=; ]/g, "")));
}).listen(Number(port), "127.0.0.1");
