// The pictures of the dice (dice.ts), into src/client/media/flat.
//   node scripts/toys/dice.cjs
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const to = path.join(__dirname, "../../src/client/media/flat");
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "dice.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("error", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const pictures = await page.evaluate(() => window.dice());
  let total = 0;
  for (const [name, url] of Object.entries(pictures)) {
    const b = Buffer.from(url.split(",")[1], "base64");
    fs.writeFileSync(path.join(to, `${name}.webp`), b);
    total += b.length;
    console.log(name, b.length);
  }
  console.log(Object.keys(pictures).length, "pictures,", Math.round(total / 1024), "KB");
  await browser.close();
})();
