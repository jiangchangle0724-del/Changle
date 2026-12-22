// Stands in front of the local server and slips drive.js into the page, so the page can go through itself in
// Apple's iPhone simulator (run.sh), where nothing outside Safari can tap. Its numbers come back to /__report.
//   node proxy.mjs [port] [server's port] [file for the numbers]
import http from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const [port = 8790, behind = 8788, out = "report.json"] = process.argv.slice(2);
const drive = readFileSync(new URL("drive.js", import.meta.url));

/** Photos as heavy as Google's, made up: soft colors with some grain. */
const photos = Array.from({ length: 6 }, (_, k) => {
  const [w, h] = [800, 600];
  const rows = [];
  let seed = k * 7919 + 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) % 12);
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x++) {
      const at = 1 + x * 3;
      row[at] = 120 + 90 * Math.sin((x + k * 90) / 140) + noise();
      row[at + 1] = 110 + 80 * Math.sin((y + k * 60) / 90) + noise();
      row[at + 2] = 90 + 70 * Math.cos((x + y) / 160) + noise();
    }
    rows.push(row);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 1 })), chunk("IEND", Buffer.alloc(0))]);
});

const server = http.createServer((req, res) => {
  if (req.url === "/__drive.js") return void res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }).end(drive);
  if (req.url.startsWith("/__photo/")) return void res.writeHead(200, { "content-type": "image/png", "cache-control": "max-age=3600" }).end(photos[Number(req.url.split("/").pop()) % photos.length]);
  if (req.url === "/__report") {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      console.log(body);
      writeFileSync(out, body);
      res.writeHead(204).end();
    });
    return;
  }
  const up = http.request({ host: "127.0.0.1", port: behind, path: req.url, method: req.method, headers: { ...req.headers, "accept-encoding": "identity" } }, (from) => {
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
  const up = http.request({ host: "127.0.0.1", port: behind, path: req.url, method: "GET", headers: req.headers });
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
server.listen(Number(port), "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/eat/?drive=1`));
