/**
 * A game played in Safari on Apple's iPhone simulator with real touches and its sound on, before it ships
 * (.github/workflows/ios-touch.yml: put the label `ios-touch` on a pull request, and a line "ios-touch: tune"
 * in its text for just that one).
 *
 * ios_look.sh photographs what a script inside the page can open. This one has a real finger on the glass
 * (ios_hand.mjs): the page may start its sound, a button under something else can't be pressed, and everything a
 * person does to get through a whole game can be done and checked. It says what it found line by line, takes
 * pictures and films, and fails when a check does. (`HAND=driver`: through the driver Apple ships with Safari
 * instead, as it was till 2026-12-24. On GitHub's Macs it needed minutes for a session, and mostly got none.)
 *
 *   node scripts/ios_touch.mjs [game ...]     (macOS with Xcode, after `npm run build`; pictures in ios-touch/)
 *
 * A game's own script is scripts/ios_touch/<game>.mjs: export default async (hand) => { ... }, with
 *   hand.open(path, { players, lang, store })   a phone just set up like this, at this address
 *   hand.tap(css, which)    hand.hold(css, ms)    hand.drag(css, [[x, y], ...], ms)
 *   hand.tap(css, which, [0.4, 0])   not on its middle: so much of its width to the right, of its height down
 *   hand.drag(css, way, ms, [0, -0.3])   the same for where it takes hold; a way that begins [0, 0], [0, 0] rests first
 *                      (the finger pulls in a straight line to the way's last place; a quick pull lets go on the move)
 *   hand.type(css, "words")   (tap the field first, as a finger would: then the keyboard is up)
 *   hand.seen(css, ms)    hand.until(code, ms)    hand.js(code)    hand.wait(ms)
 *   hand.shot(name)    hand.film(name) -> stop()    hand.check(isIt, "what it means")
 *                      (a film only when asked for, FILM=1: it slows a GitHub Mac down to nothing)
 *   hand.loud(ms)      how loud the page has been over this long (0: nothing came out)
 *   hand.fps(ms)       pictures a second over this long
 *   hand.calm(ms)      once the page draws ten of them or more (it has loaded, and has time for a finger), or after this long
 *   hand.slow(n)       from here on this page's own clock runs so many times slower (left out: as slow as the Mac): for
 *                      a game that gives ten seconds to answer, when the finger on a slow Mac takes longer than that
 *   hand.errors()      every error the page has had since it opened
 *   hand.app("name")   the app by its icon on the home screen, put there before the phone starts (`CLIP="name /path"`). What is
 *                      opened after it opens in there, so a play with it comes last
 *   hand.glass({ do: "tap", x, y })   a place on the glass itself: what the phone puts over a page (its own sheets, its prompts)
 *   hand.glass({ do: "pinch", scale: 3, speed: 2 })   two fingers about the middle of the glass (together: { scale: 0.3, speed: -2 })
 *
 * On anything but a Mac, Playwright's WebKit stands in (PLAYWRIGHT=<where it is>), to try a script out before
 * waiting for a Mac: the same engine, without the iPhone round it and without Apple's sound formats.
 */
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, loadavg, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { handOn } from "./ios_hand.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, "..");
const OUT = join(site, "ios-touch");
// (another app's own: what it has built, and the plays for it. `DIST=../tools/moneylens/dist/app PLAYS=../tools/moneylens/scripts/ios/plays`.
// An app with a server of its own has that behind the page: `BEHIND=http://127.0.0.1:8861` is asked for what is no file of `DIST`)
const DIST = resolve(process.env.DIST ?? join(site, "dist"));
const PLAYS = resolve(process.env.PLAYS ?? join(here, "ios_touch"));
const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const MAC = process.platform === "darwin";
const HAND = process.env.HAND ?? (MAC ? "finger" : "playwright");
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// how much longer everything may take (a Mac with the newest iPhone needs minutes for what another does in seconds)
const PATIENCE = Number(process.env.PATIENCE) || 1;
const began = Date.now();
const say = (...a) => {
  const line = [`${((Date.now() - began) / 1000).toFixed(0).padStart(4)}s`, ...a].join(" ");
  console.log(line);
  // (the log of a job that is cut off is lost; what it had sent up is not)
  appendFileSync(join(OUT, "said.log"), `${line}\n`);
};

