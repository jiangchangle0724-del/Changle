// The pages in Apple's own Safari: this Mac's Safari as the TV, and an iPhone simulator, first as the
// host's phone and then by itself (/party/solo), played through a short dance and photographed.
// .github/workflows/party-look.yml runs it: put the label `party-look` on a pull request; the pictures
// are the run's artifact. Chromium on Linux can't show what only Safari gets wrong.
//
// Nobody can tap a simulator from here, so pages built with LOOK=1 carry a script that plays them
// (ios-look-page.js, a scene a visit). It says when there's something to photograph by asking the
// server for /party/mark/<name>, and this reads the server's log.
//   LOOK=1 npx wrangler dev --var ALLOW_TEST_SETTINGS:1 --port 8787 > wrangler.log 2>&1 &
//   node scripts/ios-look.mjs       pictures land in ios-look/
// On anything but a Mac, Playwright's WebKit stands in for both (`npx playwright install webkit`): the
// same engine as Safari's without the iPhone around it, in two minutes rather than an hour's wait.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:8787";
const OUT = "ios-look";
const LOG = process.env.LOG ?? "wrangler.log";
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
const say = (...a) => console.log(`${((Date.now() - began) / 60000).toFixed(1)} min`, ...a);

for (let k = 0; ; k++) {
  if (await fetch(`${BASE}/party/look.js`).then((r) => r.ok && fetch(`${BASE}/party/solo`)).then((r) => r.ok, () => false)) break;
  if (k > 60) throw new Error("no pages that play themselves: was the server started with LOOK=1?");
  await wait(1000);
}

// ---------- a Mac: the simulator, and its own Safari
const simctl = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

function newestIPhone() {
  const found = [];
  for (const [runtime, devices] of Object.entries(JSON.parse(simctl("list", "devices", "available", "-j")).devices)) {
    const v = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (v) for (const d of devices) if (/^iPhone \d+( Pro)?$/.test(d.name)) found.push({ v: Number(v[1]) * 100 + Number(v[2]), ...d });
  }
  return found.sort((a, b) => a.v - b.v || a.name.localeCompare(b.name, "en", { numeric: true })).at(-1);
}

async function simulator() {
  const d = newestIPhone();
  say(d.name, d.v);
  simctl("boot", d.udid);
  simctl("bootstatus", d.udid, "-b");
  try {
    simctl("status_bar", d.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100");
  } catch (e) {
    say(String(e).split("\n")[0]);
  }
  say("booted");
  // (Safari's first start shows its own welcome: over with on a page of no interest. A phone that has just come up
  // may refuse the first time or two)
  for (let k = 0; ; k++) {
    try {
      simctl("openurl", d.udid, `${BASE}/party/licences.txt`);
      break;
    } catch (e) {
      say(String(e).split("\n")[0]);
      if (k > 6) throw e;
      await wait(15000);
    }
  }
  await wait(30000);
  return {
    open: (url) => void simctl("openurl", d.udid, url),
    shot: (name) => void simctl("io", d.udid, "screenshot", `${OUT}/${name}.png`),
    film: (name) => {
      const f = spawn("xcrun", ["simctl", "io", d.udid, "recordVideo", "--codec", "h264", "--force", `${OUT}/${name}.mp4`], { stdio: "ignore" });
      return () => new Promise((r) => (f.on("exit", r), f.kill("SIGINT")));
    },
  };
}

async function macSafari() {
  const PORT = 4723;
  const driver = spawn("safaridriver", ["-p", String(PORT)], { stdio: "inherit" });
  const wd = async (method, path, body) => {
    const res = await fetch(`http://localhost:${PORT}${path}`, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const { value } = await res.json();
    if (!res.ok) throw new Error(`${method} ${path}: ${value?.error} ${value?.message}`);
    return value;
  };
  for (let k = 0; k < 60 && !(await fetch(`http://localhost:${PORT}/status`).then((r) => r.ok, () => false)); k++) await wait(1000);
  const { sessionId } = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "Safari" } } });
  const s = `/session/${sessionId}`;
  await wd("POST", `${s}/window/rect`, { x: 0, y: 0, width: 1600, height: 1000 }).catch((e) => say(String(e)));
  // (a window behind another isn't drawn: Safari stops its frames, and the picture is the page's bare background)
  const forward = () => {
    try {
      execFileSync("open", ["-a", "Safari"], { stdio: "inherit" });
    } catch (e) {
      say(String(e).split("\n")[0]);
    }
  };
  forward();
  return {
    forward,
    /** is it being drawn: how many frames in two seconds, and does Safari think anyone sees it */
    drawn: () => wd("POST", `${s}/execute/async`, { script: "const done = arguments[arguments.length - 1]; let n = 0; const f = () => (n++, requestAnimationFrame(f)); requestAnimationFrame(f); setTimeout(() => done(`${n} frames in 2 s, ${document.visibilityState}, ${document.hasFocus() ? '' : 'not '}in front, ${innerWidth}x${innerHeight}`), 2000);", args: [] }),
    open: (url) => wd("POST", `${s}/url`, { url }),
    js: (code) => wd("POST", `${s}/execute/sync`, { script: `return (${code})`, args: [] }),
    click: async () => {
      const el = Object.values(await wd("POST", `${s}/element`, { using: "css selector", value: "body" }))[0];
      await wd("POST", `${s}/element/${el}/click`, {});
    },
    shot: async (name) => writeFileSync(`${OUT}/${name}.png`, Buffer.from(await wd("GET", `${s}/screenshot`), "base64")),
    quit: () => wd("DELETE", s).finally(() => driver.kill()),
  };
}

