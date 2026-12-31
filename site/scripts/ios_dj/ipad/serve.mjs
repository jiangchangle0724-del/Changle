// The big screen on a simulated iPad's Safari (run.sh): node serve.mjs PORT DISTS LOG PICTURES [IPAD]
// DISTS: "old=DIR,new=DIR", the site built before a change and after. The page goes through the walk by itself (WALK
// below): opens /dj, has somebody's phone sit down and ask for a song (table.mjs), and says where a real finger has to press
// (../finger/Finger.swift asks for the next one here). YouTube is the real one; what the page asks of its player, and what
// the player says, goes into LOG, line by line.
import { execFile } from "node:child_process";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const [port, dists, log, pictures, ipad] = process.argv.slice(2);
const DIST = Object.fromEntries(dists.split(",").map((d) => d.split("=")));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain" };
mkdirSync(pictures, { recursive: true });

/* in every page, before anything of the site's: what's asked of YouTube's player, and what it says */
function SAID() {
  const T = performance.now();
  const s = new URLSearchParams(location.search).get("s") ?? "";
  if (s) window.__s = s;
  const say = (what) => navigator.sendBeacon("/__said", JSON.stringify({ s: window.__s, t: Math.round(performance.now() - T), ...what }));
  window.__say = say;
  addEventListener("error", (e) => say({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener("unhandledrejection", (e) => say({ error: `unhandled: ${e.reason?.stack ?? e.reason}` }));
  try {
    localStorage.clear();
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: "zh", sound: true, music: false, customPenalty: "", players: [] }));
  } catch { /* none here */ }
  let fn;
  Object.defineProperty(window, "onYouTubeIframeAPIReady", { configurable: true, get: () => fn, set: (f) => (fn = () => (wrap(), f())) });
  const wrap = () => {
    const P = window.YT.Player;
    if (P.__seen) return;
    const W = function (el, o) {
      const events = {};
      let p = null;
      for (const [k, h] of Object.entries(o.events ?? {}))
        events[k] = (e) => {
          say({ on: k.replace(/^on/, ""), data: typeof e?.data === "object" ? "" : e?.data });
          if (k === "onReady")
            for (const m of ["playVideo", "pauseVideo", "seekTo", "mute", "unMute", "cueVideoById", "loadVideoById"]) {
              const f = p[m];
              p[m] = (...a) => (say({ call: m, with: a.join(", ") }), f.apply(p, a));
            }
          return h(e);
        };
      p = new P(el, { ...o, events });
      window.__p = p;
      return p;
    };
    W.__seen = true;
    window.YT.Player = W;
  };
  window.__wrap = wrap;
  window.__how = () => {
    try { return [window.__p.getPlayerState(), Math.round((window.__p.getCurrentTime() || 0) * 10) / 10, window.__p.isMuted(), window.__p.getVideoData?.()?.video_id]; } catch { return null; }
  };
  let was = "";
  let had = "";
  setInterval(() => {
    const note = document.querySelector(".dj-tube-note")?.innerText?.trim() ?? "";
    const h = window.__how();
    const now = JSON.stringify([h && [h[0], h[2], h[3]], note]);
    if (now !== was) say({ player: h, note });
    was = now;
    const f = document.querySelector("iframe");
    const has = `${document.activeElement?.tagName} ${document.hasFocus() ? "focus" : "no focus"} ${f?.matches(":hover") ? "hover" : ""} ${navigator.audioSession ? `${navigator.audioSession.type}/${navigator.audioSession.state}` : "no audioSession"} ${document.visibilityState}`;
    if (has !== had) say({ page: undefined, has });
    had = has;
  }, 100);
  // (what of a finger on YouTube's page inside it reaches this one)
  for (const k of ["blur", "focus", "focusin", "focusout", "pointerover", "pointerenter", "pointerdown", "pointerup", "pointercancel", "mouseover", "mouseenter", "mousemove", "mousedown", "click", "touchstart", "touchend", "visibilitychange", "pagehide", "pageshow"])
    addEventListener(k, (e) => (e.target === window || e.target === document || e.target?.tagName === "IFRAME" || /^(pointerdown|click|touchstart)$/.test(k)) && say({ ev: k, to: e.target === window ? "window" : e.target === document ? "document" : `${e.target?.tagName}.${e.target?.className?.baseVal ?? e.target?.className ?? ""}` }), { capture: true, passive: true });
  // (and this page's own sounds, which an iPad may give the video's place to)
  const n = { ctx: 0 };
  for (const name of ["AudioContext"]) {
    const C = window[name];
    if (!C) continue;
    window[name] = class extends C {
      constructor(...a) { super(...a); const id = ++n.ctx; this.__id = id; say({ sound: `${id} made, ${this.state}` }); this.addEventListener("statechange", () => say({ sound: `${id} ${this.state}` })); }
      resume() { say({ sound: `${this.__id} asked to go on (${this.state})` }); return super.resume(); }
      suspend() { say({ sound: `${this.__id} asked to stop (${this.state})` }); return super.suspend(); }
    };
  }
  // (no 3D: the whole stage with YouTube's video on it was more than a Mac with a simulator on it could carry, four times)
  const G = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl|webgpu/.test(kind) ? null : G.call(this, kind, ...a); };
  const M = HTMLMediaElement.prototype;
  for (const m of ["play", "pause"]) { const f = M[m]; M[m] = function () { say({ media: m, src: (this.currentSrc || this.src).slice(-40), muted: this.muted }); return f.call(this); }; }
}