/* ---------------------------------------------------------------- the site, with an ear in it */

/** First thing on every page of the runner's own copy: it keeps every error, and listens to what goes to the loudspeaker. */
const ear = () => {
  // (a page that is to think it was opened from the home screen: hand.open(path, { store: { "touch.app": "1" } }))
  if (localStorage.getItem("touch.app")) Object.defineProperty(navigator, "standalone", { value: true });
  const said = (window.touchErrors = []);
  const keep = (x) => said.length < 20 && said.push(String(x?.stack ?? x).slice(0, 400));
  addEventListener("error", (e) => (e.error || e.message) && keep(e.error ?? e.message));
  addEventListener("unhandledrejection", (e) => keep(e.reason));
  const real = console.error;
  console.error = (...x) => (keep(x.join(" ")), real(...x));
  let frames = 0;
  const frame = () => (frames++, requestAnimationFrame(frame));
  requestAnimationFrame(frame);
  window.touchFrames = () => frames;
  const ears = [];
  window.touchHeard = {
    now: () =>
      Math.max(
        0,
        ...ears.map(({ a }) => {
          const d = new Float32Array(a.fftSize);
          a.getFloatTimeDomainData(d);
          return Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length);
        }),
      ),
    /** the loudest of the last 0.7 s: a page that looks once a picture misses nothing, however few pictures a slow Mac draws */
    lately: () => {
      let most = 0;
      for (const { b } of ears) {
        const d = new Float32Array(b.fftSize);
        b.getFloatTimeDomainData(d);
        for (const x of d) most = Math.max(most, Math.abs(x));
      }
      return most;
    },
    states: () => ears.map(({ c }) => c.state),
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) {
      let e = ears.find((x) => x.c === to.context);
      if (!e) {
        e = { c: to.context, a: to.context.createAnalyser(), b: to.context.createAnalyser() };
        e.a.fftSize = 2048;
        e.b.fftSize = 32768;
        ears.push(e);
      }
      connect.call(this, e.a);
      connect.call(this, e.b);
    }
    return connect.call(this, to, ...rest);
  };
};
const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? pages(join(dir, f.name)) : f.name.endsWith(".html") ? [join(dir, f.name)] : []));
for (const at of pages(DIST)) {
  const html = readFileSync(at, "utf8");
  if (!html.includes("touchErrors")) writeFileSync(at, html.replace(/<head[^>]*>/, (m) => `${m}<script>(${ear})()</script>`));
}
// (a server worker would answer from its own cache: this copy has none)
writeFileSync(join(DIST, "touch-setup.html"), '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>.</title>');
const server = HAND === "finger" ? null : spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: site, stdio: "ignore", detached: true });
for (let k = 0; server && k < 60 && !(await fetch(`${BASE}/touch-setup.html`).then((r) => r.ok, () => false)); k++) await wait(500);

/* ---------------------------------------------------------------- an iPhone, and Safari's own driver */

