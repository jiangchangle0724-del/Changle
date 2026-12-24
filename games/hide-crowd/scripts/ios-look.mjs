#!/usr/bin/env node
// The game in a real iPhone's Safari (Apple's simulator), before it ships: a round with friends, the map, 今日一关 and the
// four places, photographed, with how many pictures a second it draws, how long a punch takes there, and what the
// phone still holds on to after round upon round. Chromium and WebKit on Linux can't show what only the phone does:
// its bars, its safe edges, its fonts, its graphics. (Not its shadows: the simulator's own graphics chip can't compare
// depths, so they have hard edges there. src/client/ui/softShadows.ts)
//
// Put the label `ios-hide` on a pull request and it runs (.github/workflows/hide-crowd-ios.yml); the pictures and
// what it measured are that run's artifact and its log. By hand, on a Mac with Xcode:
//
//   LOOK=1 npx wrangler dev --port 8787 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --var STANDALONE:1 &
//   node scripts/ios-look.mjs up        upright, as most phones are held (a round lies on its side: src/client/turned.ts)
//   node scripts/ios-look.mjs side      and held sideways
//
// Nobody can tap in the simulator: a build with LOOK=1 carries scripts/ios-look-page.js, which taps for itself and
// asks for /hide/mark/<name> when it wants its picture taken. A small door in front of the server hears that, takes
// the picture and only then answers. On anything but a Mac, Playwright's WebKit (or, with STAND_IN=chromium, its
// Chromium) stands in, to see that the script itself works. (After 抓紧了's, games/hang-on/scripts/ios-look.mjs.)
import { execFile } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import { promisify } from "node:util";

const SERVER = process.env.SERVER ?? "http://127.0.0.1:8787";
const OUT = "ios-look";
const SIDE = process.argv[2] === "side";
const AS = SIDE ? "side" : "up";
/** (each way its own: the one before may still be on its way out) */
const DOOR = Number(process.env.DOOR ?? (SIDE ? 8792 : 8791));
/** (what the phone opens) */
const BASE = `http://127.0.0.1:${DOOR}`;
/** it stops by itself after this, so that what it has reaches the artifact */
const MINUTES = Number(process.env.MINUTES ?? 22);
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const began = Date.now();
const say = (...words) => {
  const line = `${((Date.now() - began) / 1000).toFixed(0).padStart(4)}s ${words.join(" ")}`;
  console.log(line);
  appendFileSync(`${OUT}/log.txt`, `${line}\n`);
};
const late = () => Date.now() - began > MINUTES * 60_000;

for (let k = 0; ; k++) {
  const page = await fetch(`${SERVER}/hide/practice`).then((answer) => (answer.ok ? answer.text() : ""), () => "");
  if (page.includes("/hide/look.js")) break;
  if (k > 90) throw new Error("no page that walks itself: was the server started with LOOK=1?");
  await wait(1000);
}

/**
 * A command, and what it says. Never the kind that waits (execFileSync): the page's line to the room goes through the
 * door in this very process, and for as long as a picture took (up to minutes on a busy Mac) nothing came through:
 * the first walk's round was all 正在重新连接 (2026-12-24).
 */
const run = async (command, words, ms) => (await promisify(execFile)(command, words, { encoding: "utf8", timeout: ms, maxBuffer: 32_000_000 })).stdout;
const simctl = (...words) => run("xcrun", ["simctl", ...words], words[0] === "bootstatus" ? 600_000 : 240_000);

/** The newest iPhone on this Mac, a Pro if there is one. */
async function newest() {
  const found = [];
  for (const [runtime, devices] of Object.entries(JSON.parse(await simctl("list", "devices", "available", "-j")).devices)) {
    const version = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (version) for (const device of devices) if (/^iPhone \d+( Pro)?$/.test(device.name)) found.push({ ios: Number(version[1]) * 100 + Number(version[2]), ...device });
  }
  return found.sort((a, b) => a.ios - b.ios || a.name.localeCompare(b.name, "en", { numeric: true })).at(-1);
}

/** (a phone that has only just started is busy, and says it took too long) */
async function openUrl(udid, url) {
  for (let k = 1; ; k++) {
    try {
      return void (await simctl("openurl", udid, url));
    } catch (error) {
      if (k === 12) throw error;
      say(`it didn't open (${k}), again in ten seconds`);
      await wait(10_000);
    }
  }
}

/** What the page says while something of ours is going on (the scene that's on now, or the turning). */
let heard = async () => {};

