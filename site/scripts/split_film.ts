/**
 * 两清's teaching film: 放给我看 (跟着手指学一遍, src/split/Lesson.tsx) filmed on the real page, upright, 1080 by 1920, about 37 seconds,
 * no sound; then where to find it. For a group chat or 小红书 (Steve, 2027-01-02: 做一个 tutorial 的视频). When the pages have
 * changed, film it again:
 *
 *   npx tsx scripts/split_film.ts --base https://changle.ca --out /tmp/film [--lang en]
 *
 * It needs ffmpeg, and leaves lesson.mp4 in the folder. CHROME=/path/to/chrome uses that browser, else Playwright's own.
 *
 * A browser can't be filmed at this size as fast as it moves, so time goes four times slower in the page while it is
 * (its clock, its timers and its animations alike), and the pictures are put together at the speed they belong to. Nothing leaves
 * the machine: whatever the page asks a server is answered here, and the people and the sums are the example's.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { W } from "../src/split/words";

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const base = flag("--base") ?? "http://127.0.0.1:4173";
const out = flag("--out");
if (!out) throw new Error("where to put it: --out <folder>");
const lang = flag("--lang") === "en" ? "en" : "zh";
const SLOWER = 4;
const [width, height] = [405, 720];

rmSync(join(out, "pictures"), { recursive: true, force: true });
mkdirSync(join(out, "pictures"), { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1080 / width, locale: lang === "en" ? "en-CA" : "zh-CN", timezoneId: "Etc/GMT+7", serviceWorkers: "block", reducedMotion: "no-preference", userAgent: "changle-split-check/1.0" });
await ctx.route("**/{cdn-cgi/rum,beacon.min.js}*", (r) => r.abort());
await ctx.route(
  (u) => u.pathname.startsWith("/api/") || u.pathname.startsWith("/split/api/"),
  (r) => {
    const at = new URL(r.request().url()).pathname;
    if (/\/(ev|oops)$/.test(at)) return r.abort();
    const body = at === "/api/me" ? { user: null } : at === "/api/status" ? { paused: false } : at === "/api/copy" ? { zh: {}, en: {} } : at.endsWith("/phone/ledgers") ? { ledgers: [] } : { ok: true };
    return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": new URL(base).origin, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
  },
);
await ctx.addInitScript((lang) => localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang })), lang);
// (written out as text: what tsx does to a named function the page doesn't have)
await ctx.addInitScript(`(() => {
  const now = performance.now.bind(performance), frame = requestAnimationFrame.bind(window), later = setTimeout.bind(window), every = setInterval.bind(window), day = Date.now(), first = now();
  let slower = 1, since = first, was = first;
  const here = () => was + (now() - since) / slower;
  performance.now = here;
  Date.now = () => Math.round(day + here() - first);
  window.requestAnimationFrame = (f) => frame(() => f(here()));
  window.setTimeout = (f, ms, ...a) => later(f, (ms || 0) * slower, ...a);
  window.setInterval = (f, ms, ...a) => every(f, (ms || 0) * slower, ...a);
  window.slower = (n) => { was = here(); since = now(); slower = n; };
})()`);
const page = await ctx.newPage();
page.setDefaultTimeout(120_000);
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pictures = () => page.evaluate(async () => void (await Promise.all([...document.images].map((i) => ((i.loading = "eager"), i.decode().catch(() => undefined))))));
// everything it will want is fetched before it is filmed
for (const at of ["/split", "/split/sample", "/split"]) {
  await page.goto(base + at);
  await page.locator(at === "/split" ? ".split-lesson-card" : ".split-hero").waitFor();
  await pictures();
  await nap(1500);
}
// the lesson's own hand, on the first page: it isn't there until the lesson begins
await page.evaluate(`(() => {
  const at = document.createElement("div");
  at.id = "film-hand";
  at.className = "split split-coach";
  at.style.cssText = "position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity 250ms";
  at.innerHTML = '<span class="split-coach-hand" style="transition:transform 700ms cubic-bezier(.3,.8,.3,1);transform:translate(330px,640px)"><i></i><svg viewBox="0 0 24 24"><path d="M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 .2 2 2 0 0 1 4 .8v1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82z"/><path d="M10 9v2.5M14 9.5v2M18 10.5v1.5"/></svg></span>';
  document.body.append(at);
})()`);
const cdp = await ctx.newCDPSession(page);
await cdp.send("Animation.enable");
await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / SLOWER });
await page.evaluate(`window.slower(${SLOWER})`);

