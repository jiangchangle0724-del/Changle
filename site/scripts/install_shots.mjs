// The three pictures an Android shows when the site is put on its home screen (public/manifest*.webmanifest), in
// both languages: the table of games, a game being played, the evening's podium.
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/install_shots.mjs [http://127.0.0.1:5173]
// Writes public/icons/shot-<which>-<lang>.jpg, 780x1560. Look at them before committing.
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const NAMES = { zh: ["小明", "阿美", "大刘", "小雨", "Kevin"], en: ["Maya", "Leo", "Ana", "Sam", "Kevin"] };
for (const lang of ["zh", "en"]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: lang === "zh" ? "zh-CN" : "en-CA" });
  await page.route(/cdn-cgi|cloudflareinsights|rooms\.changle/, (r) => r.abort());
  await page.addInitScript(
    ([lang, names]) => {
      sessionStorage.setItem("changle.entered", "1");
      localStorage.setItem("changle.since", "never");
      localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, sound: false, players: names.map((name, i) => ({ id: `p${i}`, name, c: i, h: [undefined, "flower", "shades", "bow", "beanie"][i] })) }));
    },
    [lang, NAMES[lang]],
  );
  const shot = (which) => page.screenshot({ path: fileURLToPath(new URL(`../public/icons/shot-${which}-${lang}.jpg`, import.meta.url)), type: "jpeg", quality: 82 });
  await page.goto(base, { waitUntil: "load" });
  // (a season's invitation comes and goes, the picture stays)
  await page.addStyleTag({ content: ".season-tag { visibility: hidden }" });
  await page.waitForTimeout(4000);
  await shot("home");
  await page.goto(`${base}/g/truth-or-dare/play`, { waitUntil: "load" });
  await page.waitForTimeout(3500);
  await shot("game");
  await page.goto(base, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(
    async ([lang, names]) => {
      const { drawRecap } = await import("/src/games/recapPoster.ts");
      const { showPicture } = await import("/src/components/PictureOut.tsx");
      const file = await drawRecap("truth", lang, names.map((name, i) => ({ name, count: [2, 5, 1, 3, 0][i], c: i, h: [undefined, "flower", "shades", "bow", "beanie"][i] })), false);
      void showPicture(file, { lang, title: lang === "zh" ? "今晚战报" : "Tonight's recap" });
    },
    [lang, NAMES[lang]],
  );
  await page.locator(".picture-out img").waitFor();
  await page.waitForTimeout(1200);
  await shot("recap");
  await page.close();
}
await browser.close();
