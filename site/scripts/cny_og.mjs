// The picture a chat shows with a link to the Lunar New Year page (/cny): Chinatown's gate, firecrackers, tonight's
// people and 新春快乐 in gold, drawn with the card's own brushes (src/season/cnyPoster.ts). It names no year, so it
// stays until the page looks different.
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/cny_og.mjs [http://127.0.0.1:5173]
// Writes public/og/cny.jpg, 1200x630. A chat may show only the square in its middle: everything that matters is there.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "zh-CN" });
await page.goto(`${base}/cny`);
await page.waitForSelector(".cny-sky");
const url = await page.evaluate(async () => {
  const { burst, goldYear } = await import("/src/season/nyePoster.ts");
  const { paper, string } = await import("/src/season/cnyPoster.ts");
  const { cny } = await import("/src/season/cnyText.ts");
  const { ANYONE } = await import("/src/season/NyeSky.tsx");
  const { inks, load, mix, pen, person, guestPics } = await import("/src/games/posterKit.ts");
  const { ART } = await import("/src/lib/art.ts");
  const { SEAT_COLORS } = await import("/src/shared/looks.ts");
  const [W, H] = [1200, 630];
  const { ink, display, body, token } = inks();
  const crew = ANYONE.slice(0, 6).map((p) => ({ ...p, mood: "cheer" }));
  const [street, cracker, pics] = await Promise.all([load(`${ART}/cny/street.webp`), load(`${ART}/cny/cracker.webp`), guestPics(crew), document.fonts.load(`900 200px ${display}`)]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.42, mix(ink, SEAT_COLORS[0], 0.34));
  night.addColorStop(0.9, mix(ink, token("cny-red"), 0.6));
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  burst(ctx, 246, 176, 150, "#ff5a4a", "ball", 11, H);
  burst(ctx, 960, 160, 166, "#ffd36b", "willow", 23, H);
  ctx.drawImage(street, 0, H - W / 2 + 22, W, W / 2);
  const { fit, glow } = pen(ctx, body);
  goldYear(ctx, cny.greeting.zh, 186, fit(cny.greeting.zh, 150, 590, display, 900), display);
  ctx.save();
  ctx.scale(0.72, 0.72);
  for (const [x, lean, seed] of [[88, 8, 5], [252, -8, 19], [W / 0.72 - 252, 8, 31], [W / 0.72 - 88, -8, 9]]) string(ctx, cracker, x, 12, lean, seed);
  ctx.restore();
  paper(ctx, 170, H - 74, H - 12, 3);
  const size = 142;
  crew
    .map((p, i) => ({ p, x: W / 2 + (i - (crew.length - 1) / 2) * size * 0.64, out: Math.abs(i - (crew.length - 1) / 2) }))
    .sort((a, b) => b.out - a.out)
    .forEach(({ p, x }) => {
      glow(x, 610, size * 0.42, ink, 0.75, 0.22);
      person(ctx, pics, p, p.mood, false, x, 610, size);
    });
  paper(ctx, 40, H - 22, H - 2, 17);
  return canvas.toDataURL("image/jpeg", 0.88);
});
const bytes = Buffer.from(url.split(",")[1], "base64");
writeFileSync(fileURLToPath(new URL("../public/og/cny.jpg", import.meta.url)), bytes);
console.log(`public/og/cny.jpg: ${(bytes.length / 1024).toFixed(0)} KB`);
await browser.close();