async function iphone() {
  const phone = await newest();
  say(phone.name, "iOS", phone.ios, phone.state);
  if (phone.state !== "Booted") {
    await simctl("boot", phone.udid);
    await simctl("bootstatus", phone.udid, "-b");
    say("it's on");
    try {
      await simctl("status_bar", phone.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100");
    } catch (error) {
      say(String(error).split("\n")[0]);
    }
    // (Safari's own welcome, the first time: over a page that doesn't matter)
    await openUrl(phone.udid, `${BASE}/hide/licences.txt`);
    await wait(25_000);
    for (let k = 0; k < 15; k++) {
      if (Number((await run("sysctl", ["-n", "vm.loadavg"], 30_000)).split(" ")[1]) < 6) break;
      await wait(6_000);
    }
    say("and quiet");
  }
  return {
    open: (url) => openUrl(phone.udid, url),
    async shot(name) {
      try {
        await simctl("io", phone.udid, "screenshot", `${OUT}/${name}.png`);
      } catch (error) {
        say(`${name}: no picture`, String(error).split("\n")[0]);
      }
    },
    /** What Safari's pages and its graphics take up on the phone (its programs run on this Mac as any other does). */
    async memory() {
      const said = [];
      for (const row of (await run("ps", ["-axo", "pid=,command="], 30_000)).split("\n")) {
        const [, pid, kind] = /^\s*(\d+)\s.*CoreSimulator.*com\.apple\.WebKit\.(WebContent|GPU)/.exec(row) ?? [];
        if (!pid) continue;
        const [, size] = /Footprint:\s*([\d.]+ \w+)/i.exec(await run("sudo", ["-n", "footprint", pid], 60_000).catch((error) => String(error.stderr || error))) ?? [];
        said.push(`${kind === "GPU" ? "graphics" : "page"} ${size ?? "?"}`);
      }
      return said.sort().join(", ");
    },
    /**
     * On its side. simctl can't turn a phone: the simulator's window remembers which way each was, so it's written
     * down as sideways before the window opens; and the menu (Device, Rotate Left) if that didn't do.
     */
    async turn() {
      let size = "";
      const before = heard;
      heard = async (name) => void (name.startsWith("way-") && (size = name.slice(4)));
      const wide = async (seconds) => {
        size = "";
        let is = false;
        for (let k = 0; k < seconds && !is; k++) {
          await wait(1000);
          const [w, h] = size.split("x").map(Number);
          is = w > h;
        }
        say(`the page says it's ${size || "(nothing)"}`);
        return is;
      };
      try {
        await run("defaults", ["write", "com.apple.iphonesimulator", "DevicePreferences", "-dict-add", phone.udid, "<dict><key>SimulatorWindowOrientation</key><string>LandscapeLeft</string><key>SimulatorWindowRotationAngle</key><real>-90</real></dict>"], 30_000);
      } catch (error) {
        say("not written down:", String(error.stderr || error).split("\n")[0]);
      }
      await run("open", ["-a", "Simulator", "--args", "-CurrentDeviceUDID", phone.udid], 120_000);
      await wait(45_000);
      await openUrl(phone.udid, `${BASE}/hide/which-way`);
      let ok = await wide(90);
      const script = [
        "with timeout of 280 seconds",
        'tell application "Simulator" to activate',
        'tell application "System Events"',
        "repeat 60 times",
        'if exists (menu bar item "Device" of menu bar 1 of process "Simulator") then exit repeat',
        "delay 3",
        "end repeat",
        'tell process "Simulator" to click menu item "Rotate Left" of menu 1 of menu bar item "Device" of menu bar 1',
        "end tell",
        "end timeout"
      ];
      for (let k = 1; k <= 2 && !ok; k++) {
        try {
          await run("osascript", script.flatMap((line) => ["-e", line]), 300_000);
          ok = await wide(200);
        } catch (error) {
          say(`the menu didn't (${k}):`, String(error.stderr || error.message || error).replace(/\n/g, " ").slice(0, 300));
        }
      }
      heard = before;
      return ok;
    },
    quit: () => {}
  };
}

async function standIn() {
  const { chromium, webkit, devices } = await import("@playwright/test");
  const inside = process.env.STAND_IN === "chromium";
  const browser = await (inside ? chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) : webkit.launch());
  const page = await (await browser.newContext({ ...devices[SIDE ? "iPhone 15 Pro landscape" : "iPhone 15 Pro"], locale: "zh-CN" })).newPage();
  return {
    open: async (url) => void page.goto(url).catch(() => {}),
    shot: (name) => page.screenshot({ path: `${OUT}/${name}.png` }),
    memory: async () => "(only a Mac says)",
    turn: async () => true,
    quit: () => browser.close()
  };
}

