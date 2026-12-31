// (not for main) what of the TV's page a Mac's own Safari draws, one thing taken away at a time
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const BASE = "http://127.0.0.1:8787";
const OUT = "ios-look";
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
const say = (...a) => console.log(`${((Date.now() - began) / 60000).toFixed(1)} min`, ...a);
const PORT = 4723;
spawn("safaridriver", ["-p", String(PORT)], { stdio: "inherit" });
const wd = async (method, path, body) => {
  const res = await fetch(`http://localhost:${PORT}${path}`, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const { value } = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${value?.error} ${value?.message}`);
  return value;
};
for (let k = 0; k < 60 && !(await fetch(`http://localhost:${PORT}/status`).then((r) => r.ok, () => false)); k++) await wait(1000);
const { sessionId, capabilities } = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "Safari" } } });
say("Safari", capabilities.browserVersion, capabilities["safari:platformVersion"] ?? "");
say(execFileSync("sw_vers", { encoding: "utf8" }).trim().replace(/\n/g, " "));
const s = `/session/${sessionId}`;
await wd("POST", `${s}/window/rect`, { x: 0, y: 30, width: Number(process.env.W ?? 1000), height: Number(process.env.H ?? 640) }).catch((e) => say(String(e)));
execFileSync("open", ["-a", "Safari"]);
const open = (url) => wd("POST", `${s}/url`, { url: BASE + url });
const js = (code) => wd("POST", `${s}/execute/sync`, { script: `return (${code})`, args: [] }).catch((e) => String(e).slice(0, 200));
let n = 0;
const shot = async (name) => {
  const k = String(++n).padStart(2, "0");
  try { execFileSync("screencapture", ["-x", `${OUT}/${k}-${name}.png`]); } catch (e) { say(String(e).split("\n")[0]); }
  writeFileSync(`${OUT}/${k}-${name}-wd.png`, Buffer.from(await wd("GET", `${s}/screenshot`).catch(() => ""), "base64"));
  say(k, name);
};
const about = () => js(`JSON.stringify({ at: location.pathname + location.search + location.hash, seen: document.visibilityState, size: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, canvas: [...document.querySelectorAll("canvas")].map((c) => c.width + "x" + c.height + " " + getComputedStyle(c).display + " " + getComputedStyle(c).opacity), gl: (() => { try { const g = document.createElement("canvas").getContext("webgl2"); const x = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) } catch (e) { return String(e) } })(), stage: window.partyDebug?.stage?.(), body: document.body.className, html: document.documentElement.className, first: document.elementsFromPoint(innerWidth / 2, innerHeight / 2).slice(0, 6).map((e) => e.tagName + "." + e.className).join(" ") })`);
// canvases by themselves on an empty page: does this Safari put any on the screen?
await wd("POST", `${s}/url`, { url: "about:blank" });
await js(`(() => {
  document.body.style.cssText = "margin:0;background:#ddd;font:16px sans-serif";
  const add = (name, w, h) => { const b = document.createElement("div"); b.style.cssText = "display:inline-block;margin:6px"; b.textContent = name; const c = document.createElement("canvas"); c.width = w; c.height = h; c.style.display = "block"; b.append(c); document.body.append(b); return c; };
  const two = (c, col) => { const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.fillRect(20, 20, 40, 40); };
  two(add("2d small", 120, 120), "green");
  two(add("2d big", 700, 200), "blue");
  const readsBack = add("2d, read back often", 300, 150); { const g = readsBack.getContext("2d", { willReadFrequently: true }); g.fillStyle = "purple"; g.fillRect(0, 0, 300, 150); }
  const gl = (c, o) => { const g = c.getContext("webgl2", o); const f = () => { g.clearColor(1, 0, 1, 1); g.clear(g.COLOR_BUFFER_BIT); requestAnimationFrame(f); }; f(); };
  gl(add("webgl2", 300, 150)); gl(add("webgl2, no alpha", 300, 150), { alpha: false }); gl(add("webgl2, kept", 300, 150), { preserveDrawingBuffer: true });
  return 1;
})()`);
await wait(2500); await shot("canvases");
await open("/party/screen?gl=none"); await wait(7000); await shot("tv-flat");
await js(`(document.querySelector(".world").style.background = "none", 1)`); await wait(1200); await shot("tv-flat-no-backdrop");
await open("/party/screen?gl=any"); await wait(9000); await shot("tv-3d");
await js(`(() => { const c = document.querySelector("canvas.stage-canvas"); const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const g = o.getContext("2d", { willReadFrequently: true }); requestAnimationFrame(function f() { g.drawImage(c, 0, 0); }); const i = new Image(); setTimeout(() => { try { i.src = o.toDataURL("image/jpeg"); } catch (e) { i.alt = String(e); } i.style.cssText = "position:fixed;left:0;top:0;width:50%;z-index:99;border:4px solid lime"; document.body.append(i); }, 600); return 1; })()`); await wait(2500); await shot("tv-3d-as-a-picture");
await wd("DELETE", s).catch(() => {});
say("done");
process.exit(0);
