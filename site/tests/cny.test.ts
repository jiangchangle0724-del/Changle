/**
 * With npm run dev running, use npx tsx tests/cny.test.ts.
 * CNY_URL overrides the dev server. Set CNY_SHOTS to keep review images outside the tracked tree.
 */
import { strict as assert } from "node:assert";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, expect as check, type Page } from "@playwright/test";

const expect = check.configure({ timeout: 15_000 });
// For review images the visual job has no dev server. Start one just for the local ?now= clock.
const capture = process.argv.includes("--screenshots");
const server = capture ? await (await import("vite")).createServer({ server: { host: "127.0.0.1" } }) : undefined;
await server?.listen();
const baseURL = server?.resolvedUrls?.local[0] || process.env.CNY_URL || "http://127.0.0.1:5173";
const shots = process.env.CNY_SHOTS || (capture ? "test-results/cny" : undefined);
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch();
const errors: string[] = [];
type Lang = "zh" | "en";
const slugs = ["draw-and-guess", "undercover", "never-have-i-ever", "post-it", "name-that-tune", "freeze-dance"];
const until = { zh: "距离羊年还有", en: "Until the Year of the Goat" };
const happy = { zh: "羊年大吉", en: "Happy Lunar New Year" };

async function open(lang: Lang, tv = false) {
  const page = await browser.newPage({
    baseURL, locale: lang === "zh" ? "zh-CN" : "en-CA",
    timezoneId: lang === "zh" ? "Asia/Shanghai" : "America/Vancouver",
    viewport: tv ? { width: 1920, height: 1080 } : { width: 390, height: 844 },
    isMobile: !tv, hasTouch: !tv, serviceWorkers: "block",
  });
  page.setDefaultNavigationTimeout(180_000);
  // (the browser gives up its own turn between two pages when the next one comes first, and says so: nothing broke)
  page.on("pageerror", error => { if (/Transition was (aborted|skipped)/.test(error.message)) return; errors.push(error.message); console.error(error.message); });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: url.pathname === "/api/copy" ? { zh: {}, en: {} } : {} });
    return url.origin === new URL(baseURL).origin ? route.continue() : route.abort();
  });
  await page.routeWebSocket(/^wss:/, ws => ws.close());
  await page.addInitScript(() => {
    sessionStorage.setItem("changle.entered", "1");
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(url: string) { sessionStorage.setItem("copied", url); },
    } });
  });
  if (!tv) await page.clock.setFixedTime(new Date("2026-11-01T12:00:00Z"));
  return page;
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!shots) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(shots, name + ".png"), fullPage });
}

// Read the actual downloaded PNG and the pixels on the TV using the site's QR scanner.
async function checkQr(page: Page, bytes: Buffer, source: "poster" | "tv") {
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve("jsqr") });
  const result = await page.evaluate(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    const width = canvas.width = image.naturalWidth;
    const height = canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const { jsQR } = window as unknown as { jsQR: typeof import("jsqr").default };
    const qr = jsQR(ctx.getImageData(0, 0, width, height).data, width, height);
    return { width, height, url: qr?.data };
  }, "data:image/png;base64," + bytes.toString("base64"));
  assert.equal(result.url, "https://changle.ca/cny?from=" + source);
  if (source === "poster") assert.deepEqual([result.width, result.height], [1080, 1440]);
}

/** The picture that is on the sheet now: saved, read, and the sheet closed again. */
async function saveCard(page: Page, name: string) {
  await page.locator(".picture-out img").waitFor();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] .ui-sheet-footer button").click()]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".picture-out")).toHaveCount(0);
  await checkQr(page, await readFile(await download.path()), "poster");
  if (shots) await download.saveAs(join(shots, name + ".jpg"));
}

