// The app's icon, the picture a link shows in a chat, and every dish as the pages show it, all from the
// art in src/client/art. Run it after changing the art, and commit what it writes in src/client/pictures/:
//   node scripts/pictures.mjs            all of it
//   node scripts/pictures.mjs dishes     only the dishes
import { chromium } from "@playwright/test";
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const out = "src/client/pictures";
const tokens = await readFile("src/client/tokens.css", "utf8");
const susan = await readFile("src/client/styles/susan.css", "utf8");
const roles = (await readFile("src/client/styles.css", "utf8")).match(/:root \{[\s\S]*?\n\}/)[0];

const script = await esbuild.build({
  stdin: {
    contents: `
      import { render } from "preact";
      import { DISH_IDS, DishArt as Dish } from "./src/client/art/dishes";
      import { Chopsticks, Mascot } from "./src/client/art/mascot";
      const table = (dishes) => (
        <div class="susan">
          <div class="susan-table" />
          <div class="susan-disc">{dishes.map((d, i) => <div key={d} class="susan-plate" style={"--a:" + (360 / dishes.length) * i + "deg"}><span class="plate"><Dish id={d} /></span></div>)}</div>
        </div>
      );
      const pictures = {
        icon: () => <div class="icon"><div class="sticks"><Chopsticks /></div><Mascot face="yum" arms={false} /></div>,
        og: () => (
          <div class="og">
            <div class="words">
              <p class="ask">「吃什么？」<br />「随便。」</p>
              <p class="then">那就让大家的手机来定。</p>
              <p class="en">Nobody can decide? Let everyone's phones.</p>
              <p class="where"><Mascot face="yum" />changle.ca/eat</p>
            </div>
            <div class="round">{table(["ramen", "seafood", "kbbq", "japanese", "thai", "hotpot", "cantonese", "steak"])}<span class="start">开一桌</span></div>
          </div>
        ),
      };
      window.draw = (what) => render(pictures[what](), document.getElementById("app"));
      window.dishes = DISH_IDS;
      // A dish at this many pixels, a little in from the edges so its shadow has room: the pages lay a
      // picture down instead of drawing two hundred shapes and a blur for each plate (2026-12-22).
      window.dish = async (id, size, quality) => {
        const box = document.createElement("div");
        render(<Dish id={id} />, box);
        const svg = box.querySelector("svg");
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svg.setAttribute("width", size);
        svg.setAttribute("height", size);
        const img = new Image();
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d");
        const u = size / 100;
        ctx.filter = "drop-shadow(0 " + 1.8 * u + "px " + 1.7 * u + "px rgba(14, 12, 34, 0.24))";
        ctx.drawImage(img, 2.5 * u, 1.2 * u, 95 * u, 95 * u);
        const blob = await new Promise((done) => canvas.toBlob(done, "image/webp", quality));
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
      };
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true, write: false, format: "iife", jsx: "automatic", jsxImportSource: "preact",
});

const page = (extra) => `<!doctype html><meta charset="utf-8"><style>${tokens}${roles}${susan}
  * { box-sizing: border-box; margin: 0 }
  body { font-family: "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", system-ui, sans-serif; color: var(--color-text); background: transparent }
  .icon { position: relative; width: 512px; height: 512px; overflow: hidden; background: linear-gradient(160deg, var(--gel-honey), var(--gel) 55%, var(--gel-tangerine)) }
  .icon .mascot { position: absolute; left: 66px; top: 132px; width: 372px; height: 372px; filter: drop-shadow(0 16px 22px color-mix(in oklab, var(--night) 32%, transparent)) }
  /* over its shoulder: never standing upright in it, which at a Chinese table is for the dead */
  .icon .sticks { position: absolute; left: 196px; top: 6px; width: 330px; height: 330px; transform: rotate(47deg) }
  .icon .chopsticks { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; filter: drop-shadow(0 8px 10px color-mix(in oklab, var(--night) 26%, transparent)) }
  .og { position: relative; width: 1200px; height: 630px; overflow: hidden; background: radial-gradient(120% 120% at 70% 0, var(--color-sun), var(--color-paper) 80%) }
  .og .susan { --s: 720px; position: absolute; left: 600px; top: 14px }
  .og .start { position: absolute; left: 850px; top: 264px; display: grid; place-content: center; width: 220px; height: 220px; border-radius: 999px; background: linear-gradient(160deg, var(--gel-honey), var(--gel) 60%); box-shadow: 0 18px 40px -14px var(--gel); font-size: 52px; font-weight: 900 }
  .og .words { position: absolute; left: 72px; top: 92px; width: 560px }
  .og .ask { margin-left: -28px; font-size: 84px; font-weight: 900; line-height: 1.24; letter-spacing: -0.02em }
  .og .then { margin-top: 26px; font-size: 34px; font-weight: 700 }
  .og .en { margin-top: 8px; font-size: 25px; font-weight: 500; color: var(--color-text-2) }
  .og .where { display: flex; align-items: center; gap: 14px; margin-top: 34px; font-size: 34px; font-weight: 800 }
  .og .where .mascot { width: 70px }
  ${extra}
</style><div id="app"></div><script>${script.outputFiles[0].text}</script>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
async function shoot(what, size, file, extra = "", quality) {
  await tab.setViewportSize({ width: Math.max(size, 200), height: Math.max(what === "og" ? 630 : size, 200) });
  await tab.setContent(page(`${extra}${what === "icon" ? `.icon { transform: scale(${size / 512}); transform-origin: 0 0 }` : ""}`));
  await tab.evaluate((w) => window.draw(w), what);
  const clip = { x: 0, y: 0, width: size, height: what === "og" ? 630 : size };
  await tab.screenshot({ path: `${out}/${file}`, clip, ...(quality ? { type: "jpeg", quality } : {}) });
}
/** Every dish twice: for a plate on the table, and big, for a card without a photo and the poster. */
async function dishes() {
  await mkdir(`${out}/dish`, { recursive: true });
  await tab.setContent(page(""));
  const all = await tab.evaluate(() => window.dishes);
  for (const id of all) {
    for (const [name, size, quality] of [[id, 240, 0.8], [`${id}-big`, 600, 0.8]]) {
      await writeFile(`${out}/dish/${name}.webp`, Buffer.from(await tab.evaluate(([i, s, q]) => window.dish(i, s, q), [id, size, quality]), "base64"));
    }
  }
  // Which art they were drawn from: tests/table-top.test.ts asks for a new run when it has changed.
  const art = createHash("sha256").update(await readFile("src/client/art/dishes.tsx")).digest("hex").slice(0, 16);
  await writeFile(`${out}/dish/drawn-from.txt`, `${art}\n`);
}
await dishes();
if (process.argv[2] === "dishes") {
  await browser.close();
  process.exit();
}
await shoot("icon", 180, "icon-180.png");
await shoot("icon", 192, "icon-192.png");
await shoot("icon", 512, "icon-512.png");
// Android cuts its icons into its own shape: everything a little further in.
await shoot("icon", 512, "maskable-512.png", ".icon .mascot { left: 102px; top: 154px; width: 300px; height: 300px } .icon .sticks { left: 214px; top: 62px; width: 250px; height: 250px }");
await shoot("og", 1200, "og.jpg", "", 88);
await browser.close();
// The tab's icon: 骰子团子 on its own.
await writeFile(`${out}/icon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#ffb82e"/><g transform="translate(3 4)" fill="#0e0c22" stroke-linecap="round"><rect x="6" y="10" width="46" height="43" rx="15" fill="#dcd7ee"/><rect x="6" y="8" width="46" height="42" rx="15" fill="#fff"/><circle cx="29" cy="18" r="3.400" fill="#ff5fa2"/><path d="M17 31.500q4-5 8 0M33 31.500q4-5 8 0" fill="none" stroke="#0e0c22" stroke-width="2.800"/><path d="M23 36.500h12q-.5 7.500-6 7.500t-6-7.500z"/><g fill="#ff9cc5"><ellipse cx="14.500" cy="37" rx="4" ry="2.500"/><ellipse cx="43.500" cy="37" rx="4" ry="2.500"/></g></g></svg>\n`);