// (simctl can hang for good on a Mac that has just started, and this script with it: each call says how long it took,
// and is killed outright when it takes too long)
const simctl = (...a) => {
  const t = Date.now();
  try {
    return execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: a[0] === "bootstatus" ? 900_000 : 420_000, killSignal: "SIGKILL" });
  } catch (e) {
    // (how far it was: a phone that starts for the first time says what it moves over)
    say(`simctl ${a[0]}:`, String(e.stdout ?? "").trim().split("\n").slice(-6).join(" | "));
    throw e;
  } finally {
    if (Date.now() - t > 5000) say(`simctl ${a[0]}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
};

function newestIPhone() {
  const found = [];
  for (const [runtime, devices] of Object.entries(JSON.parse(simctl("list", "devices", "available", "-j")).devices)) {
    const v = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (v) for (const d of devices) if (/^iPhone \d+( Pro)?$/.test(d.name)) found.push({ v: Number(v[1]) * 100 + Number(v[2]), ...d });
  }
  return found.sort((a, b) => a.v - b.v || a.name.localeCompare(b.name, "en", { numeric: true })).at(-1);
}

/** A page as an app on the home screen, as Safari's own "add to home screen" leaves it there: written down before the phone starts. `CLIP`: "name /path". */
function clip(d) {
  const [, title, path] = /^(.+) (\/\S*)$/.exec(process.env.CLIP ?? "") ?? [];
  if (!title) return;
  const at = join(homedir(), "Library/Developer/CoreSimulator/Devices", d.udid, "data/Library/WebClips", "C0DE0000C0DE4000A000C0DE0000C0DE.webclip");
  mkdirSync(at, { recursive: true });
  const icon = ["assets/apple-touch-icon.png", "assets/icon-180.png", "assets/icon-192.png", "apple-touch-icon.png", "icon-180.png"].map((name) => join(DIST, name)).find((one) => existsSync(one));
  if (icon) copyFileSync(icon, join(at, "icon.png"));
  for (const x of [["URL", "-string", BASE + path], ["Title", "-string", title], ["FullScreen", "-bool", "true"], ["ClassicMode", "-bool", "false"], ["IconIsPrecomposed", "-bool", "true"], ["IconIsScreenShotBased", "-bool", "false"], ["IgnoreManifestScope", "-bool", "false"], ["ConfigurationIsManaged", "-bool", "false"],
    ["IsAppClip", "-bool", "false"], ["ScenelessBackgroundLaunch", "-bool", "false"], ["Orientations", "-int", "0"], ["ApplicationBundleVersion", "-int", "1"], ["ContentMode", "-string", "UIWebClipContentModeRecommended"], ["WebClipStatusBarStyle", "-string", "UIWebClipStatusBarStyleDefault"]])
    execFileSync("defaults", ["write", join(at, "Info"), ...x]);
  say("on the home screen:", title, readdirSync(at).join(" "));
}

/** the newest iPhone there is, up, in Chinese first (as most of the site's visitors have it) */
function boot() {
  const d = newestIPhone();
  say(d.name, "iOS", d.v / 100, d.udid);
  // (written down before the phone starts: a running one that is told has to start again, and that is minutes)
  const prefs = join(homedir(), "Library/Developer/CoreSimulator/Devices", d.udid, "data/Library/Preferences");
  mkdirSync(prefs, { recursive: true });
  for (const x of [["AppleLanguages", "-array", "zh-Hans-CA", "en-CA"], ["AppleLocale", "-string", "zh_CA"]]) execFileSync("defaults", ["write", join(prefs, ".GlobalPreferences"), ...x]);
  clip(d);
  simctl("boot", d.udid);
  simctl("bootstatus", d.udid, "-b");
  say("it's up");
  return d;
}

/** Pictures and films of the glass. */
const camera = (d) => ({
  shot: async (name) => void simctl("io", d.udid, "screenshot", join(OUT, `${name}.png`)),
  film: (name) => {
    if (!process.env.FILM) return async () => {};
    const f = spawn("xcrun", ["simctl", "io", d.udid, "recordVideo", "--codec", "h264", "--force", join(OUT, `${name}.mp4`)], { stdio: "ignore" });
    return () => new Promise((r) => (f.on("exit", r), f.kill("SIGINT")));
  },
});

/** A real finger, by Apple's own test runner (ios_touch/finger), on a page that says where to press. */
async function iphone() {
  // (a Mac has several Xcodes: the newest, that isn't a beta)
  const xcode = readdirSync("/Applications").filter((x) => /^Xcode_[\d.]+\.app$/.test(x)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
  if (xcode) process.env.DEVELOPER_DIR = `/Applications/${xcode}/Contents/Developer`;
  say(execFileSync("xcodebuild", ["-version"], { encoding: "utf8" }).trim().replace("\n", " "));
  const project = ["-project", join(here, "ios_touch/finger/Finger.xcodeproj"), "-scheme", "Finger", "-derivedDataPath", join(tmpdir(), "finger")];
  const log = (name) => ["ignore", openSync(join(OUT, name), "w"), openSync(join(OUT, name), "a")];
  const built = new Promise((ok) => spawn("xcodebuild", ["build-for-testing", ...project, "-destination", "generic/platform=iOS Simulator", `ARCHS=${process.arch === "arm64" ? "arm64" : "x86_64"}`], { stdio: log("build.log") }).on("exit", ok));
  const d = boot();
  const phone = await handOn({
    dist: DIST,
    port: PORT,
    say,
    patience: PATIENCE,
    openUrl: async (url) => {
      for (let k = 0; ; k++) {
        try {
          return void simctl("openurl", d.udid, url);
        } catch (e) {
          // (a phone that has just come up may refuse the first time or two)
          say(String(e).split("\n")[0]);
          if (k > 6) throw e;
          await wait(12_000);
        }
      }
    },
  });
  if ((await built) !== 0) throw new Error(`the finger wasn't built:\n${readFileSync(join(OUT, "build.log"), "utf8").split("\n").filter((l) => /error:/.test(l)).slice(0, 12).join("\n")}`);
  say("the finger is built");
  const finger = spawn("xcodebuild", ["test-without-building", ...project, "-destination", `platform=iOS Simulator,id=${d.udid}`, "-parallel-testing-enabled", "NO"], { stdio: log("finger.log") });
  finger.on("exit", (code) => say("the finger has gone", code ?? ""));
  if (!(await phone.ready(480_000))) throw new Error("the finger never came");
  say("the finger is there");
  await phone.go(phone.blank);
  say("Safari is up");
  await phone.settle();
  return {
    ...phone,
    ...camera(d),
    shot: (name) => phone.look(join(OUT, `${name}.jpg`)),
    quit: async () => {
      await phone.end();
      finger.kill();
      simctl("shutdown", d.udid);
    },
  };
}

/** Through Safari's own driver (HAND=driver). */
async function driven() {
  const d = boot();
  // Safari's first start shows its own welcome: over with on an empty page (a phone that has just come up may refuse the
  // first time or two; if it never takes it, the driver opens Safari itself)
  for (let k = 0; k < 6; k++) {
    try {
      simctl("openurl", d.udid, `${BASE}/touch-setup.html`);
      break;
    } catch (e) {
      say(String(e).split("\n")[0]);
      await wait(15_000);
    }
  }
  await wait(20000);
  // (an iPhone just started looks through itself for minutes, and Safari's driver gives up on it meanwhile: wait for quiet)
  for (const end = Date.now() + 600_000; Date.now() < end; await wait(12_000)) {
    say("load", loadavg()[0].toFixed(0));
    if (loadavg()[0] < 5) break;
  }
  say("booted");

  const DRIVER = 4723;
  const driver = spawn("safaridriver", ["-p", String(DRIVER), "--diagnose"], { stdio: "inherit" });
  // (a page that draws slowly keeps the driver waiting: a minute is enough for anything here, but for the first session)
  const wd = async (method, path, body, most = 60_000) => {
    const res = await fetch(`http://localhost:${DRIVER}${path}`, { signal: AbortSignal.timeout(most), method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const { value } = await res.json();
    if (!res.ok) throw new Error(`${value?.error}: ${value?.message}`);
    return value;
  };
  for (let k = 0; k < 60 && !(await fetch(`http://localhost:${DRIVER}/status`).then((r) => r.ok, () => false)); k++) await wait(1000);
  // (eager: go on when the page is there, not when its last picture is)
  const want = { browserName: "Safari", platformName: "iOS", pageLoadStrategy: "eager", "safari:useSimulator": true };
  let session;
  const this1 = { ...want, "safari:deviceUDID": d.udid };
  for (const caps of [this1, want, this1, want, this1]) {
    try {
      session = await wd("POST", "/session", { capabilities: { alwaysMatch: caps } }, 180_000);
      break;
    } catch (e) {
      say("no session:", e.message);
      simctl("io", d.udid, "screenshot", join(OUT, `no-session-${Date.now() - began}.png`));
      await wait(5000);
    }
  }
  if (!session) throw new Error("Safari on the simulator wouldn't be driven");
  say("driving", JSON.stringify(session.capabilities));
  const s = `/session/${session.sessionId}`;
  const all = async (css) => (await wd("POST", `${s}/elements`, { using: "css selector", value: css })).map((x) => Object.values(x)[0]);
  const ELEMENT = "element-6066-11e4-a52e-4f735466cecf";
  const finger = (el, moves, [x, y] = [0, 0]) =>
    wd("POST", `${s}/actions`, {
      actions: [{ type: "pointer", id: "finger", parameters: { pointerType: "touch" }, actions: [{ type: "pointerMove", duration: 0, origin: { [ELEMENT]: el }, x, y }, { type: "pointerDown", button: 0 }, ...moves, { type: "pointerUp", button: 0 }] }],
    });
  return {
    go: (url) => wd("POST", `${s}/url`, { url }),
    js: (code) => wd("POST", `${s}/execute/sync`, { script: `return (${code})`, args: [] }),
    tap: async (css, i, off) => {
      const el = (await all(css)).at(i);
      if (!el) throw new Error(`nothing at ${css} [${i}]`);
      if (!off) return void (await wd("POST", `${s}/element/${el}/click`, {}));
      const r = await wd("GET", `${s}/element/${el}/rect`);
      await finger(el, [{ type: "pause", duration: 70 }], [Math.round(off[0] * r.width), Math.round(off[1] * r.height)]);
    },
    type: async (css, text) => void (await wd("POST", `${s}/element/${(await all(css))[0]}/value`, { text })),
    hold: async (css, ms) => finger((await all(css))[0], [{ type: "pause", duration: ms }]),
    drag: async (css, way, ms, off = [0, 0]) => {
      const el = (await all(css))[0];
      const r = await wd("GET", `${s}/element/${el}/rect`);
      const [ox, oy] = [Math.round(off[0] * r.width), Math.round(off[1] * r.height)];
      await finger(el, way.map(([x, y]) => ({ type: "pointerMove", duration: Math.round(ms / way.length), origin: { [ELEMENT]: el }, x: x + ox, y: y + oy })), [ox, oy]);
    },
    ...camera(d),
    quit: async () => {
      await Promise.race([wd("DELETE", s).catch(() => {}), wait(8000)]);
      driver.kill();
      simctl("shutdown", d.udid);
    },
  };
}

/** Anything but a Mac: Playwright's WebKit, the size of an iPhone. */
async function webkitPage() {
  const { webkit, devices } = await import(process.env.PLAYWRIGHT ?? "playwright").then((m) => m.default ?? m);
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } : undefined;
  const b = await webkit.launch({ proxy });
  const fresh = async () => (await b.newContext({ ...devices["iPhone 13"], locale: "zh-CN" })).newPage();
  return { b, pg: await fresh(), fresh };
}

/** The whole of the finger's way of working, tried out without a Mac (HAND=finger on Linux): only the finger is Playwright's. */
async function rehearsal() {
  let { b, pg, fresh } = await webkitPage();
  const phone = await handOn({ dist: DIST, port: PORT, say, openUrl: (url) => pg.goto(url, { waitUntil: "commit" }) });
  let on = true;
  void (async () => {
    for (; on; await wait(60)) {
      const w = phone.wanted.shift();
      if (!w) continue;
      if (w.do === "tap") await pg.touchscreen.tap(w.x, w.y);
      // (no home screen here: the page thinks that it was opened from one, and as there it has nothing that Safari has, no sign-in either)
      if (w.do === "icon") {
        pg = await fresh();
        await pg.addInitScript(() => localStorage.setItem("touch.app", "1"));
        await pg.goto(BASE + (process.env.CLIP ?? "/").replace(/^.* (?=\/)/, ""), { waitUntil: "commit" });
      }
      // (Playwright has one finger: the page is told of two by hand, which zooms nothing by itself)
      if (w.do === "pinch")
        await pg.evaluate(async (scale) => {
          const [x, y] = [innerWidth / 2, innerHeight / 2], on = document.elementFromPoint(x, y);
          const two = (apart) => document.createTouchList(...[-1, 1].map((side, id) => document.createTouch(window, on, id + 1, x + (side * apart) / 2 + scrollX, y + scrollY, x + (side * apart) / 2, y)));
          const tell = (type, touches) => on.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches: touches }));
          tell("touchstart", two(60));
          for (let k = 1; k <= 10; k++) await new Promise((r) => setTimeout(r, 30)), tell("touchmove", two(60 + (60 * (scale - 1) * k) / 10));
          tell("touchend", document.createTouchList());
        }, w.scale).catch(() => {});
      if (w.do === "hold" || w.do === "pull") {
        // (Playwright's finger only taps: the page is told of a mouse, and by hand of a finger beside it, which scrolls nothing)
        const told = (type, x, y) => pg.evaluate(([type, x, y]) => {
          const at = (window.touchOn = type === "touchstart" ? document.elementFromPoint(x, y) : window.touchOn);
          if (!at) return;
          // (this engine still makes them the old way)
          const one = document.createTouch(window, at, 1, x + scrollX, y + scrollY, x, y), all = document.createTouchList(one), none = document.createTouchList();
          const left = type === "touchend" ? none : all;
          at.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: left, targetTouches: left, changedTouches: all }));
        }, [type, x, y]).catch(() => {});
        await pg.mouse.move(w.x, w.y);
        await pg.mouse.down();
        await told("touchstart", w.x, w.y);
        await wait(w.s * 1000);
        const steps = w.do === "pull" ? 10 : 0;
        let [x, y] = [w.x, w.y];
        for (let k = 1; k <= steps; k++) {
          await wait(((Math.hypot(w.tx - w.x, w.ty - w.y) / w.speed) * 1000) / steps);
          [x, y] = [w.x + ((w.tx - w.x) * k) / steps, w.y + ((w.ty - w.y) * k) / steps];
          await pg.mouse.move(x, y);
          await told("touchmove", x, y);
        }
        if (w.end) await wait(w.end * 1000);
        await told("touchend", x, y);
        await pg.mouse.up();
      }
      phone.did(w.id);
    }
  })();
  await phone.go(phone.blank);
  await phone.settle();
  return { ...phone, shot: (name) => pg.screenshot({ path: join(OUT, `${name}.png`) }), film: () => async () => {}, quit: async () => (await phone.end(), (on = false), b.close()) };
}