const to = new URL(SERVER);
const heads = (request) => ({ ...request.headers, host: to.host, ...(request.headers.origin ? { origin: to.origin } : {}) });
const door = http.createServer(async (request, response) => {
  if (request.url === "/hide/which-way") {
    response.writeHead(200, { "content-type": "text/html" });
    return response.end('<!doctype html><meta name="viewport" content="width=device-width"><p>which way</p><script>setInterval(() => fetch(`/hide/mark/way-${innerWidth}x${innerHeight}`), 1500)</script>');
  }
  const mark = /^\/hide\/mark\/([^?]+)/.exec(request.url ?? "");
  if (mark) {
    await heard(decodeURIComponent(mark[1]));
    response.writeHead(204);
    return response.end();
  }
  const on = http.request({ host: to.hostname, port: to.port, path: request.url, method: request.method, headers: heads(request) }, (answer) => {
    response.writeHead(answer.statusCode, answer.headers);
    answer.pipe(response);
  });
  on.on("error", () => response.destroy());
  request.pipe(on);
});
door.on("upgrade", (request, socket, first) => {
  const on = net.connect(Number(to.port), to.hostname, () => {
    on.write(`${request.method} ${request.url} HTTP/1.1\r\n${Object.entries(heads(request)).map(([name, value]) => `${name}: ${value}\r\n`).join("")}\r\n`);
    on.write(first);
    on.pipe(socket);
    socket.pipe(on);
  });
  on.on("error", () => socket.destroy());
  socket.on("error", () => on.destroy());
});
await new Promise((done) => door.listen(DOOR, "127.0.0.1", done));

const random = (bytes) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");
/** Friends at the table: they wander about, and punch now and then. */
function friend(code, name) {
  const socket = new WebSocket(`${SERVER.replace("http", "ws")}/hide/api/rooms/${code}/ws?${new URLSearchParams({ cid: random(12), key: random(16), role: "player", name, lang: "zh" })}`);
  const send = (message) => socket.readyState === 1 && socket.send(JSON.stringify(message));
  let way = 0;
  const timer = setInterval(() => {
    if (Math.random() < 0.12) way = Math.random() * Math.PI * 2;
    send({ t: "move", x: Math.round(Math.cos(way) * 11) / 20, y: Math.round(Math.sin(way) * 11) / 20 });
    if (Math.random() < 0.02) send({ t: "punch" });
  }, 150);
  return () => (clearInterval(timer), socket.close());
}

const phone = process.platform === "darwin" ? await iphone() : await standIn();
let wrong = 0;
/** ONLY=room,today: just these */
const only = process.env.ONLY?.split(",");
/** One scene, from its start to its end: each time the page asks, a picture; then it goes on. */
async function play(scene, url, seconds = 200) {
  if (only && !only.includes(scene)) return;
  say(`${scene}…`);
  let done = false;
  let last = Date.now();
  const friends = [];
  heard = async (name) => {
    if (name === `done-${AS}-${scene}`) done = true;
    else if (name === "bots") for (const who of ["小美", "阿强", "Mia"]) friends.push(friend(/\/r\/(\d{4})/.exec(url)[1], who));
    else if (name.startsWith("say-")) say(name.slice(4));
    else if (name.startsWith("memory-")) say(`memory ${name.slice(7)}: ${await phone.memory()}`);
    else if (/^(never|error)/.test(name)) {
      wrong++;
      say("!!", name);
    } else if (name.startsWith(`${AS}-`)) {
      await phone.shot(name);
      say(`[${name}]`);
    }
    last = Date.now();
  };
  await phone.open(`${BASE}${url}${url.includes("?") ? "&" : "?"}look=${scene}&as=${AS}`);
  // (the longest between two words of its; taking a picture doesn't count)
  while (!done && !late() && Date.now() - last < seconds * 1000) await wait(200);
  for (const leave of friends) leave();
  if (done) return;
  wrong++;
  say(`!! ${scene}: ${late() ? "out of time" : `nothing for ${seconds} s`}`);
  await phone.shot(`${AS}-${scene}-stuck`);
}

try {
  if (!SIDE || (await phone.turn())) {
    // (the ones by yourself first: they need no line, and say whether the thumbs do what they should)
    await play("map", "/hide/practice");
    await play("today", "/hide/today");
    // (long enough to outlast the pictures of it)
    const { code } = await (await fetch(`${SERVER}/hide/api/rooms`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ test: { roundMs: 60_000, overtimeMs: 4_000 } }) })).json();
    await play("room", `/hide/r/${code}`);
    // (whichever way it's held, it's the same phone: once is enough)
    if (!SIDE) await play("rounds", "/hide/practice");
    // (each place at an hour of its own, from the afternoon to the night)
    for (const [arena, hour] of [["plaza", 0.1], ["metro", 0.5], ["gallery", 0.75], ["market", 1]]) await play("place", `/hide/practice?play=classic&arena=${arena}&hour=${hour}`, 120);
  } else wrong++;
} finally {
  await phone.quit();
}
door.closeAllConnections();
door.close();
say(wrong ? `done, ${wrong} things wrong` : "done");
process.exit(wrong ? 1 : 0);