// ---------- anything else: Playwright's WebKit stands in for both
async function standIns() {
  const { webkit, devices } = await import(process.env.PLAYWRIGHT ?? "playwright").then((m) => m.default ?? m);
  const b = await webkit.launch();
  const mine = await (await b.newContext({ ...devices["iPhone 13"], locale: "en-CA" })).newPage();
  const big = await (await b.newContext({ viewport: { width: 1600, height: 900 }, locale: "zh-CN" })).newPage();
  return [
    { open: (url) => void mine.goto(url).catch(() => {}), shot: (name) => mine.screenshot({ path: `${OUT}/${name}.png` }), film: () => async () => {} },
    { forward: () => {}, drawn: async () => "", open: (url) => big.goto(url), js: (code) => big.evaluate(code), click: () => big.mouse.click(800, 450), shot: (name) => big.screenshot({ path: `${OUT}/${name}.png` }), quit: () => b.close() },
  ];
}

const [phone, tv] = process.platform === "darwin" ? [await simulator(), await macSafari()] : await standIns();
say("ready");

// ---------- the marks in the server's log
let read = readFileSync(LOG, "utf8").length;
const marks = [];
function newMarks() {
  const text = readFileSync(LOG, "utf8");
  for (const [, name] of text.slice(read).matchAll(/\/party\/mark\/([\w%.-]+)/g)) marks.push(decodeURIComponent(name));
  read = text.length;
}
/** One scene in the phone's page, from its start to its end: a picture at each mark (`also`: what the TV does then). */
async function play(scene, url, seconds, also = {}) {
  say(`${scene}…`);
  phone.open(`${BASE}${url}${url.includes("?") ? "&" : "?"}look=${scene}`);
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(150)) {
    newMarks();
    while (marks.length) {
      const name = marks.shift();
      if (name === `done-${scene}`) return;
      if (/^(never|error)/.test(name)) {
        say("!!", name);
        continue;
      }
      await wait(500);
      await phone.shot(name);
      await also[name]?.();
      say(name);
    }
  }
  say(`${scene}: out of time`);
  await phone.shot(`${scene}-out-of-time`);
}
/** Until this is so on the TV's page. */
async function onTv(code, ms = 40000) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(300)) if (await tv.js(code).catch(() => false)) return true;
  say("never on the TV:", code);
  return false;
}

try {
  await play("start", "/party/", 60);

  await tv.open(`${BASE}/party/screen?gl=any`);
  await onTv("/^#[A-Z0-9]{4}$/.test(location.hash)");
  const code = (await tv.js("location.hash")).slice(1);
  await onTv("window.partyDebug.stage() !== undefined", 90000);
  say("the TV's stage:", JSON.stringify(await tv.js("window.partyDebug.stage()")));
  say("the TV's page:", await tv.drawn().catch(String));
  if (process.platform === "darwin") execFileSync("screencapture", ["-x", `${OUT}/mac.png`], { stdio: "inherit" });
  await wait(3000);
  await tv.shot("tv-1-asks");
  await tv.click();
  await wait(3000);
  await tv.shot("tv-2-lobby");
  await play("host", `/party/join?code=${code}`, 320, {
    "phone-2-lobby": () => tv.shot("tv-3-somebody"),
    "phone-4b-feet": () => tv.shot("tv-3b-feet"),
    "phone-4c-hands": () => tv.shot("tv-3c-hands"),
    "phone-5-warmup": () => tv.shot("tv-4-warmup"),
    "phone-6-dance": () => tv.shot("tv-5-dance"),
    "phone-7-results": () => tv.shot("tv-6-results"),
  });
  say("the TV's stage:", JSON.stringify(await tv.js("window.partyDebug.stage()")));

  const cut = phone.film("solo");
  await wait(1500);
  await play("solo", "/party/solo?gl=any", 360);
  await cut();
  await play("act", `/party/act?gl=any&dance=song-gangnam-style&who=${encodeURIComponent("小明,Ann,大熊")}`, 200);
  await tv.open(`${BASE}/party/act?tv&gl=any&quick&lang=zh&dance=song-hai-cao-wu&who=${encodeURIComponent("小明,Ann,大熊,小雨,Cathy")}`);
  await onTv("window.partyDebug?.step() === 'dance' || window.partyDebug?.step() === 'cue'", 60000);
  await wait(9000);
  await tv.shot("tv-7-act");
  await play("moves", "/party/moves", 60);
} finally {
  await Promise.race([tv.quit().catch(() => {}), wait(10000)]);
}
say("done");
process.exit(0);
