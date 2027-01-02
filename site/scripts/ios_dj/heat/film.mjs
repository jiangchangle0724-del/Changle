// film.html in the Mac's own Safari (the engine an iPad has), by its WebDriver: node film.mjs OUT [chromium: only serve]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { appendFileSync, createReadStream, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), films = process.env.FILMS ?? join(here, "../../../public/models/dancer/film"); const out = process.argv[2]; let through; const end = new Promise((ok) => (through = ok));
createServer((q, s) => {
  if (q.url === "/__said") { let t = ""; q.on("data", (d) => (t += d)); q.on("end", () => { console.log(t); appendFileSync(out, t + "\n"); if (t.includes('"done"')) through(); s.end("{}"); }); return; }
  const f = q.url.startsWith("/tape/") ? join(films, q.url) : join(here, q.url === "/" ? "film.html" : q.url.slice(1)); if (!existsSync(f)) return void s.writeHead(404).end();
  s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); createReadStream(f).pipe(s);
}).listen(4180);
if (process.argv[3]) { await end; process.exit(0); }
const ask = async (path, body, method = body ? "POST" : "GET") => { const r = await (await fetch(`http://127.0.0.1:4445${path}`, { method, ...(body ? { body: JSON.stringify(body), headers: { "content-type": "application/json" } } : {}) })).json(); if (r.value?.error) console.log("driver", JSON.stringify(r.value).slice(0, 400)); return r.value; };
const d = spawn("safaridriver", ["-p", "4445"], { stdio: "inherit" }); await new Promise((ok) => setTimeout(ok, 3000));
const { sessionId } = await ask("/session", { capabilities: { alwaysMatch: { browserName: "safari" } } });
await ask(`/session/${sessionId}/url`, { url: "http://127.0.0.1:4180/" });
await Promise.race([end, new Promise((ok) => setTimeout(ok, 420_000))]); await ask(`/session/${sessionId}`, null, "DELETE"); d.kill(); process.exit(0);