/* a player in YouTube's place (pages called …mock…): YouTube plays nothing for GitHub's machines ("Sign in to confirm you're not
   a bot", Dec 31), only shows its cover. A page of another origin with a real video in it, sound and all, that takes the same
   orders and says the same words, so what Safari does to the sound and to a finger is still Safari's own */
function MOCK(from) {
  window.YT = {
    Player: function (el, o) {
      const f = document.createElement("iframe");
      Object.assign(f, { allow: "autoplay; encrypted-media; picture-in-picture", src: `${from}/zz-player`, title: "YouTube", width: "100%", height: "100%" });
      f.style.border = "0";
      el.replaceWith(f);
      const S = { state: -1, t: 0, muted: false, d: 0, id: o.videoId };
      addEventListener("message", (e) => {
        const m = e.data;
        if (!m?.zz || e.source !== f.contentWindow) return;
        if (m.ready) { tell("cueVideoById", o.videoId); o.events.onReady?.({ target: this }); }
        if ("t" in m) Object.assign(S, { t: m.t, d: m.d });
        if ("state" in m) { S.state = m.state; o.events.onStateChange?.({ data: m.state }); }
        if (m.no) { window.__say({ refused: m.no }); o.events.onAutoplayBlocked?.({}); }
        if (m.said) window.__say({ inside: m.said });
      });
      const tell = (what, ...a) => f.contentWindow.postMessage({ do: what, a }, "*");
      for (const m of ["playVideo", "pauseVideo", "seekTo", "mute", "unMute", "setVolume", "cueVideoById", "loadVideoById"])
        this[m] = (...a) => {
          if (/mute/i.test(m)) S.muted = m === "mute";
          if (/ById/.test(m)) S.id = a[0]?.videoId ?? a[0];
          tell(m, ...a);
        };
      this.getPlayerState = () => S.state;
      this.getCurrentTime = () => S.t;
      this.getDuration = () => S.d;
      this.isMuted = () => S.muted;
      this.getVideoData = () => ({ video_id: S.id });
      this.destroy = () => f.remove();
    },
  };
  window.__wrap();
}
/* …and what's inside its frame: a press on the picture plays or stops it, as on YouTube's */
function PLAYER() {
  const v = document.querySelector("video");
  const cover = document.querySelector("b");
  const say = (m) => parent.postMessage({ zz: 1, ...m }, "*");
  let state = -1;
  const set = (s) => { if (s !== state) { state = s; say({ state }); } };
  const covered = (on) => (cover.hidden = !on);
  for (const k of ["playing", "pause", "waiting", "ended", "stalled", "suspend", "error", "emptied"])
    v.addEventListener(k, () => {
      say({ said: `${k} at ${v.currentTime.toFixed(1)}${v.muted ? ", muted" : ""}` });
      if (k === "playing") { covered(false); set(1); }
      if (k === "pause" && !v.ended && state !== 5 && state !== -1) set(2);
      if (k === "waiting" && !v.paused) set(3);
      if (k === "ended") set(0);
    });
  setInterval(() => say({ t: v.currentTime, d: v.duration || 0 }), 200);
  // (a Mac this busy sometimes loses the video on its way: once more then, or nothing plays from there on, whoever presses. Dec 31)
  const again = () => { const at = v.currentTime; v.load(); v.currentTime = at; };
  v.addEventListener("error", () => setTimeout(() => v.error && again(), 500));
  const play = () => { if (!v.paused) return; if (v.error) again(); set(3); v.play().catch((e) => { say(e.name === "NotAllowedError" ? { no: e.name } : { said: `not played: ${e.name}` }); set(2); }); };
  const put = (id, at = 0) => { state = -1; v.pause(); v.src = `/zz-video.mp4?${id?.videoId ?? id}`; v.currentTime = at || 0; };
  const does = {
    // (YouTube's words: a cover asked to go to a place plays from there)
    playVideo: play, pauseVideo: () => v.pause(), seekTo: (t) => { v.currentTime = t; if (state === 5) play(); }, mute: () => (v.muted = true), unMute: () => (v.muted = false), setVolume: () => {},
    cueVideoById: (id, at) => { put(id, at); covered(true); set(5); }, loadVideoById: (id) => { put(id); covered(false); play(); },
  };
  addEventListener("message", (e) => does[e.data?.do]?.(...(e.data.a ?? [])));
  document.addEventListener("click", () => { say({ said: `pressed (${v.paused ? "stopped" : "playing"})` }); if (v.paused) play(); else v.pause(); });
  say({ ready: 1 });
}

