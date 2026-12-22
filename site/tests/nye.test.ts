/**
 * With `npm run dev` running, use `npx tsx tests/nye.test.ts`.
 * NYE_URL overrides the dev server. NYE_SHOTS saves review images outside the tracked tree.
 */
import { strict as assert } from "node:assert";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, expect as check, type Page } from "@playwright/test";

const expect = check.configure({ timeout: 15_000 });
const baseURL = process.env.NYE_URL || "http://127.0.0.1:5173";
const shots = process.env.NYE_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch();
const errors: string[] = [];

async function open(locale: string, tv = false, userAgent?: string) {
  const page = await browser.newPage({
    baseURL, locale, userAgent, timezoneId: locale === "zh-CN" ? "Asia/Shanghai" : "America/Vancouver",
    viewport: tv ? { width: 1920, height: 1080 } : { width: 390, height: 844 },
    isMobile: !tv, hasTouch: !tv, serviceWorkers: "block",
  });
  page.setDefaultNavigationTimeout(180_000); // A cold Vite dev server pre-bundles the site's dependencies.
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
  return page;
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!shots) return;
  await page.evaluate(() => document.fonts.ready);
  // Stop the confetti mid-flight so even a slow screenshot captures the burst.
  await page.locator(".nye-confetti").evaluateAll(nodes => {
    for (const animation of nodes[0]?.getAnimations({ subtree: true }) ?? []) {
      animation.pause();
      animation.currentTime = 2000;
    }
  });
  const animations = await page.locator(".nye-confetti").count() ? "allow" : "disabled";
  await page.screenshot({ path: join(shots, name + ".png"), fullPage, animations });
}

// Decode actual rendered pixels, including the TV's quiet zone, using the site's own scanner.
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
  assert.equal(result.url, "https://changle.ca/nye?from=" + source);
  if (source === "poster") assert.deepEqual([result.width, result.height], [1080, 1350]);
}

async function phone(lang: "zh" | "en") {
  const page = await open(lang === "zh" ? "zh-CN" : "en-CA");
  await page.clock.setFixedTime(new Date("2026-11-01T12:00:00Z"));
  await page.goto("/nye?now=2026-12-29T20:55:54");
  await expect(page.locator(".nye-value")).toHaveText(["02", "03", "04", "06"]);
  await expect(page.locator(".nye-until")).toHaveText(lang === "zh" ? "距离 2027 还有" : "Until 2027");
  await expect(page.locator(".nye-five article")).toHaveCount(5);
  await expect(page.locator(".nye-kids article")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Every shown button is a 48px target. Poll past layout that is still settling, and name any that is short.
  await expect.poll(() => page.locator(".nye button").evaluateAll(buttons => buttons.flatMap(button => {
    const box = button.getBoundingClientRect();
    if (!box.width && !box.height) return [];
    return box.width >= 48 && box.height >= 48 ? [] : [`${button.className} "${button.textContent?.trim()}" ${box.width}×${box.height}`];
  })), { message: "48px touch targets", timeout: 3000 }).toEqual([]);
  await shot(page, "phone-" + lang, true);

  const share = page.locator(".nye-share button");
  // (a phone without a share sheet: the picture comes on a sheet of its own, lib/handOut.ts)
  await share.first().click();
  await page.locator(".picture-out img").waitFor();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] .ui-sheet-footer button").click()]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".picture-out")).toHaveCount(0);
  await checkQr(page, await readFile(await download.path()), "poster");
  if (shots) await download.saveAs(join(shots, "poster-" + lang + ".png"));
  await share.last().click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copied"))).toBe("https://changle.ca/nye?from=wx");

  const slugs = ["truth-or-dare", "undercover", "kings-game", "draw-and-guess", "never-have-i-ever", "draw-and-guess", "post-it", "in-all-seriousness"];
  for (const [i, slug] of slugs.entries()) {
    const button = page.locator(".nye-five article button, .nye-kids article button").nth(i);
    await expect(button).toContainText(lang === "zh" ? "玩" : "Play");
    await button.click();
    await expect(page).toHaveURL("/g/" + slug);
    await expect(page.locator(".game-card-names")).toBeVisible();
    // Post-it starts in solo mode, so the card offers that directly without filling empty seats.
    const start = slug === "post-it" ? (lang === "zh" ? "一部手机玩" : "Play on this phone") : (lang === "zh" ? "马上开始" : "Start now");
    await expect(page.locator(".game-card-modes .mode-primary strong")).toHaveText(start);
    if (i === 0) await shot(page, "game-card-" + lang);
    await page.goBack();
  }
  await page.locator(".nye-tv-link button").click();
  await expect(page).toHaveURL("/nye/tv");
  await page.close();
  console.log("ok phone", lang, "8 games, TV link, copy, poster 1080×1350 and QR");
}

