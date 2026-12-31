// Draw the songs' covers and the players' portraits (art/covers.ts) into assets/covers and
// assets/people (each 团子's face, and it standing and jumping). Run it again after a costume, a pose (src/shared/signature.ts) or the dancer changes:
//   node scripts/covers.cjs            all of them
//   node scripts/covers.cjs ymca apt   only those whose id contains one of these
//   node scripts/covers.cjs people 16  only the portraits, from the sixteenth look on
//   SHEET=out.png node scripts/covers.cjs …   a sheet to choose a pose from: both moves, eight beats each
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..");
const W = 480;
const H = 600;
const FACE = 256;
/** a 团子 standing, and jumping */
const BODY = [400, 480];

(async () => {
  const js = (await esbuild.build({ entryPoints: [path.join(root, "art/covers.ts")], bundle: true, format: "iife", write: false, logLevel: "warning", absWorkingDir: root })).outputFiles[0].text;
  const files = { "/": ["text/html", '<!doctype html><meta charset="utf-8"><body><script src="/page.js"></script>'], "/page.js": ["text/javascript", js], "/dancer.gz": ["application/octet-stream", fs.readFileSync(path.join(root, "assets/dancer/dancer.gz"))], ...Object.fromEntries(fs.readdirSync(path.join(root, "assets/coach")).map((f) => [`/coach/${f}`, ["application/octet-stream", fs.readFileSync(path.join(root, "assets/coach", f))]])) };
  const srv = http.createServer((q, r) => { const f = files[q.url]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": f[0] }); r.end(f[1]); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  p.on("pageerror", (e) => console.error("page:", String(e)));
  p.on("console", (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && console.error(m.text().slice(0, 600)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const pick = process.argv.slice(2);
  const people = pick[0] === "people";
  const ids = (await p.evaluate(() => window.ids)).filter((id) => !people && (!pick.length || pick.some((x) => id.includes(x))));
  const save = (file, url) => { const buf = Buffer.from(url.slice(url.indexOf(",") + 1), "base64"); fs.writeFileSync(file, buf); return buf.length; };
  if (process.env.SHEET) {
    const cells = [];
    for (const id of ids) {
      const moves = process.env.MOVES ? process.env.MOVES.split(",") : await p.evaluate((id) => window.moves[id], id);
      for (const m of moves) for (let at = 0; at < 8; at++) cells.push([`${id.replace("song-", "")} ${m} ${at}`, await p.evaluate(([id, m, at]) => window.cover(id, 160, 200, 0.9, { move: m, at }), [id, m, at])]);
    }
    await p.setViewportSize({ width: 16 * 122, height: 800 });
    await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(16,122px);background:#2a2350;color:#fff;font:10px sans-serif}div{text-align:center}img{width:120px;display:block}</style>${cells.map(([t, u]) => `<div><img src="${u}">${t}</div>`).join("")}`);
    await p.waitForTimeout(300);
    await p.screenshot({ path: process.env.SHEET, fullPage: true });
  } else {
    let sum = 0;
    for (const id of ids) sum += save(path.join(root, `assets/covers/${id}.webp`), await p.evaluate(([id, w, h]) => window.cover(id, w, h), [id, W, H]));
    const n = pick.length && !people ? 0 : await p.evaluate(() => window.looks);
    for (let k = people ? Number(pick[1] ?? 0) : 0; k < n; k++) {
      sum += save(path.join(root, `assets/people/${k}.webp`), await p.evaluate(([k, s]) => window.person(k, s, s), [k, FACE]));
      for (const up of [false, true]) sum += save(path.join(root, `assets/people/${k}-${up ? "b" : "a"}.webp`), await p.evaluate(([k, up, w, h]) => window.whole(k, up, w, h), [k, up, ...BODY]));
    }
    console.log(`${ids.length} covers, ${n} portraits, ${(sum / 1024).toFixed(0)} KB`);
  }
  await b.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
