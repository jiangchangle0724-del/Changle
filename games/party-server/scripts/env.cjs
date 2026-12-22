// Work out the light the dancers shine with (art/env.ts) into assets/dancer/env.gz, so no phone has to:
// made on the spot, its shaders alone froze the page for half a second. Run it again after
// src/client/stage/light.ts changes or three is updated:
//   node scripts/env.cjs
// The file, gzipped: width and height (two bytes each), then every pixel as three.js's RGB9E5 (four
// bytes), one byte plane after another, each byte as its difference from the one before it.
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");
const root = path.join(__dirname, "..");
const SIZE = Number(process.argv[2] ?? 64);

const half = (h) => {
  const e = (h >> 10) & 31;
  const m = h & 1023;
  const v = e === 0 ? m * 2 ** -24 : e === 31 ? 65504 : (1 + m / 1024) * 2 ** (e - 15);
  return h & 0x8000 ? 0 : v;
};
/** OpenGL's shared exponent (GL_UNSIGNED_INT_5_9_9_9_REV). */
const rgb9e5 = (r, g, b) => {
  const top = Math.max(r, g, b, 1e-9);
  let e = Math.max(-16, Math.floor(Math.log2(top))) + 16;
  let k = 2 ** (e - 24);
  if (Math.round(top / k) === 512) k = 2 ** (++e - 24);
  const q = (v) => Math.min(511, Math.round(v / k));
  return (q(r) | (q(g) << 9) | (q(b) << 18) | (e << 27)) >>> 0;
};

(async () => {
  const js = (await esbuild.build({ entryPoints: [path.join(root, "art/env.ts")], bundle: true, format: "iife", write: false, logLevel: "warning", absWorkingDir: root })).outputFiles[0].text;
  const srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": q.url === "/page.js" ? "text/javascript" : "text/html" }); r.end(q.url === "/page.js" ? js : '<!doctype html><body><script src="/page.js"></script>'); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  p.on("pageerror", (e) => console.error("page:", String(e)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  const { w, h, px } = await p.evaluate((s) => window.bake(s), SIZE);
  await b.close();
  srv.close();
  const from = Buffer.from(px, "base64");
  const n = w * h;
  const out = Buffer.alloc(4 + n * 4);
  out.writeUInt16LE(w, 0);
  out.writeUInt16LE(h, 2);
  for (let i = 0; i < n; i++) {
    const v = rgb9e5(half(from.readUInt16LE(i * 8)), half(from.readUInt16LE(i * 8 + 2)), half(from.readUInt16LE(i * 8 + 4)));
    for (let k = 0; k < 4; k++) out[4 + k * n + i] = (v >>> (8 * k)) & 255;
  }
  for (let i = out.length - 1; i > 4; i--) out[i] = (out[i] - out[i - 1]) & 255;
  const gz = zlib.gzipSync(out, { level: 9 });
  const file = process.env.OUT ?? path.join(root, "assets/dancer/env.gz");
  fs.writeFileSync(file, gz);
  console.log(`${file}: ${w} × ${h}, ${(gz.length / 1024).toFixed(0)} KB (${(out.length / 1024).toFixed(0)} unpacked)`);
})().catch((e) => { console.error(e); process.exit(1); });
