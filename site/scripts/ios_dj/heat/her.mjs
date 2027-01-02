// Her film in a real browser, as WebP pictures and as video (her.ts says what's measured): node her.mjs FILM OUT [safari|PATH of a chromium]
// FILM: a film's name (public/models/dancer/film/FILM.film and film/tape/FILM.tape), or a .film and a .tape with a comma between.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, "../../.."), dir = join(site, "public/models/dancer/film"); const [, , name, out, browser = "safari"] = process.argv;
const js = (await build({ entryPoints: [join(here, "her.ts")], bundle: true, format: "esm", write: false })).outputFiles[0].contents;
const [film, tape] = name.includes(",") ? name.split(",") : [join(dir, `${name}.film`), join(dir, "tape", `${name}.tape`)];
const files = { "/": [readFileSync(join(here, "her.html")), "text/html; charset=utf-8"], "/her.js": [js, "text/javascript"], "/her.film": [readFileSync(film), "application/octet-stream"], "/her.tape": [readFileSync(tape), "application/octet-stream"] };
let through; const end = new Promise((ok) => (through = ok));
createServer((q, s) => {
  if (q.url === "/__said") { let t = ""; q.on("data", (d) => (t += d)); q.on("end", () => { const o = JSON.parse(t); if (o.png) { writeFileSync(out.replace(/(\.\w+)?$/, `-${o.png}.png`), Buffer.from(o.data, "base64")); return void s.end("{}"); } console.log(t); appendFileSync(out, t + "\n"); if (t.includes('"done"')) through(); s.end("{}"); }); return; }
  const f = files[q.url.split("?")[0]]; if (!f) return void s.writeHead(404).end(); s.writeHead(200, { "content-type": f[1] }).end(f[0]);
}).listen(4180);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); let d;
if (browser === "safari") {
  const ask = async (path, body, method = body ? "POST" : "GET") => { const r = await (await fetch(`http://127.0.0.1:4445${path}`, { method, ...(body ? { body: JSON.stringify(body), headers: { "content-type": "application/json" } } : {}) })).json(); if (r.value?.error) console.log("driver", JSON.stringify(r.value).slice(0, 400)); return r.value; };
  d = spawn("safaridriver", ["-p", "4445"], { stdio: "inherit" }); await wait(3000); const { sessionId } = await ask("/session", { capabilities: { alwaysMatch: { browserName: "safari" } } });
  await ask(`/session/${sessionId}/url`, { url: "http://127.0.0.1:4180/" }); await Promise.race([end, wait(300_000)]); await ask(`/session/${sessionId}`, null, "DELETE");
} else { d = spawn(browser, ["--headless", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--user-data-dir=/tmp/her-chrome", "http://127.0.0.1:4180/?s=6"], { stdio: "ignore" }); await Promise.race([end, wait(300_000)]); }
d.kill(); process.exit(0);