async function standIn() {
  const { b, pg } = await webkitPage();
  const touch = async (css, way, ms, off = [0, 0]) => {
    const r = await pg.locator(css).first().boundingBox();
    const [x, y] = [r.x + r.width * (0.5 + off[0]), r.y + r.height * (0.5 + off[1])];
    await pg.mouse.move(x, y);
    await pg.mouse.down();
    for (const [dx, dy] of way) await wait(ms / way.length), await pg.mouse.move(x + dx, y + dy);
    if (!way.length) await wait(ms);
    await pg.mouse.up();
  };
  return {
    go: (url) => pg.goto(url),
    js: (code) => pg.evaluate(code),
    tap: async (css, i, off) => {
      const all = pg.locator(css);
      const one = all.nth(i < 0 ? (await all.count()) + i : i);
      const r = off && (await one.boundingBox());
      await one.click({ timeout: 5000, ...(r ? { position: { x: r.width * (0.5 + off[0]), y: r.height * (0.5 + off[1]) } } : {}) });
    },
    type: (css, text) => pg.locator(css).first().pressSequentially(text),
    hold: (css, ms) => touch(css, [], ms),
    drag: touch,
    shot: (name) => pg.screenshot({ path: join(OUT, `${name}.png`) }),
    film: () => async () => {},
    quit: () => b.close(),
  };
}

