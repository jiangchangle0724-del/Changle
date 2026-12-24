// What stands between the simulated iPhone and the test server (turns.sh): https under a name of its own (a certificate
// trusted by this one simulator), as slow as a phone's network is, with the site's sign-in answered (/in: a merchant who's
// signed in already). Each page also writes down what it draws, frame by frame, when it's turned (/__trace.js, to LOG).
//   npx esbuild scripts/ios/live.mjs --bundle --platform=node --format=esm --outfile=X && node X PORT TO LOG KEY CERT
import { createServer } from "node:https";
import { Agent, request } from "node:http";
import { appendFileSync, readFileSync } from "node:fs";
import { SESSION } from "../../tests/accounts.ts";

const [port, to, log, key, cert] = process.argv.slice(2);
const say = (line) => appendFileSync(log, line + "\n");
const agent = new Agent({ keepAlive: true, maxSockets: 24 });
/** How long the network takes, there and back. */
const slow = (url) => (/\/assets\//.test(url) ? 40 : /\/photo/.test(url) ? 70 : 120);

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
  const answer = (body) => s.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
  if (q.url === "/api/auth/code") return q.resume().on("end", () => answer({ sent: true, dev: "424242" }));
  if (q.url === "/api/auth/verify") return q.resume().on("end", () => answer({ token: SESSION.leader }));
  if (q.url === "/in") return s.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><script>localStorage.setItem("changle.session", "${SESSION.leader}"); location.replace("/tuan/my");</script>`);
  const headers = { ...q.headers };
  const page = q.headers["sec-fetch-dest"] === "document" || /text\/html/.test(q.headers.accept ?? "");
  if (page) headers["accept-encoding"] = "identity";
  const began = Date.now();
  setTimeout(() => {
    const on = request({ host: "127.0.0.1", port: Number(to), path: q.url, method: q.method, headers, agent }, (r) => {
      const back = { ...r.headers };
      delete back["transfer-encoding"]; delete back.connection;
      if (page || /\/api\//.test(q.url)) say(`${Date.now()} --- ${r.statusCode} ${q.method} ${q.url.slice(0, 90)} ${Date.now() - began}ms`);
      if (!/text\/html/.test(back["content-type"] ?? "")) { s.writeHead(r.statusCode, back); return r.pipe(s); }
      // the page goes on as it comes, with the tracer first
      delete back["content-length"];
      s.writeHead(r.statusCode, back);
      let first = true; r.setEncoding("utf8");
      r.on("data", (part) => {
        if (first && part.includes("<head>")) { part = part.replace("<head>", '<head><script src="/__trace.js"></script>'); first = false; }
        s.write(part);
      }).on("end", () => s.end());
    });
    on.on("error", (e) => { say(`${Date.now()} --- failed ${q.url} ${e.message}`); if (!s.headersSent) s.writeHead(502); s.end(); });
    q.pipe(on);
  }, slow(q.url));
}).listen(Number(port), "127.0.0.1", () => say(`${Date.now()} --- standing between`));
