// The game's own pictures, taken in the game itself. The lobby's four (src/client/art/thumb-*.webp): each
// place in the evening, its lamps lit, a crowd on its floor; and with `day` the same large, for 今日一关's
// page (day-*.webp). And `share`, what a link to the game looks
// like in a chat: src/client/art/share.jpg (a room's page), site/public/og/hide-in-the-crowd.png (the
// game's page on changle.ca). Run the game first (npx wrangler dev --port 8790 --var STANDALONE:1 --var
// ALLOW_TEST_SETTINGS:1), then, in games/hide-crowd:
//   node tools/places/pictures.mjs http://127.0.0.1:8790 [plaza metro gallery market share day]
// Needs Playwright (the game's own) and sharp beside it (npm install --no-save sharp); PW_CHROMIUM: a browser to use.
import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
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
/** 今日一关's: twice that, near enough a phone's own dots across */
const DAY = { wide: 1080, tall: 810 };
/** a link's picture: 1200 x 630, its words inside the middle square (WeChat shows only that) */
const SHARE = { wide: 1200, tall: 630, hour: 0.8, look: [-1.6, 4.6, 11.4, -0.2, 2.7, -7] };

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

async function open(arena, hour, look, viewport, more = "", dots = more ? 1.5 : 1) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dots });
  await page.route("**/{cdn-cgi/rum,beacon.min.js}*", (route) => route.abort());
  await page.goto(`${base}/hide/practice?arena=${arena}&hour=${hour}&look=${look.join()}${more}`);
  await page.addStyleTag({ content: ".play > :not(.play-arena, .share) { visibility: hidden !important } .play-arena { position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; max-width: none !important; max-height: none !important; aspect-ratio: auto !important; margin: 0 !important; border-radius: 0 !important }" });
  await page.waitForFunction(() => window.__hide?.phase === "playing");
  return page;
}

/** the set and the people in, the crowd spread over the floor, and nobody hitting or lying down */
async function calm(page, wait = 7_000, looks = 8) {
  await page.waitForTimeout(wait);
  await page
    .waitForFunction(
      (enough) => {
        const calm = !window.__hide?.game?.avatars.some((body) => body.p === "windup" || body.p === "punch" || body.p === "stunned");
        window.__calm = calm ? (window.__calm ?? 0) + 1 : 0;
        return window.__calm > enough;
      },
      looks,
      { polling: 150, timeout: 60_000 }
    )
    .catch(() => console.warn("someone is always up to something: taken all the same"));
}

const days = asked.includes("day");
const places = asked.filter((name) => name in SHOTS);
if (!asked.length || days) {
  for (const arena of places.length ? places : Object.keys(SHOTS)) {
    const { hour, look } = SHOTS[arena];
    const page = await open(arena, hour, look, { width: DAY.wide, height: DAY.tall }, "", 2);
    await calm(page);
    const shot = await page.locator(".arena__canvas").screenshot({ type: "png", timeout: 120_000 });
    const { size } = await sharp(shot).resize(DAY.wide, DAY.tall, { fit: "cover", kernel: "lanczos3" }).webp({ quality: 66, effort: 6 }).toFile(`src/client/art/day-${arena}.webp`);
    console.log(`day-${arena}.webp ${(size / 1024).toFixed(0)} KB`);
    await page.close();
  }
}

for (const arena of days ? [] : asked.length ? places : Object.keys(SHOTS)) {
  const { hour, look } = SHOTS[arena];
  const page = await open(arena, hour, look, { width: 1080, height: 810 });
  await calm(page);
  const shot = await page.locator(".arena__canvas").screenshot({ type: "png" });
  const { size } = await sharp(shot).resize(WIDE, TALL, { fit: "cover", kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).webp({ quality: 70, effort: 6 }).toFile(`src/client/art/thumb-${arena}.webp`);
  console.log(`thumb-${arena}.webp ${(size / 1024).toFixed(0)} KB`);
  await page.close();
}

if (!asked.length || asked.includes("share")) {
  const page = await open("plaza", SHARE.hour, SHARE.look, { width: SHARE.wide, height: SHARE.tall }, "&me=1");
  // (your 团子 over someone in the middle: walk there, and again if somebody knocks it out)
  const keys = { right: "ArrowRight", left: "ArrowLeft", down: "ArrowDown", up: "ArrowUp" };
  const held = new Set();
  const middle = async () => {
    for (let tick = 0; tick < 400; tick++) {
      const at = await page.evaluate(() => window.__hide?.game?.avatars.find((body) => body.me) ?? null);
      const want = new Set(!at ? [] : [at.x < 45 && "right", at.x > 53 && "left", at.y < 34 && "down", at.y > 41 && "up"].filter(Boolean));
      for (const [way, key] of Object.entries(keys)) {
        if (want.has(way) && !held.has(way)) await page.keyboard.down(key);
        if (!want.has(way) && held.has(way)) await page.keyboard.up(key);
        if (want.has(way)) held.add(way);
        else held.delete(way);
      }
      if (at && !want.size && at.p !== "stunned" && tick > 20) return;
      await page.waitForTimeout(50);
    }
  };
  await page.evaluate(() => {
    const words = document.createElement("div");
    words.className = "share";
    words.innerHTML = `<h1>藏在人群里</h1><p lang="en">Hide in the Crowd</p><b>changle.ca</b>`;
    document.querySelector(".play").append(words);
  });
  await page.addStyleTag({
    content: `.share { position: fixed; inset: 0; z-index: 99; display: grid; justify-items: center; align-content: start; padding-top: 40px; gap: 6px; color: var(--color-text); text-align: center;
        background: linear-gradient(color-mix(in oklab, var(--color-bg) 78%, transparent), color-mix(in oklab, var(--color-bg) 44%, transparent) 34%, transparent 58%); text-shadow: 0 4px 24px var(--color-bg), 0 1px 4px var(--color-bg); }
      .share h1 { margin: 0; font: 800 112px / 1.1 var(--font-display); } .share p { margin: 0; font: 800 38px / 1.2 var(--font-display); }
      .share b { margin-top: 10px; padding: 6px 22px 8px; border-radius: 99px; background: var(--gel); color: var(--night); font: 800 26px / 1.2 var(--font-display); text-shadow: none; }`
  });
  let shot = null;
  for (let go = 0; go < 8 && !shot; go++) {
    await middle();
    await calm(page, 500, 2);
    const still = await page.evaluate(() => window.__hide?.game?.avatars.find((body) => body.me));
    if (still && Math.abs(still.x - 49) < 6 && still.p !== "stunned") shot = await page.screenshot({ type: "png" });
  }
  const picture = () => sharp(shot).resize(SHARE.wide, SHARE.tall, { kernel: "lanczos3" }).removeAlpha();
  const jpeg = await picture().jpeg({ quality: 80, mozjpeg: true }).toFile("src/client/art/share.jpg");
  // (the site's pages and checks ask for a PNG under 300 KB: as few colours as that takes)
  let png = null;
  for (const colours of [256, 192, 128, 96, 64]) {
    png = await picture().png({ palette: true, colours, dither: 0.7, effort: 10 }).toBuffer();
    if (png.length < 295_000) break;
  }
  await writeFile("../../site/public/og/hide-in-the-crowd.png", png);
  console.log(`share.jpg ${(jpeg.size / 1024).toFixed(0)} KB, og/hide-in-the-crowd.png ${(png.length / 1024).toFixed(0)} KB`);
}
await browser.close();
