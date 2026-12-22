// The lobby's four pictures (src/client/art/thumb-*.webp), taken in the game itself: each place in the
// evening, its lamps lit, a crowd on its floor. Run the game first (npx wrangler dev --port 8790
// --var STANDALONE:1 --var ALLOW_TEST_SETTINGS:1), then, in games/hide-crowd:
//   node tools/places/pictures.mjs http://127.0.0.1:8790 [plaza metro gallery market]
// Needs Playwright (the game's own) and sharp beside it (npm install --no-save sharp); PW_CHROMIUM: a browser to use.
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [, , base = "http://127.0.0.1:8790", ...asked] = process.argv;
/** each place's hour, and where the camera stands and looks (x, y, z, x, y, z) */
const SHOTS = {
  plaza: { hour: 0.8, look: [-4.2, 4.8, 9.8, 0.2, 2.2, -7] },
  metro: { hour: 0.86, look: [3.6, 4.2, 9.2, -0.6, 1.9, -7] },
  gallery: { hour: 0.84, look: [-3.4, 4.0, 9.6, 0.2, 2.6, -7] },
  market: { hour: 0.5, look: [2.4, 6.6, 11.4, 0.1, 2.6, -7] }
};
const WIDE = 520;
const TALL = 390;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const arena of asked.length ? asked : Object.keys(SHOTS)) {
  const { hour, look } = SHOTS[arena];
  const page = await browser.newPage({ viewport: { width: 1080, height: 810 } });
  await page.route("**/{cdn-cgi/rum,beacon.min.js}*", (route) => route.abort());
  await page.goto(`${base}/hide/practice?arena=${arena}&hour=${hour}&look=${look.join()}`);
  await page.addStyleTag({ content: ".play > :not(.play-arena) { visibility: hidden !important } .play-arena { inset: 0 !important }" });
  await page.waitForFunction(() => window.__hide?.phase === "playing");
  // (the set and the people in, the crowd spread over the floor, and nobody hitting or lying down)
  await page.waitForTimeout(7_000);
  await page.waitForFunction(
    () => {
      const calm = !window.__hide?.game?.avatars.some((body) => body.p === "windup" || body.p === "punch" || body.p === "stunned");
      if (!calm) window.__calm = 0;
      else window.__calm ??= 0;
      return calm && ++window.__calm > 8;
    },
    undefined,
    { polling: 150, timeout: 60_000 }
  );
  const shot = await page.locator(".arena__canvas").screenshot({ type: "png" });
  const { size } = await sharp(shot).resize(WIDE, TALL, { fit: "cover", kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).webp({ quality: 70, effort: 6 }).toFile(`src/client/art/thumb-${arena}.webp`);
  console.log(`thumb-${arena}.webp ${(size / 1024).toFixed(0)} KB`);
  await page.close();
}
await browser.close();
