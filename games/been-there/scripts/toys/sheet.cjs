// A contact sheet of the things in isles.toy: node sheet.cjs <isles.toy> <out.png> '<shot json: names, cols, size, pitch…>'
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const [file, out, json] = process.argv.slice(2);
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "sheet.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("error", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const url = await page.evaluate(([f, s]) => window.shoot(f, s), [fs.readFileSync(file).toString("base64"), JSON.parse(json)]);
  fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
})();