const taken: { at: number; file: string }[] = [];
let filming = true;
const film = (async () => {
  while (filming) {
    // (a picture is cut out of the page, not of the screen: from where it is scrolled to)
    const [at, y] = (await page.evaluate("[performance.now(), document.scrollingElement.scrollTop]")) as number[];
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 94, optimizeForSpeed: true, clip: { x: 0, y, width, height, scale: 1080 / width } });
    const file = `pictures/${String(taken.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(out, file), Buffer.from(data, "base64"));
    taken.push({ at, file });
  }
})();
const clock = async () => Number(await page.evaluate("performance.now()"));
const after = async (ms: number) => {
  for (const end = (await clock()) + ms; (await clock()) < end; ) await nap(60);
};

await after(1100);
// down to 先练练手, as a finger would; then the hand taps the lesson
await page.evaluate(`(() => {
  const box = document.scrollingElement, by = document.querySelector(".split-lesson-card").getBoundingClientRect().top - 330, from = box.scrollTop, since = performance.now();
  requestAnimationFrame(function go(t) { const x = Math.min(1, Math.max(0, (t - since) / 800)); box.scrollTop = from + by * (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2); if (x < 1) requestAnimationFrame(go); });
})()`);
await after(1000);
await page.evaluate(`(() => {
  const r = document.querySelector(".split-lesson-card").getBoundingClientRect(), hand = document.getElementById("film-hand");
  hand.style.opacity = "1";
  hand.firstElementChild.style.transform = "translate(" + (r.left + r.width * 0.62) + "px, " + (r.top + r.height * 0.55) + "px)";
})()`);
await after(1500);
await page.evaluate(`document.getElementById("film-hand").style.opacity = "0", document.querySelector(".split-lesson-card").click()`);
const card = page.locator(".split-coach-card");
await card.waitFor();
await page.evaluate(`document.getElementById("film-hand").remove()`);
await after(900);
await card.getByRole("button", { name: W.lessonShow[lang], exact: true }).dispatchEvent("click");
await page.locator(".split-coach.is-done").waitFor({ timeout: 600_000 });
await after(2600);
// what it is, and where
const line = W.firstTitle[lang];
await page.evaluate(`(() => {
  const end = document.createElement("div");
  end.className = "split ui-category-tool";
  end.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-content:center;justify-items:center;gap:18px;background:radial-gradient(circle at 50% 30%, color-mix(in oklab, var(--type-tool) 20%, var(--color-bg)), var(--color-bg) 62%);opacity:0;transition:opacity 450ms;text-align:center";
  end.innerHTML = '<div style="font:900 ${lang === "zh" ? 64 : 50}px/1.1 var(--font-display)">${W.name[lang]}</div><div style="font:600 19px/1.6 var(--font-text);opacity:.86;padding:0 24px">${line}</div><div style="margin-top:20px;padding:12px 26px;border-radius:999px;background:var(--type-tool);color:var(--color-on-accent);font:800 21px/1.3 var(--font-display)">changle.ca/split</div>';
  document.body.append(end);
  void end.offsetWidth;
  end.style.opacity = "1";
})()`);
await after(2600);
filming = false;
await film;
await browser.close();

const lasts = (i: number) => (((taken[i + 1]?.at ?? taken[i].at + 33) - taken[i].at) / 1000).toFixed(4);
writeFileSync(join(out, "list.txt"), `ffconcat version 1.0\n${taken.map((x, i) => `file ${x.file}\nduration ${lasts(i)}`).join("\n")}\nfile ${taken.at(-1)!.file}\n`);
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", "list.txt", "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-movflags", "+faststart", "lesson.mp4"], { cwd: out, stdio: "inherit" });
console.log(`${join(out, "lesson.mp4")}: ${((taken.at(-1)!.at - taken[0].at) / 1000).toFixed(1)} s, of ${taken.length} pictures`);
