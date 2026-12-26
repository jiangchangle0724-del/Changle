// Filming 温村好物 Van Finds for the demo videos (videos.mjs): a phone-shaped page whose clock is
// stepped a frame at a time (timers by Playwright's clock, CSS and Web Animations by hand), each
// frame a JPEG piped into ffmpeg, which lays it into a 1080x1920 picture under its scene's caption.
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";

export const W = 1080, H = 1920, FPS = 30, DT = 1000 / FPS;
export const VW = 390, VH = 665, DSF = 2.4; // the phone's page: 936 x 1596 pictures
export const SX = 72, SY = 270, SW = 936, SH = 1596; // where the page sits in the frame
export const PORT = 8794;
export const BASE = `http://127.0.0.1:${PORT}`;
/** What the phones open: the demo server under the site's own name (the browser maps it), so links and posters read changle.ca. */
export const SITE = "http://changle.ca";
export const DIR = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
export const OUT = `${DIR}/out`;
const FONTS = new URL("../src/client/fonts", import.meta.url).pathname;
/** Playwright's own Chromium (whole: its small headless one won't take the site for a safe one, below), or this computer's Chrome with PW_CHROME=1 (as the phone-in-a-browser tests do). */
const CHANNEL = { channel: process.env.PW_CHROME ? "chrome" : "chromium" };
export const ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), "-video_track_timescale", "15360"];
const CAP_H = SY - 14;

export const SESSION = { owner: "demo-session-owner-0000000", amei: "demo-session-amei-00000000", ameiEn: "demo-session-amei-en-00000" }; // (rooms/worker.ts)

/** The videos' language: `npm run demo -- en` films the app in English, with English captions. */
export const LANG = process.argv.includes("en") ? "en" : "zh";

/** `npm run demo -- dry`: every step taken and nothing drawn or encoded, to see in a minute or two whether the pages still go that way. */
export const DRY = process.argv.includes("dry");

/** The app's own words (src/client/i18n.ts and the other i18n files), in the videos' language: what the phones show and the film taps. */
const WORDS = new Map();
const CLIENT = new URL("../src/client/", import.meta.url);
for (const file of fs.readdirSync(CLIENT).filter((name) => /^i18n.*\.ts$/.test(name))) {
  const text = fs.readFileSync(new URL(file, CLIENT), "utf8");
  for (const [, key, zh, en] of text.matchAll(/^\s+(\w+): \{ zh: "((?:[^"\\]|\\.)*)", en: "((?:[^"\\]|\\.)*)" \}/gm)) WORDS.set(key, { zh: JSON.parse(`"${zh}"`), en: JSON.parse(`"${en}"`) });
}
export function say(key, vars = {}) {
  const words = WORDS.get(key);
  if (!words) throw new Error(`no words for ${key}`);
  return words[LANG].replace(/\{(\w+)\}/g, (all, name) => (name in vars ? String(vars[name]) : all)).replace(/\(s\)/g, vars.n === 1 ? "" : "s"); // (as t() does)
}

