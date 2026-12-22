// Build the web pages: dist/client/trip (the online game, served at changle.ca/trip) and
// dist/demo.html (single-file, single-device demo, also served at changle.ca/trip/demo).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change
import * as esbuild from "esbuild";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, copyFile, rm } from "node:fs/promises";
import { pageHeaders } from "../../../site/scripts/headers.mjs";

const watch = process.argv.includes("--watch");
// The commit the pages are built from, for their error reports (src/client/report.ts): Cloudflare's
// builds say which, a computer asks git, and without either it's "dev".
const commit = () => {
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
};
const BUILD = (process.env.WORKERS_CI_COMMIT_SHA || commit() || "dev").slice(0, 7);
// Everything the worker serves sits under /trip, so the files do too (dist/client is the root).
const out = "dist/client/trip";
await rm("dist/client", { recursive: true, force: true });
await mkdir(out, { recursive: true });

const common = {
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target: ["es2019", "chrome80", "safari14.1"],
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "info",
  define: { __BUILD__: JSON.stringify(BUILD) },
};

// globe.js (three.js) is its own file: only the big screen loads it.
const client = await esbuild.context({ ...common, entryPoints: { app: "src/client/main.tsx", globe: "src/client/globe/main.ts", world3d: "src/client/world3d/main.ts" }, outdir: out, format: "iife" });
// app.html, not index.html: on changle.ca the bare /trip leads to the game's card, which the worker
// decides, so no file may answer it first. The worker serves app.html for room and big-screen links.
await copyFile("src/client/index.html", `${out}/app.html`);
// The web app manifest: added to a Home Screen from a game page, changle.ca opens as an app.
await copyFile("src/client/app.webmanifest", `${out}/app.webmanifest`);

// One stylesheet: the fonts (made by scripts/fonts.mjs), the art, then the screens.
const FONT_FILES = ["unbounded.woff2", "figtree.woff2", "zcool.woff2", "bigshoulders.woff2", "spacemono-400.woff2", "spacemono-700.woff2"];
const appCss = async () =>
  (await readFile("src/client/fonts/fonts.css", "utf8")) + (await readFile("src/client/art/art.css", "utf8")) + (await readFile("src/client/styles.css", "utf8")) + (await readFile("src/client/hud.css", "utf8"));
await mkdir(`${out}/fonts`, { recursive: true });
for (const f of FONT_FILES) await copyFile(`src/client/fonts/${f}`, `${out}/fonts/${f}`);
await writeFile(`${out}/app.css`, await appCss());
// The city photos and recordings (credited in src/client/media.ts), the satellite map's pictures
// (scripts/satellite.mjs, credited on the credits page) and the game's music (scripts/music.mjs).
// Pages fetch them when they're needed, so they ship as files beside the game and stay out of the
// single-file pages.
for (const kind of ["photos", "sounds", "map", "music", "3d"]) {
  await mkdir(`${out}/${kind}`, { recursive: true });
  for (const f of await readdir(`src/client/media/${kind}`)) if (!f.startsWith(".")) await copyFile(`src/client/media/${kind}/${f}`, `${out}/${kind}/${f}`);
}
/** The same stylesheet with the fonts inside it, for the single-file pages. */
async function inlineCss() {
  let css = await appCss();
  for (const f of FONT_FILES) css = css.replace(`url(fonts/${f})`, `url(data:font/woff2;base64,${(await readFile(`src/client/fonts/${f}`)).toString("base64")})`);
  return css;
}

