// The two buttons at the foot of 两清, on an iPhone whose keyboard has been up (Steve, 2026-12-25: they stood in the
// middle of his list). The built site and 两清's server behind one address, as serve.mjs has them, and a page that goes
// through it by itself: it types, saves with the keyboard still up, scrolls, and at each step says where Safari has the
// screen and where the dock is on the glass. It is told that the keyboard is still up (that is made up), so the page goes
// into its box (site/src/lib/ownScroll.ts); from the home screen it is in there from the start. A finger presses where it's told to (site/scripts/ios_dj/finger, which
// asks here for the next place), and the Mac takes a picture. iphone.sh runs it with WALK=dock.
//   node dock.mjs PORT SERVER_PORT DIST LOG PICTURES PHONE
import { execFile } from "node:child_process";
import { createServer, request } from "node:http";
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const [port, server, dist, log, pictures, phone] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".xml": "application/xml", ".txt": "text/plain" };
mkdirSync(pictures, { recursive: true });

/* what runs in every page, before anything of 两清's */
async function DRIVE() {
  if (window.top !== window || !/iPhone/.test(navigator.userAgent) || !location.pathname.startsWith("/split")) return;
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
  addEventListener("error", (e) => say({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener("unhandledrejection", (e) => say({ error: `unhandled: ${e.reason?.stack ?? e.reason}` }));
  const v = window.visualViewport;
  // (what Safari says once it is stuck, made up: a keyboard's height still gone with nobody typing. By itself no phone here
  // has ever got there. The page then scrolls in its box, lib/ownScroll.ts, and that is for a real finger to try)
  let short = 0;
  const tall = Object.getOwnPropertyDescriptor(VisualViewport.prototype, "height").get;
  Object.defineProperty(VisualViewport.prototype, "height", { configurable: true, get() { return tall.call(this) - (document.activeElement?.matches("input, textarea") ? 0 : short); } });
  const r = (n) => Math.round(n * 10) / 10;
  /** where the screen is, and how far from its foot the dock stands on the glass (0: where it should be; to Safari an
   * element's place is told from the top of what is seen) */
  const pin = document.createElement("i");
  pin.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden";
  const room = () => {
    if (!pin.isConnected) document.body?.append(pin);
    const dock = document.querySelector(".split-dock")?.getBoundingClientRect();
    const typing = document.activeElement?.matches("input, textarea");
    return `inner ${innerHeight}, seen ${r(v.offsetTop)}+${r(v.height)} (page ${r(v.pageTop)}), scrolled ${r(scrollY)} (the window ${r(v.pageTop)}) of ${document.documentElement.scrollHeight}, what is pinned to the top at ${r(pin.getBoundingClientRect().top)}, off ${document.documentElement.style.getPropertyValue("--screen-off") || 0}${dock ? `, dock ${r(dock.bottom)}, from the foot ${r(innerHeight - dock.bottom)}` : ""}${typing ? ", typing" : ""}${document.querySelector("dialog[open]") ? ", a sheet" : ""}`;
  };
  // every place it passes while the window moves, a line each
  let was = "";
  const pass = () => {
    const now = room();
    if (now !== was) say({ room: (was = now) });
  };
  for (const at of [window, v]) for (const what of ["scroll", "resize"]) at.addEventListener(what, () => requestAnimationFrame(pass), { passive: true });
  setInterval(pass, 500);
  // and while the page moves in #root, how far from the foot of the glass the dock ever got, over how many frames
  let frames = 0;
  let worst = 0;
  const inside = () => {
    const box = document.body;
    const dock = document.querySelector(".split-dock")?.getBoundingClientRect();
    if (!document.documentElement.classList.contains("is-boxed")) return "the window scrolls";
    if (dock?.height) frames++, (worst = Math.max(worst, Math.abs(innerHeight - dock.bottom)));
    return `in its box: ${r(box.scrollTop)} of ${box.scrollHeight - box.clientHeight}, the box ${r(box.getBoundingClientRect().top)}+${r(box.clientHeight)}, the dock never further from the foot than ${r(worst)} in ${frames} frames`;
  };
  addEventListener("scroll", () => requestAnimationFrame(inside), { passive: true, capture: true });
  const want = async (what) => {
    const { id } = await send("/__want", { part, ...what });
    for (let k = 0; k < 240; k++) {
      if ((await send("/__done", { id })).done) return true;
      await sleep(200);
    }
    await say({ late: what });
    return false;
  };
  const till = async (test, ms = 20000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(120)) {
      const got = test();
      if (got) return got;
    }
    return null;
  };
  const shown = (el) => !!el && el.getClientRects().length > 0;
  const called = (words, q = "button, [role=tab]") => [...document.querySelectorAll(q)].filter(shown).find((b) => ((b.getAttribute("aria-label") ?? "") + b.innerText).includes(words));
  const type = (el, words) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, words);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  let n = 0;
  const shot = async (name) => {
    n++;
    await say({ step: `${n} ${name}`, room: room(), page: inside() });
    await want({ do: "shot", name: `${part}${String(n).padStart(2, "0")} ${name}` });
  };

  // (a Mac this slow answers late: 再试一次, as anyone would)
  const who = await till(() => called("小北") ?? void called("再试一次")?.click(), 180000);
  if (!who) return say({ step: "never opened", says: document.body?.innerText.slice(0, 200) }), want({ do: "end" });
  await sleep(1500);
  // where this page lies on the glass: a press in the middle of it, on a sheet of nothing
  let off = { x: 0, y: 0 };
  {
    const cover = document.createElement("div");
    cover.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    document.documentElement.append(cover);
    let hit = null;
    cover.addEventListener("pointerdown", (e) => (hit ??= [e.clientX, e.clientY]));
    const [x, y] = [Math.round(screen.width / 2), Math.round(screen.height * 0.42)];
    for (let k = 0; k < 5 && !hit; k++) {
      await want({ do: "tap", x, y });
      await till(() => hit, 2500);
    }
    cover.remove();
    if (hit) off = { x: x - hit[0], y: y - hit[1] };
    await say({ step: "the page on the glass", hit, off, screen: [screen.width, screen.height], app: part === "B" ? "from the home screen" : "in Safari", ua: navigator.userAgent });
  }
  const tap = async (el, what) => {
    if (!shown(el)) return say({ missing: what }), false;
    const b = el.getBoundingClientRect();
    return want({ do: "tap", x: Math.round(b.left + b.width / 2 + off.x), y: Math.round(b.top + b.height / 2 + off.y), what });
  };
  const pull = async (from, to, after = 1600) => {
    const at = (k) => Math.round(innerHeight * k + off.y);
    await want({ do: "pull", x: Math.round(v.width * 0.86 + off.x), y: at(from), to: at(to) });
    await sleep(after);
  };
  who.click();
  await till(() => document.querySelector(".split-dock"), 30000);
  await sleep(2500);
  // (the way back to 结清, and down and up its list: the short screen hangs at the foot on the way down, at the top on the way up)
  const settle = async (name) => {
    called("结清", "[role=tab]")?.click();
    await sleep(1500);
    await shot(`${name}: 结清`);
    await pull(0.6, 0.2, 250);
    await shot(`${name}: pulled up`);
    await pull(0.6, 0.2, 1500);
    await shot(`${name}: further, at rest`);
    await pull(0.3, 0.5, 1500);
    await shot(`${name}: back a little`);
    await pull(0.2, 0.7, 1200);
    await pull(0.2, 0.7, 1500);
    await shot(`${name}: at the top again`);
    called("账目", "[role=tab]")?.click();
    await sleep(1200);
  };
  /** Out to the home screen with the keyboard up, and back in. */
  const leave = async (name) => {
    await want({ do: "away" });
    await sleep(1500);
    await shot(`${name}: back from another app`);
  };
  const walk = async (name, left) => {
    // a note typed on the phone's own keys, and the expense saved with them still up
    await tap(called("记一笔"), "记一笔");
    await till(() => called("详情"), 15000);
    await sleep(1200);
    for (const key of ["4", "2"]) await tap([...document.querySelectorAll(".split-keys button")].find((b) => b.innerText.trim() === key), key);
    await sleep(400);
    await tap(document.querySelector(".split-details-line"), "详情");
    const note = await till(() => [...document.querySelectorAll("dialog[open] label")].filter(shown).find((l) => l.innerText.includes("备注"))?.querySelector("input"), 8000);
    await sleep(1000);
    await tap(note, "the note");
    await till(() => document.activeElement === note, 8000);
    await sleep(2500);
    await shot(`${name}: the keyboard for a note`);
    if (note) type(note, "汤圆");
    await sleep(500);
    if (left) await leave(name);
    await tap(called("好了", "dialog[open] button"), "好了");
    await sleep(1500);
    await shot(`${name}: the note done`);
    await tap(called("记好了"), "记好了");
    await till(() => document.querySelector("#split-list"), 8000);
    await sleep(700);
    // (still there: something above wasn't where it was looked for. Back by the arrow, and on)
    if (!document.querySelector("#split-list")) await say({ missing: "the ledger, after saving" }), document.querySelector(".split-bar button")?.click(), await sleep(1500);
    await shot(`${name}: saved`);
    await settle(`${name}, a note`);
    // a sentence, recorded with the keyboard still up: the sheet and its field go together
    await tap(called("一句话"), "一句话");
    const words = await till(() => document.querySelector("dialog[open] textarea"), 8000);
    await sleep(1200);
    if (document.activeElement !== words) await tap(words, "the sentence");
    await sleep(2000);
    if (words) type(words, "小李买了橘子 24");
    await sleep(1200);
    await shot(`${name}: a sentence`);
    if (left) await leave(name);
    await tap(called("记好了", "dialog[open] button"), "记好了, the keyboard up");
    await sleep(1500);
    await shot(`${name}: a sentence recorded`);
    await settle(`${name}, a sentence`);
    // the search, and away from it to 结清 with the keyboard still up
    await tap(called("搜索账目"), "搜索账目");
    await sleep(2500);
    const find = [...document.querySelectorAll("input[type=search], .split-search input")].filter(shown)[0];
    if (find && document.activeElement !== find) await tap(find, "the search box"), await sleep(2000);
    if (find) type(find, "橘子");
    await sleep(800);
    await shot(`${name}: searching`);
    if (left) await leave(name);
    await tap(called("结清", "[role=tab]"), "结清, the keyboard up");
    await sleep(1500);
    await settle(`${name}, a search`);
  };
  // stuck, as Steve's was: a keyboard's height gone, nobody typing
  short = 329;
  v.dispatchEvent(new Event("resize"));
  await sleep(2500);
  await shot("stuck");
  await walk("stuck", false);
  await walk("stuck, left and back", true);
  await say({ step: "the end" });
  await want({ do: "end" });
}

/* ------------------------------------------------------------------ what's asked for, and by whom */
let ids = 0;
const wanted = [];
const done = new Set();
const note = (what) => appendFileSync(log, `${new Date().toISOString().slice(11, 22)} ${JSON.stringify(what)}\n`);
const mac = (how, ...rest) => phone && execFile("xcrun", ["simctl", how, phone, ...rest], (e) => e && note({ mac: String(e).slice(0, 300) }));
const picture = (name, then) => phone && execFile("xcrun", ["simctl", "io", phone, "screenshot", join(pictures, `${name.replace(/[/:]/g, " -")}.png`)], (e) => (e && note({ nopicture: String(e).slice(0, 200) }), then?.()));
const answers = {
  "/__said": (w) => (note(w), {}),
  "/__want": (w) => {
    const id = ++ids;
    if (w.do === "shot" && phone) picture(w.name, () => done.add(id));
    else wanted.push({ id, ...w });
    return { id };
  },
  "/__done": (w) => ({ done: done.has(w.id) }),
  "/__next": () => wanted.shift() ?? {},
  "/__did": (w) => (done.add(w.id), {}),
  "/__open": (w) => (/^http:\/\/127\.0\.0\.1:/.test(w.url ?? "") && mac("openurl", w.url), {}),
  "/__quit": () => (mac("terminate", "com.apple.mobilesafari"), wanted.splice(0), {}),
  "/__look": (w) => (picture(w.name), {}),
};

const onward = (q) => ({ host: "127.0.0.1", port: Number(server), method: q.method, path: q.url, headers: q.headers });
createServer((q, s) => {
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  const answer = answers[pathname];
  if (answer) {
    let said = "";
    q.on("data", (d) => (said += d));
    q.on("end", () => {
      let what = {};
      try { what = JSON.parse(said || "{}"); } catch { /* nothing to be told */ }
      s.setHeader("content-type", "application/json");
      s.end(JSON.stringify(answer(what)));
    });
    return;
  }
  if (pathname.startsWith("/split/api/")) {
    const r = request(onward(q), (a) => (s.writeHead(a.statusCode, a.headers), a.pipe(s)));
    r.on("error", () => (s.writeHead(502), s.end()));
    q.pipe(r);
    return;
  }
  const at = (p) => join(dist, normalize(p).replace(/^(\.\.[/\\])+/, ""));
  const file = /^\/split(\/|$)/.test(pathname) ? at("split.html") : [at(pathname), at(`${pathname}.html`), at(join(pathname, "index.html"))].find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) return void s.writeHead(404).end();
  s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
  s.end(readFileSync(file, "utf8").replace("<head>", `<head><script>(${DRIVE})()</script>`));
})
  .on("upgrade", (q, socket, head) => {
    const r = request(onward(q));
    r.on("upgrade", (a, up, first) => {
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(a.headers).map(([k, x]) => `${k}: ${x}`).join("\r\n")}\r\n\r\n`);
      if (first.length) socket.write(first);
      if (head.length) up.write(head);
      up.pipe(socket).pipe(up);
      up.on("error", () => socket.destroy());
      socket.on("error", () => up.destroy());
    });
    r.on("response", (a) => (socket.end(`HTTP/1.1 ${a.statusCode} \r\n\r\n`), a.resume()));
    r.on("error", () => socket.destroy());
    r.end();
  })
  .listen(Number(port), "127.0.0.1");