async function phone(lang: Lang) {
  const page = await open(lang);
  const zh = lang === "zh";
  await page.goto("/cny?now=2027-02-03T20:55:54");
  await expect(page.locator(".nye-days")).toHaveText(zh ? "2天" : "2Days");
  await expect(page.locator(".nye-hms")).toHaveText("03:04:06");
  await expect(page.locator(".nye-until")).toHaveText(until[lang]);
  await expect(page.locator(".cny .nye-board .ui-tile")).toHaveCount(slugs.length);
  await expect(page.locator(".nye-note")).toHaveText(zh
    ? "从这里开的游戏会打开全家模式（设置里可以关）"
    : "Games opened here turn on Family mode (you can turn it off in Settings)");
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Every shown button is a 48px target. Poll past layout that is still settling, and name any that is short.
  await expect.poll(() => page.locator(".cny button").evaluateAll(buttons => buttons.flatMap(button => {
    const box = button.getBoundingClientRect();
    if (!box.width && !box.height) return [];
    return box.width >= 48 && box.height >= 48 ? [] : [`${button.className} "${button.textContent?.trim()}" ${box.width}×${box.height}`];
  })), { message: "48px touch targets", timeout: 3000 }).toEqual([]);
  await shot(page, "phone-" + lang, true);
  await page.locator(".cny .ui-lang").click();
  await expect(page.locator(".nye-until")).toHaveText(zh ? until.en : until.zh);
  await page.locator(".cny .ui-lang").click();
  await expect(page.locator(".nye-until")).toHaveText(until[lang]);

  // a tap anywhere lights a string; what said so has done its work
  const street = page.locator(".cny-sky");
  const hint = page.locator(".cny-tap");
  await expect(hint).toContainText(zh ? "放一挂鞭炮" : "light the firecrackers");
  await street.tap({ position: { x: 195, y: 260 } });
  await expect(street).toHaveAttribute("data-now", "burns");
  await expect(hint).toHaveCSS("opacity", "0");
  await expect(page.locator('.nye-shore .guest[data-mood="idle"]')).toHaveCount(0);
  // it has burnt: envelopes come down, and one is caught (with the keyboard's button, which takes the lowest)
  await expect(street).toHaveAttribute("data-now", "falls");
  await expect(hint).toHaveText(zh ? "接住红包" : "Catch a red envelope");
  const slip = page.locator(".cny-slip");
  await expect(async () => {
    await hint.focus({ timeout: 500 });
    await page.keyboard.press("Enter");
    await expect(slip).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.locator(".cny-envelope")).toBeFocused();
  const wish = await slip.locator("strong").innerText();
  assert.equal([...wish].length, 4);
  await expect(slip.locator(".cny-wish small")).toHaveCount(zh ? 0 : 1);
  await shot(page, "envelope-" + lang);
  // the wish goes out as a card
  await slip.locator(".ui-button").click();
  await saveCard(page, "card-" + lang);
  await page.locator(".cny-envelope").press("Escape");
  await expect(slip).toHaveCount(0);

  const share = page.locator(".nye-share button");
  await expect(share).toHaveText(zh ? ["做张拜年卡", "复制链接"] : ["Make a card", "Copy link"]);
  // (a phone without a share sheet: the picture comes on a sheet of its own, lib/handOut.ts)
  await share.first().click();
  await saveCard(page, "poster-" + lang);
  await share.last().click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copied"))).toBe("https://changle.ca/cny?from=wx");

  const family = () => page.evaluate(() => JSON.parse(localStorage.getItem("lazysusan.settings.v1") || "{}").family);
  await expect.poll(family).toBe(false);
  for (const [i, slug] of slugs.entries()) {
    await page.locator(".cny .nye-board .ui-tile").nth(i).click();
    await expect(page).toHaveURL("/g/" + slug);
    await expect(page.locator(".game-card-names")).toBeVisible();
    await expect.poll(family).toBe(true);
    await expect(page.locator(".library-head button").filter({ hasText: zh ? "全家模式" : "Family" })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
  }
  // (and one to dance to)
  await expect(page.locator(".cny .ui-tile-wide")).toContainText(zh ? "恭喜发财" : "New Year songs");
  await page.locator(".cny .ui-tile-wide").click();
  await expect(page).toHaveURL("/g/dance-along");
  await page.goBack();
  await page.locator(".nye-tv-card").click();
  await expect(page).toHaveURL("/cny/tv");
  await page.close();
  console.log("ok phone", lang, "390×844, language switch, a string, an envelope, its card, 6 games, Family mode, TV link, copy, card 1080×1440 and QR");
}

async function dates(lang: Lang) {
  const page = await open(lang);
  const zh = lang === "zh";
  const link = page.locator('a[href="/cny"]');
  for (const [date, says] of [
    ["01-19T23:59:59", null],
    ["01-20T00:00:00", zh ? "春节还有 17 天" : "Lunar New Year17 days to go"],
    ["02-05T10:00:00", zh ? "春节就在今晚" : "Lunar New YearTonight"],
    ["02-20T23:59:59", zh ? "春节新春快乐" : "Lunar New YearHappy New Year"],
    ["02-21T00:00:00", null],
  ] as const) {
    await page.goto("/?now=2027-" + date);
    await expect(page.locator(".party")).toBeVisible();
    await expect(link).toHaveCount(says ? 1 : 0);
    if (says) await expect(link).toHaveText(says);
    if (date.startsWith("01-20")) {
      await shot(page, "home-" + lang);
      await link.click();
      await expect(page).toHaveURL("/cny");
    }
  }
  // midnight, the Lantern Festival, and the day after it: the page goes on to the next one
  await page.goto("/cny?now=2027-02-06T00:00:05");
  await expect(page.locator(".nye-year")).toHaveText("新春快乐");
  await expect(page.locator(".nye-clock .nye-until")).toHaveText(happy[lang]);
  await expect(page.locator(".cny-sky")).toHaveAttribute("data-now", "burns");
  assert(await page.locator(".nye-year").evaluate(el => el.getBoundingClientRect().height < parseFloat(getComputedStyle(el).fontSize) * 1.6), "the four words are on one line");
  await shot(page, "midnight-" + lang);
  await page.goto("/cny?now=2027-02-20T12:00:00");
  await expect(page.locator(".nye-year")).toHaveText("元宵快乐");
  await page.goto("/cny?now=2027-02-21T00:00:00");
  await expect(page.locator(".nye-until")).toHaveText(zh ? "距离猴年还有" : "Until the Year of the Monkey");
  await expect(page.locator(".cny .nye-board .ui-tile")).toHaveCount(slugs.length);
  // with less motion nothing burns or falls: an envelope opens where the finger is
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cny?now=2027-02-06T00:00:00");
  await expect(page.locator(".cny-sky[data-calm]")).toBeVisible();
  await expect(page.locator(".cny-tap")).toHaveText(zh ? "点一下，拆个红包" : "Tap to open a red envelope");
  await page.locator(".cny-sky").tap({ position: { x: 60, y: 200 } });
  await expect(page.locator(".cny-slip")).toBeVisible();
  await expect(page.locator(".cny-slip")).toHaveCSS("animation-name", "none");
  await page.close();
  console.log("ok dates", lang, "home boundaries, midnight, the Lantern Festival, the year after, reduced motion");
}

async function tv(lang: Lang) {
  const page = await open(lang, true);
  await page.clock.install({ time: new Date("2026-11-01T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-01T12:01:00Z"));
  await page.goto("/cny/tv?now=2027-02-05T23:59:18", { waitUntil: "networkidle" });
  await page.clock.runFor(500);
  const game = page.locator(".cny-scan strong");
  await expect(page.locator(".tv-fit .nye-qr svg")).toBeVisible();
  await expect(game).toHaveText(lang === "zh" ? "你画我猜" : "Draw & Guess");
  await expect(page.locator(".nye-hms")).toHaveText("00:00:42");
  // (each of them in its own gold: Safari leaves a colon that can be seen through, or a digit on its way in, out of a gold they share)
  for (const one of [".nye-digit", "i"]) await expect(page.locator(".nye-hms " + one).last()).toHaveCSS("background-clip", "text");
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
  // the clock, the QR code and the name each have a place of their own
  const boxes = await Promise.all([".nye-clock .nye-hms", ".cny-scan", ".tv-wordmark"].map((at) => page.locator(at).boundingBox()));
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) assert(a && b && (a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y));
  await shot(page, "tv-countdown-" + lang);
  await checkQr(page, await page.locator(".nye-qr").screenshot(), "tv");
  await page.clock.fastForward(20_000);
  await expect(game).toHaveText(lang === "zh" ? "谁是卧底" : "Undercover");
  // (nobody has touched the mouse for twenty seconds)
  await expect(page.locator(".nye-exit")).toHaveCSS("opacity", "0");
  await page.clock.fastForward(11_500);
  await expect(page.locator(".nye-final")).toHaveText("10");
  await expect(page.locator(".cny-scan")).toHaveCount(0);
  await shot(page, "tv-final-" + lang);
  await page.clock.fastForward(9000);
  await expect(page.locator(".nye-final")).toHaveText("1");
  // (the strings wait for midnight: nothing went off by itself in the last minute and a half)
  await expect(page.locator(".cny-sky")).toHaveAttribute("data-now", "hangs");
  await page.clock.fastForward(1000);
  await expect(page.locator(".nye-year")).toHaveText("新春快乐");
  await page.clock.runFor(1200);
  await expect(page.locator(".cny-sky")).toHaveAttribute("data-now", "burns");
  await expect(page.locator(".cny-scan")).toHaveCount(0);
  await shot(page, "tv-midnight-" + lang);
  await page.clock.fastForward(10_000);
  await expect(page.locator(".nye-qr svg")).toBeVisible();
  await page.mouse.move(400, 400);
  await expect(page.locator(".nye-exit")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: lang === "zh" ? "退出" : "Exit" }).click();
  await expect(page).toHaveURL("/");
  await page.close();
  console.log("ok TV", lang, "1920×1080, QR, 20-second rotation, 10 → 1, midnight, the strings, 退出");
}

try {
  // (side by side: half the time)
  await Promise.all((["zh", "en"] as const).map(async lang => {
    await phone(lang);
    await dates(lang);
    await tv(lang);
  }));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