// Third-party licences in full: the code inside the pages, the map data and the fonts. The bundles
// carry no comments, so the texts ship beside them as licences.txt, and inside the single-file pages
// as a text block the credits page shows.
const MIT = (holder) => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES
OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const THIRD_PARTY = [
  ["Preact", "https://preactjs.com/", "node_modules/preact/LICENSE"],
  ["three.js", "https://threejs.org/", "node_modules/three/LICENSE"],
  // Its licence is only in the header of its source.
  ["qrcode-generator", "https://github.com/kazuhikoarase/qrcode-generator", MIT("2009 Kazuhiko Arase")],
  ["world-atlas (the map: Natural Earth 1:110m land, public domain)", "https://github.com/topojson/world-atlas", "node_modules/world-atlas/LICENSE"],
  ["Unbounded", "https://fonts.google.com/specimen/Unbounded", "src/client/fonts/licences/Unbounded-OFL.txt"],
  ["Figtree", "https://fonts.google.com/specimen/Figtree", "src/client/fonts/licences/Figtree-OFL.txt"],
  ["ZCOOL QingKe HuangYou", "https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou", "src/client/fonts/licences/ZCOOLQingKeHuangYou-OFL.txt"],
  ["Big Shoulders Display", "https://fonts.google.com/specimen/Big+Shoulders+Display", "src/client/fonts/licences/BigShouldersDisplay-OFL.txt"],
  ["Space Mono", "https://fonts.google.com/specimen/Space+Mono", "src/client/fonts/licences/SpaceMono-OFL.txt"],
  ["meshoptimizer (the 3D models' decoder, in world3d.js)", "https://github.com/zeux/meshoptimizer", MIT("2016-2025 Arseny Kapoulkine")],
  // The instruments the game's music (music/*.mp3, scripts/music.mjs) was played with.
  ["GeneralUser GS v2.0.3 by S. Christian Collins (the instruments of the game's music, music/*.mp3)", "https://www.schristiancollins.com/generaluser", "scripts/music/GeneralUser-GS-LICENSE.txt"],
];
async function licences() {
  const parts = [];
  for (const [name, url, src] of THIRD_PARTY) {
    const text = src.includes("\n") ? src : await readFile(src, "utf8");
    parts.push(`=== ${name}\n${url}\n\n${text.trim()}\n`);
  }
  parts.push(
    "=== The travelers (3d/*.glb)\nhttp://www.makehumancommunity.org/\n\n" +
      "The people are MakeHuman / MPFB bodies, skins, hair and clothes (CC0 1.0, public domain dedication: https://creativecommons.org/publicdomain/zero/1.0/), built with humanforge (MIT, https://github.com/abdulrehman043/humanforge). " +
      "Their idle, walk, run and nod moves are Mixamo motion captures (Adobe, https://www.mixamo.com/, used within this game under Mixamo's terms), taken from three.js's examples and fitted to these bodies; their other gestures and their things (camera, pillow, flag, backpack, suitcase, globe, hat) were made for this game.\n",
  );
  parts.push("=== Weather data\nhttps://open-meteo.com/\n\nWeather data by Open-Meteo.com, licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/\n");
  parts.push(
    "=== Satellite map (map/*.webp)\nhttps://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/\nhttps://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/\n\n" +
      "Blue Marble: Next Generation (July 2004, with topography and bathymetry) by Reto Stöckli, NASA Earth Observatory, and Black Marble 2016 by Joshua Stevens, NASA Earth Observatory, from Suomi NPP VIIRS data by Miguel Román, NASA Goddard Space Flight Center. " +
      "Reprojected and resized for this game. NASA's images are not subject to copyright in the United States (public domain); their use here does not imply NASA's endorsement: https://www.nasa.gov/nasa-brand-center/images-and-media/\n",
  );
  return `Been There, Bought That (到此一游): third-party licences\n\n${parts.join("\n")}`;
}
const LICENCES = await licences();
await writeFile(`${out}/licences.txt`, LICENCES);
/** The licences inside a single-file page, for the credits page to show. */
const licenceBlock = () => `<script type="text/plain" id="licences">${LICENCES.replace(/<\//g, "<\\/")}</script>`;

/**
 * What the pages say of themselves to a browser (site/scripts/headers.mjs): their own scripts only, and
 * no other site may show them. From elsewhere: Apple's half-minute song previews; and WebAssembly, for
 * the 3D models' decoder. The demo is one file, so its script is let in by its fingerprint.
 */
