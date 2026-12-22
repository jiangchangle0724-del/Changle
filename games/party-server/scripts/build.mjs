// Build the pages into dist/client/party (served at changle.ca/party).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { pageHeaders } from "../../../site/scripts/headers.mjs";

const watch = process.argv.includes("--watch");
// Everything the Worker serves sits under /party, so the files do too (dist/client is the root).
const out = "dist/client/party";
await rm("dist/client", { recursive: true, force: true });
await mkdir(out, { recursive: true });

const ctx = await esbuild.context({
  // (camera: the phone's camera mode, loaded by join only when a player turns it on)
  entryPoints: { screen: "src/client/screen.ts", join: "src/client/join.ts", moves: "src/client/moves.ts", camera: "src/client/camera.ts" },
  outdir: out,
  format: "iife",
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target: ["es2019", "chrome80", "safari14.1"],
  legalComments: "none",
  logLevel: "info",
});
// /party/ (which page is which), /party/screen (the speaker), /party/join (a phone), /party/moves
// (the moves, danced by the coach)
await copyFile("src/client/index.html", `${out}/index.html`);
await copyFile("src/client/screen.html", `${out}/screen.html`);
await copyFile("src/client/join.html", `${out}/join.html`);
await copyFile("src/client/moves.html", `${out}/moves.html`);
await copyFile("src/client/party.css", `${out}/party.css`);
// the camera mode's pose model (MediaPipe's Pose Landmarker, lite: Apache 2.0) and the WebAssembly
// that runs it (from the @mediapipe/tasks-vision package: with SIMD, and without for older phones)
await mkdir(`${out}/camera/wasm`, { recursive: true });
await copyFile("assets/camera/pose_landmarker_lite.task", `${out}/camera/pose_landmarker_lite.task`);
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_nosimd_internal.js", "vision_wasm_nosimd_internal.wasm"]) {
  await cp(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `${out}/camera/wasm/${f}`);
}

// What the pages say of themselves to a browser (site/scripts/headers.mjs): their own scripts only (the
// one line written in index.html by its fingerprint). From elsewhere: YouTube's player, on the speaker's
// page; and WebAssembly, for the camera's motion model.
const inline = [...(await readFile("src/client/index.html", "utf8")).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
const youtube = ["https://www.youtube.com", "https://www.youtube-nocookie.com"];
await writeFile(
  "dist/client/_headers",
  pageHeaders("/party/*", {
    more: { "script-src": [...inline, "'wasm-unsafe-eval'", youtube[0]], "frame-src": youtube, "img-src": ["https://i.ytimg.com"] },
    may: ["camera", "microphone", "gyroscope", "accelerometer"],
  }),
);

if (watch) {
  await ctx.watch();
  console.log("watching…");
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
