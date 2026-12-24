// An experiment (never for main): on the simulated iPhone a sheet went blank when a finger pressed the field in it, and
// what was pasted didn't arrive. This stands in front of the local server, puts look.js into its pages with one thing
// changed at a time (?x=N), serves a few plain pages with a sheet of their own (/plain/A…), and keeps what they note.
//   node exp.mjs PORT SERVER'S-PORT CODE KEY FILE
import http from "node:http";
import { appendFileSync, readFileSync } from "node:fs";

const [port, behind, code, key, out] = process.argv.slice(2);
const look = readFileSync(new URL("look.js", import.meta.url), "utf8").replaceAll("__CODE__", code).replaceAll("__KEY__", key);
const plain = (kind) => `<!doctype html><html lang="zh"><head><script src="/__look.js"></script><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${kind}</title><style>
body { margin: 0; padding: 60px 16px; background: #ffc24a; font: 17px/1.5 system-ui; } button { min-height: 48px; font: inherit; } p { margin: 0 0 24px; }
.scrim { position: fixed; inset: 0; z-index: 40; display: flex; align-items: flex-end; } .scrim[hidden] { display: none; }
.dim { position: absolute; inset: 0; background: rgba(20, 18, 42, 0.46); }
.sheet { position: relative; width: 100%; height: 640px; border-radius: 28px 28px 0 0; background: #fffaf0; } .body { padding: 24px; }
input { box-sizing: border-box; width: 100%; height: 56px; padding: 0 16px; border: 2px solid #999; border-radius: 16px; font: inherit; }
${"BCDE".includes(kind) ? ".body { max-height: 600px; overflow-y: auto; -webkit-overflow-scrolling: touch; }" : ""}
${"CDE".includes(kind) ? "html, body { overflow: hidden; } * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; touch-action: manipulation; } input { -webkit-user-select: text; user-select: text; }" : ""}
</style></head><body><button id="add">加上地点</button>${"<p>words on the page under it</p>".repeat(30)}
<div class="scrim" hidden><div class="dim"></div><div class="sheet"><div class="body"><p>去哪儿</p><input type="text" placeholder="小美家"><p id="got"></p><button id="read">从剪贴板粘贴</button></div></div></div>
<script src="/__plain.js"></script></body></html>`;
const PLAIN = `const q = (s) => document.querySelector(s); addEventListener("click", () => {});
q("#add").addEventListener("click", () => { q(".scrim").hidden = false; q("input").focus({ preventScroll: true }); });
q("#read").addEventListener("click", async () => { try { const text = await navigator.clipboard.readText(); q("#got").textContent = "got " + text; } catch (e) { q("#got").textContent = "refused " + e.name; } });`;

const asked = (headers) => Object.fromEntries(Object.entries({ ...headers, "accept-encoding": "identity" }).map(([n, v]) => [n, typeof v === "string" ? v.replaceAll(`127.0.0.1:${port}`, `127.0.0.1:${behind}`) : v]));
const upstream = (req) => http.request({ host: "127.0.0.1", port: behind, path: req.url, method: req.method, headers: asked(req.headers) });
const send = (res, type, body) => void res.writeHead(200, { "content-type": type, "cache-control": "no-store" }).end(body);
const server = http.createServer((req, res) => {
  if (req.url === "/__look.js") return send(res, "text/javascript", look);
  if (req.url === "/__plain.js") return send(res, "text/javascript", PLAIN);
  if (req.url.startsWith("/plain/")) return send(res, "text/html; charset=utf-8", plain(req.url[7]));
  if (req.url === "/__log") {
    let body = "";
    req.on("data", (d) => (body += d));
    return req.on("end", () => (appendFileSync(out, body), res.writeHead(204).end()));
  }
  const up = upstream(req);
  up.on("response", (from) => {
    if (!String(from.headers["content-type"]).startsWith("text/html")) return void (res.writeHead(from.statusCode, from.headers), from.pipe(res));
    let html = "";
    from.setEncoding("utf8");
    from.on("data", (d) => (html += d));
    from.on("end", () => {
      const { "content-length": _l, "transfer-encoding": _t, ...headers } = from.headers;
      res.writeHead(from.statusCode, headers).end(html.replace("<head>", '<head><script src="/__look.js"></script>'));
    });
  });
  up.on("error", (e) => res.writeHead(502).end(String(e)));
  req.pipe(up);
});
server.on("upgrade", (req, socket) => socket.destroy());
server.listen(Number(port), "127.0.0.1");
