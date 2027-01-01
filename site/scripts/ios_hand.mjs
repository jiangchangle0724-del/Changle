/**
 * Safari on the simulated iPhone with a real finger on it, for ios_touch.mjs. Two things talk to the little server here:
 * the page (an ear in the runner's own copy of it asks what to do, and answers), and the finger (Apple's test runner,
 * ios_touch/finger/Finger.swift, which presses where it's told). Neither has to look into the other, which is what makes
 * it quick on a slow Mac: Safari's own driver (`HAND=driver`) needs minutes for a session there, and often gets none.
 */
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { extname, join, normalize } from "node:path";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** in every page: it asks what to do, does it, and brings back what came of it */
const page = () => {
  if (window.top !== window) return;
  const me = Math.random().toString(36).slice(2);
  // `touchSlow(5)`: from then on the page's own clock runs five times slower, for a finger that needs seconds where a hand
  // needs none. (What takes no longer than a third of a second stays as it is: Safari itself has an eye on those)
  const [real, later, every, frame] = [performance.now.bind(performance), setTimeout.bind(window), setInterval.bind(window), requestAnimationFrame.bind(window)];
  const zero = Date.now() - real();
  let [slow, from, was] = [1, 0, 0];
  const clock = (t) => was + (t - from) / slow;
  const long = (ms) => (ms > 350 ? ms * slow : ms);
  window.touchSlow = (n) => {
    const t = real();
    [was, from, slow] = [clock(t), t, n];
    return n;
  };
  performance.now = () => clock(real());
  Date.now = () => Math.round(zero + clock(real()));
  window.setTimeout = (f, ms, ...a) => later(f, long(ms), ...a);
  window.setInterval = (f, ms, ...a) => every(f, long(ms), ...a);
  window.requestAnimationFrame = (f) => frame((t) => f(clock(t)));
  window.touchDowns = 0;
  addEventListener("pointerdown", (e) => ((window.touchDowns += 1), (window.touchAt = [e.clientX, e.clientY])), { capture: true, passive: true });
  // (what became of the last presses, and on what: a phone too busy to notice the finger lifting takes a tap for a long
  // press, and no click comes)
  const presses = [];
  const named = (e) => (e?.nodeType === 1 ? [e.tagName.toLowerCase(), ...(e.getAttribute("class") ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2)].join(".") : "the page");
  for (const what of ["pointerdown", "pointerup", "pointercancel", "contextmenu", "click"])
    addEventListener(
      what,
      (e) => {
        if (what === "pointerdown") presses.push([]), presses.splice(0, presses.length - 3);
        const p = presses.at(-1);
        if (p && p.length < 8) p.push([what, Math.round(e.timeStamp), what === "pointerup" ? "" : ` on ${named(e.target)}`]);
      },
      { capture: true, passive: true },
    );
  const told = (p) => p.map(([what, t, on]) => `${what} +${t - p[0][1]}${on}`);
  window.touchLast = () => told(presses.at(-1) ?? []);
  // (what a press came down on, when that is not what was wanted, window.touchWant: something slid in between. Looked at
  // there and then: what it does may well be to take both of them away)
  addEventListener(
    "pointerdown",
    (e) => {
      const el = window.touchWant;
      window.touchMissed = !el?.isConnected || el.contains(e.target) || e.target.contains?.(el) ? "" : named(e.target);
    },
    { capture: true, passive: true },
  );
  window.touchStory = () => presses.map((p) => told(p).join(", "));
  const work = async () => {
    let back = {};
    for (;;) {
      let job;
      try {
        // (the runner answers within 5 s. A question that hangs longer is lost on the way, on a Mac with too much to do)
        const lost = new AbortController();
        const late = later(() => lost.abort(), 9000);
        job = await (await fetch("/__ear", { method: "POST", signal: lost.signal, body: JSON.stringify({ me, at: location.href, ...back }) })).json();
        clearTimeout(late);
      } catch {
        await new Promise((r) => later(r, 250));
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
  let asked = 0; // when it last had one
  const give = () => {
    if (!ear || !jobs.length) return;
    const job = jobs.shift();
    out.set(job.id, job);
    const s = ear;
    ear = null;
    s.end(JSON.stringify({ id: job.id, code: job.code }));
  };
  const left = new Set(); // pages that lie behind an app opened by its icon: Safari keeps them going for a while
  const heard = (w, s) => {
    if (left.has(w.me)) return void setTimeout(() => s.end("{}"), 4000);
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
    // (it does one thing at a time: what it was given and says nothing of never got there. Once more)
    for (const job of [...out.values()].reverse()) jobs.unshift(job);
    out.clear();
    if (ear) ear.end("{}");
    ear = s;
    asked = Date.now();
    // (asked again now and then, so that a line that broke is noticed)
    const mine = s;
    setTimeout(() => ear === mine && ((ear = null), mine.end("{}")), 5000);
    give();
  };
  const js = (code, most = 30_000 * Math.max(1, patience / 2)) =>
    new Promise((ok, no) => {
      const id = ++ids;
      const late = setTimeout(() => {
        out.delete(id);
        const i = jobs.findIndex((j) => j.id === id);
        if (i >= 0) jobs.splice(i, 1);
        no(new Error(`the page didn't answer in ${most / 1000} s (it last asked ${((Date.now() - asked) / 1000).toFixed(0)} s ago): ${code.slice(0, 80)}`));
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
    // (an app that has a server of its own: what is no file of it is asked there. `BEHIND`: where that is)
    if (!file && process.env.BEHIND) {
      const there = request(process.env.BEHIND + q.url, { method: q.method, headers: q.headers }, (r) => (s.writeHead(r.statusCode, r.headers), r.pipe(s)));
      there.on("error", () => s.writeHead(502).end());
      return void q.pipe(there);
    }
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
    const came = async (ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await wait(60)) if (now && now.me !== was) return true;
      return false;
    };
    if (now) {
      await js(`(setTimeout(() => location.assign(${JSON.stringify(url)}), 0), 1)`).catch(() => {});
      if (await came(90_000 * Math.max(1, patience / 2))) return;
    }
    // (Safari has to start for the first page, and on a slow Mac it may forget what it was started for: told again)
    for (let k = 0; !now && k < 4; k++) {
      if (k) say("no page yet: once more");
      await openUrl(url);
      if (await came(90_000)) return;
    }
    throw new Error(`${url} never came up`);
  };
  /** where the page lies on the glass */
  let off = { x: 0, y: 0 };
  /**
   * ...while the keyboard has it pushed up. Since iOS 26 the page's own word on that can't be taken (WebKit 297779: it
   * says 50 up, and shows none of it), so it's felt out: `at` is the state it was felt in.
   */
  let pushed = { at: "", x: 0, y: 0 };
  /** a press that only a cover over everything feels (not what is under it, and the keyboard stays up): where the page says it was */
  const feel = async (x, y, times = 6) => {
    await js(`(() => {
      const c = document.createElement("div");
      c.id = "touch-cover";
      c.popover = "manual";
      c.style.cssText = "position:fixed;inset:-50vh 0;width:auto;height:auto;margin:0;padding:0;border:0;background:none;z-index:2147483647";
      for (const what of ["touchstart", "touchend", "mousedown", "click"]) c.addEventListener(what, (e) => e.preventDefault(), { passive: false });
      ([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.documentElement).append(c);
      try { c.showPopover(); } catch { /* an older Safari: on top by its z-index */ }
      window.touchAt = null;
      return 1;
    })()`);
    let hit = null;
    try {
      // (Safari's tips on a new phone take the first press or two for themselves)
      for (let k = 0; k < times && !hit; k++) {
        await finger({ do: "tap", x, y }, 180_000);
        for (let i = 0; i < 20 && !(hit = await js("window.touchAt")); i++) await wait(120);
      }
    } finally {
      await js(`document.getElementById("touch-cover")?.remove()`);
    }
    return hit;
  };
  const settle = async () => {
    const [w, h] = await js("[screen.width, screen.height]");
    const [x, y] = [Math.round(w / 2), Math.round(h * 0.42)];
    const hit = await feel(x, y);
    if (!hit) throw new Error("the finger presses, and the page feels nothing");
    off = { x: x - hit[0], y: y - hit[1] };
    say("the page on the glass:", JSON.stringify({ screen: [w, h], off }));
    // (a phone just switched on is busy with itself for minutes: an empty page tells when it has time for one of ours)
    const pictures = "new Promise((ok) => { let n = 0; const t = performance.now(), f = () => (performance.now() - t < 1000 ? (n++, requestAnimationFrame(f)) : ok(n)); f(); })";
    let fps = 0;
    for (const end = Date.now() + 40_000 * patience; Date.now() < end && fps < 40; await wait(1000)) fps = await js(pictures, 60_000).catch(() => 0);
    say("an empty page:", fps, "pictures a second");
  };
  /** the middle of something (or a place beside it), on the glass, once nothing lies over it */
  const spot = async (css, i = 0, [ox, oy] = [0, 0]) => {
    let last;
    let was = null; // (where it was a moment ago: something still on its way somewhere is waited for)
    let moving = 0;
    const at = () => ({ ...last, x: last.cx + off.x - last.at[0], y: last.cy + off.y - last.at[1] });
    // (three looks at least: on a Mac that has just started one may take ten seconds)
    for (let k = 0, end = Date.now() + 5000 * patience; k < 3 || Date.now() < end; k++, await wait(120)) {
      last = await js(`(() => {
        const all = [...document.querySelectorAll(${JSON.stringify(css)})], el = all.at(${i}), v = window.visualViewport;
        if (!el) return { none: all.length };
        window.touchWant = el;
        window.touchMissed = "";
        let r = el.getBoundingClientRect();
        if (r.top < v.offsetTop + 4 || r.bottom > v.offsetTop + v.height - 4) { el.scrollIntoView({ block: "center", behavior: "instant" }); r = el.getBoundingClientRect(); }
        const x = r.left + r.width * ${0.5 + ox}, y = r.top + r.height * ${0.5 + oy}, top = document.elementFromPoint(x, y);
        const at = [v.offsetLeft, v.offsetTop, scrollY, v.height].map(Math.round);
        return { cx: x, cy: y, at, on: !!top && (el.contains(top) || top.contains(el)), over: top ? top.tagName.toLowerCase() + "." + (top.getAttribute("class") ?? "") : "nothing", downs: window.touchDowns };
      })()`);
      if (!last.on) continue;
      const here = [last.cx, last.cy];
      const still = was && Math.hypot(here[0] - was[0], here[1] - was[1]) < 3;
      was = here;
      // (and something that never stands still, a face that bobs, is pressed all the same)
      moving ||= Date.now();
      if (!still && Date.now() - moving < 1500 * patience) continue;
      const [ox2, oy2, , high] = last.at;
      if (Math.abs(ox2) < 2 && Math.abs(oy2) < 2) return at();
      const state = last.at.join();
      if (pushed.at !== state) {
        const [x, y] = [Math.round(last.cx - ox2 + off.x), Math.round(off.y + high * 0.45)];
        const hit = await feel(x, y, 2);
        pushed = hit ? { at: state, x: x - hit[0], y: y - hit[1] } : { at: state, x: off.x - ox2, y: off.y - oy2 };
        say(`the page is pushed (offset ${oy2}, scrolled ${last.at[2]}, ${high} high): it lies at ${JSON.stringify([pushed.x, pushed.y])}, and says ${JSON.stringify([off.x - ox2, off.y - oy2])}`);
        continue;
      }
      return { ...last, x: last.cx + pushed.x, y: last.cy + pushed.y };
    }
    if (last.on) return at();
    throw new Error("none" in last ? `nothing at ${css} [${i}] (${last.none} of them)` : `${css} [${i}] can't be pressed: ${last.over} is there`);
  };
  const felt = async (was, what) => {
    for (let k = 0, end = Date.now() + 3000 * patience; k < 14 || Date.now() < end; k++) {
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
      // (a press can be seconds on its way on a Mac that stalls. Pressed again, the second one comes down on whatever the
      // first has brought up: so a look first at whether it has come after all)
      let before = null;
      const late = async () => before !== null && (await js("window.touchDowns", 8000).catch(() => before)) !== before && (say("felt after all:", css), true);
      for (let k = 0; k < 3; k++) {
        const p = await spot(css, i, offset).catch(async (e) => {
          if (await late()) return null;
          throw e;
        });
        if (!p || (await late())) return;
        await finger({ do: "tap", x: p.x, y: p.y });
        if (!(await felt(p.downs, css))) {
          before = p.downs;
          continue;
        }
        before = null;
        const [hx, hy] = (await js("window.touchAt", 8000).catch(() => null)) ?? [p.cx, p.cy];
        if (Math.hypot(hx - p.cx, hy - p.cy) > 8) {
          // (it came down beside it: the page lies somewhere else than it says, and now we know where)
          say(`${css} [${i ?? 0}]: pressed ${Math.round(hx - p.cx)}, ${Math.round(hy - p.cy)} beside it; the page is at`, p.at.join(" "));
          pushed = { at: p.at.join(), x: p.x - hx, y: p.y - hy };
          if (Math.abs(p.at[0]) < 2 && Math.abs(p.at[1]) < 2) off = { x: p.x - hx, y: p.y - hy };
          continue;
        }
        const instead = await js("window.touchMissed ?? ''", 8000).catch(() => "");
        if (instead) {
          say(`${css} [${i ?? 0}]: the press came down on ${instead}, which slid in between`);
          continue;
        }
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
      throw new Error(`${css} [${i}]: pressed three times, and it was no tap`);
    },
    hold: async (css, ms) => {
      const p = await spot(css);
      await finger({ do: "hold", x: p.x, y: p.y, s: ms / 1000 });
    },
    drag: async (css, way, ms, offset) => {
      // (straight, from where it takes hold to the end of the way; while the way stands still, it rests there first)
      const p = await spot(css, 0, offset);
      const [dx, dy] = way.at(-1);
      const rest = Math.max(0, way.findIndex(([x, y]) => x || y)) * (ms / way.length);
      const speed = Math.max(60, Math.round((Math.hypot(dx, dy) / (ms - rest)) * 1000));
      // (a quick one is a flick: it lets go while it still moves)
      await finger({ do: "pull", x: p.x, y: p.y, tx: p.x + dx, ty: p.y + dy, s: Math.max(50, rest) / 1000, speed, end: speed > 500 ? 0 : 0.05 });
    },
    // (its keyboard is up, from the tap before; the letters themselves are put in, as a finger on its keys would be minutes)
    type: (css, text) =>
      js(`(() => { const el = document.querySelector(${JSON.stringify(css)}); el.focus(); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set; let s = el.value; for (const c of ${JSON.stringify(text)}) { s += c; set.call(el, s); el.dispatchEvent(new Event("input", { bubbles: true })); } return el.value; })()`),
    /** an app opened by its icon on the home screen: a page of its own, with no Safari round it, that lies elsewhere on the glass */
    app: async (name) => {
      const was = now?.me;
      left.add(was);
      await finger({ do: "icon", name }, 300_000);
      for (const end = Date.now() + 120_000; now?.me === was && Date.now() < end; await wait(200));
      if (now?.me === was) throw new Error(`${name} never came up`);
      await settle();
    },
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
