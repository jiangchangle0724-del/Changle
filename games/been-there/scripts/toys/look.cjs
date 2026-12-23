// A contact sheet of the toys: node look.cjs <dir with the .toy files> <out.png> '<shot json>'
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const [dir, out, json] = process.argv.slice(2);
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "look.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("error", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const files = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".toy")).map((f) => [f.slice(0, -4), fs.readFileSync(path.join(dir, f)).toString("base64")]));
  const url = await page.evaluate(([f, s]) => window.shoot(f, s), [files, JSON.parse(json)]);
  fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
})();
