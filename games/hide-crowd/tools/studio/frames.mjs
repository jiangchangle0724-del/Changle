// The rules in pictures (src/client/art/how-*.webp), played by the game's own people in a little
// studio (frames.ts): each file is its drawings side by side, and the page steps through them (styles.css).
// Run the game first (npx wrangler dev --port 8790 --var STANDALONE:1), then, in games/hide-crowd:
//   node tools/studio/frames.mjs http://127.0.0.1:8790 [hide walk punch hot crown statues]
// Needs Playwright and esbuild (the game's own) and sharp beside them; PW_CHROMIUM: a browser to use.
import { chromium } from "@playwright/test";
import * as esbuild from "esbuild";
import sharp from "sharp";

const [, , base = "http://127.0.0.1:8790", ...asked] = process.argv;
const WIDE = 440;
const TALL = 264;
const { outputFiles } = await esbuild.build({ entryPoints: ["tools/studio/frames.ts"], bundle: true, write: false, format: "esm", target: "es2022", jsx: "automatic", jsxImportSource: "preact", define: { ART_MARKS: "{}" } });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
page.on("pageerror", (error) => console.error(String(error)));
page.on("console", (message) => message.type() === "log" && console.log(message.text()));
await page.route("**/hide/studio", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><link rel="stylesheet" href="/hide/app.css"><body><script type="module" src="/hide/studio.js"></script>` }));
await page.route("**/hide/studio.js", (route) => route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text }));
await page.goto(`${base}/hide/studio`);
await page.waitForFunction(() => window.studio);
await page.evaluate(() => window.studio.ready);
for (const name of asked.length ? asked : ["hide", "walk", "punch", "hot", "crown", "statues"]) {
  const shots = await page.evaluate((film) => window.studio.film(film), name);
  const drawings = await Promise.all(shots.map((shot) => sharp(Buffer.from(shot.split(",")[1], "base64")).removeAlpha().resize(WIDE, TALL, { kernel: "lanczos3" }).png().toBuffer()));
  const strip = sharp({ create: { width: WIDE * drawings.length, height: TALL, channels: 3, background: "#000" } }).composite(drawings.map((input, index) => ({ input, left: index * WIDE, top: 0 })));
  const { size } = await strip.webp({ quality: 58, effort: 6, smartSubsample: true }).toFile(`src/client/art/how-${name}.webp`);
  console.log(`how-${name}.webp: ${drawings.length} drawings, ${(size / 1024).toFixed(0)} KB`);
}
await browser.close();
