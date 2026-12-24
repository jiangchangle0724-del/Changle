/**
 * A page in Chrome's engine and in the iPhone's, side by side, and which pages differ most between the two. CI compares
 * pictures in Chrome only, and most people here open the site on an iPhone, where WeChat's browser is Safari's engine
 * too: on 2026-12-22 this found New Year's Eve's clock without its colons.
 *
 *   npx playwright install --with-deps chromium webkit        (once)
 *   node scripts/two-engines.mjs http://127.0.0.1:5173 /nye '/cny?now=2027-02-05T21:00:00' /g/kings-game/play
 *   SIZE=844x390 SPEAK=en OUT=/tmp/two node scripts/two-engines.mjs https://changle-ets.pages.dev / /tools /me
 *
 * OUT gets one picture a page, Chrome's on the left; the list says how much of each differs once the edges of letters
 * are blurred away. Five names sit at the table and nothing moves (prefers-reduced-motion), so the two can be compared.
 * Two differences belong to WebKit on Linux and not to an iPhone: CSS perspective is drawn flat (the lamps round the
 * front door's table), and a canvas shows one drawing late.
 */
import { chromium, webkit } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [base, ...paths] = process.argv.slice(2);
if (!/^https?:/.test(base ?? "") || !paths.length) throw new Error("node scripts/two-engines.mjs <address of the site> <path> …");
const [width, height] = (process.env.SIZE ?? "390x664").split("x").map(Number);
const lang = process.env.SPEAK === "en" ? "en" : "zh";
const out = process.env.OUT ?? "test-results/two-engines";
await mkdir(out, { recursive: true });
const engines = [await chromium.launch(), await webkit.launch()];
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const phone = width < 900;

async function look(browser, path) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, locale: lang === "en" ? "en-CA" : "zh-CN", timezoneId: "America/Vancouver", serviceWorkers: "block", reducedMotion: "reduce", userAgent: phone ? IPHONE : undefined });
  await context.addInitScript((lang) => {
    if (!localStorage.getItem("lazysusan.settings.v1")) localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang, sound: false, players: ["小明", "阿美", "大刘", "Jessica", "小雨"].map((name, i) => ({ id: `p${i}`, name })) }));
    // (the same throw of the dice in both)
    let seed = 7;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }, lang);
  // (a robot isn't a visitor, and opens no table)
  await context.route(/\/cdn-cgi\/|cloudflareinsights|rooms\.changle\.ca/, (route) => route.abort());
  const page = await context.newPage();
  page.on("pageerror", (e) => /access control checks|Transition was/.test(e.message) || console.log(`${path}: ${e.message.split("\n")[0]}`));
  await page.goto(base.replace(/\/$/, "") + path, { waitUntil: "load" });
  await page.waitForFunction(() => !document.querySelector("#shell") && document.body.innerText.trim().length > 11, null, { timeout: 12_000, polling: 250 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(Number(process.env.WAIT ?? 2500));
  const picture = await page.screenshot();
  await context.close();
  return picture.toString("base64");
}

const desk = await engines[0].newPage();
const list = [];
for (const path of paths) {
  const [left, right] = await Promise.all(engines.map((browser) => look(browser, path)));
  const { both, much } = await desk.evaluate(async (two) => {
    const [a, b] = await Promise.all(two.map((data) => createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]))));
    const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");
    const small = [a, b].map((picture) => {
      const c = canvas(Math.ceil(a.width / 8), Math.ceil(a.height / 8));
      c.filter = "blur(1px)";
      c.imageSmoothingQuality = "high";
      c.drawImage(picture, 0, 0, c.canvas.width, c.canvas.height);
      return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
    });
    let off = 0;
    for (let i = 0; i < small[0].length; i += 4) if ([0, 1, 2].some((k) => Math.abs(small[0][i + k] - small[1][i + k]) > 32)) off++;
    const c = canvas(a.width * 2 + 8, a.height);
    c.fillStyle = "white";
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.drawImage(a, 0, 0);
    c.drawImage(b, a.width + 8, 0);
    return { both: c.canvas.toDataURL("image/jpeg", 0.9), much: off / (small[0].length / 4) };
  }, [left, right]);
  const name = `${path.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "home"}.jpg`;
  await writeFile(join(out, name), Buffer.from(both.slice(both.indexOf(",") + 1), "base64"));
  list.push([much, name]);
}
for (const browser of engines) await browser.close();
for (const [much, name] of list.sort((x, y) => y[0] - x[0])) console.log(`${(much * 100).toFixed(1).padStart(5)}%  ${join(out, name)}`);
