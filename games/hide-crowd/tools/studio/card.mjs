// The three pictures on the game's card on changle.ca (site/public/art/v1/how/hide-{crowd,walk,punch}.webp,
// 1080 x 454; site/src/games/rules/frames.ts), out of the same studio as the rules (frames.ts): wider, with more
// people, one drawing each; and on the first a phone, because that is what you steer with.
// Run the game first (npx wrangler dev --port 8790 --var STANDALONE:1), then, in games/hide-crowd:
//   node tools/studio/card.mjs http://127.0.0.1:8790 [folder to put them in]
// Needs Playwright and esbuild (the game's own) and sharp beside them; PW_CHROMIUM: a browser to use.
// A picture that is live is never changed in place (docs/ART.md): give the new one a new name.
import { chromium } from "@playwright/test";
import * as esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const [, , base = "http://127.0.0.1:8790", folder = "../../site/public/art/v1/how"] = process.argv;
const WIDE = 1080;
const TALL = 454;

/** the studio, set up for a card: what is different, line by line (a line that has changed stops it) */
const WIDER = [
  ["export const WIDE = 440;", `export const WIDE = ${WIDE};`],
  ["export const TALL = 264;", `export const TALL = ${TALL};`],
  // everybody the wider floor has room for, and your 团子 over the one in the middle
  [
    "put(set, kit, 3, 2.4, 0.15, -30)];\n    let now = 0;",
    `put(set, kit, 3, 2.4, 0.15, -30), put(set, kit, 8, -3.75, -0.7, 34), put(set, kit, 11, 3.7, -0.75, -34), put(set, kit, 9, -2.75, -2.7, 18), put(set, kit, 2, -0.45, -3.0, 6), put(set, kit, 7, 1.0, -2.9, -8), put(set, kit, 10, 3.0, -2.8, -20), put(set, kit, 6, -4.75, -2.6, 30), put(set, kit, 4, 4.8, -2.5, -30)];
    const mine = dango(set.scene, 0, "happy");
    mine.position.set(0, OVERHEAD, 0.35);
    mine.center.set(0.5, 0.42);
    ring(set.scene, 0, 0, 0.35);
    let now = 0;`,
  ],
  ["put(set, kit, 8, 2.05, 0, 62)];", "put(set, kit, 8, 2.05, 0, 62), put(set, kit, 13, -4.05, -0.05, 62), put(set, kit, 5, 4.05, 0.05, 62), put(set, kit, 3, -3.0, -2.3, 62), put(set, kit, 12, -0.9, -2.3, 62), put(set, kit, 9, 1.2, -2.3, 62), put(set, kit, 2, 3.3, -2.3, 62), put(set, kit, 7, 5.3, -2.3, 62)];"],
  ["const passer = put(set, kit, 5, 2.75, -0.95, -24);", "const passer = put(set, kit, 5, 2.75, -0.95, -24);\n    const more = [put(set, kit, 3, -3.4, -0.9, 40), put(set, kit, 8, 4.4, -0.4, -40), put(set, kit, 13, -4.6, 0.3, 60), put(set, kit, 9, -1.9, -2.7, 14), put(set, kit, 11, 0.6, -2.9, -4)];"],
  ["const cast = [you, them, passer];", "const cast = [you, them, passer, ...more];"],
];
const wider = {
  name: "wider",
  setup: (build) =>
    build.onLoad({ filter: /studio\/frames\.ts$/ }, async ({ path }) => {
      let contents = await readFile(path, "utf8");
      for (const [from, to] of WIDER) {
        if (contents.split(from).length !== 2) throw new Error(`frames.ts has changed: ${from.slice(0, 60)}`);
        contents = contents.replace(from, () => to);
      }
      return { contents, loader: "ts" };
    }),
};
const { outputFiles } = await esbuild.build({ entryPoints: ["tools/studio/frames.ts"], bundle: true, write: false, format: "esm", target: "es2022", jsx: "automatic", jsxImportSource: "preact", define: { ART_MARKS: "{}" }, plugins: [wider] });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: WIDE, height: TALL }, deviceScaleFactor: 2 });
page.on("pageerror", (error) => console.error(String(error)));
await page.route("**/hide/studio", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><link rel="stylesheet" href="/hide/app.css"><body><script type="module" src="/hide/studio.js"></script>` }));
await page.route("**/hide/studio.js", (route) => route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text }));
await page.goto(`${base}/hide/studio`);
await page.waitForFunction(() => window.studio);
await page.evaluate(() => window.studio.ready);

/** the site's own glove, on the button that punches */
const GLOVE = `data:image/webp;base64,${await readFile("../../site/public/art/v1/prop/hand-0.webp", "base64")}`;
/** a phone with its stick and its fist, in your 团子's own pink */
const PHONE = `<div style="position:absolute;right:112px;bottom:-34px;width:168px;height:312px;rotate:9deg;border-radius:30px;padding:9px;box-sizing:border-box;background:linear-gradient(150deg,#6a6590,#1b1834 30%,#2c2848);box-shadow:0 22px 40px rgba(8,6,20,.55),inset 0 0 0 1px rgba(255,255,255,.25)">
  <div style="position:relative;height:100%;border-radius:23px;background:linear-gradient(#241d4d,#120f2b);overflow:hidden">
    <i style="position:absolute;left:50%;top:9px;width:46px;height:12px;translate:-50% 0;border-radius:9px;background:#0a0818"></i>
    <i style="position:absolute;left:50%;top:42px;width:104px;height:104px;translate:-50% 0;border-radius:50%;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 3px rgba(255,255,255,.22)"></i>
    <i style="position:absolute;left:62%;top:58px;width:54px;height:54px;translate:-50% 0;border-radius:50%;background:radial-gradient(circle at 36% 30%,#ffb3d2,#ff5fa2 62%);box-shadow:0 5px 12px rgba(0,0,0,.45)"></i>
    <b style="position:absolute;left:50%;top:172px;width:78px;height:78px;translate:-50% 0;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 36% 28%,#ffb3d2,#ff5fa2 62%);box-shadow:0 5px 12px rgba(0,0,0,.45)"><img src="${GLOVE}" style="position:absolute;left:-14px;top:-38px;width:112px;height:112px"></b>
  </div></div>`;
for (const [film, index, name] of [["hide", 0, "crowd"], ["walk", 2, "walk"], ["punch", 3, "punch"]]) {
  const shot = (await page.evaluate((which) => window.studio.film(which), film))[index];
  await page.evaluate(async ([src, over]) => {
    document.body.innerHTML = `<div style="position:fixed;inset:0;overflow:hidden;background:#000"><img src="${src}" style="position:absolute;inset:0;width:100%;height:100%">${over}</div>`;
    await document.querySelector("img").decode();
  }, [shot, film === "hide" ? PHONE : ""]);
  const { size } = await sharp(await page.screenshot({ type: "png" })).resize(WIDE, TALL, { kernel: "lanczos3" }).removeAlpha().webp({ quality: 84, effort: 6, smartSubsample: true }).toFile(`${folder}/hide-${name}.webp`);
  console.log(`hide-${name}.webp ${(size / 1024).toFixed(0)} KB`);
}
await browser.close();
