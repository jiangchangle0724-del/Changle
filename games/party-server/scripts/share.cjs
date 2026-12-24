// Draw the picture a shared link shows (art/share.ts: the TV's own stage, everybody dancing, the name)
// into assets/share.jpg, 1200 × 630. Run it again after the dancer, a costume or the stage changes:
//   node scripts/share.cjs                                          the one in use
//   OUT=try.jpg node scripts/share.cjs "song=song-apt&move=apt-drum&at=7"   another song, a try
//   SIZE=1080x454 WORDS=0 OUT=try.jpg node scripts/share.cjs "left=0"       the stage alone, in another shape
//                                                    (the card on changle.ca: site/scripts/art/dance_how.py)
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..");
const [W, H] = (process.env.SIZE ?? "1200x630").split("x").map(Number);

const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
@font-face { font-family: "Unbounded"; src: url(/unbounded.woff2) format("woff2"); font-weight: 200 900; }
body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #0e0c22; color: #fff; font-family: "Unbounded", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", sans-serif; }
#stage { position: fixed; left: 0; top: 0; width: ${W}px; height: ${H}px; }
#stage.is-small { width: ${W / 8}px; height: ${H / 8}px; }
.shade { position: fixed; inset: 0; background: linear-gradient(90deg, rgba(14, 12, 34, 0.78), rgba(14, 12, 34, 0.5) 26%, transparent 46%); }
.words { position: fixed; left: 56px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; }
h1 { margin: 0; font-size: 132px; line-height: 1.08; font-weight: 900; letter-spacing: -2px; text-shadow: 0 0 6px var(--n), 0 0 38px var(--n), 0 4px 18px rgba(8, 5, 24, 0.7); }
h2 { margin: 6px 0 0 4px; font-size: 44px; line-height: 1.1; font-weight: 800; color: var(--n); text-shadow: 0 2px 12px rgba(8, 5, 24, 0.8); }
p { margin: 26px 0 0 4px; font-size: 31px; line-height: 1.4; font-weight: 700; text-shadow: 0 2px 12px rgba(8, 5, 24, 0.9); }
b { position: fixed; left: 60px; bottom: 40px; font-size: 24px; font-weight: 700; opacity: 0.92; text-shadow: 0 2px 10px rgba(8, 5, 24, 0.9); }
${process.env.WORDS === "0" ? ".shade, .words, body > b { display: none; }" : ""}
</style><body><div id="stage"></div><div class="shade"></div>
<div class="words"><h1>一起跳</h1><h2>Dance Along</h2><p>一台手机就能跳<br>投到电视，全家一起跳</p></div><b>changle.ca</b>
<script src="/page.js"></script>`;

(async () => {
  const js = (await esbuild.build({ entryPoints: [path.join(root, "art/share.ts")], bundle: true, format: "iife", write: false, logLevel: "warning", absWorkingDir: root })).outputFiles[0].text;
  const files = { "/": ["text/html", page], "/page.js": ["text/javascript", js], "/dancer.gz": ["application/octet-stream", fs.readFileSync(path.join(root, "assets/dancer/dancer.gz"))], ...Object.fromEntries(fs.readdirSync(path.join(root, "assets/coach")).map((f) => [`/coach/${f}`, ["application/octet-stream", fs.readFileSync(path.join(root, "assets/coach", f))]])), "/unbounded.woff2": ["font/woff2", fs.readFileSync(path.join(root, "src/client/fonts/unbounded.woff2"))] };
  const srv = http.createServer((q, r) => { const f = files[q.url.split("?")[0]]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": f[0] }); r.end(f[1]); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  // (drawn twice as big, then brought down: smooth edges)
  const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })).newPage();
  p.on("pageerror", (e) => console.error("page:", String(e)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?${process.argv[2] ?? ""}`);
  await p.waitForFunction(() => window.ready === true, null, { timeout: 240000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  const big = (await p.screenshot({ type: "png", timeout: 120000 })).toString("base64");
  const small = await b.newPage();
  const url = await small.evaluate(async ([src, w, h]) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(im, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.86);
  }, [`data:image/png;base64,${big}`, W, H]);
  const out = process.env.OUT ?? path.join(root, "assets/share.jpg");
  const jpg = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  fs.writeFileSync(out, jpg);
  console.log(out, `${(jpg.length / 1024).toFixed(0)} KB`, `quality level ${await p.evaluate(() => window.level)} (0 is the best)`);
  await b.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