/* the walk */
async function WALK() {
  if (window.top !== window) return;
  const s = window.__s;
  const say = window.__say;
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const send = async (to, what) => {
    for (let k = 0; k < 5; k++)
      try { return await (await fetch(to, { method: "POST", body: JSON.stringify(what ?? {}) })).json(); } catch { await sleep(300); }
    return {};
  };
  const want = async (what) => {
    const { id } = await send("/__want", what);
    for (let k = 0; k < 160; k++) {
      if ((await send("/__done", { id })).done) return true;
      await sleep(200);
    }
    say({ late: what });
    return false;
  };
  const till = async (test, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const got = test(); if (got) return got; }
    return null;
  };
  const shot = (name) => want({ do: "shot", name: `${s} ${name}` });
  /** the next page of the walk, in this same tab: an older one left open would be another big screen */
  const onwards = async () => { const { next } = await send("/__through"); if (next) location.replace(next); };
  if (!document.body) await new Promise((ok) => addEventListener("DOMContentLoaded", ok));

  // where the page lies on the glass, on a page of its own: a press on the site's own would be the tap this is about
  if (s === "glass") {
    await sleep(4000);
    let hit = null;
    document.addEventListener("pointerdown", (e) => (hit = [e.clientX, e.clientY]));
    const hits = [];
    for (const [x, y] of [[100, 300], [300, 300], [100, 500]]) {
      hit = null;
      for (let k = 0; k < 5 && !hit; k++) { await want({ do: "tap", x, y }); await till(() => hit, 2500); }
      hits.push(hit);
    }
    const g = hits.every(Boolean) ? { o: hits[0], a: [0, 1].map((k) => (hits[1][k] - hits[0][k]) / 200), b: [0, 1].map((k) => (hits[2][k] - hits[0][k]) / 200) } : { o: [100, 300 - 80], a: [1, 0], b: [0, 1] };
    say({ step: "the page on the glass", hits, screen: [screen.width, screen.height], inner: [innerWidth, innerHeight], ua: navigator.userAgent, touch: navigator.maxTouchPoints });
    await shot("");
    await send("/__glass", g);
    return onwards();
  }
  const glass = await send("/__glass");
  /** a place on the page, as the finger counts it */
  const onGlass = (px, py) => {
    const { o, a, b } = glass;
    const d = a[0] * b[1] - a[1] * b[0];
    const [x, y] = [px - o[0], py - o[1]];
    return { x: Math.round(100 + (x * b[1] - y * b[0]) / d), y: Math.round(300 + (y * a[0] - x * a[1]) / d) };
  };
  const slot = () => document.querySelector(".dj-tube-slot iframe, .dj-tube-frame iframe, iframe");
  const tap = async (what) => {
    const f = slot();
    if (!f) return void say({ missing: what });
    const b = f.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    say({ step: `tap ${what}`, at: [b.left, b.top, b.width, b.height].map(Math.round), on: `${top?.tagName}.${top?.className?.baseVal ?? top?.className ?? ""}`, player: window.__how() });
    await want({ do: "tap", ...onGlass(b.left + b.width / 2, b.top + b.height / 2), what });
  };
  const playing = () => { const h = window.__how(); return !!h && h[0] === 1 && !h[2] && h[1] > 0.3; };
  const phone = async (what) => { const code = location.pathname.split("/").pop(); const r = await (await fetch(`/__rooms/phone/${code}/${what}`)).json(); say({ phone: what, ...r }); return r; };
  /** tapped once, seen after a second, three and six; again if nothing plays; then the next song, as Steve did */
  const press = async () => {
    for (const n of [1, 2, 3]) {
      await tap(String(n));
      for (const at of [1, 2, 3]) { await sleep(at * 900); await shot(`tap ${n}, ${[1, 3, 6][at - 1]} s`); }
      say({ step: `after tap ${n}: ${playing() ? "PLAYS" : "nothing"}`, player: window.__how() });
      if (playing()) return true;
    }
    return false;
  };
  if (s.startsWith("lab")) {
    // (a talk of YouTube's own about this very player: most songs refuse to play for GitHub's machines, error 150)
    const VID = "M7lc1UVf-VE";
    document.body.innerHTML = '<div style="margin:60px 20px;width:760px;height:430px;background:#333"><div id="p"></div></div>';
    const tag = document.createElement("script"); tag.src = "https://www.youtube.com/iframe_api"; document.head.append(tag);
    let ready = false;
    window.onYouTubeIframeAPIReady = () => new window.YT.Player("p", { host: "https://www.youtube-nocookie.com", width: "100%", height: "100%", videoId: VID, playerVars: { autoplay: 0, playsinline: 1, rel: 0, modestbranding: 1 }, events: { onReady: () => (ready = true), onStateChange: () => {}, onError: () => {}, onAutoplayBlocked: () => {} } });
    await till(() => ready, 20000);
    await sleep(800);
    const p = window.__p;
    if (s.includes("cue")) { await shot("cued"); await press(); }
    // what a finger on YouTube's page inside this one tells this one (SAID has it all), and what the player does with it
    if (s.includes("hand")) {
      for (const n of [1, 2, 3, 4, 5, 6]) {
        if (n > 2) { window.focus(); await sleep(300); }
        await tap(`hand ${n}${n > 2 ? ", this page in focus before" : ""}`);
        await sleep(1200); await shot(`hand ${n}, 1 s`);
        await sleep(4000);
        say({ step: `hand ${n}, 5 s after: ${playing() ? "PLAYS" : "stands"}`, player: window.__how() });
      }
    }
    if (s.includes("roll")) { p.mute(); p.playVideo(); await till(() => (window.__how()?.[1] ?? 0) > 1, 9000); await shot("rolling, muted"); await press(); }
    if (s.includes("stop")) { p.mute(); p.playVideo(); await till(() => (window.__how()?.[1] ?? 0) > 0.05, 9000); p.seekTo(0, true); p.unMute(); await sleep(1200); await shot("its sound on: stopped"); p.pauseVideo(); p.unMute(); await sleep(1500); await shot("held"); await press(); }
    return onwards();
  }
  // the big screen
  await till(() => /^\/tv\/[A-Z0-9]{4}/.test(location.pathname), 30000);
  await till(() => window.__p, 30000);
  await till(() => document.querySelector(".dj-tube-note.is-ask") || playing(), 25000);
  await sleep(1500);
  say({ step: "the page as it opens", player: window.__how(), note: document.querySelector(".dj-tube-note")?.innerText });
  await shot("opened");
  if (s.includes("asked")) {
    await phone("sit");
    await sleep(2500);
    await phone("ask");
    await sleep(1500);
    await shot("asked, 1 s");
    await sleep(4000);
    say({ step: "a song asked for", player: window.__how(), note: document.querySelector(".dj-tube-note")?.innerText });
    await shot("asked, 6 s");
  }
  const ok = await press();
  // a hand on the video itself, a phone's 暂停 and 播放, a jump; then nobody touches anything for a while (Dec 26: "视频点了暂停
  // 过一会却会自动播放，正常播放的情况下过一会又会暂停")
  if (s.includes("hand")) {
    const see = async (what, secs) => {
      for (let k = 0; k < secs; k += 3) { await sleep(Math.min(3, secs - k) * 1000); if (k < 6) await shot(`${what}, ${k + 3} s`); }
      say({ step: `${what}, ${secs} s after: ${playing() ? "PLAYS" : "stands"}`, player: window.__how(), note: document.querySelector(".dj-tube-note")?.innerText, deck: await phone("deck") });
    };
    await phone("sit");
    await see("playing", 9);
    const f = slot().getBoundingClientRect();
    const mid = { do: "tap", ...onGlass(f.left + f.width / 2, f.top + f.height / 2) };
    for (const n of [1, 2, 3, 4]) {
      // (from the third on this page has the keyboard first: does a finger on the video take it away, so that it's told?)
      if (n > 2) { window.focus(); await sleep(300); }
      await want({ ...mid, what: `one press ${n}` });
      await see(`one press ${n}${n > 2 ? ", this page in focus before" : ""}`, 12);
    }
    if (!playing()) { await phone("play"); await see("(a phone's play)", 8); }
    for (const n of [1, 2]) {
      const a = want({ ...mid, what: "twice" });
      await want({ ...mid, what: "twice" });
      await a;
      await see(`two presses ${n}`, 12);
    }
    if (!playing()) { await phone("play"); await see("(a phone's play)", 8); }
    await phone("pause"); await see("a phone's pause", 45);
    await phone("play"); await see("a phone's play", 9);
    await phone("on"); await see("a phone's 30 s on", 12);
    await phone("sfx"); await see("a sound from a phone", 9);
    // (a finger on this page's own buttons, as on an iPad that is the TV: its sound wakes)
    const b = document.querySelector(".dj-share button, .tv-controls button, button");
    if (b) { const r = b.getBoundingClientRect(); say({ step: `a finger on ${b.className} ${b.innerText?.slice(0, 20)}` }); await want({ do: "tap", ...onGlass(r.left + r.width / 2, r.top + r.height / 2) }); await see("the page's own button", 12); }
    for (let k = 1; k <= 5; k++) await see(`left alone ${k}`, 30);
  }
  await phone("deck");
  if (!s.includes("asked")) await phone("sit");
  await sleep(1000);
  await phone(s.includes("asked") ? "next" : "ask");
  await sleep(7000);
  say({ step: `the next song: ${playing() ? "PLAYS" : "nothing"}`, player: window.__how(), first: ok });
  await shot("the next one");
  await phone("deck");
  return onwards();
}

