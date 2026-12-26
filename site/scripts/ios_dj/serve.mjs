// The built site for Safari on a Mac's simulated iPhone (run.sh): node serve.mjs PORT DIST LOG PICTURES [PHONE]
// Two scripts go into every page first. SAID: a line of LOG each time what only the page knows changes: where Safari
// says the screen is, where it lays the player at the bottom and an open sheet, how far the page is scrolled, and every
// error. DRIVE, on the phone only: it goes through the night's steps itself (sits down, opens the sheets), and says
// where a real finger has to press or pull (finger/Finger.swift asks for the next one here). Asking the page where its
// buttons are from outside, as a test usually does, took minutes on a Mac this slow, or never came back.
// PHONE is the simulator's id, for the pictures; without it whoever plays the finger takes them (a rehearsal: rehearse.py).
import { execFile } from "node:child_process";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const [port, dist, log, pictures, phone] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain" };
mkdirSync(pictures, { recursive: true });

/* what runs in every page, before anything of the site's */
function SAID() {
  const say = (what) => navigator.sendBeacon("/__said", JSON.stringify({ page: location.pathname + location.hash, ...what }));
  addEventListener("error", (e) => say({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener("unhandledrejection", (e) => say({ error: `unhandled: ${e.reason?.stack ?? e.reason}` }));
  say({ app: navigator.standalone ? "from the home screen" : "in Safari", ua: navigator.userAgent });
  let was = "";
  const r = (n) => Math.round(n);
  const rect = (name, sel) => {
    const el = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length);
    if (!el) return "";
    const b = el.getBoundingClientRect();
    return `, ${name} ${r(b.top)}-${r(b.bottom)}`;
  };
  const room = () => {
    const v = window.visualViewport;
    return `inner ${innerHeight}, client ${document.documentElement.clientHeight}, seen ${r(v.offsetTop)}+${r(v.height)} (page ${r(v.pageTop)}), scrolled ${r(scrollY)} of ${document.documentElement.scrollHeight}${rect("player", ".djr-dock")}${rect("sheet", "dialog[open]")}${document.activeElement?.matches("input, textarea") ? ", typing" : ""}`;
  };
  window.__room_said = room;
  setInterval(() => {
    if (!document.body || !window.visualViewport) return;
    const now = room();
    if (now === was) return;
    was = now;
    say({ room: now });
  }, 250);
}

/* the phone's own way through it (WALK: "" the whole evening, "sheets" only what comes up from the foot of the screen, seen
   three times each: a sheet that's open and not drawn is what this is after, Dec 24) */
async function DRIVE(walk) {
  // (WALK "film": the page is film.tsx's, and needs nobody)
  if (walk === "film" || !/iPhone/.test(navigator.userAgent) || window.top !== window) return;
  const part = navigator.standalone ? "B" : "A";
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const send = async (to, what) => {
    for (let k = 0; k < 5; k++)
      try {
        return await (await fetch(to, { method: "POST", body: JSON.stringify(what) })).json();
      } catch {
        await sleep(300);
      }
    return {};
  };
  const say = (what) => send("/__said", { part, ...what });
  /** something for the finger or the Mac to do; back once it's done */
  const want = async (what) => {
    const { id } = await send("/__want", { part, ...what });
    for (let k = 0; k < 240; k++) {
      if ((await send("/__done", { id })).done) return true;
      await sleep(250);
    }
    await say({ late: what });
    return false;
  };
  const till = async (test, ms = 20000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
      const got = test();
      if (got) return got;
    }
    return null;
  };
  const shown = (el) => !!el && el.getClientRects().length > 0;
  const all = (q) => [...document.querySelectorAll(q)].filter(shown);
  const called = (words, q = "button") => all(q).find((b) => (b.innerText + (b.getAttribute("aria-label") ?? "")).includes(words));
  const type = (el, words) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, words);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  let n = 0;
  const shot = async (name) => {
    n++;
    await say({ step: `${n} ${name}`, room: window.__room_said() });
    await want({ do: "shot", name: `${part}${String(n).padStart(2, "0")} ${name}` });
  };

  /** how many frames this page draws in a second, asked only now: a loop always running would hide one that has stopped */
  const drawn = () => new Promise((ok) => {
    let n = 0;
    const end = performance.now() + 1000;
    const next = () => (n++, performance.now() < end ? requestAnimationFrame(next) : ok(n));
    requestAnimationFrame(next);
    setTimeout(() => ok(n), 3000);
  });
  /** the same thing seen as it comes up, a few seconds on, and after that */
  const watch = async (name) => {
    for (const s of [1, 3, 6]) {
      await sleep(s * 1000);
      await shot(`${name}, ${s} s`);
      const d = document.querySelector("dialog[open]");
      const look = d && getComputedStyle(d);
      await say({ step: `drawn: ${await drawn()} frames in a second`, sheet: d && [d.className, look.opacity, look.transform, look.visibility, look.animationName, document.getAnimations().length] });
    }
  };
  const shut = async () => {
    await tap(all("dialog[open] button").find((b) => (b.getAttribute("aria-label") ?? b.innerText).includes("关闭")), "关闭");
    await till(() => !document.querySelector("dialog[open]"), 8000);
    await sleep(1500);
  };

  // a seat, by itself
  const name = await till(() => document.querySelector(".join-card input"), 120000);
  if (name) {
    type(name, part === "A" ? "小北" : "小南");
    const door = await till(() => { const b = document.querySelector(".join-card button[type=submit]"); return b && !b.disabled ? b : null; }, 150000);
    await sleep(500);
    door?.click();
  }
  // (a Mac this slow answers late: 再试一次, as anyone would)
  const seated = () => {
    if (document.querySelector(".djr-tabs")) return true;
    called("再试一次")?.click();
    return false;
  };
  if (!(await till(seated, 150000))) {
    // (what this page can reach from here, for whoever reads the log)
    const how = async (what, go) => {
      const t = Date.now();
      try { return `${what}: ${await go()} in ${Date.now() - t} ms`; } catch (e) { return `${what}: ${e} after ${Date.now() - t} ms`; }
    };
    const socket = (at) => new Promise((ok, no) => { const w = new WebSocket(at); w.onopen = () => (w.close(), ok("open")); w.onerror = () => no("refused"); setTimeout(() => no("nothing"), 15000); });
    const code = location.hash.split("/").pop();
    await say({ step: "never sat down", says: document.querySelector(".join-card")?.parentElement?.innerText.slice(0, 200), reach: [
      await how("the rooms through this address", async () => (await fetch("/__rooms/api/time", { signal: AbortSignal.timeout(15000) })).status),
      await how("their socket through it", () => socket(`ws://${location.host}/__rooms/room/${code}/ws`)),
      await how("their own port", async () => (await fetch("http://127.0.0.1:8787/api/time", { signal: AbortSignal.timeout(15000) })).status),
      await how("their own port's socket", () => socket(`ws://127.0.0.1:8787/room/${code}/ws`)),
    ] });
    await want({ do: "shot", name: `${part}00 never sat down` });
    return want({ do: "end" });
  }
  await sleep(4000);

  // where this page lies on the glass: a press in the middle of it, on a sheet of nothing. (Safari's tips on a new phone
  // take the first press or two for themselves.)
  let off = { x: 0, y: 0 };
  {
    const cover = document.createElement("div");
    cover.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    document.documentElement.append(cover);
    let hit = null;
    cover.addEventListener("pointerdown", (e) => (hit ??= [e.clientX, e.clientY]));
    const x = Math.round(screen.width / 2);
    const y = Math.round(screen.height * 0.42);
    for (let k = 0; k < 5 && !hit; k++) {
      await want({ do: "tap", x, y });
      await till(() => hit, 2500);
    }
    cover.remove();
    if (hit) off = { x: x - hit[0], y: y - hit[1] };
    await say({ step: "the page on the glass", hit, off, screen: [screen.width, screen.height] });
  }
  const spot = (el) => {
    const b = el.getBoundingClientRect();
    const v = window.visualViewport;
    return { x: Math.round(b.left + b.width / 2 - v.offsetLeft + off.x), y: Math.round(b.top + b.height / 2 - v.offsetTop + off.y) };
  };
  const tap = async (el, what) => {
    if (!shown(el)) return say({ missing: what }), false;
    return want({ do: "tap", ...spot(el), what });
  };
  /** the page pulled by a finger, from one height of what's seen of it to another */
  const pull = async (from, to) => {
    const v = window.visualViewport;
    const at = (k) => Math.round(v.height * k + off.y);
    await want({ do: "pull", x: Math.round(v.width * 0.42 + off.x), y: at(from), to: at(to) });
    await sleep(1600);
  };
  const go = (k) => document.querySelectorAll(".djr-tabs button")[k]?.click();
  const search = () => document.querySelector(".djr-box input[type=search], .djr-search input");
  /** a song on the list a finger can reach now */
  const song = () => {
    const v = window.visualViewport;
    const foot = Math.min(v.height, (document.querySelector(".djr-dock")?.getBoundingClientRect().top ?? 9999) - v.offsetTop);
    return all(".djr-song").find((b) => { const r = b.getBoundingClientRect(); return r.top - v.offsetTop > 130 && r.bottom - v.offsetTop < foot - 8; });
  };

  await shot("sat down");
  if (walk === "sheets") {
    for (const round of [1, 2]) {
      go(1);
      await sleep(1500);
      await tap(called("派对设置"), "派对设置");
      await till(() => document.querySelector("dialog[open]"), 5000);
      await watch(`party settings ${round}`);
      await shut();
      await tap(called("配一份") ?? called("DJ 配"), "让 DJ 配一份");
      await till(() => document.querySelector("dialog[open]"), 5000);
      await watch(`the DJ's list ${round}`);
      await shut();
      go(2);
      await sleep(1500);
      await tap(document.querySelector(".rl-card"), "禁词接歌");
      await till(() => document.querySelector("dialog[open]"), 5000);
      await watch(`the teams ${round}`);
      if (round === 1) await shut();
    }
    // the game itself, against the one who sits at every table here (tv.mjs)
    await tap(all("dialog[open] button").find((b) => b.innerText.trim() === "开始"), "开始");
    await till(() => document.querySelector(".rl"), 8000);
    await watch("禁词接歌");
    await tap(called("开唱"), "开唱");
    await sleep(2500);
    await shot("singing");
    await say({ step: "the end" });
    return want({ do: "end" });
  }
  // the keyboard up, the page pulled about under it, a song asked for, the keyboard away: an iPhone draws what's fixed out of its place after that
  await tap(search(), "the search box");
  await till(() => document.activeElement === search(), 5000);
  await sleep(2500);
  await shot("the keyboard");
  if (search()) type(search(), "zjl");
  await sleep(2000);
  await shot("typed");
  await pull(0.7, 0.35);
  await shot("pulled up under the keyboard");
  await tap(song(), "a song, the keyboard up");
  await sleep(2500);
  await shot("a song asked for");
  document.activeElement?.blur();
  await sleep(2500);
  await shot("the keyboard away");
  await pull(0.65, 0.2);
  await shot("pulled up");
  await pull(0.3, 0.75);
  await pull(0.3, 0.75);
  if (search()) type(search(), "");
  await sleep(1200);
  await pull(0.7, 0.2);
  await pull(0.7, 0.2);
  await shot("far down the list");
  // the two sheets that came up blurred on Steve's phone
  go(1);
  await sleep(1500);
  await shot("the playlist");
  await tap(called("派对设置"), "派对设置");
  await till(() => document.querySelector("dialog[open]"), 5000);
  await sleep(2500);
  await shot("party settings");
  await tap(all("dialog[open] button").find((b) => (b.getAttribute("aria-label") ?? b.innerText).includes("关闭")), "关闭");
  await sleep(2000);
  await shot("party settings shut");
  await tap(called("配一份") ?? called("DJ 配"), "让 DJ 配一份");
  await till(() => document.querySelector("dialog[open]"), 5000);
  await sleep(2500);
  await shot("the DJ's list");
  const words = document.querySelector("dialog[open] textarea, dialog[open] input");
  await tap(words, "its box");
  await till(() => document.activeElement === words, 5000);
  await sleep(2500);
  await shot("the keyboard in it");
  if (words) type(words, "今晚朋友来家里吃饭");
  document.activeElement?.blur();
  await sleep(2500);
  await shot("the keyboard away in it");
  await tap(all("dialog[open] button").find((b) => (b.getAttribute("aria-label") ?? b.innerText).includes("关闭")), "关闭");
  await sleep(2000);
  await shot("the DJ's list shut");
  go(0);
  await sleep(1200);
  await pull(0.7, 0.2);
  await shot("the songs again, pulled up");
  await say({ step: "the end" });
  await want({ do: "end" });
}

