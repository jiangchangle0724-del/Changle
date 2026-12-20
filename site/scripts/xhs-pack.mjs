// Packs a 小红书 mini-tool build (xhs.vite.config.ts) into the ZIP that Builder Hub takes, after
// checking the container's rules (docs: miniapp-sandbox.xiaohongshu.com/minitool/doc): index.html at
// the ZIP's root, no inline script or event handler, nothing loaded from another site, and no
// network, eval, Function, WebAssembly, iframe, window.open or localStorage in the code.
// Usage: node scripts/xhs-pack.mjs [tool], after `XHS_TOOL=tool vite build --config xhs.vite.config.ts`.
import { execFileSync } from "node:child_process";
import { copyFileSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const tool = process.argv[2] ?? "price";
const out = join("dist-xhs", tool);
copyFileSync(join("xhs", tool, "index.html"), join(out, "index.html"));

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push(path);
  }
};
walk(out);

const problems = [];
const html = readFileSync(join(out, "index.html"), "utf8");
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) problems.push("index.html: an inline <script>");
if (/\son[a-z]+\s*=/i.test(html)) problems.push("index.html: an inline event handler");
if (/(src|href)=["']?(https?:)?\/\//i.test(html)) problems.push("index.html: loads something from another site");
if (/type=["']module["']/i.test(html)) problems.push("index.html: a module script (classic scripts only)");

const banned = [
  [/\bfetch\s*\(/, "fetch("],
  [/\bXMLHttpRequest\b/, "XMLHttpRequest"],
  [/\bnew\s+WebSocket\b/, "WebSocket"],
  [/\bEventSource\b/, "EventSource"],
  [/\beval\s*\(/, "eval("],
  [/\bnew\s+Function\s*\(/, "new Function("],
  [/\bWebAssembly\b/, "WebAssembly"],
  [/\blocalStorage\b/, "localStorage"],
  [/\bwindow\.open\s*\(/, "window.open("],
  [/<iframe/i, "<iframe"],
  [/\bimportScripts\b/, "importScripts"],
];
for (const file of files.filter((f) => f.endsWith(".js"))) {
  const code = readFileSync(file, "utf8");
  for (const [re, what] of banned) if (re.test(code)) problems.push(`${file}: ${what}`);
}
for (const file of files.filter((f) => f.endsWith(".css"))) {
  const css = readFileSync(file, "utf8");
  if (/url\(\s*["']?(https?:)?\/\//i.test(css)) problems.push(`${file}: loads something from another site`);
  if (/@import/i.test(css)) problems.push(`${file}: @import`);
}
if (problems.length) {
  console.error(`xhs-pack: ${tool} breaks the mini-tool rules:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

const zip = join("dist-xhs", `${tool}.zip`);
rmSync(zip, { force: true });
// zip the folder's contents, not the folder: index.html sits at the ZIP's root
execFileSync("zip", ["-r", "-X", "-q", join("..", `${tool}.zip`), "."], { cwd: out });
const kb = (statSync(zip).size / 1024).toFixed(0);
console.log(`xhs-pack: ${zip}, ${files.length} files, ${kb} KB`);
for (const f of files) console.log(`  ${f.slice(out.length + 1)}  ${(statSync(f).size / 1024).toFixed(1)} KB`);
