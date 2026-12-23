// Draws what a link to 约时间 shows in a chat, and the icon on a phone's home screen, into
// src/client/share: one picture for each kind of gathering (the table with its dish, between the two
// halves of the question), 1200 × 630, and icon.svg as apple-touch-icon.png and icon-48.png. The build copies them as they are;
// the server picks one by the gathering's name. Run it by hand after changing the table's art:
//   npx tsx scripts/og.mjs            (or only some of them: npx tsx scripts/og.mjs call)
// It needs a Chromium for Playwright and a Chinese font on the computer.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { faceArt, svgFile, tableArt } from "../src/client/art/scene.ts";
import { seatPlan, VIEW } from "../src/client/seats.ts";
import { ACTIVITIES, CALL_ACTIVITIES } from "../src/engine/activity.ts";

const [W, H] = [1200, 630];
const CREAM = "#fffaf1";
const font = async (name) => `data:font/woff2;base64,${(await readFile(`src/client/fonts/${name}.woff2`)).toString("base64")}`;
const fonts = `@font-face{font-family:Unbounded;font-weight:600 800;src:url(${await font("unbounded")})}@font-face{font-family:Figtree;font-weight:400 800;src:url(${await font("figtree")})}`;

const sitters = ["yes", "yes", "maybe", "yes", "yes", "no", "yes", "yes"].map((at, i) => ({ at, tone: [0, 2, 4, 5, 3, 6, 1, 7][i] }));
const SIZE = 640;
// a face on everyone who is there: whoever can come smiles, whoever will try is making up their mind
const plan = seatPlan(sitters.length);
const faces = sitters
  .map(({ at }, i) => (at === "no" ? "" : faceArt(plan.seats[i], at, plan.scale)))
  .join("");
const table = (dish) => svgFile(tableArt({ sitters, dish, page: CREAM }) + faces, SIZE, (SIZE * VIEW.h) / VIEW.w, [-VIEW.w / 2, -VIEW.h / 2, VIEW.w, VIEW.h]);
const page = (dish) => `<!doctype html><meta charset="utf-8"><style>${fonts}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;background:${CREAM};color:#0e0c22;font-family:Unbounded,"Noto Sans CJK SC",sans-serif;position:relative}
.table{position:absolute;left:${(W - SIZE) / 2}px;top:${(H - (SIZE * VIEW.h) / VIEW.w) / 2}px}
.half{position:absolute;top:0;bottom:0;width:300px;display:flex;flex-direction:column;justify-content:center;gap:16px}
.half b{font-weight:800;font-size:106px;line-height:1;letter-spacing:-.02em;white-space:nowrap}
.half span{font-family:Figtree;font-weight:800;font-size:42px;line-height:1;white-space:nowrap}
.a{left:24px;align-items:flex-end;text-align:right}
.b{right:0;align-items:flex-start;width:316px}
</style><div class="table">${table(dish)}</div>
<div class="half a"><b>哪天</b><span>When are</span></div><div class="half b"><b>有空？</b><span>you free?</span></div>`;

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const tab = await browser.newPage({ viewport: { width: W, height: H } });
const some = process.argv.slice(2);
for (const id of new Set([...ACTIVITIES, ...CALL_ACTIVITIES])) {
  if (some.length > 0 && !some.includes(id)) continue;
  await tab.setContent(page(id));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `src/client/share/${id}.jpg`, type: "jpeg", quality: 86 });
}
if (some.length > 0) {
  await browser.close();
  process.exit();
}
const icon = await readFile("src/client/share/icon.svg", "utf8");
const at = (side, margin) => icon.replace("<svg", `<svg width="${side}" height="${side}" style="display:block;margin:${margin}px"`);
await tab.setViewportSize({ width: 180, height: 180 });
// a phone cuts the corners itself: the page's cream to the edges
await tab.setContent(`<body style="margin:0;background:${CREAM}">${at(152, 14).replace('stroke="#fff"', `stroke="${CREAM}"`)}</body>`);
await tab.screenshot({ path: "src/client/share/apple-touch-icon.png" });
await tab.setViewportSize({ width: 48, height: 48 });
await tab.setContent(`<body style="margin:0">${at(48, 0)}</body>`);
await tab.screenshot({ path: "src/client/share/icon-48.png", omitBackground: true });
await browser.close();
