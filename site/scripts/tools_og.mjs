// The share cards of 世界时间 (/tools/clock) and 汇率 (/tools/currency), drawn by the pages' own windows
// and banknotes (src/tools/clock/paint.ts, src/tools/notes/note.ts).
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/tools_og.mjs [http://127.0.0.1:5173]
// Writes public/og/clock.jpg and public/og/currency.jpg, 1200x630, which scripts/postbuild.ts puts on the
// pages. Look at them before committing: the Chinese is set in whatever font this machine has.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "zh-CN" });
await page.goto(`${base}/tools/clock`);
await page.waitForSelector(".window canvas");

/** `which`: the picture to draw; back comes a JPEG (skies and lace make a PNG four times the size) */
const draw = (which) =>
  page.evaluate(async (which) => {
    const { say, inks } = await import("/src/tools/posterKit.ts");
    const { paintWindow, viewOf } = await import("/src/tools/clock/paint.ts");
    const { paintNote } = await import("/src/tools/notes/note.ts");
    const { CITY_BY_ID, offsetMin } = await import("/src/tools/tz.ts");
    const ink = inks();
    await Promise.all([document.fonts.load(`700 60px ${ink.display}`), document.fonts.load(`700 40px ${ink.text}`)]);
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const x = canvas.getContext("2d");
    const paper = x.createLinearGradient(0, 0, 0, 630);
    paper.addColorStop(0, ink.cream);
    paper.addColorStop(1, ink.cream2);
    x.fillStyle = paper;
    x.fillRect(0, 0, 1200, 630);
    /** one strip in the right half, its corners round, its shadow under it */
    const strip = (i, n, gap, paint) => {
      const high = (630 - 2 * 44 - gap * (n - 1)) / n;
      x.save();
      x.translate(500, 44 + i * (high + gap));
      x.shadowColor = "rgba(14, 12, 34, 0.34)";
      x.shadowBlur = 22;
      x.shadowOffsetY = 10;
      x.fillStyle = ink.night;
      x.beginPath();
      x.roundRect(0, 0, 656, high, 34);
      x.fill();
      x.shadowColor = "transparent";
      x.clip();
      paint(656, high);
      x.restore();
    };
    const soft = () => {
      x.shadowColor = "rgba(9, 12, 50, 0.5)";
      x.shadowBlur = 8;
      x.shadowOffsetY = 1;
    };
    const words = (big, name, line, line2) => {
      big.forEach((t, i) => say(x, t, 56, 176 + i * 88, { size: 76, weight: 800, font: ink.display, color: ink.night, width: 420 }));
      say(x, name, 58, 322, { size: 34, weight: 700, font: ink.display, color: ink.night, width: 420 });
      say(x, line, 58, 374, { size: 27, weight: 600, font: ink.text, color: ink.soft, width: 420 });
      say(x, line2, 58, 412, { size: 27, weight: 600, font: ink.text, color: ink.soft, width: 420 });
      say(x, "changle.ca", 56, 570, { size: 42, weight: 700, font: ink.display, color: ink.night, width: 420 });
    };
    if (which === "clock") {
      // midsummer: the sun setting in Vancouver, noon in Beijing, the first light in London, deep night in Toronto
      const ms = Date.UTC(2026, 5, 21, 3, 45);
      words(["那边几点", "天亮了没"], "World clock", "每个城市一扇窗", "拖一下，全世界一起转");
      [["vancouver", "温哥华"], ["china", "爸妈家"], ["london", "伦敦"], ["toronto", "多伦多"]].forEach(([id, name], i, all) =>
        strip(i, all.length, 16, (w, h) => {
          const city = CITY_BY_ID[id];
          const off = offsetMin(city.tz, ms);
          paintWindow(x, w, h, viewOf(city, ms, off));
          soft();
          const d = new Date(ms + off * 60_000);
          const two = (n) => String(n).padStart(2, "0");
          say(x, name, 30, 52, { size: 37, weight: 800, font: ink.text, color: "#fff", width: 260 });
          say(x, `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`, w - 30, 58, { size: 50, weight: 600, font: ink.display, color: "#fff", width: 260, align: "right" });
        }),
      );
    } else {
      words(["换过来", "是多少"], "Currency", "按几下就换好", "税和小费也能加上");
      [["CAD", "加元", "100"], ["CNY", "人民币", "466"], ["USD", "美元", "69"], ["HKD", "港元", "540"]].forEach(([code, name, sum], i, all) =>
        strip(i, all.length, 16, (w, h) => {
          paintNote(x, w, h, code, ink.display, 1.55);
          soft();
          say(x, name, 124, h / 2 + 2, { size: 34, weight: 800, font: ink.text, color: "#fff", width: 260 });
          say(x, code, 124, h / 2 + 34, { size: 24, weight: 600, font: ink.text, color: "#fff", width: 260 });
          say(x, sum, w - 34, h / 2 + 21, { size: 60, weight: 600, font: ink.display, color: "#fff", width: 300, align: "right" });
        }),
      );
    }
    return canvas.toDataURL("image/jpeg", 0.9);
  }, which);

for (const which of ["clock", "currency"]) {
  const bytes = Buffer.from((await draw(which)).split(",")[1], "base64");
  writeFileSync(fileURLToPath(new URL(`../public/og/${which}.jpg`, import.meta.url)), bytes);
  console.log(`public/og/${which}.jpg: ${(bytes.length / 1024).toFixed(0)} KB`);
}
await browser.close();
