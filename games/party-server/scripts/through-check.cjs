// Nothing comes through the teachers' clothes: every move of every song's dance in its costume, from the front and from behind,
// each part of it a flat colour, looking for small islands of what's worn underneath inside what's worn over it (a thigh through
// a skirt, an undershirt under an arm). It takes about ten minutes for all of them. Run it after changing an outfit, a body or how
// either hangs (art/coach):
//   node scripts/through-check.cjs            every song
//   node scripts/through-check.cjs ymca apt   only those whose id contains one of these
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..");

/** what's worn underneath, and over it */
const UNDER = new Set(["pants", "skin", "inner", "sock", "top", "skirt", "vest"]);
const OVER = new Set(["top", "vest", "skirt", "apron", "sash", "rib", "waist", "trim", "inner", "pants"]);
/** what's meant to show like that: a shirt between a jacket's fronts, a sock between a trouser leg and a shoe, a kimono through the loops of its bow */
const MEANT = { "suit-b": ["inner in top", "sock in pants"], "fedora-b": ["inner in top", "sock in pants"], "waiter-b": ["sock in pants"], "kimono-g": ["top in waist", "top in trim", "skin in waist", "inner in trim"] };
/** skin under these would be a hole; in front of a jacket it's a hand (under it there's none: bare.py cuts it away) */
const ON_SKIN = new Set(["skirt", "pants", "apron"]);

(async () => {
  const js = (await esbuild.build({ entryPoints: [path.join(root, "art/through.ts")], bundle: true, format: "iife", write: false, logLevel: "warning", absWorkingDir: root })).outputFiles[0].text;
  const srv = http
    .createServer((q, r) => {
      if (q.url === "/") return void (r.writeHead(200, { "content-type": "text/html" }), r.end('<!doctype html><meta charset="utf-8"><body><script src="/page.js"></script>'));
      if (q.url === "/page.js") return void (r.writeHead(200, { "content-type": "text/javascript" }), r.end(js));
      const f = /^\/coach\/([a-z0-9-]+\.gz)$/.exec(q.url);
      const file = f && path.join(root, "assets/coach", f[1]);
      if (!file || !fs.existsSync(file)) return void (r.writeHead(404), r.end());
      r.writeHead(200, { "content-type": "application/octet-stream" });
      r.end(fs.readFileSync(file));
    })
    .listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const pick = process.argv.slice(2);
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 400, height: 700 } });
    p.on("pageerror", (e) => console.error("page:", String(e)));
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
    return p;
  };
  const pages = [await open(), await open()];
  const songs = (await pages[0].evaluate(() => window.songs)).filter((s) => !pick.length || pick.some((x) => s.includes(x)));
  let bad = 0;
  await Promise.all(
    pages.map(async (p) => {
      for (let song = songs.shift(); song; song = songs.shift()) {
        const { suit, found } = await p.evaluate((s) => window.scan(s, [1, 3.5, 6], [0, 180]), song);
        const meant = MEANT[suit] ?? [];
        const out = found.filter(([, , , what, where]) => UNDER.has(what) && OVER.has(where) && !meant.includes(`${what} in ${where}`) && (what !== "skin" || ON_SKIN.has(where)));
        // (a few pixels once or twice in a dance is a fold seen on edge)
        const real = out.filter((i) => i[5] >= 20);
        bad += real.length;
        console.log(`${song} (${suit}): ${real.length ? "" : "clean"}${real.slice(0, 8).map(([move, beat, yaw, what, where, size, x, y]) => `\n  ${what} through ${where}: ${move}, beat ${beat}, ${yaw ? "from behind" : "from the front"}, ${size} pixels at ${x}, ${y}`).join("")}${real.length > 8 ? `\n  … and ${real.length - 8} more` : ""}`);
      }
    }),
  );
  await b.close();
  srv.close();
  console.log(bad ? `${bad} places` : "OK");
  process.exit(bad ? 1 : 0);
})();
