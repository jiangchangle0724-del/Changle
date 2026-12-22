/**
 * Opens every page of the built site, plays the first steps of every game, and says what the pages'
 * policy (scripts/csp.ts) turned away. Nothing should be.
 *
 *   npm run build && npx wrangler pages dev dist --port 5180 --ip 127.0.0.1     # serves dist/_headers too
 *   node scripts/csp_check.mjs [http://127.0.0.1:5180]
 *
 * (For the tables: VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run build, and the rooms server on 8787.)
 */
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:5180";
const LIVE = BASE.startsWith("https://changle.ca");
const paths = [...readFileSync(new URL("../dist/sitemap.xml", import.meta.url), "utf8").matchAll(/<loc>https:\/\/changle\.ca([^<]*)<\/loc>/g)].map((m) => m[1]);
const own = paths.filter((p) => !/^\/(eat|trip|go|tuan)/.test(p));
const more = ["/login", "/me", "/settings", "/member", "/wish", "/friends", "/admin", "/tv", "/nye/tv", "/cny/tv", "/t/ABCD", "/me/face", "/scenes", "/privacy"];

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const turned = new Map();
const failed = [];
async function person(kind) {
  const ctx = await browser.newContext({ ...kind, locale: "zh-CN", timezoneId: "America/Vancouver", serviceWorkers: "block", permissions: ["camera", "microphone"] });
  await ctx.route(/cdn-cgi\/rum|beacon\.min\.js/, (r) => r.abort());
  await ctx.route("**/api/ev", (r) => r.fulfill({ status: 204, body: "" }));
  await ctx.exposeBinding("__turnedAway", ({ page }, v) => {
    // (on the live site: the script Cloudflare writes into each page itself, csp.ts)
    if (LIVE && v.d === "script-src-elem" && v.u.startsWith("inline") && !/\.js:/.test(v.u)) return;
    const key = `${v.d}  ${v.u}`;
    if (!turned.has(key)) turned.set(key, new URL(page.url()).pathname);
  });
  await ctx.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => window.__turnedAway({ d: e.effectiveDirective, u: `${e.blockedURI} ${(e.sourceFile ?? "").split("/").at(-1)}:${e.lineNumber} ${e.sample ?? ""}`.slice(0, 200) }));
    if (!localStorage.getItem("lazysusan.settings.v1")) localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: "zh", players: ["小明", "Amy", "阿杰", "Lily", "大卫"].map((name, i) => ({ id: `p${i}`, name })), sound: true, music: true, customPenalty: "" }));
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => failed.push(`${new URL(page.url()).pathname}  ${e.message.slice(0, 160)}`));
  return page;
}
const phone = await person({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
for (const path of [...own, ...more]) {
  await phone.goto(BASE + path, { waitUntil: "load" }).catch(() => {});
  await phone.waitForTimeout(900);
  // (the picture that moves, a sheet or two)
  for (const name of [/开始|放音乐|开演|转瓶子|掷骰子|转一个|发词|抽|下一/, /继续|好了|知道了/]) {
    await phone.getByRole("button", { name }).last().click({ timeout: 500 }).catch(() => {});
    await phone.waitForTimeout(300);
  }
}
for (const path of own.filter((p) => p.startsWith("/g/"))) {
  await phone.goto(`${BASE}${path}/play`, { waitUntil: "load" }).catch(() => {});
  await phone.waitForSelector(".game-screen:not(.game-loading) .ui-game-header", { timeout: 15_000 }).catch(() => {});
  for (let i = 0; i < 6; i++) {
    const button = phone.locator(".game-foot .btn-primary, .game-actions .btn-primary, .game-body .btn-primary, .ui-button[data-tone=primary]").last();
    await button.click({ timeout: 700 }).catch(() => {});
    await phone.waitForTimeout(700);
  }
}
const tv = await person({ viewport: { width: 1920, height: 1080 } });
for (const path of ["/", "/tv", "/nye/tv", "/cny/tv", "/g/dj-booth", "/tools"]) {
  await tv.goto(BASE + path, { waitUntil: "load" }).catch(() => {});
  await tv.waitForTimeout(1500);
}
await browser.close();
console.log(`${own.length + more.length} pages, ${own.filter((p) => p.startsWith("/g/")).length} games played`);
for (const [what, where] of turned) console.log(`TURNED AWAY  ${where}  ${what}`);
for (const e of [...new Set(failed)]) console.log(`ERROR  ${e}`);
process.exit(turned.size ? 1 : 0);
