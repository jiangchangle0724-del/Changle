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
const slugs = ["draw-and-guess", "undercover", "never-have-i-ever", "post-it", "in-all-seriousness", "name-that-tune", "freeze-dance"];
const until = { zh: "距离羊年春节还有", en: "Until the Year of the Goat" };
const happy = { zh: "新春快乐 · 羊年大吉", en: "Happy Lunar New Year" };

async function open(lang: Lang, tv = false) {
  const page = await browser.newPage({
    baseURL, locale: lang === "zh" ? "zh-CN" : "en-CA",
    timezoneId: lang === "zh" ? "Asia/Shanghai" : "America/Vancouver",
    viewport: tv ? { width: 1920, height: 1080 } : { width: 390, height: 844 },
    isMobile: !tv, hasTouch: !tv, serviceWorkers: "block",
  });
  page.setDefaultNavigationTimeout(180_000);
  page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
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
  // Freeze the paper mid-flight even when capturing a large frame takes a while.
  const paper = page.locator(".cny-confetti");
  await paper.evaluateAll(nodes => {
    for (const animation of nodes[0]?.getAnimations({ subtree: true }) ?? []) {
      animation.pause();
      animation.currentTime = 2000;
    }
  });
  const animations = await paper.count() ? "allow" : "disabled";
  await page.screenshot({ path: join(shots, name + ".png"), fullPage, animations });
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
  if (source === "poster") assert.deepEqual([result.width, result.height], [1080, 1350]);
}

async function phone(lang: Lang) {
  const page = await open(lang);
  const zh = lang === "zh";
  await page.goto("/cny?now=2027-02-03T20:55:54");
  await expect(page.locator(".cny-value")).toHaveText(["02", "03", "04", "06"]);
  await expect(page.locator(".cny-until")).toHaveText(until[lang]);
  await expect(page.locator(".cny-lantern")).toHaveCount(3);
  await expect(page.locator(".cny")).toContainText(zh ? "年夜饭玩这几个" : "Games for the family dinner");
  await expect(page.locator(".cny")).toContainText(zh
    ? "从这里开的游戏会打开全家模式（设置里可以关）"
    : "Games opened here turn on Family mode (you can turn it off in Settings)");
  await expect(page.locator(".cny article")).toHaveCount(slugs.length);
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
  await expect(page.locator(".cny-until")).toHaveText(zh ? until.en : until.zh);
  await page.locator(".cny .ui-lang").click();
  await expect(page.locator(".cny-until")).toHaveText(until[lang]);

  const share = page.locator(".cny-share button");
  await expect(share).toHaveText(zh ? ["春节海报", "复制链接"] : ["New Year poster", "Copy link"]);
  // (a phone without a share sheet: the picture comes on a sheet of its own, lib/handOut.ts)
  await share.first().click();
  await page.locator(".picture-out img").waitFor();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] .ui-sheet-footer button").click()]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".picture-out")).toHaveCount(0);
  await checkQr(page, await readFile(await download.path()), "poster");
  if (shots) await download.saveAs(join(shots, "poster-" + lang + ".png"));
  await share.last().click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copied"))).toBe("https://changle.ca/cny?from=wx");

  const family = () => page.evaluate(() => JSON.parse(localStorage.getItem("lazysusan.settings.v1") || "{}").family);
  await expect.poll(family).toBe(false);
  for (const [i, slug] of slugs.entries()) {
    const button = page.locator(".cny article button").nth(i);
    await expect(button).toContainText(zh ? "玩" : "Play");
    await button.click();
    await expect(page).toHaveURL("/g/" + slug);
    await expect(page.locator(".game-card-names")).toBeVisible();
    await expect.poll(family).toBe(true);
    await expect(page.locator(".library-head button").filter({ hasText: zh ? "全家模式" : "Family" })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
  }
  await page.locator(".cny-tv-link button").click();
  await expect(page).toHaveURL("/cny/tv");
  await page.close();
  console.log("ok phone", lang, "390×844, language switch, 7 games, Family mode, TV link, copy, poster 1080×1350 and QR");
}