// ---------- the API, as a phone or the owner would call it ----------
export async function api(method, path, body, session) {
  const res = await fetch(`${BASE}/tuan/api${path}`, {
    method,
    headers: { ...(session ? { authorization: `Bearer ${session}` } : {}), ...(body && !(body instanceof FormData) ? { "content-type": "application/json" } : {}), origin: BASE },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return data;
}

// ---------- the layers drawn once: background, captions, cards, the screen's rounded mask ----------
const css = `
@font-face { font-family: "Unbounded"; src: url("file://${FONTS}/unbounded.woff2"); font-weight: 200 900; }
@font-face { font-family: "Figtree"; src: url("file://${FONTS}/figtree.woff2"); font-weight: 300 900; }
* { margin: 0; box-sizing: border-box; }
html, body { width: ${W}px; background: transparent; }
body { font-family: "Figtree", "Noto Sans CJK SC", sans-serif; color: #0e0c22; -webkit-font-smoothing: antialiased; }
.zh { font-family: "Noto Sans CJK SC", sans-serif; }
.bg { position: absolute; inset: 0; width: ${W}px; height: ${H}px; overflow: hidden;
  background: radial-gradient(circle at 85% 8%, #ffe2a3 0, transparent 38%), radial-gradient(circle at 0% 100%, #ff9a52 0, transparent 45%), linear-gradient(165deg, #ffd27a 0%, #ffb82e 48%, #ffa23a 100%); }
.dot { position: absolute; border-radius: 50%; background: rgba(255, 255, 255, 0.22); }
.phone { position: absolute; left: ${SX - 14}px; top: ${SY - 14}px; width: ${SW + 28}px; height: ${SH + 28}px; border-radius: 62px; background: #0e0c22;
  box-shadow: 0 40px 90px rgba(14, 12, 34, 0.30), 0 10px 24px rgba(14, 12, 34, 0.18); }
.screen { position: absolute; left: ${SX}px; top: ${SY}px; width: ${SW}px; height: ${SH}px; border-radius: 48px; background: #fff; }
.cap { position: absolute; left: 0; top: 0; width: ${W}px; height: ${CAP_H}px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
.cap-row { display: flex; align-items: center; gap: 22px; }
.num { width: 76px; height: 76px; border-radius: 50%; background: #0e0c22; color: #ffcf6b; display: grid; place-items: center; font-family: "Unbounded"; font-weight: 700; font-size: 40px; flex-shrink: 0; }
.title { font-size: 64px; font-weight: 900; letter-spacing: 1px; line-height: 1.15; }
.title-en { font-size: 56px; font-weight: 800; letter-spacing: 0; max-width: 900px; text-wrap: balance; }
.sub { font-size: 30px; font-weight: 600; color: rgba(14, 12, 34, 0.66); letter-spacing: 0.2px; }
.card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 90px; }
.brand { font-family: "Unbounded"; font-weight: 700; font-size: 34px; letter-spacing: 1px; display: flex; align-items: center; gap: 16px; }
.mark { width: 64px; height: 64px; border-radius: 18px; }
.big { font-size: 150px; font-weight: 900; line-height: 1.08; margin-top: 64px; letter-spacing: 4px; }
.big-en { font-size: 104px; font-weight: 800; line-height: 1.04; margin-top: 64px; letter-spacing: -1px; text-wrap: balance; }
.lead { font-size: 50px; font-weight: 700; margin-top: 40px; line-height: 1.4; text-wrap: balance; }
.en { font-size: 34px; font-weight: 600; color: rgba(14, 12, 34, 0.62); margin-top: 18px; }
.pill { margin-top: 80px; padding: 22px 46px; border-radius: 999px; background: #0e0c22; color: #fff; font-family: "Unbounded"; font-weight: 600; font-size: 42px; letter-spacing: 1px; }
.foot { position: absolute; left: 0; right: 0; bottom: 110px; text-align: center; font-size: 30px; font-weight: 600; color: rgba(14, 12, 34, 0.6); }
`;
const dots = `<span class="dot" style="left:-120px;top:520px;width:340px;height:340px"></span><span class="dot" style="right:-90px;top:1180px;width:260px;height:260px;opacity:.7"></span><span class="dot" style="left:760px;top:-60px;width:200px;height:200px;opacity:.6"></span>`;

let painter = null;
async function paint(html, file, { width = W, height = H, transparent = false } = {}) {
  if (DRY) return file;
  painter ??= await (await chromium.launch(CHANNEL)).newPage();
  await painter.setViewportSize({ width, height });
  const page = `${OUT}/paint.html`;
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${html}</body>`);
  await painter.goto(`file://${page}`);
  await painter.evaluate(() => document.fonts.ready);
  await painter.screenshot({ path: file, omitBackground: transparent });
  return file;
}
export async function closePainter() {
  if (painter) await painter.context().browser().close();
  painter = null;
}

export const bgLayer = () => paint(`<div class="bg">${dots}<div class="phone"></div><div class="screen"></div></div>`, `${OUT}/bg.png`);
export const maskLayer = () => paint(`<div style="position:absolute;inset:0;background:#000"></div><div style="position:absolute;left:0;top:0;width:${SW}px;height:${SH}px;border-radius:48px;background:#fff"></div>`, `${OUT}/mask.png`, { width: SW, height: SH });
/** A scene's caption: in Chinese, its words large and the English under them; in English, the English alone. */
export const captionLayer = (name, { n, zh, en }) =>
  paint(
    LANG === "zh"
      ? `<div class="cap"><div class="cap-row">${n ? `<span class="num">${n}</span>` : ""}<span class="title zh">${zh}</span></div><div class="sub">${en}</div></div>`
      : `<div class="cap"><div class="cap-row">${n ? `<span class="num">${n}</span>` : ""}<span class="title title-en">${en}</span></div></div>`,
    `${OUT}/cap-${name}.png`,
    { height: CAP_H, transparent: true },
  );
export const cardLayer = (name, inner) => paint(`<div class="bg">${dots}<div class="card">${inner}</div></div>`, `${OUT}/card-${name}.png`);
export const brandHtml = `<div class="brand"><img class="mark" src="file://${new URL("../src/client/icons/icon-192.png", import.meta.url).pathname}" alt="" /><span><span class="zh" style="font-weight:900">温村好物</span> Van Finds</span></div>`;

// ---------- encoding ----------
function run(args) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
}
/** A card held still, `secs` long; optional fade out at its end (into black? no: kept for the next file to cross). */
export function cardScene(png, secs, file) {
  if (DRY) return file;
  const tmp = file.replace(/\.mp4$/, ".part.mp4");
  run(["-framerate", String(FPS), "-i", png, "-vf", `format=yuv420p,loop=-1:1,trim=duration=${secs}`, ...ENC, tmp]);
  fs.renameSync(tmp, file);
  return file;
}
/** The end card fading in over the last picture of what came before. */
export function endScene(lastPng, png, secs, file) {
  const tmp = file.replace(/\.mp4$/, ".part.mp4");
  run(["-framerate", String(FPS), "-i", lastPng, "-framerate", String(FPS), "-i", png, "-filter_complex",
    `[0:v]format=rgba,loop=-1:1,trim=duration=${secs}[a];[1:v]format=rgba,loop=-1:1,trim=duration=${secs},fade=in:st=0:d=0.45:alpha=1[b];[a][b]overlay=shortest=1,format=yuv420p`, ...ENC, tmp]);
  fs.renameSync(tmp, file);
  return file;
}
export function lastFrame(mp4, png) {
  run(["-sseof", "-0.1", "-i", mp4, "-update", "1", "-frames:v", "1", png]);
  return png;
}
export function concat(files, file) {
  if (DRY) return file;
  const list = `${OUT}/list.txt`;
  fs.writeFileSync(list, files.map((one) => `file '${one}'`).join("\n"));
  const tmp = file.replace(/\.mp4$/, ".part.mp4");
  run(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", tmp]);
  fs.renameSync(tmp, file);
  return file;
}
export function withSound(video, wav, file) {
  const tmp = file.replace(/\.mp4$/, ".part.mp4");
  run(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", tmp]);
  fs.renameSync(tmp, file);
  return file;
}

/** A scene being encoded: the page's frames into ffmpeg, over the background, under its caption (sliding in over the last one's). */
class Scene {
  constructor(file, { cap, prevCap, fromCard }) {
    this.file = file;
    this.tmp = file.replace(/\.mp4$/, ".part.mp4");
    this.frames = 0;
    const still = (png) => ["-framerate", String(FPS), "-i", png];
    const inputs = ["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "pipe:0", ...still(`${OUT}/bg.png`), ...still(`${OUT}/mask.png`), ...still(cap)];
    let graph = `[2:v]format=gray,loop=-1:1[m];[0:v]format=rgba[p];[p][m]alphamerge=shortest=1[app];[1:v]format=rgba,loop=-1:1[bg];[bg][app]overlay=${SX}:${SY}:shortest=1[s0];`;
    graph += `[3:v]format=rgba,loop=-1:1,fade=in:st=0:d=0.35:alpha=1[c];[s0][c]overlay=0:'22*max(0,1-t/0.35)':eval=frame:shortest=1[s1];`;
    let last = "s1";
    let k = 4;
    if (prevCap) {
      inputs.push(...still(prevCap));
      graph += `[${k}:v]format=rgba,loop=-1:1,trim=duration=0.3,fade=out:st=0:d=0.3:alpha=1[pc];[${last}][pc]overlay=0:'-18*min(1,t/0.3)':eval=frame:eof_action=pass[s2];`;
      last = "s2";
      k++;
    }
    if (fromCard) {
      inputs.push(...still(fromCard));
      graph += `[${k}:v]format=rgba,loop=-1:1,trim=duration=0.45,fade=out:st=0:d=0.45:alpha=1[tc];[${last}][tc]overlay=eof_action=pass[s3];`;
      last = "s3";
      k++;
    }
    graph += `[${last}]format=yuv420p[out]`;
    this.ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[out]", ...ENC, this.tmp], { stdio: ["pipe", "inherit", "inherit"] });
    this.done = new Promise((resolve, reject) => this.ff.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code} for ${file}`)))));
  }
  write(jpeg) {
    this.frames++;
    return new Promise((resolve) => (this.ff.stdin.write(jpeg) ? resolve() : this.ff.stdin.once("drain", resolve)));
  }
  async end() {
    this.ff.stdin.end();
    await this.done;
    fs.renameSync(this.tmp, this.file);
    return this.file;
  }
}

// ---------- the page on film ----------
const helper = () => {
  const seen = new WeakMap();
  const sounds = [];
  let now = 0;
  window.__demo = {
    sounds,
    step(dt, frame) {
      now = frame;
      for (const motion of document.getAnimations()) {
        if (motion.timeline !== document.timeline) continue;
        let t = seen.get(motion);
        if (t === undefined) {
          t = 0;
          try { motion.pause(); } catch {}
        } else t += dt;
        seen.set(motion, t);
        let end = Infinity;
        try { end = motion.effect ? motion.effect.getComputedTiming().endTime : Infinity; } catch {}
        if (Number.isFinite(end) && t >= end) {
          if (motion.playState !== "finished") try { motion.finish(); } catch {}
        } else try { motion.currentTime = t; } catch {}
      }
    },
    tap(x, y) {
      const dot = document.createElement("div");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = `position:fixed;left:${x - 24}px;top:${y - 24}px;width:48px;height:48px;border-radius:50%;background:rgba(14,12,34,.20);border:3px solid rgba(255,255,255,.95);box-shadow:0 2px 12px rgba(14,12,34,.30);pointer-events:none;z-index:2147483647`;
      document.documentElement.appendChild(dot);
      const motion = dot.animate([{ transform: "scale(.55)", opacity: 1 }, { transform: "scale(1)", opacity: 0.95, offset: 0.3 }, { transform: "scale(1.3)", opacity: 0 }], { duration: 560, easing: "ease-out", fill: "forwards" });
      motion.finished.then(() => dot.remove());
    },
  };
  // the sounds the page means to make, by the film's frame
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (when = 0) {
    try { sounds.push({ frame: now, hz: this.frequency.value, after: Math.max(0, when - this.context.currentTime) }); } catch {}
    return start.call(this, when);
  };
};

export class Film {
  constructor(name) {
    this.name = name;
    this.files = [];
    this.scene = null;
    this.frame = 0; // the film's frame, across scenes
    this.page = null;
    this.sounds = [];
    this.stills = 0;
    this.cap = null;
  }
  async launch() {
    // (a Chinese phone: dates and times in fields read the Chinese way; the site as safe as over HTTPS, or keys and the clipboard aren't there)
    const locale = LANG === "zh" ? ["zh_CN", "zh-CN"] : ["en_CA", "en-CA"];
    this.browser = await chromium.launch({ ...CHANNEL, env: { ...process.env, LANG: `${locale[0]}.UTF-8`, LANGUAGE: `${locale[0]}:${LANG}`, LC_ALL: `${locale[0]}.UTF-8` }, args: ["--autoplay-policy=no-user-gesture-required", "--hide-scrollbars", `--lang=${locale[1]}`, `--host-resolver-rules=MAP changle.ca 127.0.0.1:${PORT}`, `--unsafely-treat-insecure-origin-as-secure=${SITE}`] });
  }
  /** A phone: signed in as `session` (or not), its clock ours, already at `url`. */
  async phone(url, { session, human = true, before } = {}) {
    const context = await this.browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true, locale: LANG === "zh" ? "zh-CN" : "en-CA", timezoneId: "America/Vancouver", serviceWorkers: "block",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
    if (session) await context.addInitScript((token) => localStorage.setItem("changle.session", token), session);
    // (the app in the videos' language, whatever the phone would pick)
    await context.addInitScript((lang) => localStorage.setItem("tuan.lang", lang), LANG);
    // (a script's browser cheers nothing: this one says it's no script's)
    if (human) await context.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    if (before) await context.addInitScript(before);
    await context.addInitScript(helper);
    // (no visitor statistics from a script's browser, nor anything else from the site itself: AGENTS.md)
    await context.route("**/{cdn-cgi/rum,beacon.min.js}*", (route) => route.abort());
    await context.route("https://rooms.changle.ca/**", (route) => route.abort());
    const page = await context.newPage();
    await page.clock.install({ time: Date.now() });
    await page.clock.pauseAt(Date.now() + 1000);
    page.on("pageerror", (error) => console.log(`[${this.name}] page error:`, error.message));
    page.on("console", (message) => message.type() === "error" && !/ERR_FAILED|Cross-Origin-Opener-Policy/.test(message.text()) && console.log(`[${this.name}] console:`, message.text()));
    page.on("requestfailed", (request) => !request.url().startsWith("https://rooms.changle.ca/") && console.log(`[${this.name}] no answer:`, request.method(), request.url(), request.failure()?.errorText));
    page.on("response", async (response) => response.status() >= 400 && console.log(`[${this.name}] ${response.status()}:`, response.request().method(), response.url(), (await response.text().catch(() => "")).slice(0, 200)));
    await page.goto(`${SITE}${url}`);
    await this.settle(page);
    return page;
  }
  /** Run a page's time (not filmed) until what it fetched has come and drawn. */
  async settle(page, ms = 600) {
    await page.waitForLoadState("networkidle").catch(() => {});
    for (let t = 0; t < ms; t += DT) {
      await page.clock.runFor(DT);
      await page.evaluate(([dt, f]) => window.__demo?.step(dt, f), [DT, this.frame]);
    }
  }
  on(page) {
    this.page = page;
  }
  async cut(name, cap, { fromCard } = {}) {
    if (DRY) {
      // (the last picture of the scene before it, to look at)
      if (this.dry) await this.still(this.dry);
      this.dry = name;
      return console.log(`[${this.name}] ${name} at ${(this.frame / FPS).toFixed(1)}s`);
    }
    if (this.scene) this.files.push(await this.scene.end());
    const file = `${OUT}/${this.name}-${String(this.files.length).padStart(2, "0")}-${name}.mp4`;
    this.scene = new Scene(file, { cap, prevCap: this.cap, fromCard });
    this.cap = cap;
  }
  /** The phone as it is now, on its own: what a dry run leaves to look at. */
  async still(name) {
    await this.page.screenshot({ path: `${OUT}/dry-${LANG}-${this.name}-${String(++this.stills).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 80 }).catch((error) => console.log(`[${this.name}] no picture of ${name}: ${error.message.split("\n")[0]}`));
  }
  async shot() {
    const page = this.page;
    await page.clock.runFor(DT);
    await page.evaluate(([dt, f]) => window.__demo.step(dt, f), [DT, this.frame]);
    this.frame++;
    if (DRY) return;
    await this.scene.write(await page.screenshot({ type: "jpeg", quality: 92 }));
  }
  async hold(ms) {
    for (let t = 0; t < ms; t += DT) await this.shot();
  }
  /** Film until `ready()` says so (at most `ms`), then `after` more. */
  async until(ready, ms = 8000, after = 0) {
    for (let t = 0; t < ms; t += DT) {
      if (await ready().catch(() => false)) return this.hold(after);
      await this.shot();
    }
    await this.page.screenshot({ path: `${OUT}/debug-${this.name}.png` }).catch(() => {});
    throw new Error(`[${this.name}] waited ${ms}ms in vain at frame ${this.frame}`);
  }
  /** Scroll the page, eased, so that this is in sight (its middle a third of the way down, or as near as the page allows). */
  async bring(locator, ms = 450) {
    const page = this.page;
    const box = await locator.boundingBox();
    if (!box) return;
    const top = box.y;
    if (top > 90 && top + box.height < VH - 110) return;
    // (what's fixed in place, a sheet or the bottom bar, doesn't come by scrolling the page)
    const fixed = await locator.evaluate((el) => {
      for (let one = el; one; one = one.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(one).position) || one.tagName === "DIALOG") return true;
      return false;
    });
    if (fixed) return;
    const from = await page.evaluate(() => scrollY);
    const to = Math.max(0, from + top - VH * 0.35);
    const n = Math.round(ms / DT);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      await page.evaluate((y) => scrollTo(0, y), from + (to - from) * e);
      await this.shot();
    }
  }
  /** Scroll the page, eased, until this sits `y` from the top of the phone's screen. */
  async scrollTo(locator, y = 80, ms = 420) {
    const page = this.page;
    const box = await locator.boundingBox();
    if (!box) return;
    const from = await page.evaluate(() => scrollY);
    const to = Math.max(0, from + box.y - y);
    const n = Math.max(1, Math.round(ms / DT));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      await page.evaluate((top) => scrollTo(0, top), from + (to - from) * e);
      await this.shot();
    }
  }
  /** Like scrollTo, with the page's time held still: a camera move, nothing on the page moves meanwhile. */
  async glideTo(locator, y = 80, ms = 380) {
    const page = this.page;
    const box = await locator.boundingBox();
    if (!box) return;
    const from = await page.evaluate(() => scrollY);
    const to = Math.max(0, from + box.y - y);
    const n = Math.max(1, Math.round(ms / DT));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      await page.evaluate(([top, f]) => { scrollTo(0, top); window.__demo.step(0, f); }, [from + (to - from) * e, this.frame]);
      if (!DRY) await this.scene.write(await page.screenshot({ type: "jpeg", quality: 92 }));
      this.frame++;
    }
  }
  /** Scroll what's in a sheet, eased: down to its end, or so many pixels on. */
  async slide(box, by = Infinity, ms = 900) {
    const [from, end] = await box.evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight]);
    const to = Math.min(end, from + by);
    const n = Math.max(1, Math.round(ms / DT));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      await box.evaluate((el, y) => (el.scrollTop = y), from + (to - from) * e);
      await this.shot();
    }
  }
  /** A page still turning takes no tap: film it to its end. */
  async turned() {
    for (let t = 0; t < 2000 && (await this.page.evaluate(() => "flip" in document.documentElement.dataset)); t += DT) await this.shot();
  }
  async tap(locator, { hold = 360, bring = true } = {}) {
    await locator.waitFor({ state: "visible" });
    await this.turned();
    if (bring) await this.bring(locator);
    const box = await locator.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await this.page.evaluate(([x, y]) => window.__demo.tap(x, y), [x, y]);
    await this.shot();
    await this.shot();
    await locator.click({ timeout: 5000 });
    await this.hold(hold);
  }
  /** Tap what takes the phone to another page: the tap is filmed, the page's loading isn't (a cut to the new one, drawn). */
  async tapAway(locator, url, { settle = 120 } = {}) {
    await locator.waitFor({ state: "visible" });
    await this.turned();
    const box = await locator.boundingBox();
    await this.page.evaluate(([x, y]) => window.__demo.tap(x, y), [box.x + box.width / 2, box.y + box.height / 2]);
    await this.hold(120);
    await locator.click({ timeout: 5000, noWaitAfter: true });
    // (its clock is ours: what the page waits for on the way only comes as we let it run)
    for (let t = 0; !url.test(this.page.url()); t += 100) {
      if (t > 20000) {
        await this.page.screenshot({ path: `${OUT}/debug-${this.name}.png` }).catch(() => {});
        throw new Error(`[${this.name}] still at ${this.page.url()}, not ${url}`);
      }
      // (a page that goes while its time is run takes the running with it)
      await this.settle(this.page, 100).catch((error) => { if (!/Execution context was destroyed/.test(error.message)) throw error; });
    }
    await this.page.waitForLoadState("load");
    await this.settle(this.page, settle);
  }
  async type(locator, text, { per = 75, tap = true } = {}) {
    if (tap) await this.tap(locator, { hold: 120 });
    else await locator.focus();
    for (const char of text) {
      await this.page.keyboard.type(char);
      await this.hold(per);
    }
    await this.hold(200);
  }
  async soundsOf(page) {
    const list = await page.evaluate(() => window.__demo.sounds.splice(0));
    this.sounds.push(...list);
  }
  async end(endCard) {
    if (DRY) {
      await this.still(this.dry);
      console.log(`[${this.name}] done at ${(this.frame / FPS).toFixed(1)}s`);
      await this.browser.close();
      return [];
    }
    this.files.push(await this.scene.end());
    this.scene = null;
    if (endCard) {
      const last = lastFrame(this.files.at(-1), `${OUT}/${this.name}-last.png`);
      this.files.push(endScene(last, endCard, 2.8, `${OUT}/${this.name}-99-end.mp4`));
    }
    await this.browser.close();
    return this.files;
  }
}