/* ---------------------------------------------------------------- the hand */

// whatever hangs, what was found so far is still told: after 30 minutes this says so and ends (the step in the
// workflow is cut off soon after, and what is in ios-touch/ still goes up)
setTimeout(() => (say("out of time"), process.exit(1)), 30 * 60_000).unref();
let bad = 0;
let phone;
const check = (isIt, what) => {
  say(isIt ? "ok  " : "FAIL", what);
  if (isIt) return true;
  bad++;
  // (what the page had felt of the last presses: a miss, a long press, a click that never came)
  phone?.js("window.touchStory?.() ?? []").then(
    (s) => s.length && say("     the last presses:", s.join(" | ")),
    () => {},
  );
  return false;
};
const names = ["阿强", "小美", "老王", "Kelly", "大卫", "思思", "Tom"];
const games = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(PLAYS).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4));

try {
  phone = HAND === "driver" ? await driven() : HAND === "finger" ? await (MAC ? iphone() : rehearsal()) : await standIn();
  for (const game of games) {
    const { default: play } = await import(pathToFileURL(join(PLAYS, `${game}.mjs`)).href);
    say(`---- ${game}`);
    const hand = {
      say,
      wait,
      check,
      js: phone.js,
      hold: phone.hold,
      drag: phone.drag,
      type: phone.type,
      tap: (css, which = 0, off) => phone.tap(css, which, off),
      shot: (name) => phone.shot(`${game}-${name}`),
      film: (name) => phone.film(`${game}-${name}`),
      app: (name) => (phone.app ? phone.app(name) : phone.go(`${BASE}${(process.env.CLIP ?? "").replace(/^.* (?=\/)/, "")}`)),
      glass: async (what) => void (await phone.finger?.(what, 180_000)),
      async open(path, { players = 0, lang = "zh", store = {} } = {}) {
        await phone.go(`${BASE}/touch-setup.html`);
        const settings = { lang, players: names.slice(0, players).map((name, i) => ({ id: `p${i}`, name })), sound: true, music: false, customPenalty: "" };
        await phone.js(`(() => { localStorage.clear(); sessionStorage.setItem("lazysusan.entered", "1"); const all = ${JSON.stringify({ "lazysusan.settings.v1": settings, "changle.hint.rotate.off": "1", "changle.hint.toolbar.off": "1", ...store })}; for (const k in all) localStorage.setItem(k, typeof all[k] === "string" ? all[k] : JSON.stringify(all[k])); return 1; })()`);
        await phone.go(BASE + path);
      },
      seen: (css, ms) => hand.until(`!!document.querySelector(${JSON.stringify(css)})`, ms),
      async until(code, ms = 10000) {
        // (three looks at least: a slow Mac may need all that time for one answer)
        for (let k = 0, end = Date.now() + ms * PATIENCE; k < 3 || Date.now() < end; k++, await wait(120)) if (await phone.js(code).catch(() => false)) return true;
        return false;
      },
      async fps(ms = 1500) {
        const [n, t] = [await phone.js("window.touchFrames()"), Date.now()];
        await wait(ms);
        return Math.round(((await phone.js("window.touchFrames()")) - n) / ((Date.now() - t) / 1000));
      },
      async calm(ms = 12000) {
        let fps = 0;
        // (a page that says nothing for half a minute is as busy as can be, and that's no reason to give up)
        for (let k = 0, end = Date.now() + ms * PATIENCE; k < 3 || Date.now() < end; k++) if ((fps = await hand.fps(700).catch(() => 0)) >= 10) return true;
        say("still busy:", fps, "pictures a second");
        return false;
      },
      async loud(ms = 1500) {
        let most = 0;
        for (const end = Date.now() + ms; Date.now() < end; await wait(60)) most = Math.max(most, await phone.js("window.touchHeard ? touchHeard.now() : 0"));
        return Math.round(most * 1000) / 1000;
      },
      slow: (n = MAC ? PATIENCE : 2) => phone.js(`window.touchSlow?.(${n})`),
      errors: () => phone.js("window.touchErrors ?? ['the page never loaded']"),
    };
    try {
      await play(hand);
    } catch (e) {
      check(false, `${game}: ${e.stack ?? e}`);
      await hand.shot("stopped-here").catch(() => {});
      say("errors on the page:", JSON.stringify(await hand.errors().catch(() => [])));
    }
  }
} catch (e) {
  check(false, String(e.stack ?? e));
} finally {
  await phone?.quit().catch(() => {});
  try {
    if (server) process.kill(-server.pid);
  } catch {
    /* gone already */
  }
}
say(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
