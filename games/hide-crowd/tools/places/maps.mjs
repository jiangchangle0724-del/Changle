// 闯关's map (ui/Levels.tsx): each chapter's place seen wide, from the air, with nobody in it, at its own hour,
// so the day goes by from the first level to the last: an afternoon at the seawall, the transit hall at
// sundown, the theatre's lanterns, the night market. src/client/art/map-<place>.webp. Run the game first, as pictures.mjs says; then:
//   node tools/places/maps.mjs http://127.0.0.1:8790 [plaza metro gallery market]
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [, , base = "http://127.0.0.1:8790", ...asked] = process.argv;
/** each place's hour, and where the camera stands and looks (x, y, z, x, y, z) */
const SHOTS = {
  plaza: { hour: 0.12, look: [0, 10.4, 14.6, 0, 1.1, -4.6] },
  metro: { hour: 0.62, look: [0, 9.6, 14.4, 0, 1.2, -4.4] },
  gallery: { hour: 0.74, look: [0, 9.8, 14.4, 0, 1.3, -4.4] },
  market: { hour: 1, look: [0, 10.2, 14.6, 0, 1.5, -4.4] }
};
const WIDE = 1280;
const TALL = 560;
const out = process.env.MAPS_OUT ?? "src/client/art";

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
/** what's going on in the round just now */
const busy = (page) => page.evaluate(() => !!window.__hide?.game?.moment);
for (const arena of asked.length ? asked : Object.keys(SHOTS)) {
  const { hour, look } = SHOTS[arena];
  for (let again = 0; again < 6; again++) {
  const page = await browser.newPage({ viewport: { width: WIDE, height: TALL } });
  await page.route("**/{cdn-cgi/rum,beacon.min.js}*", (route) => route.abort());
  await page.goto(`${base}/hide/practice?arena=${arena}&hour=${hour}&look=${look.join()}&empty=1`);
  await page.addStyleTag({ content: ".play > :not(.play-arena, .share) { visibility: hidden !important } .play-arena { position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; max-width: none !important; max-height: none !important; aspect-ratio: auto !important; margin: 0 !important; border-radius: 0 !important }" });
  await page.waitForFunction(() => window.__hide?.phase === "playing");
  // (the set in, and nothing going on in it for a while: no moment, no spot lit)
  await page.waitForFunction(
    () => {
      const game = window.__hide?.game;
      const latest = Math.max(0, ...(game?.events ?? []).filter((event) => event.t === "bite" || event.t === "blast").map((event) => event.id));
      if (!game || game.moment || latest !== window.__latest) window.__busy = performance.now();
      window.__latest = latest;
      return performance.now() > 6_500 && performance.now() - (window.__busy ?? 0) > 2_500;
    },
    undefined,
    { polling: 100, timeout: 120_000 }
  );
  const shot = await page.locator(".arena__canvas").screenshot({ type: "png" });
  // (a picture takes a while: something may have begun meanwhile)
  if (await busy(page)) {
    await page.close();
    continue;
  }
  // (a little out of focus: it lies under the levels, and small files keep the map quick)
  const { size } = await sharp(shot).resize(WIDE, TALL, { fit: "cover" }).blur(1.1).webp({ quality: 58, effort: 6 }).toFile(`${out}/map-${arena}.webp`);
  console.log(`map-${arena}.webp ${(size / 1024).toFixed(0)} KB`);
  await page.close();
  break;
  }
}
await browser.close();
