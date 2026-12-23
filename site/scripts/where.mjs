// Where in the source a line of a stack is. The back office's 出错 (src/account/AdminOops.tsx) has stacks from
// people's phones, of files with every name shortened: this builds the site again with its maps beside it (they are
// never published) and reads them.
//   node scripts/where.mjs "at t (/assets/Draw-BxYz12ab.js:1:2345)" [another line …]
// A file's name changes with what is in it. When this commit's has another name it says so, and answers from the
// file of today: near enough when little changed; or check out the commit that was live then and ask again
// (git log --before="2026-12-22 18:40 -0700" -1 --format=%h origin/main).
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";

const frames = process.argv.slice(2).flatMap((l) => l.split("\n")).flatMap((l) => {
  const m = /([\w.-]+?)(?:-([\w-]{8}))?\.js:(\d+):(\d+)/.exec(l);
  return m ? [{ line: l.trim(), name: m[1], file: `${m[1]}${m[2] ? `-${m[2]}` : ""}.js`, row: +m[3], col: +m[4] }] : [];
});
if (!frames.length) {
  console.error('node scripts/where.mjs "at t (/assets/Draw-BxYz12ab.js:1:2345)"');
  process.exit(1);
}
const root = fileURLToPath(new URL("..", import.meta.url));
const kept = process.env.WHERE_DIST;
const out = kept ?? mkdtempSync(join(tmpdir(), "where-"));
if (!kept || !existsSync(join(out, "assets"))) execFileSync("npx", ["vite", "build", "--sourcemap", "hidden", "--outDir", out, "--emptyOutDir", "--logLevel", "error"], { cwd: root, stdio: "inherit" });
const files = readdirSync(join(out, "assets")).filter((f) => f.endsWith(".js"));
for (const { line, name, file, row, col } of frames) {
  const same = files.includes(file);
  const at = same ? file : files.find((f) => f.replace(/(-[\w-]{8})?\.js$/, "") === name);
  if (!at) {
    console.log(`${line}\n  no file of that name in this version`);
    continue;
  }
  const p = originalPositionFor(new TraceMap(readFileSync(join(out, "assets", `${at}.map`), "utf8")), { line: row, column: col - 1 });
  console.log(`${line}\n  ${p.source ? `${p.source.replace(/^(\.\.\/)+/, "")}:${p.line}:${p.column + 1}${p.name ? `  ${p.name}` : ""}` : "not in the map"}${same ? "" : `  (from ${at}: another version of it)`}`);
}
if (!kept) rmSync(out, { recursive: true, force: true });
