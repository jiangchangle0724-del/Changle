// Nothing on the TV's stage is made in the middle of something: every shader the graphics chip works
// out is started on before the first picture (Show.warm), and none after it, through the lobby, the
// players landing, the New Year's lanterns, fireworks, the moves' stickers and the results. One made on
// first use holds the whole page up, a quarter of a second or more on a phone. Run it after giving the
// stage something new to draw:
//   npm run build && node scripts/shaders-check.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "../dist/client");

(async () => {
  const srv = http
    .createServer((q, r) => {
      const url = q.url.split("?")[0];
      const file = path.join(root, url);
      if (url === "/") return void (r.writeHead(200, { "content-type": "text/html" }), r.end('<!doctype html><body style="margin:0"><div id="stage" style="position:fixed;inset:0"></div>'));
      if (!file.startsWith(root) || !fs.existsSync(file)) return void (r.writeHead(404), r.end());
      r.writeHead(200, { "content-type": file.endsWith(".js") ? "text/javascript" : "application/octet-stream" });
      fs.createReadStream(file).pipe(r);
    })
    .listen(0);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const bad = [];
  // (everything the stage has, and the least of it: a stage without shadows has shaders of its own)
  for (const gl of ["full", "any"]) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    page.on("pageerror", (e) => bad.push(`${gl}: ${e}`));
    await page.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype;
      const words = new WeakMap();
      const parts = new WeakMap();
      window.made = [];
      const { shaderSource, attachShader, linkProgram } = P;
      P.shaderSource = function (s, t) { words.set(s, t); return shaderSource.call(this, s, t); };
      P.attachShader = function (p, s) { parts.set(p, [...(parts.get(p) ?? []), words.get(s)]); return attachShader.call(this, p, s); };
      P.linkProgram = function (p) { window.made.push(parts.get(p).join("\n").replace(/\s+/g, " ").slice(-110)); return linkProgram.call(this, p); };
    });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?gl=${gl}`);
    await page.addScriptTag({ url: "/party/stage.js" });
    const late = await page.evaluate(async () => {
      const take = () => window.made.splice(0);
      const show = await window.partyStage.open(false);
      const first = take().length;
      show.patient = false;
      Object.assign(show, { pace() {}, timed() {} });
      show.attach(document.getElementById("stage"));
      show.stickers.atOnce = true;
      const players = [0, 1, 2, 3, 4].map((k) => ({ id: `p${k}`, name: `p${k}`, look: k, e: 0.9, quiet: false, fan: k === 2, hitAt: 0, goldAt: 0, rating: 3 }));
      let local = 10_000;
      const scene = (n, o) => {
        for (let i = 0; i < n; i++) show.frame({ scene: "lobby", song: null, doing: { kind: "idle" }, p: 0, beat: 0, on: 0, hype: 0, gold: false, lit: 0, players: [], star: null, lesson: false, sides: [0, 0], heights: null, local: (local += 100), ...o });
        return take();
      };
      const dance = { scene: "dance", song: "song-gong-xi-fa-cai", doing: { kind: "move", id: "ny-ribbon" }, on: 1, players };
      const out = { first, "the first picture": scene(1, {}), "players landing": scene(12, { players }), "New Year's lanterns": scene(14, { song: "song-gong-xi-fa-cai" }) };
      show.world.fireworks(3);
      out.fireworks = scene(20, dance);
      show.stickers.want("song-gong-xi-fa-cai", ["ny-ribbon"]);
      out.stickers = scene(2, dance);
      show.world.fireworks(3);
      out["fireworks again"] = scene(6, dance);
      out["the handkerchiefs"] = scene(12, { ...dance, song: "square-medium", doing: { kind: "move", id: "yangge-twist" } });
      out["the results"] = scene(12, { ...dance, scene: "results", song: "song-apt", star: "p0" });
      return out;
    });
    console.log(`gl=${gl}: ${late.first} shaders before the first picture`);
    for (const [when, made] of Object.entries(late)) if (when !== "first" && made.length) bad.push(`gl=${gl}, ${when}: ${made.length} made late: ${made.map((m) => `…${m}`).join("\n    ")}`);
    await page.close();
  }
  await browser.close();
  srv.close();
  console.log(bad.length ? `FAILED: ${bad.join("\n  ")}` : "OK");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