/* ------------------------------------------------------------------ what's asked for, and by whom */
let ids = 0;
const wanted = [];
const done = new Set();
const note = (what) => appendFileSync(log, `${new Date().toISOString().slice(11, 21)} ${typeof what === "string" ? what : JSON.stringify(what)}\n`);
/** the simulator told something (simctl), the phone's id after the command */
const mac = (how, ...rest) => phone && execFile("xcrun", ["simctl", how, phone, ...rest], (e) => e && note({ mac: String(e).slice(0, 300) }));
const picture = (name, then) => phone && execFile("xcrun", ["simctl", "io", phone, "screenshot", join(pictures, `${name}.png`)], (e) => { if (e) note({ nopicture: String(e).slice(0, 200) }); then?.(); });
const answers = {
  "/__said": (w) => (note(w), {}),
  "/__want": (w) => {
    const id = ++ids;
    note({ want: w });
    if (w.do === "shot" && phone) picture(w.name, () => done.add(id));
    else wanted.push({ id, ...w });
    return { id };
  },
  "/__done": (w) => ({ done: done.has(w.id) }),
  // the finger: the next thing to press (nothing: {}), once
  "/__next": () => wanted.shift() ?? {},
  "/__did": (w) => (done.add(w.id), {}),
  // the Mac: this page in Safari, Safari away, a picture
  "/__open": (w) => (/^http:\/\/127\.0\.0\.1:/.test(w.url ?? "") && mac("openurl", w.url), {}),
  "/__quit": () => (mac("terminate", "com.apple.mobilesafari"), wanted.splice(0), {}),
  "/__look": (w) => (picture(w.name), {}),
};

