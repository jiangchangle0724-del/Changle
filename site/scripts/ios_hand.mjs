/**
 * Safari on the simulated iPhone with a real finger on it, for ios_touch.mjs. Two things talk to the little server here:
 * the page (an ear in the runner's own copy of it asks what to do, and answers), and the finger (Apple's test runner,
 * ios_touch/finger/Finger.swift, which presses where it's told). Neither has to look into the other, which is what makes
 * it quick on a slow Mac: Safari's own driver (`HAND=driver`) needs minutes for a session there, and often gets none.
 */
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** in every page: it asks what to do, does it, and brings back what came of it */
const page = () => {
  if (window.top !== window) return;
  const me = Math.random().toString(36).slice(2);
  window.touchDowns = 0;
  addEventListener("pointerdown", (e) => ((window.touchDowns += 1), (window.touchAt = [e.clientX, e.clientY])), { capture: true, passive: true });
  // (what became of the last press: a phone too busy to notice the finger lifting takes a tap for a long press, and no click comes)
  let last = [];
  for (const what of ["pointerdown", "pointerup", "pointercancel", "contextmenu", "click"])
    addEventListener(what, (e) => (what === "pointerdown" && (last = []), last.push([what, Math.round(e.timeStamp)])), { capture: true, passive: true });
  window.touchLast = () => last.map(([what, t]) => `${what} +${t - last[0][1]}`);
  const work = async () => {
    let back = {};
    for (;;) {
      let job;
      try {
        job = await (await fetch("/__ear", { method: "POST", body: JSON.stringify({ me, at: location.href, ...back }) })).json();
      } catch {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      back = {};
      if (!job.id) continue;
      try {
        const value = await new Function(`return (${job.code})`)();
        back = { id: job.id, value: value === undefined ? null : value };
      } catch (e) {
        back = { id: job.id, error: String(e?.stack ?? e).slice(0, 600) };
      }
    }
  };
  void work();
};

/** `patience`: how many times longer than on a quick computer anything may take */
export async function handOn({ dist, port, say, openUrl, blank = "/touch-setup.html", patience = 1 }) {
  const base = `http://127.0.0.1:${port}`;

  /* ---------------- the page's side */
  let ids = 0;
  let now = null; // the page that is there: { me, at, since }
  const jobs = []; // { id, code, me, ok, no }
  const out = new Map(); // given to the page, not back yet
  let ear = null; // its question, waiting for a job
  const give = () => {
    if (!ear || !jobs.length) return;
    const job = jobs.shift();
    out.set(job.id, job);
    const s = ear;
    ear = null;
    s.end(JSON.stringify({ id: job.id, code: job.code }));
  };
  const heard = (w, s) => {
    if (w.id && out.has(w.id)) {
      const job = out.get(w.id);
      out.delete(w.id);
      if (w.error) job.no(new Error(w.error));
      else job.ok(w.value);
    }
    if (now?.me !== w.me) {
      // another page: what the last one was still busy with won't come back
      for (const job of out.values()) job.no(new Error("the page went away"));
      out.clear();
      now = { me: w.me, at: w.at, since: Date.now() };
    }
    if (ear) ear.end("{}");
    ear = s;
    // (asked again now and then, so that a line that broke is noticed)
    const mine = s;
    setTimeout(() => ear === mine && ((ear = null), mine.end("{}")), 15_000);
    give();
  };
  const js = (code, most = 30_000) =>
    new Promise((ok, no) => {
      const id = ++ids;
      const late = setTimeout(() => {
        out.delete(id);
        const i = jobs.findIndex((j) => j.id === id);
        if (i >= 0) jobs.splice(i, 1);
        no(new Error(`the page didn't answer in ${most / 1000} s: ${code.slice(0, 80)}`));
      }, most);
      const done = (f) => (x) => (clearTimeout(late), f(x));
      jobs.push({ id, code, ok: done(ok), no: done(no) });
      give();
    });

  /* ---------------- the finger's side */
  const wanted = [];
  const pressing = new Map();
  const looks = new Map(); // the pictures asked for: where each goes
  let fingerSeen = 0;
  const finger = (what, most = 60_000) =>
    new Promise((ok, no) => {
      const id = ++ids;
      const late = setTimeout(() => (pressing.delete(id), no(new Error(`the finger didn't ${what.do} in ${most / 1000} s`))), most);
      pressing.set(id, () => (clearTimeout(late), ok()));
      if (what.to) looks.set(id, what.to);
      wanted.push({ id, ...what, to: undefined });
    });

  const answers = {
    "/__next": () => ((fingerSeen = Date.now()), wanted.shift() ?? {}),
    "/__did": (w) => (pressing.get(w.id)?.(), pressing.delete(w.id), {}),
  };
  const server = createServer((q, s) => {
    const { pathname, searchParams } = new URL(q.url, base);
    if (pathname === "/__look") {
      const got = [];
      q.on("data", (d) => got.push(d));
      q.on("end", () => {
        const to = looks.get(Number(searchParams.get("id")));
        if (to) writeFileSync(to, Buffer.concat(got));
        s.end("{}");
      });
      return;
    }
    if (pathname === "/__ear" || answers[pathname]) {
      let said = "";
      q.on("data", (d) => (said += d));
      q.on("end", () => {
        let what = {};
        try {
          what = JSON.parse(said || "{}");
        } catch {
          /* nothing in it */
        }
        s.setHeader("content-type", "application/json");
        if (pathname === "/__ear") return heard(what, s);
        s.end(JSON.stringify(answers[pathname](what)));
      });
      return;
    }
    const at = (p) => join(dist, normalize(decodeURIComponent(p)).replace(/^(\.\.[/\\])+/, ""));
    let file = [at(pathname), at(`${pathname}.html`), at(join(pathname, "index.html"))].find((f) => existsSync(f) && statSync(f).isFile());
    // (as Cloudflare Pages has it: an address that's no file is the site's one page)
    if (!file && !extname(pathname)) file = at("index.html");
    if (!file) return void s.writeHead(404).end();
    s.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
    s.setHeader("cache-control", "no-store");
    if (!file.endsWith(".html")) return void createReadStream(file).pipe(s);
    const html = readFileSync(file, "utf8");
    const mine = `<script>(${page})()</script>`;
    s.end(/<head[^>]*>/.test(html) ? html.replace(/<head[^>]*>/, (m) => m + mine) : mine + html);
  });
  server.keepAliveTimeout = 60_000;
  await new Promise((ok) => server.listen(port, "127.0.0.1", ok));

  /* ---------------- what a script asks for */
  const go = async (url) => {
    const was = now?.me;
    if (now) await js(`(setTimeout(() => location.assign(${JSON.stringify(url)}), 0), 1)`).catch(() => {});
    else await openUrl(url);
    for (const end = Date.now() + 90_000; Date.now() < end; await wait(60)) if (now && now.me !== was) return;
    throw new Error(`${url} never came up`);
  };
  /** where the page lies on the glass */
  let off = { x: 0, y: 0 };
  const settle = async () => {
    await js(`(() => { const c = document.createElement("div"); c.id = "touch-cover"; c.style.cssText = "position:fixed;inset:0;z-index:2147483647"; document.documentElement.append(c); window.touchAt = null; return 1; })()`);
    const [w, h] = await js("[screen.width, screen.height]");
    const [x, y] = [Math.round(w / 2), Math.round(h * 0.42)];
    let hit = null;
    // (Safari's tips on a new phone take the first press or two for themselves)
    for (let k = 0; k < 6 && !hit; k++) {
      await finger({ do: "tap", x, y }, 180_000);
      for (let i = 0; i < 20 && !(hit = await js("window.touchAt")); i++) await wait(120);
    }
    if (!hit) throw new Error("the finger presses, and the page feels nothing");
    off = { x: x - hit[0], y: y - hit[1] };
    await js(`document.getElementById("touch-cover").remove()`);
    say("the page on the glass:", JSON.stringify({ screen: [w, h], off }));
  };
  /** the middle of something (or a place beside it), on the glass, once nothing lies over it */
  const spot = async (css, i = 0, [ox, oy] = [0, 0]) => {
    let last;
    for (const end = Date.now() + 5000 * patience; Date.now() < end; await wait(150)) {
      last = await js(`(() => {
        const all = [...document.querySelectorAll(${JSON.stringify(css)})], el = all.at(${i}), v = window.visualViewport;
        if (!el) return { none: all.length };
        let r = el.getBoundingClientRect();
        if (r.top < v.offsetTop + 4 || r.bottom > v.offsetTop + v.height - 4) { el.scrollIntoView({ block: "center", behavior: "instant" }); r = el.getBoundingClientRect(); }
        const x = r.left + r.width * ${0.5 + ox}, y = r.top + r.height * ${0.5 + oy}, top = document.elementFromPoint(x, y);
        return { x: x - v.offsetLeft, y: y - v.offsetTop, on: !!top && (el.contains(top) || top.contains(el)), over: top ? top.tagName.toLowerCase() + "." + (top.getAttribute("class") ?? "") : "nothing", downs: window.touchDowns };
      })()`);
      if (last.on) return { ...last, x: last.x + off.x, y: last.y + off.y };
    }
    throw new Error("none" in last ? `nothing at ${css} [${i}] (${last.none} of them)` : `${css} [${i}] can't be pressed: ${last.over} is there`);
  };
  const felt = async (was, what) => {
    for (let k = 0; k < 14; k++) {
      // (a press that took the page somewhere else was felt)
      const n = await js("window.touchDowns", 5000).catch(() => null);
      if (n === null || n !== was) return true;
      await wait(110);
    }
    say("not felt:", what);
    return false;
  };
  return {
    base,
    blank: base + blank,
    js,
    go,
    settle,
    /** is the finger there yet? */
    ready: async (ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await wait(500)) if (fingerSeen) return true;
      return false;
    },
    tap: async (css, i, offset) => {
      for (let k = 0; k < 2; k++) {
        const p = await spot(css, i, offset);
        await finger({ do: "tap", x: p.x, y: p.y });
        if (!(await felt(p.downs, css))) continue;
        // a tap is a finger that lifts at once (some buttons act as it comes down, and never want a click); a long press,
        // or one the phone took for something else, is pressed again. (A page that has gone has nothing to say about it)
        for (const end = Date.now() + 1500 * patience; Date.now() < end; await wait(150)) {
          const last = await js("window.touchLast?.() ?? ['click +0']", 8000).catch(() => ["click +0"]);
          const at = (what) => Number(/\+(\d+)/.exec(last.find((x) => x.startsWith(what)) ?? "")?.[1] ?? NaN);
          if (at("click") >= 0 || at("pointerup") < 450) return;
          if (at("pointercancel") >= 0 || at("contextmenu") >= 0) break;
        }
        say(`no tap on ${css} [${i ?? 0}]:`, (await js("window.touchLast()").catch(() => [])).join(", "));
      }
      throw new Error(`${css} [${i}]: pressed twice, and it was no tap`);
    },
    hold: async (css, ms) => {
      const p = await spot(css);
      await finger({ do: "hold", x: p.x, y: p.y, s: ms / 1000 });
    },
    drag: async (css, way, ms) => {
      // (straight, from its middle to the end of the way)
      const p = await spot(css);
      const [dx, dy] = way.at(-1);
      await finger({ do: "pull", x: p.x, y: p.y, tx: p.x + dx, ty: p.y + dy, speed: Math.max(60, Math.round((Math.hypot(dx, dy) / ms) * 1000)) });
    },
    // (its keyboard is up, from the tap before; the letters themselves are put in, as a finger on its keys would be minutes)
    type: (css, text) =>
      js(`(() => { const el = document.querySelector(${JSON.stringify(css)}); el.focus(); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set; let s = el.value; for (const c of ${JSON.stringify(text)}) { s += c; set.call(el, s); el.dispatchEvent(new Event("input", { bubbles: true })); } return el.value; })()`),
    /** a picture of the glass, taken by the finger */
    look: (to) => finger({ do: "look", to }, 180_000),
    finger,
    wanted,
    did: (id) => answers["/__did"]({ id }),
    end: async () => {
      await finger({ do: "end" }, 15_000).catch(() => {});
      server.closeAllConnections?.();
      server.close();
    },
  };
}
