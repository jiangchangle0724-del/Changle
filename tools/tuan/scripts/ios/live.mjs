// The live site, looked at by a simulated iPhone: every page as changle.ca serves it, under https://changle.test:PORT
// (a certificate of our own, trusted by this one simulator). Nothing is changed over there: only GETs go on, and the two
// reads that are POSTs. Cloudflare's visitor statistics never load (they count people). Each page also writes down what
// it draws, frame by frame, when it's turned (/__trace.js, to LOG).
//   node live.mjs PORT LOG KEY CERT
import { createServer } from "node:https";
import { Agent, request } from "node:https";
import { resolve4 } from "node:dns/promises";
import { appendFileSync, readFileSync } from "node:fs";

const [port, log, key, cert] = process.argv.slice(2);
const say = (line) => appendFileSync(log, line + "\n");
const [ip] = await resolve4("changle.ca");
const agent = new Agent({ keepAlive: true, maxSockets: 24, servername: "changle.ca" });

const TRACE = `(() => {
  const id = Math.random().toString(36).slice(2, 5), out = [];
  const send = () => { if (out.length) navigator.sendBeacon("/__log", out.splice(0).join("\\n")); };
  const say = (what) => out.push(Date.now() + " " + id + " " + what);
  setInterval(send, 300); addEventListener("pagehide", () => { say("pagehide"); send(); });
  const look = () => {
    const app = document.getElementById("app"); let all = 0, whole = 0;
    for (const img of document.querySelectorAll("#app img")) { const r = img.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width) { all++; if (img.complete && img.naturalWidth) whole++; } }
    return location.pathname + " y=" + Math.round(scrollY) + " letters=" + (app ? app.textContent.length : -1) + " pics=" + whole + "/" + all + " flip=" + (document.documentElement.dataset.flip || "-") + " ghosts=" + document.querySelectorAll("[data-waiting],.loading,[class*=ghost]").length;
  };
  let left = 0, on = false, last = "", n = 0, was = 0;
  const tick = (now) => { const is = look(); n++; if (is !== last) { say("frame " + n + " +" + Math.round(now - was) + "ms " + is); last = is; } was = now; if (left-- > 0) requestAnimationFrame(tick); else on = false; };
  const watch = (why) => { say(why); left = 120; if (!on) { on = true; last = ""; n = 0; was = performance.now(); requestAnimationFrame(tick); } };
  addEventListener("popstate", (e) => watch("popstate ua=" + e.hasUAVisualTransition), true);
  addEventListener("pageshow", (e) => watch("pageshow persisted=" + e.persisted + " nav=" + (performance.getEntriesByType("navigation")[0] || {}).type));
  addEventListener("pagereveal", (e) => watch("pagereveal vt=" + !!e.viewTransition));
  addEventListener("pageswap", (e) => say("pageswap vt=" + !!e.viewTransition));
  addEventListener("click", () => watch("click"), true);
  addEventListener("touchstart", (e) => say("touchstart " + Math.round(e.touches[0].clientX) + "," + Math.round(e.touches[0].clientY)), { capture: true, passive: true });
  addEventListener("touchcancel", () => say("touchcancel"), { capture: true, passive: true });
  addEventListener("error", (e) => say("ERROR " + e.message), true);
  const start = document.startViewTransition && document.startViewTransition.bind(document);
  if (start) document.startViewTransition = (u) => { say("vt start"); const t = start(u); t.updateCallbackDone.then(() => say("vt drawn"), () => {}); t.ready.then(() => say("vt ready"), (e) => say("vt skipped " + e.name)); t.finished.then(() => say("vt finished"), () => {}); return t; };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 80) say("long " + e.name + " " + Math.round(e.duration)); }).observe({ entryTypes: ["longtask"] }); } catch {}
  say("opened " + location.pathname + location.search + " dpr=" + devicePixelRatio + " " + innerWidth + "x" + innerHeight + " " + navigator.userAgent.replace(/.*Version/, "Version"));
})();`;

createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (q, s) => {
  if (q.url === "/__trace.js") return s.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "max-age=3600" }).end(TRACE);
  if (q.url === "/__log") {
    let said = "";
    q.on("data", (d) => (said += d)).on("end", () => { say(said); s.writeHead(204).end(); });
    return;
  }
  const reads = q.method === "GET" || q.method === "HEAD" || /^\/tuan\/api\/(orders\/mine|foryou)/.test(q.url);
  if (!reads || q.url.startsWith("/cdn-cgi/") || q.url.startsWith("/api/ev")) return q.resume().on("end", () => s.writeHead(204).end());
  const headers = { ...q.headers, host: "changle.ca" };
  for (const name of ["origin", "referer"]) if (headers[name]) headers[name] = headers[name].replace(/https:\/\/changle\.test:\d+/, "https://changle.ca");
  const page = q.headers["sec-fetch-dest"] === "document" || /text\/html/.test(q.headers.accept ?? "");
  if (page) headers["accept-encoding"] = "identity";
  const began = Date.now();
  const on = request({ host: ip, servername: "changle.ca", port: 443, path: q.url, method: q.method, headers, agent }, (r) => {
    const back = { ...r.headers };
    delete back["strict-transport-security"]; delete back["alt-svc"]; delete back["nel"]; delete back["report-to"];
    if (back.location) back.location = back.location.replace("https://changle.ca", "");
    if (page || /\/api\//.test(q.url)) say(`${Date.now()} --- ${r.statusCode} ${q.method} ${q.url.slice(0, 90)} ${Date.now() - began}ms`);
    if (!/text\/html/.test(back["content-type"] ?? "")) { s.writeHead(r.statusCode, back); return r.pipe(s); }
    // the page goes on as it comes, with the tracer first and Cloudflare's statistics left out
    delete back["content-length"];
    s.writeHead(r.statusCode, back);
    let first = true; r.setEncoding("utf8");
    r.on("data", (part) => {
      if (first && part.includes("<head>")) { part = part.replace("<head>", '<head><script src="/__trace.js"></script>'); first = false; }
      s.write(part.replace(/<script[^>]*cloudflareinsights[^>]*><\/script>/g, ""));
    }).on("end", () => s.end());
  });
  on.on("error", (e) => { say(`${Date.now()} --- failed ${q.url} ${e.message}`); if (!s.headersSent) s.writeHead(502); s.end(); });
  q.pipe(on);
}).listen(Number(port), "127.0.0.1", () => say(`${Date.now()} --- changle.ca is ${ip}`));