// The table (tv.mjs, ROOMS_PORT) through this one's own address, at /__rooms: iOS 27's Safari never got through to a second
// port of the same computer (Dec 24: the page came, 正在入座 stayed).
const ROOMS = "/__rooms";
const AT = Number(process.env.ROOMS_PORT ?? 8787);
const server = createServer((q, s) => {
  if (q.url.startsWith(`${ROOMS}/`)) {
    const to = request({ host: "127.0.0.1", port: AT, path: q.url.slice(ROOMS.length), method: q.method, headers: { ...q.headers, host: `127.0.0.1:${AT}` } }, (r) => {
      s.writeHead(r.statusCode, r.headers);
      r.pipe(s);
    });
    to.on("error", (e) => (note({ rooms: String(e).slice(0, 200), path: q.url }), s.headersSent ? s.end() : s.writeHead(502).end()));
    return void q.pipe(to);
  }
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  const answer = answers[pathname];
  if (answer) {
    let said = "";
    q.on("data", (d) => (said += d));
    q.on("end", () => {
      let what = {};
      try { what = JSON.parse(said || "{}"); } catch { what = said; }
      s.setHeader("content-type", "application/json");
      s.end(JSON.stringify(answer(what)));
    });
    return;
  }
  const at = (p) => join(dist, normalize(p).replace(/^(\.\.[/\\])+/, ""));
  let file = [at(pathname), at(`${pathname}.html`), at(join(pathname, "index.html"))].find((f) => existsSync(f) && statSync(f).isFile());
  // (as Cloudflare Pages has it: an address that's no file is the site's one page)
  if (!file && !extname(pathname)) file = at("index.html");
  if (!file) return void s.writeHead(404).end();
  s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
  s.end(readFileSync(file, "utf8").replace("<head>", `<head><script>(${SAID})();(${DRIVE})(${JSON.stringify(process.env.WALK ?? "")})</script>`));
});
// (a table's socket: handed on as it came)
server.on("upgrade", (q, from, first) => {
  if (!q.url.startsWith(`${ROOMS}/`)) return void from.destroy();
  const to = connect(AT, "127.0.0.1", () => {
    const heads = [];
    for (let i = 0; i < q.rawHeaders.length; i += 2) heads.push(`${q.rawHeaders[i]}: ${/^host$/i.test(q.rawHeaders[i]) ? `127.0.0.1:${AT}` : q.rawHeaders[i + 1]}`);
    to.write(`GET ${q.url.slice(ROOMS.length)} HTTP/1.1\r\n${heads.join("\r\n")}\r\n\r\n`);
    if (first.length) to.write(first);
    from.pipe(to).pipe(from);
  });
  note({ socket: q.url, who: /iPhone/.test(q.headers["user-agent"] ?? "") ? "phone" : "TV" });
  const gone = (e) => (note({ socket: q.url, gone: String(e ?? "").slice(0, 160) }), from.destroy(), to.destroy());
  from.on("error", gone);
  to.on("error", gone);
});
server.listen(Number(port), "127.0.0.1");
