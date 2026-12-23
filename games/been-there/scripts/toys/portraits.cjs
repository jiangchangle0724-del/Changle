// Every traveler's portraits: a strip of six moods (160 px each), a big happy one (384), and the winner on the poster (640).
//   node portraits.cjs <dir with the .toy files> <out dir>
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const [dir, out] = process.argv.slice(2);
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "portraits.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("error", e.message));
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const files = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".toy") && f !== "isles.toy").map((f) => [f.slice(0, -4), fs.readFileSync(path.join(dir, f)).toString("base64")]));
  const made = await page.evaluate(([f]) => window.portraits(f, 160, 384, 640), [files]);
  for (const [name, url] of Object.entries(made)) {
    const b = Buffer.from(url.split(",")[1], "base64");
    fs.writeFileSync(path.join(out, `${name}.webp`), b);
    console.log(name, Math.round(b.length / 1024), "KB");
  }
  await browser.close();
})();
