// The share card of 哪个更划算 (/tools/price), drawn by the tool's own shelf (src/tools/price/jars.ts).
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/price_og.mjs [http://127.0.0.1:5173]
// Writes public/og/price.png, 1200x630, which scripts/postbuild.ts puts on the page. Look at it before
// committing: the Chinese is set in whatever font this machine has.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "zh-CN" });
await page.goto(`${base}/tools/price`);
await page.waitForSelector(".shop");
const png = await page.evaluate(async () => {
  const { Jars, tokenColor, css, mix } = await import("/src/tools/price/jars.ts");
  const style = getComputedStyle(document.documentElement);
  const display = style.getPropertyValue("--font-display").trim();
  const body = style.getPropertyValue("--font-text").trim();
  await document.fonts.load(`800 40px ${display}`);
  await document.fonts.load(`800 16px ${body}`);
  const [ink, amber, mint, paper] = [tokenColor("--night"), tokenColor("--gel-amber"), tokenColor("--gel-mint"), [255, 255, 255]];
  const W = 600;
  const H = 315;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const x = canvas.getContext("2d");
  x.scale(2, 2);
  const text = (t, px, py, size, color, face = body, align = "left", weight = 800) => {
    x.font = `${weight} ${size}px ${face}`;
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(t, px, py);
  };
  const box = (px, py, w, h, r, color) => {
    x.fillStyle = color;
    x.beginPath();
    x.roundRect(px, py, w, h, r);
    x.fill();
  };
  x.fillStyle = css(mix(paper, amber, 0.07));
  x.fillRect(0, 0, W, H);
  const floor = 232;
  const at = [398, 518];
  const picture = document.createElement("canvas");
  const jars = new Jars(picture, { ink, amber, font: body, faces: { idle: "/art/v1/mascot/idle.webp", cheer: "/art/v1/mascot/cheer.webp" }, still: true, dpr: 2 });
  await jars.ready();
  const pose = { floor, tall: 184 };
  jars.show({
    jars: [
      { id: "0", x: at[0], w: 96, color: tokenColor("--gel-coral"), kind: "volume", fill: 0.74 },
      { id: "1", x: at[1], w: 96, color: tokenColor("--gel-aqua"), kind: "volume", fill: 0.56, short: "少 19%" },
    ],
    win: "0",
    face: "idle",
    shut: pose,
    open: pose,
  });
  jars.resize(W, floor + 14);
  x.drawImage(picture, 0, 0, W, floor + 14);
  x.fillStyle = css(mix(amber, paper, 0.3));
  x.fillRect(0, floor + 8, W, 3);
  x.fillStyle = css(amber);
  x.fillRect(0, floor + 11, W, H);
  text("哪个更划算？", 34, 104, 50, css(ink), display);
  text("Better Buy", 36, 138, 23, css(ink), display);
  text("两个价签，看一眼就知道买哪个", 36, 168, 15.5, css(mix(ink, paper, 0.25)), body, "left", 700);
  text("changle.ca", 36, 285, 23, css(ink), display);
  [["$5.49", "355 毫升", true], ["$12.49", "650 毫升", false]].forEach(([price, size, won], i) => {
    x.save();
    x.shadowColor = css(ink, 0.3);
    x.shadowBlur = 18;
    x.shadowOffsetY = 7;
    box(at[i] - 53, floor + 20, 106, 50, 10, css(won ? ink : paper));
    x.restore();
    text(price, at[i] - 43, floor + 43, 19, css(won ? paper : ink), display);
    text(size, at[i] - 43, floor + 60, 12, css(won ? paper : ink));
  });
  x.save();
  x.translate(at[0] + 47, floor + 14);
  x.rotate(0.09);
  box(-31, -10, 62, 20, 10, css(mint));
  x.textBaseline = "middle";
  text("便宜 19%", 0, 0.8, 11.5, css(ink), body, "center");
  x.restore();
  return canvas.toDataURL("image/png");
});
const out = fileURLToPath(new URL("../public/og/price.png", import.meta.url));
const bytes = Buffer.from(png.split(",")[1], "base64");
writeFileSync(out, bytes);
console.log(`public/og/price.png: ${(bytes.length / 1024).toFixed(0)} KB`);
await browser.close();
