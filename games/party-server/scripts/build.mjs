// Build the pages into dist/client/party (served at changle.ca/party).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild the scripts on change
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { pageHeaders } from "../../../site/scripts/headers.mjs";

const watch = process.argv.includes("--watch");
// (LOOK=1, only where scripts/ios-look.mjs photographs the pages: each carries the script that plays it)
const LOOK = process.env.LOOK ? '<script src="/party/look.js"></script>' : "";
// Everything the Worker serves sits under /party, so the files do too (dist/client is the root).
const root = "dist/client";
const out = `${root}/party`;
await rm(root, { recursive: true, force: true });
await mkdir(`${out}/fonts`, { recursive: true });

const target = ["es2019", "chrome80", "safari14.1"];
const mark = (...parts) => {
  const h = createHash("sha256");
  for (const p of parts) h.update(p);
  return h.digest("hex").slice(0, 8);
};

// ---------- what ships as it is: the fonts, the teachers in their suits (art/coach/build.py), the
// players' 团子 (art/pack.py), the songs' covers and the
// players' portraits (art/covers.ts), the teachers' voices (scripts/voice.py), the camera mode's pose model (MediaPipe's Pose Landmarker, lite:
// Apache 2.0) and the WebAssembly that runs it (with SIMD, and without for older phones)
for (const f of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`src/client/fonts/${f}`, `${out}/fonts/${f}`);
const licences = await Promise.all(["Unbounded", "Figtree"].map(async (n) => `${n} (font), SIL Open Font License 1.1\n\n${await readFile(`src/client/fonts/licences/${n}-OFL.txt`, "utf8")}`));
await writeFile(`${out}/licences.txt`, `一起跳 · Dance Along: third-party fonts and their licences.\n\n${licences.join("\n\n")}`);
for (const f of ["dancer.gz", "env.gz"]) await copyFile(`assets/dancer/${f}`, `${out}/${f}`);
// (the picture a shared link shows: scripts/share.cjs)
await copyFile("assets/share.jpg", `${out}/share.jpg`);
for (const dir of ["covers", "people", "coach", "voice"]) await cp(`assets/${dir}`, `${out}/${dir}`, { recursive: true });
await mkdir(`${out}/camera/wasm`, { recursive: true });
await copyFile("assets/camera/pose_landmarker_lite.task", `${out}/camera/pose_landmarker_lite.task`);
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_nosimd_internal.js", "vision_wasm_nosimd_internal.wasm"]) {
  await cp(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `${out}/camera/wasm/${f}`);
}
const folder = async (dir) => mark(...(await Promise.all((await readdir(dir, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`).sort().map((f) => readFile(f)))));
/** each file's address carries a mark of what's in it, so a browser may keep it for good */
// (SHOW: how a dance is worked out, the same on every page of a room: src/client/fresh.ts)
const marks = { SHOW: mark(await folder("src/shared"), await folder("../party-base/src")), DANCER: mark(await readFile("assets/dancer/dancer.gz")), ENV: mark(await readFile("assets/dancer/env.gz")), SHARE: mark(await readFile("assets/share.jpg")), COVERS: await folder("assets/covers"), PEOPLE: await folder("assets/people"), VOICE: await folder("assets/voice"), SUITS: (await Promise.all((await readdir("assets/coach")).sort().map(async (f) => `${f.replace(".gz", "")}:${mark(await readFile(`assets/coach/${f}`))}`))).join(",") };
const marked = (text) => Object.entries(marks).reduce((t, [k, v]) => t.replaceAll(`__${k}__`, v), text);

// ---------- the styles: the fonts, changle.ca's tokens, then each kind of page's own
/** For older browsers (a TV's own, a phone two years behind), before each line they can't read, one they
    can: a color-mix() becomes its main color, a dvh a vh. */
const mixes = /color-mix\(in oklab, ((?:[^(),]|\([^()]*\))+?) (\d+)%, ((?:[^(),]|\([^()]*\))+?)\)/g;
const older = (css) =>
  css.replace(/^( *)([\w-]+: )([^;{}]*(?:color-mix\(|\ddvh)[^;{}]*);/gm, (line, pad, prop, value) => `${pad}${prop}${value.replace(mixes, (_, a, part, b) => (Number(part) >= 50 ? a : b)).replace(/(\d)dvh/g, "$1vh")};\n${line}`);
const sheets = { "tv.css": ["src/client/tv/tv.css"], "solo.css": ["src/client/tv/tv.css", "src/client/tv/solo.css"], "act.css": ["src/client/tv/tv.css", "src/client/tv/solo.css", "src/client/tv/act.css"], "phone.css": ["src/client/phone/phone.css"] };
async function styles() {
  for (const [name, own] of Object.entries(sheets)) {
    const css = (await Promise.all(["src/client/fonts/fonts.css", "src/client/tokens.css", ...own].map((f) => readFile(f, "utf8")))).join("\n");
    const { code } = await esbuild.transform(older(css), { loader: "css", minify: !watch, target });
    await writeFile(`${out}/${name}`, code);
    marks[name.replace(".css", "css").toUpperCase()] = mark(code);
  }
}

// ---------- the scripts. stage: the TV's 3D (three.js), which the TV loads behind its page; camera:
// the phone's camera mode, loaded when a player turns it on; act: a dance another of the site's games borrows
const scripts = { start: "src/client/start.tsx", screen: "src/client/screen.ts", stage: "src/client/stage/main.ts", join: "src/client/join.ts", moves: "src/client/moves.tsx", act: "src/client/act.tsx", camera: "src/client/camera.ts" };
const pages = { "index.html": "src/client/index.html", "screen.html": "src/client/screen.html", "solo.html": "src/client/solo.html", "join.html": "src/client/join.html", "moves.html": "src/client/moves.html", "act.html": "src/client/act.html" };
async function finish() {
  await styles();
  // (in this order: a script that names another file's mark comes after it)
  for (const name of ["camera", "stage", "join", "screen", "moves", "act", "start"]) {
    const file = `${out}/${name}.js`;
    const text = marked(await readFile(file, "utf8"));
    await writeFile(file, text);
    marks[name.toUpperCase()] = mark(text);
  }
  const html = [];
  if (LOOK) await copyFile("scripts/ios-look-page.js", `${out}/look.js`);
  for (const [name, from] of Object.entries(pages)) {
    html.push(marked(await readFile(from, "utf8")).replace("</body>", `${LOOK}</body>`));
    await writeFile(`${out}/${name}`, html.at(-1));
  }
  // What the pages say of themselves to a browser (site/scripts/headers.mjs): their own scripts only.
  // From elsewhere: YouTube's player; and WebAssembly, for the camera's motion model.
  const say = (path) =>
    pageHeaders(path, {
      pages: html,
      more: { "script-src": ["'wasm-unsafe-eval'", "https://www.youtube.com"], "frame-src": ["'self'", "https://www.youtube.com", "https://www.youtube-nocookie.com"], "worker-src": ["blob:"] },
      may: ["camera", "microphone", "gyroscope", "accelerometer"],
    });
  const forGood = "  cache-control: public, max-age=31536000, immutable\n";
  const kept = ["fonts/*", "covers/*", "people/*", "coach/*", "voice/*", "dancer.gz", "env.gz", ...["stage", "screen", "join", "moves", "act", "start", "camera"].map((n) => `${n}.js`), ...Object.keys(sheets)];
  await writeFile(`${root}/_headers`, [...["/party", "/party/*"].map(say), ...kept.map((p) => `/party/${p}\n${forGood}`)].join("\n"));
}

const ctx = await esbuild.context({
  entryPoints: scripts,
  outdir: out,
  format: "iife",
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target,
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "info",
  plugins: [{ name: "finish", setup: (b) => b.onEnd((r) => (r.errors.length ? undefined : finish())) }],
});
if (watch) {
  await ctx.watch();
  console.log("watching…");
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
