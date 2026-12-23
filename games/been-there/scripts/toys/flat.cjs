// The drawn board's pictures, into src/client/media/flat: every traveler from head to base in six moods, the
// islands from above, and the landmarks standing up; and where they go, into src/client/art/flat.json.
//   node scripts/toys/flat.cjs
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const media = path.join(__dirname, "../../src/client/media");
  const places = path.join(__dirname, "../../src/client/art/flat.json");
  fs.mkdirSync(path.join(media, "flat"), { recursive: true });
  if (!fs.existsSync(places)) fs.writeFileSync(places, '{"places":{},"figures":{},"marks":{}}\n');
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "flat.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("error", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  // (the printed sea's colours: art.css's own)
  const css = fs.readFileSync(path.join(__dirname, "../../src/client/art/art.css"), "utf8");
  const ink = ["chart-near", "chart-far", "chart-ink"].map((k) => css.match(new RegExp(`--${k}:[^;]+;`))[0]).join("");
  await page.setContent(`<!doctype html><body><svg style="${ink}"></svg></body>`);
  await page.addScriptTag({ content: outputFiles[0].text });
  const files = Object.fromEntries(fs.readdirSync(path.join(media, "3d")).filter((f) => f.endsWith(".toy")).map((f) => [f.slice(0, -4), fs.readFileSync(path.join(media, "3d", f)).toString("base64")]));
  const { pictures, ...made } = await page.evaluate((f) => window.flat(f), files);
  let total = 0;
  for (const [name, url] of Object.entries(pictures)) {
    const b = Buffer.from(url.split(",")[1], "base64");
    fs.writeFileSync(path.join(media, "flat", `${name}.webp`), b);
    total += b.length;
  }
  console.log(Object.keys(pictures).length, "pictures,", Math.round(total / 1024), "KB; the islands", Math.round((pictures.isles.length * 0.75) / 1024), "KB");
  fs.writeFileSync(places, `${JSON.stringify(made)}\n`);
  await browser.close();
})();
