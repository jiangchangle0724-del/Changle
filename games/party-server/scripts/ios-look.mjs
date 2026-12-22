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

/** Boot it (GitHub's Macs take minutes for each). */
function boot(d) {
  try {
    simctl("boot", d.udid);
  } catch (e) {
    console.log(String(e).split("\n")[0]);
  }
}
function booted(d) {
  simctl("bootstatus", d.udid, "-b");
  try {
    simctl("status_bar", d.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100");
  } catch (e) {
    console.log(String(e).split("\n")[0]);
  }
}

async function wd(method, path, body) {
  const res = await fetch(`http://localhost:${PORT}${path}`, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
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
const from = Date.now();
const mins = () => `${((Date.now() - from) / 60000).toFixed(1)} min`;
boot(pad);
boot(phone);
booted(pad);
booted(phone);
console.log("booted", mins());
const driver = spawn("safaridriver", ["-p", String(PORT)], { stdio: "inherit" });
driver.on("exit", (code) => console.log("safaridriver ended", code));
for (let k = 0; ; k++) {
  if (await fetch(`http://localhost:${PORT}/status`).then((r) => r.ok, () => false)) break;
  if (k > 90) throw new Error("safaridriver never answered");
  await wait(1000);
}
console.log("safaridriver is up", mins());
/** (the pages follow the phone's language: these simulators speak English, most players' phones Chinese) */
const CHINESE = "localStorage.setItem('party:lang', 'zh')";

const errors = "return (window.__errs ??= [], window.__errs)";
try {
  const tv = await safari(pad);
  await tv.turn("LANDSCAPE");
  await tv.go(`${BASE}/party/`);
  await tv.js(CHINESE);
  await wait(1500);
  tv.shot("tv-0-start");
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
  await me.go(`${BASE}/party/`);
  await me.js(CHINESE);
  await me.go(`${BASE}/party/`);
  await wait(2500);
  me.shot("phone-0-start");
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

  // one phone by itself (the simulator has no camera: it follows along)
  await me.go(`${BASE}/party/solo`);
  const inside = (script) => me.js(`const w = document.querySelector('.solo-phone')?.contentWindow; const d = w?.document; if (!d) return false; ${script}`);
  await me.until("return !!document.querySelector('.solo-phone')?.contentDocument?.querySelector('.solo-list')", 60000);
  await me.until("return window.partyDebug.stage() !== undefined", 60000);
  await wait(4000);
  me.shot("solo-1-songs");
  await inside("d.querySelector('.pick[data-id=\"song-gangnam-style\"]').click(); return true");
  await wait(1500);
  me.shot("solo-2-sheet");
  await inside("d.querySelector('.sheet-go.is-second').click(); return true");
  await wait(6000);
  me.shot("solo-3-ready");
  await inside("d.querySelector('.solo-ready .chip').click(); return true");
  await wait(1000);
  await inside("w.partyDebug.act({ type: 'START_LEARNING', routineId: 'test-short', mode: 'dance' }); return true");
  await wait(4500);
  me.shot("solo-4-warmup");
  await inside("w.partyDebug.act({ type: 'START_DANCING' }); return true");
  await me.until("return window.partyDebug.state()?.phase === 'dancing'");
  await inside("w.__t = w.setInterval(() => w.partyDebug.tap(), 500); return true");
  await wait(8000);
  me.shot("solo-5-dance");
  await me.until("return window.partyDebug.state()?.phase === 'results'", 120000);
  await wait(4000);
  me.shot("solo-6-results");
  console.log("one phone:", JSON.stringify(await me.js("return window.partyDebug.stage()")));
  await me.quit();
  await tv.quit();
} finally {
  driver.kill();
}
process.exit(0);