async function dates(lang: Lang) {
  const page = await open(lang);
  const link = page.locator('a[href="/cny"]');
  for (const [date, show] of [
    ["01-19T23:59:59", false], ["01-20T00:00:00", true], ["02-20T23:59:59", true], ["02-21T00:00:00", false],
  ] as const) {
    await page.goto("/?now=2027-" + date);
    await expect(page.locator(".party")).toBeVisible();
    await expect(link).toHaveCount(Number(show));
    if (show) await expect(link).toContainText(lang === "zh" ? "春节游戏包" : "Lunar New Year");
    if (date.startsWith("01-20")) {
      await shot(page, "home-" + lang);
      await link.click();
      await expect(page).toHaveURL("/cny");
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cny?now=2027-02-06T00:00:00");
  await expect(page.locator(".cny-greeting")).toHaveText(happy[lang]);
  await expect(page.locator(".cny-lantern").first()).toHaveCSS("animation-name", "none");
  await page.goto("/cny?now=2027-02-20T00:00:00");
  await expect(page.locator(".cny-greeting")).toHaveText(lang === "zh" ? "明年再一起过年" : "See you next new year");
  await expect(page.locator(".cny article")).toHaveCount(slugs.length);
  await page.close();
  console.log("ok dates", lang, "home boundaries, midnight, games after Feb 20, reduced motion");
}

async function tv(lang: Lang) {
  const page = await open(lang, true);
  await page.clock.install({ time: new Date("2026-11-01T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-01T12:01:00Z"));
  await page.goto("/cny/tv?now=2027-02-05T23:59:18", { waitUntil: "networkidle" });
  await page.clock.runFor(500);
  const game = page.locator(".cny-scan strong");
  await expect(page.locator(".tv-fit .cny-qr svg")).toBeVisible();
  await expect(game).toHaveText(lang === "zh" ? "你画我猜" : "Draw & Guess");
  await expect(page.locator(".cny-value")).toHaveText(["00", "00", "00", "42"]);
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
  const table = page.locator(".cny-clock");
  const bounds = await table.boundingBox();
  assert(bounds && bounds.y > 0 && bounds.y + bounds.height < 1080);
  const brand = await page.locator(".tv-wordmark").boundingBox();
  const lantern = await page.locator(".cny-lantern").first().boundingBox();
  assert(brand && lantern && brand.y > lantern.y + lantern.height);
  await shot(page, "tv-countdown-" + lang);
  await checkQr(page, await page.locator(".cny-qr").screenshot(), "tv");
  await page.clock.fastForward(20_000);
  await expect(game).toHaveText(lang === "zh" ? "谁是卧底" : "Undercover");
  await page.clock.fastForward(11_500);
  await expect(page.locator(".cny-final")).toHaveText("10");
  await shot(page, "tv-final-" + lang);
  await page.clock.fastForward(9000);
  await expect(page.locator(".cny-final")).toHaveText("1");
  await page.clock.fastForward(1000);
  await expect(page.locator(".cny-greeting")).toHaveText(happy[lang]);
  assert.deepEqual(await table.boundingBox(), bounds, "the table stays centred when the greeting wraps");
  await expect(page.locator(".cny-confetti")).toBeVisible();
  await shot(page, "tv-midnight-" + lang);
  await page.clock.fastForward(10_000);
  await expect(page.locator(".cny-confetti")).toBeHidden();
  await expect(page.locator(".cny-qr svg")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cny/tv?now=2027-02-06T00:00:01", { waitUntil: "networkidle" });
  await page.clock.runFor(500);
  await expect(page.locator(".cny-greeting")).toHaveText(happy[lang]);
  await expect(page.locator(".cny-confetti")).toBeHidden();
  await page.close();
  console.log("ok TV", lang, "1920×1080, QR, 20-second rotation, 10 → 1, midnight, confetti and reduced motion");
}

try {
  for (const lang of ["zh", "en"] as const) {
    await phone(lang);
    await dates(lang);
    await tv(lang);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