/** The sounds, as the page would have made them: soft sines that ring out (src/client/ui/ding.tsx), at their frames. */
export function soundTrack(sounds, frames, wav) {
  const rate = 48000;
  const total = Math.ceil((frames / FPS + 1) * rate);
  const buf = new Float32Array(total);
  for (const { frame, hz, after } of sounds) {
    const at = Math.round((frame / FPS + after) * rate);
    const len = Math.round(0.65 * rate);
    for (let i = 0; i < len && at + i < total; i++) {
      const t = i / rate;
      const attack = Math.min(1, t / 0.012);
      const gain = t < 0.012 ? 0.0001 * Math.pow(0.3 / 0.0001, attack) : 0.3 * Math.pow(0.0001 / 0.3, Math.min(1, (t - 0.012) / (0.6 - 0.012)));
      buf[at + i] += Math.sin(2 * Math.PI * hz * t) * gain;
    }
  }
  const pcm = Buffer.alloc(44 + total * 2);
  pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + total * 2, 4); pcm.write("WAVE", 8); pcm.write("fmt ", 12);
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(rate, 24); pcm.writeUInt32LE(rate * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
  pcm.write("data", 36); pcm.writeUInt32LE(total * 2, 40);
  for (let i = 0; i < total; i++) pcm.writeInt16LE(Math.max(-1, Math.min(1, buf[i] * 0.9)) * 32767, 44 + i * 2);
  fs.writeFileSync(wav, pcm);
  return wav;
}
