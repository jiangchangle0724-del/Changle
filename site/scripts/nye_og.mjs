// The picture a chat shows with a link to the New Year's Eve page (/nye): the city at midnight and the year in
// gold, drawn with the poster's own brushes (src/season/nyePoster.ts). It names a year, so draw it again each
// December and write the new year after its address in scripts/postbuild.ts (chats keep a picture by its address).
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/nye_og.mjs [http://127.0.0.1:5173]
// Writes public/og/nye.jpg, 1200x630. A chat may show only the square in its middle: everything that matters is there.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "zh-CN" });
await page.goto(`${base}/nye`);
await page.waitForSelector(".nye-sky");
const url = await page.evaluate(async () => {
  const { burst, goldYear } = await import("/src/season/nyePoster.ts");
  const { newYear } = await import("/src/season/NyeClock.tsx");
  const { ANYONE } = await import("/src/season/NyeSky.tsx");
  const { inks, load, mix, pen, person, guestPics } = await import("/src/games/posterKit.ts");
  const { ART } = await import("/src/lib/art.ts");
  const { SEAT_COLORS } = await import("/src/shared/looks.ts");
  const [W, H, SHORE] = [1200, 630, 480];
  const { ink, display, body } = inks();
  const crew = ANYONE.slice(0, 6).map((p) => ({ ...p, mood: "cheer" }));
  const [city, pics] = await Promise.all([load(`${ART}/tv/city.webp`), guestPics(crew), document.fonts.load(`900 200px ${display}`)]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.6, mix(ink, SEAT_COLORS[0], 0.4));
  night.addColorStop(0.9, ink);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  const high = 380;
  const wide = (high * 2160) / 640;
  const far = Object.assign(document.createElement("canvas"), { width: W, height: high });
  const f = far.getContext("2d");
  f.drawImage(city, W / 2 - wide * 0.5, 0, wide, high);
  f.globalCompositeOperation = "destination-in";
  const edge = f.createLinearGradient(0, 0, 0, high);
  [[0, 0], [0.28, 1], [0.86, 1], [1, 0]].forEach(([at, a]) => edge.addColorStop(at, `rgba(0,0,0,${a})`));
  f.fillStyle = edge;
  f.fillRect(0, 0, W, high);
  ctx.drawImage(far, 0, SHORE - high * 0.735);
  burst(ctx, 168, 190, 176, SEAT_COLORS[4], "ball", 11, SHORE);
  burst(ctx, 1040, 170, 190, "#ffd36b", "willow", 23, SHORE);
  burst(ctx, 402, 118, 124, SEAT_COLORS[3], "ball", 37, SHORE);
  burst(ctx, 806, 112, 116, SEAT_COLORS[0], "ball", 71, SHORE);
  burst(ctx, 604, 96, 84, SEAT_COLORS[1], "ring", 4242, SHORE);
  const year = String(newYear(new Date()).year);
  const { fit, glow } = pen(ctx, body);
  goldYear(ctx, year, 340, fit(year, 230, 590, display, 900), display);
  const size = 152;
  crew
    .map((p, i) => ({ p, x: W / 2 + (i - (crew.length - 1) / 2) * size * 0.64, out: Math.abs(i - (crew.length - 1) / 2) }))
    .sort((a, b) => b.out - a.out)
    .forEach(({ p, x }) => {
      glow(x, 604, size * 0.42, ink, 0.75, 0.22);
      person(ctx, pics, p, p.mood, false, x, 604, size);
    });
  return canvas.toDataURL("image/jpeg", 0.88);
});
const bytes = Buffer.from(url.split(",")[1], "base64");
writeFileSync(fileURLToPath(new URL("../public/og/nye.jpg", import.meta.url)), bytes);
console.log(`public/og/nye.jpg: ${(bytes.length / 1024).toFixed(0)} KB`);
await browser.close();
