// Hands out the built app (dist/app) with tour.js slipped into its pages, so that the demo can go through itself where
// nothing outside Safari can press anything: Apple's iPhone simulator (run.sh). Each time the demo stands still it asks
// for its picture here, and at the end it hands in what it noted. Everything in it is invented (SEC-12).
//   node serve.mjs PORT OUT [the simulator's id]
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";

const [port = "8890", out = "ios-out", phone] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const app = new URL("../../dist/app/", import.meta.url), TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", woff2: "font/woff2", svg: "image/svg+xml", png: "image/png", webmanifest: "application/manifest+json", txt: "text/plain", pdf: "application/pdf" };
let pictures = 0;

createServer((ask, answer) => {
  const { pathname, searchParams } = new URL(ask.url, "http://phone");
  console.log(ask.method, ask.url);
  const say = (status, body = "", type = "txt") => answer.writeHead(status, { "content-type": TYPES[type], "cache-control": "no-store" }).end(body);
  if (pathname === "/__picture") {
    const file = `${out}/${String(++pictures).padStart(2, "0")}-${(searchParams.get("name") ?? "").replace(/[^a-z0-9-]/g, "")}.png`;
    return phone ? void execFile("xcrun", ["simctl", "io", phone, "screenshot", file], (wrong) => say(wrong ? 500 : 204)) : say(204);
  }
  if (pathname === "/__report") {
    let said = "";
    ask.on("data", (part) => (said += part));
    return void ask.on("end", () => { writeFileSync(`${out}/report.json`, said); say(204); });
  }
  try {
    if (pathname === "/__tour.js") return say(200, readFileSync(new URL("tour.js", import.meta.url)), "js");
    if (pathname === "/__statement.pdf") return say(200, readFileSync(`${out}/statement.pdf`), "pdf");
    const name = pathname === "/" ? "index.html" : pathname === "/demo" ? "demo.html" : pathname.slice(1), type = extname(name).slice(1), body = readFileSync(new URL(name, app));
    say(200, type === "html" ? body.toString().replace("<head>", '<head><script src="/__tour.js"></script>') : body, type);
  } catch {
    say(404);
  }
}).listen(Number(port), "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/demo?tour=zh`));
