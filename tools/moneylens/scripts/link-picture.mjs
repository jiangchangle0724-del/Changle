// The picture a chat shows with a link to this app or to its page on changle.ca (site/public/og/finance.jpg, 1200 by 630):
// months of made-up money in bloom, drawn by the app's own flowers and in its own colours. Many chats show only the
// square in the middle: everything that matters is there.
//
//   CHROME_PATH=... node scripts/link-picture.mjs [where to]
//
// Look at it before committing: the Chinese is set in whatever font this machine has.
import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const out = process.argv[2] ?? "../../site/public/og/finance.jpg";
const { outputFiles } = await build({
  stdin: { contents: 'export { Flower, Garden } from "./web/app/ui/flower3d"; export { inksOf } from "./web/app/ui/petals";', resolveDir: ".", loader: "ts" },
  bundle: true, write: false, format: "iife", globalName: "drawn", target: "es2022",
});
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.route("http://picture.test/**", async (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="stylesheet" href="/app.css"><main></main>' });
  if (pathname === "/app.css") return route.fulfill({ contentType: "text/css", body: (await readFile("web/app/tokens.css", "utf8")) + (await readFile("web/app/styles.css", "utf8")) });
  return route.fulfill({ body: await readFile("web/app/fonts/" + pathname.split("/").at(-1)) });
});
await page.goto("http://picture.test/");
await page.evaluate(outputFiles[0].text + "; window.drawn = drawn; 0");
const picture = await page.evaluate(async () => {
  const { Flower, Garden, inksOf } = window.drawn;
  const main = document.querySelector("main"), css = getComputedStyle(document.documentElement), token = (name) => css.getPropertyValue(name).trim();
  const ink = inksOf(main), font = token("--font-display") || "sans-serif";
  await document.fonts.load(`800 40px ${font}`);
  const glass = document.createElement("canvas");
  // (on a machine without a graphics card the processor draws it: slowly, and this once)
  const get = glass.getContext.bind(glass);
  glass.getContext = (kind, how) => get(kind, { ...how, failIfMajorPerformanceCaveat: false });
  const garden = Garden.on(glass, 2048);
  while (!garden.ready()) await new Promise((done) => setTimeout(done, 20));
  /** One month: how many petals of what, from the outside in, and how many seeds; as it is seen from so high, turned and leaning so. */
  const month = (of, seeds, { high = 56, turn = 0, leanX = 0, leanY = 0 } = {}, across = 900) => {
    const one = new Flower();
    one.set({ petals: of.flatMap(([category, n], group) => Array.from({ length: n }, () => ({ ink: ink(category), group }))), seeds }, "still");
    Object.assign(one.place, { turn, leanX, leanY });
    garden.flowers.splice(0, garden.flowers.length, one);
    garden.view = { ...garden.view, high, at: [0, 0, 0.1] };
    const c = document.createElement("canvas");
    c.width = c.height = across;
    c.getContext("2d").putImageData(garden.still(across, across), 0, 0);
    return c;
  };
  const card = document.createElement("canvas");
  card.width = 1200;
  card.height = 630;
  const pen = card.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, 1200, 630);
  // (the paper the app's own pictures are on: Year.tsx)
  for (const [x, y, r, colour, much] of [[1180, -60, 760, "--gel-violet", 0.46], [-20, 660, 760, "--gel-tangerine", 0.42], [1220, 660, 620, "--gel-pink", 0.4], [-60, -80, 620, "--gel-cyan", 0.38]]) {
    const glow = pen.createRadialGradient(x, y, 0, x, y, r);
    // (the same colour to the end, only less of it: faded into "transparent" it would go grey on the way)
    for (let i = 0; i <= 8; i++) glow.addColorStop(i / 8, token(colour) + Math.round(255 * much * (1 - i / 8) ** 2).toString(16).padStart(2, "0"));
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 1200, 630);
  }
  const put = (flower, x, y, size, { blur = 0, shade = 0.16 } = {}) => {
    pen.save();
    pen.filter = `${blur ? `blur(${blur}px) ` : ""}drop-shadow(0 ${size * 0.04}px ${size * 0.035}px rgba(64, 52, 150, ${shade}))`;
    pen.drawImage(flower, x - size / 2, y - size / 2, size, size);
    pen.restore();
  };
  // other months, further back
  put(month([["shopping", 16], ["family", 12], ["health", 8], ["travel", 6], ["transport", 3]], 18, { turn: 2.1, leanY: 0.25 }), 92, 150, 330, { blur: 5 });
  put(month([["utilities", 18], ["travel", 12], ["transport", 9], ["groceries", 6], ["dining", 3]], 26, { turn: 0.7, leanY: -0.25 }), 1120, 170, 350, { blur: 5 });
  put(month([["dining", 20], ["shopping", 13], ["entertainment", 9], ["travel", 6], ["transport", 3]], 22, { turn: 1.1, leanY: 0.2 }), 218, 372, 450, { blur: 1.5 });
  put(month([["transport", 20], ["utilities", 13], ["entertainment", 10], ["shopping", 7], ["dining", 4]], 30, { turn: 2.6, leanY: -0.2 }), 990, 386, 450, { blur: 1.5 });
  // this one
  put(month([["housing", 26], ["groceries", 15], ["dining", 11], ["shopping", 9], ["utilities", 7], ["transport", 5], ["subscriptions", 3]], 34, {}, 1300), 600, 236, 590, { shade: 0.24 });
  // what it says, on a sheet that lets the flowers through a little
  const veil = pen.createLinearGradient(0, 430, 0, 560);
  veil.addColorStop(0, "rgba(255, 255, 255, 0)");
  veil.addColorStop(1, "rgba(255, 255, 255, 0.94)");
  pen.fillStyle = veil;
  pen.fillRect(0, 430, 1200, 200);
  const say = (text, y, size, weight, colour) => {
    pen.font = `${weight} ${size}px ${font}`;
    pen.fillStyle = colour;
    pen.textAlign = "center";
    pen.fillText(text, 600, y);
  };
  say("花掉的钱，开成一朵花", 548, 56, 800, token("--color-text") || "#15132b");
  say("心里有数 MoneyLens", 600, 28, 700, token("--color-text-2") || "#5b5873");
  return card.toDataURL("image/jpeg", 0.9);
});
await browser.close();
const bytes = Buffer.from(picture.split(",")[1], "base64");
await writeFile(out, bytes);
console.log(`${out}: ${(bytes.length / 1024).toFixed(0)} KB`);