async function headers(demoScript) {
  const songs = ["https://itunes.apple.com", "https://audio-ssl.itunes.apple.com"];
  const more = { "script-src": ["'wasm-unsafe-eval'"], "connect-src": songs, "media-src": songs, "img-src": ["https://rooms.changle.ca"] };
  const may = ["gyroscope", "accelerometer"];
  const print = `'sha256-${createHash("sha256").update(demoScript).digest("base64")}'`;
  const policyOf = (text) => text.split("\n").find((line) => line.startsWith("  Content-Security-Policy:"));
  const demo = pageHeaders("/trip/demo", { more: { ...more, "script-src": [...more["script-src"], print] }, may });
  await writeFile("dist/client/_headers", `${pageHeaders("/trip/*", { more, may })}/trip/demo\n  ! Content-Security-Policy\n${policyOf(demo)}\n`);
}

// Inside a claude.ai artifact the page is wrapped for us and :root already clears the phone's
// notch and home bar, so the screens drop their own top inset there.
const ARTIFACT_CSS = `
.home, .lobby, .over { padding-top: 24px; }
.top { top: env(safe-area-inset-top, 0px); padding-top: 8px; }
.top::before { content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px); z-index: 10; background: var(--night); }
`;

async function demo() {
  // One self-contained page: the same client, with the room running inside the page.
  const res = await esbuild.build({ ...common, entryPoints: ["src/local/demo.tsx"], write: false, format: "iife" });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const css = await inlineCss();
  const body = `<div id="app"></div><script>${js}</script>${licenceBlock()}`;
  // Standalone file you can open from disk.
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0e0c22"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="开席"><link rel="manifest" href="/trip/app.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png">`;
  const html = `<!doctype html><html lang="zh-CN"><head>${head}<title>到此一游试玩版</title><style>${css}</style></head><body>${body}</body></html>`;
  await writeFile("dist/demo.html", html);
  // changle.ca/trip/demo: a game's "one phone" way to play.
  await writeFile(`${out}/demo.html`, html);
  // Artifact page (the artifact service adds the document skeleton).
  const artifact = `<title>到此一游试玩版</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>${css}${ARTIFACT_CSS}</style>\n${body}\n`;
  await writeFile("dist/demo.artifact.html", artifact);
  await headers(js);
  console.log(`dist/demo.html ${(html.length / 1024).toFixed(0)} KB, dist/demo.artifact.html ${(artifact.length / 1024).toFixed(0)} KB`);
}

// Step 5 style sheet: the three art directions side by side (dist/styles.html + an artifact copy).
const SAMPLE_FONTS =
  "https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=ZCOOL+QingKe+HuangYou&family=Space+Mono:wght@400;700&family=Baloo+2:wght@800&family=ZCOOL+KuaiLe&family=Outfit:wght@600;800&display=swap";
async function samples() {
  const res = await esbuild.build({ ...common, entryPoints: ["src/samples/styles.tsx"], write: false, format: "iife", logLevel: "warning" });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const css = (await readFile("src/client/art/art.css", "utf8")) + (await readFile("src/samples/styles.css", "utf8"));
  const head = `<title>到此一游美术样张</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<link rel="stylesheet" href="${SAMPLE_FONTS}">\n<style>${css}</style>`;
  const body = `<div id="app"></div><script>${js}</script>${licenceBlock()}`;
  await writeFile("dist/styles.html", `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${head}</head><body>${body}</body></html>`);
  await writeFile("dist/styles.artifact.html", `${head}\n${body}\n`);
  console.log(`dist/styles.html ${((head.length + body.length) / 1024).toFixed(0)} KB`);
}

if (watch) {
  await client.watch();
  console.log("watching…");
} else {
  await client.rebuild();
  await client.dispose();
  await demo();
  await samples();
}
