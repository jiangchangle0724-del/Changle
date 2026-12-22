// The pages in Apple's own Safari: an iPad simulator as the TV and an iPhone simulator as the host's
// phone, played through a short dance and photographed (.github/workflows/party-look.yml runs it, on a
// Mac: put the label `party-look` on a pull request; the pictures are the run's artifact). Chromium on
// Linux can't show what only Safari gets wrong. The Worker must be running with ALLOW_TEST_SETTINGS.
//   BASE=http://127.0.0.1:8787 node scripts/ios-look.mjs     pictures land in ios-look/
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:8787";
const OUT = "ios-look";
const PORT = 4723;
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const simctl = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

/** The newest simulator whose name fits. */
function newest(fits) {
  const found = [];
  for (const [runtime, devices] of Object.entries(JSON.parse(simctl("list", "devices", "available", "-j")).devices)) {
    const v = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (v) for (const d of devices) if (fits.test(d.name)) found.push({ v: Number(v[1]) * 100 + Number(v[2]), ...d });
  }
  found.sort((a, b) => a.v - b.v || a.name.localeCompare(b.name, "en", { numeric: true }));
  return found.at(-1);
}

/** Boot it in Chinese, as most players' phones are. */
function boot(d) {
  const tries = (f) => {
    try {
      f();
    } catch (e) {
      console.log(String(e).split("\n")[0]);
    }
  };
  tries(() => simctl("boot", d.udid));
  simctl("bootstatus", d.udid, "-b");
  tries(() => simctl("spawn", d.udid, "defaults", "write", "Apple Global Domain", "AppleLanguages", "-array", "zh-Hans-CA", "en-CA"));
  tries(() => simctl("shutdown", d.udid));
  tries(() => simctl("boot", d.udid));
  simctl("bootstatus", d.udid, "-b");
  tries(() => simctl("status_bar", d.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100"));
}

async function wd(method, path, body) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const { value } = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${value?.error} ${value?.message}`);
  return value;
}

/** Safari on one simulator. */
async function safari(d) {
  const { sessionId } = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "Safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": d.udid } } });
  const s = `/session/${sessionId}`;
  const find = async (css) => Object.values(await wd("POST", `${s}/element`, { using: "css selector", value: css }))[0];
  return {
    go: (url) => wd("POST", `${s}/url`, { url }),
    js: (script, ...args) => wd("POST", `${s}/execute/sync`, { script, args }),
    tap: async (css) => wd("POST", `${s}/element/${await find(css)}/click`, {}),
    until: async (script, ms = 30000) => {
      for (const end = Date.now() + ms; Date.now() < end; await wait(300)) if (await wd("POST", `${s}/execute/sync`, { script, args: [] })) return true;
      console.log(`never: ${script}`);
      return false;
    },
    shot: (name) => {
      simctl("io", d.udid, "screenshot", `${OUT}/${name}.png`);
      console.log(name);
    },
    turn: (orientation) => wd("POST", `${s}/orientation`, { orientation }).catch((e) => console.log(String(e))),
    quit: () => wd("DELETE", s),
  };
}

const pad = newest(/^iPad (Air|Pro)/);
const phone = newest(/^iPhone \d+( Pro)?$/);
console.log(pad?.name, pad?.v, "·", phone?.name, phone?.v);
boot(pad);
boot(phone);
const driver = spawn("safaridriver", ["-p", String(PORT)], { stdio: "inherit" });
await wait(3000);

const errors = "return (window.__errs ??= [], window.__errs)";
try {
  const tv = await safari(pad);
  await tv.turn("LANDSCAPE");
  await tv.go(`${BASE}/party/screen`);
  await tv.js('window.__errs = []; addEventListener("error", (e) => __errs.push(String(e.message)));');
  await tv.until("return /^#[A-Z0-9]{4}$/.test(location.hash)");
  const code = (await tv.js("return location.hash")).slice(1);
  await tv.until("return window.partyDebug.stage() !== undefined", 60000);
  console.log("the TV's stage:", JSON.stringify(await tv.js("return window.partyDebug.stage()")));
  await wait(4000);
  tv.shot("tv-1-asks-for-a-tap");
  await tv.tap("body");
  await wait(2500);
  tv.shot("tv-2-lobby");

  const me = await safari(phone);
  await me.go(`${BASE}/party/r/${code}`);
  await wait(2500);
  me.shot("phone-1-join");
  await me.tap("form button[type=submit]");
  await me.until("return !!document.querySelector('.room-line')");
  await wait(2500);
  me.shot("phone-2-lobby");
  // two friends without phones of their own: their sockets, from here
  for (const [i, name] of ["小美", "Bob"].entries()) {
    const ws = new WebSocket(`${BASE.replace("http", "ws")}/party/api/rooms/${code}/ws?${new URLSearchParams({ role: "player", id: `friend${i}abcdefgh`, name, look: String(3 + i * 6), lang: "zh" })}`);
    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({ t: "how", how: "hand" }));
      ws.send(JSON.stringify({ t: "want", id: i ? "song-gee" : "song-ymca" }));
      let e = 0;
      setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: "pulse", e: (e = e ? 0 : 0.8) })), 700);
    });
  }
  await wait(3500);
  tv.shot("tv-3-lobby-people");
  await me.js("document.querySelector('.pick[data-id=\"song-gangnam-style\"]').scrollIntoView({ block: 'center' })");
  await wait(700);
  me.shot("phone-3-songs");
  await me.tap('.pick[data-id="song-gangnam-style"]');
  await wait(1200);
  me.shot("phone-4-sheet");
  await me.js("history.back()");
  await wait(800);
  await me.js("window.partyDebug.act({ type: 'START_LEARNING', routineId: 'test-short', mode: 'dance' })");
  await wait(2200);
  tv.shot("tv-4-title");
  await wait(6000);
  tv.shot("tv-5-warmup");
  me.shot("phone-5-dance");
  await me.js("window.partyDebug.act({ type: 'START_DANCING' })");
  await tv.until("return window.partyDebug.state()?.phase === 'dancing'");
  await me.js("window.__t = setInterval(() => window.partyDebug.tap(), 500)");
  await wait(9000);
  tv.shot("tv-6-dance");
  me.shot("phone-6-dance");
  await tv.until("return window.partyDebug.state()?.phase === 'results'", 120000);
  await wait(4500);
  tv.shot("tv-7-results");
  me.shot("phone-7-results");
  await me.tap(".share-btn");
  await wait(3500);
  me.shot("phone-8-card");
  console.log("the TV: ", JSON.stringify(await tv.js("return window.partyDebug.stage()")), JSON.stringify(await tv.js(errors)));
  await me.go(`${BASE}/party/moves`);
  await wait(6000);
  me.shot("phone-9-moves");
  await me.quit();
  await tv.quit();
} finally {
  driver.kill();
}
process.exit(0);