async function dates() {
  const page = await open("zh-CN");
  await page.clock.setFixedTime(new Date("2026-11-01T12:00:00Z"));
  for (const [date, show] of [["2026-12-19", false], ["2026-12-20", true], ["2027-01-01", true], ["2027-01-02", false]] as const) {
    await page.goto("/?now=" + date + "T00:00:00");
    await expect(page.locator(".party")).toBeVisible();
    await expect(page.locator('a[href="/nye"]')).toHaveCount(Number(show));
    if (date.startsWith("2026")) await shot(page, show ? "banner-on" : "banner-off");
  }
  await page.goto("/nye?now=2026-12-31T23:59:50");
  await expect(page.locator(".nye-value")).toHaveText(["00", "00", "00", "10"]);
  await shot(page, "phone-final");
  await page.goto("/nye?now=2027-01-01T00:00:05");
  await expect(page.locator(".nye-happy")).toHaveText("新年快乐，2027");
  await expect(page.locator(".nye-confetti")).toBeVisible();
  await shot(page, "phone-midnight");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/nye?now=2027-01-01T23:59:59");
  await expect(page.locator(".nye-happy")).toHaveText("新年快乐，2027");
  await expect(page.locator(".nye-confetti")).toBeHidden();
  await shot(page, "phone-reduced");
  await page.goto("/nye?now=2027-01-02T00:00:00");
  await expect(page.locator(".nye-until")).toContainText("2028");
  await expect(page.locator(".nye-digit").first()).toHaveCSS("animation-name", "none");
  await page.close();
  console.log("ok local banner boundaries, phone final ten, January 1, next year, reduced motion");
}

async function wechat() {
  const page = await open("en-CA", false, "Mozilla/5.0 MicroMessenger/8.0");
  await page.goto("/nye?now=2026-12-31T23:00:00");
  await expect(page.locator(".nye-until")).toHaveText("距离 2027 还有");
  await page.evaluate(() => localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: "en", customPenalty: "Clap twice" })));
  await page.goto("/nye?now=2026-12-31T23:00:00");
  await expect(page.locator(".nye-until")).toHaveText("Until 2027");
  await expect(page.locator(".nye-five article").last()).toContainText("takes the penalty");
  await page.close();
  console.log("ok WeChat defaults, saved preference, custom penalty text");
}

async function tv() {
  const page = await open("en-CA", true);
  await page.clock.install({ time: new Date("2026-11-01T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-01T12:01:00Z"));
  await page.goto("/nye/tv?now=2026-12-31T23:59:30", { waitUntil: "networkidle" });
  await page.clock.runFor(500); // Let React commit the lazy screen before jumping across seconds.
  const game = page.locator(".nye-scan strong");
  await expect(page.locator(".tv-fit .nye-qr svg")).toBeVisible();
  await expect(game).toHaveText("Truth or Dare");
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
  await shot(page, "tv-countdown");
  await checkQr(page, await page.locator(".nye-qr").screenshot(), "tv");
  await page.clock.fastForward(19_500);
  await expect(page.locator(".nye-final")).toHaveText("10");
  await shot(page, "tv-final");
  await page.clock.fastForward(9000);
  await expect(page.locator(".nye-final")).toHaveText("1");
  await page.clock.fastForward(6000);
  await expect(page.locator(".nye-year")).toHaveText("2027");
  await expect(page.locator(".nye-confetti")).toBeVisible();
  await shot(page, "tv-midnight");
  await page.clock.fastForward(6000);
  await expect(page.locator(".nye-happy")).toHaveText("Happy New Year");
  const greeting = await page.locator(".nye-happy").boundingBox();
  assert(greeting && greeting.width < 1920 * 0.95, "leave room at the TV's edges");
  await expect(page.locator(".nye-qr svg")).toBeVisible();
  await shot(page, "tv-greeting");
  await page.clock.fastForward(20_000);
  await expect(game).toHaveText("Undercover");
  await shot(page, "tv-rotation");
  await page.close();
  console.log("ok TV 1920×1080, QR, final 10 → 1, rollover, greeting, 20-second rotation");
}

try {
  await phone("zh");
  await phone("en");
  await dates();
  await wechat();
  await tv();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