/* ------------------------------------------------------------------ what's asked for, and by whom */
let ids = 0;
let use = "new";
let glass = { o: [100, 220], a: [1, 0], b: [0, 1] };
const wanted = [];
const done = new Set();
const walk = (process.env.STEPS || "glass,lab-cue-hand,new-mock-hand,old-mock-hand,new-mock-asked,old-mock-asked").split(",");
const note = (what) => appendFileSync(log, `${new Date().toISOString().slice(11, 21)} ${typeof what === "string" ? what : JSON.stringify(what)}\n`);
const host = process.env.HOST_NAME ?? "127.0.0.1";
const mac = (how, ...rest) => ipad && execFile("xcrun", ["simctl", how, ipad, ...rest], (e) => e && note({ mac: String(e).slice(0, 300) }));
const picture = (name, then) => ipad && execFile("xcrun", ["simctl", "io", ipad, "screenshot", "--type=jpeg", join(pictures, `${String(++ids).padStart(3, "0")} ${name.replace(/[^\w ,.-]/g, "")}.jpg`)], (e) => { if (e) note({ nopicture: String(e).slice(0, 200) }); then?.(); });
/** the next page of the walk (none left: the finger's told) */
function onward() {
  const s = walk.shift();
  if (!s) return void wanted.push({ id: ++ids, do: "end" }), {};
  use = s.startsWith("old") ? "old" : "new";
  note({ page: s, use });
  return { next: `/${/^(glass|lab)/.test(s) ? "zz-walk" : "dj"}?s=${s}` };
}
/** the walk's first page, in Safari; by the computer's own number if the name doesn't get through */
let seen = false;
function open() {
  const { next } = onward();
  mac("openurl", `http://${host}:${port}${next}`);
  setTimeout(() => { if (!seen) { note(`${host} didn't get through: by its number`); mac("openurl", `http://127.0.0.1:${port}${next}`); } }, 90_000);
}
const answers = {
  "/__said": (w) => ((seen = true), note(w), {}),
  "/__want": (w) => {
    const id = ++ids;
    if (w.do === "shot" && ipad) picture(w.name, () => done.add(id));
    else wanted.push({ id, ...w });
    return { id };
  },
  "/__done": (w) => ({ done: done.has(w.id) }),
  "/__glass": (w) => (w && "o" in w && (glass = w), glass),
  "/__through": () => onward(),
  "/__next": () => wanted.shift() ?? {},
  "/__did": (w) => (done.add(w.id), {}),
  "/__open": () => (open(), {}),
  "/__quit": () => ({}),
  "/__look": (w) => (picture(w.name), {}),
};
const ROOMS = "/__rooms";
const AT = Number(process.env.ROOMS_PORT ?? 8787);
const server = createServer((q, s) => {
  if (q.url.startsWith(`${ROOMS}/`)) {
    const to = request({ host: "127.0.0.1", port: AT, path: q.url.slice(ROOMS.length), method: q.method, headers: { ...q.headers, host: `127.0.0.1:${AT}` } }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); });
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
  // (no service worker: it would keep the first of the two sites)
  if (pathname === "/sw.js") return void s.writeHead(404).end();
  if (pathname === "/zz-player") return void s.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}video{width:100%;height:100%}b{position:fixed;inset:0;display:grid;place-items:center;background:#246;color:#fff;font:700 60px sans-serif}b[hidden]{display:none}</style></head><body><video playsinline></video><b>\u25b6</b><script>(${PLAYER})()</script></body></html>`);
  // (it stands upright, the page's "turn it on its side" out of the way: turning a simulated iPad takes two gigabytes of its
  // Mac, which then lost touch with GitHub, twice)
  // (and none of what a simulator draws slowly: nothing here is about the looks of it)
  const inject = `<style>.dj-turn,canvas{display:none!important}*,*::before,*::after{filter:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;animation:none!important;box-shadow:none!important}</style><script>(${SAID})();if((window.__s??"").includes("mock"))(${MOCK})("http://${host === "127.0.0.1" ? "localhost" : "127.0.0.1"}:${port}");(${WALK})()</script>`;
  if (pathname === "/zz-walk") return void s.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${inject}</head><body style="margin:0;height:100vh;background:#445"></body></html>`);
  const at = (d, p) => join(DIST[d], normalize(p).replace(/^(\.\.[/\\])+/, ""));
  const here = [use, ...Object.keys(DIST)];
  let file = here.map((d) => at(d, pathname)).find((f) => existsSync(f) && statSync(f).isFile());
  if (!file && !extname(pathname)) file = at(use, "index.html");
  if (!file) return void s.writeHead(404).end();
  s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  s.setHeader("cache-control", "no-store");
  // (Safari asks for a video a piece at a time, or not at all)
  const piece = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? "");
  if (piece) {
    const size = statSync(file).size;
    const [from, to] = [Number(piece[1]), Math.min(size - 1, Number(piece[2] || size - 1))];
    s.writeHead(206, { "accept-ranges": "bytes", "content-range": `bytes ${from}-${to}/${size}`, "content-length": to - from + 1 });
    return void createReadStream(file, { start: from, end: to }).pipe(s);
  }
  if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
  s.end(readFileSync(file, "utf8").replace("<head>", `<head>${inject}`));
});
server.on("upgrade", (q, from, first) => {
  if (!q.url.startsWith(`${ROOMS}/`)) return void from.destroy();
  const to = connect(AT, "127.0.0.1", () => {
    const heads = [];
    for (let i = 0; i < q.rawHeaders.length; i += 2) heads.push(`${q.rawHeaders[i]}: ${/^host$/i.test(q.rawHeaders[i]) ? `127.0.0.1:${AT}` : q.rawHeaders[i + 1]}`);
    to.write(`GET ${q.url.slice(ROOMS.length)} HTTP/1.1\r\n${heads.join("\r\n")}\r\n\r\n`);
    if (first.length) to.write(first);
    from.pipe(to).pipe(from);
  });
  const gone = () => (from.destroy(), to.destroy());
  from.on("error", gone);
  to.on("error", gone);
});
server.listen(Number(port), () => console.log(`the pages are up, at ${host}:${port}`));
