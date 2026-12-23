// Stands in front of the local server and slips drive.js into the pages, so they can go through themselves
// in Apple's iPhone simulator (run.sh), where nothing outside Safari can tap. What the pages note comes back
// to /__report.
//   node proxy.mjs [port] [server's port] [file for the notes]
import http from "node:http";
import { readFileSync, writeFileSync } from "node:fs";

const [port = 8890, behind = 8787, out = "report.json"] = process.argv.slice(2);
const drive = readFileSync(new URL("drive.js", import.meta.url));

/** The server is asked as if from its own address, so it knows its own pages (the Referer) and its own sockets (the Origin). */
const asked = (headers) =>
  Object.fromEntries(Object.entries({ ...headers, "accept-encoding": "identity" }).map(([name, value]) => [name, typeof value === "string" ? value.replaceAll(`127.0.0.1:${port}`, `127.0.0.1:${behind}`) : value]));
const upstream = (req) => http.request({ host: "127.0.0.1", port: behind, path: req.url, method: req.method, headers: asked(req.headers) });

const server = http.createServer((req, res) => {
  console.log(req.method, req.url);
  if (req.url === "/__drive.js") return void res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }).end(drive);
  if (req.url === "/__report") {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => (writeFileSync(out, body), res.writeHead(204).end()));
    return;
  }
  const up = upstream(req);
  up.on("response", (from) => {
    if (!String(from.headers["content-type"]).startsWith("text/html")) return void (res.writeHead(from.statusCode, from.headers), from.pipe(res));
    let html = "";
    from.setEncoding("utf8");
    from.on("data", (d) => (html += d));
    from.on("end", () => {
      const { "content-length": _l, "transfer-encoding": _t, ...headers } = from.headers;
      res.writeHead(from.statusCode, headers).end(html.replace("<head>", '<head><script src="/__drive.js"></script>'));
    });
  });
  up.on("error", (e) => res.writeHead(502).end(String(e)));
  req.pipe(up);
});
server.on("upgrade", (req, socket, first) => {
  const up = upstream(req);
  up.on("upgrade", (res, other, rest) => {
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
    if (rest.length) socket.write(rest);
    if (first.length) other.write(first);
    other.pipe(socket).pipe(other);
    for (const s of [socket, other]) s.on("error", () => (socket.destroy(), other.destroy()));
  });
  up.on("error", () => socket.destroy());
  up.end();
});
server.listen(Number(port), "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/when?drive=1`));
