// Where in the source a line of a stack is. A page that breaks tells changle.ca (src/client/oops.ts) and the back
// office (数据 · 出错) lists it, in the names of the built files, with the commit it was built from: check that commit
// out (`v` in what the back office copies) and ask here. This builds the page again with its maps, and reads them.
//   node scripts/where.mjs "at a (/hide/parts/Arena3D-FTHLIALL.js:1:2345)" [another line …]
import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const asked = process.argv.slice(2).flatMap((text) => text.split("\n")).flatMap((line) => {
  const found = /hide\/((?:parts\/)?([\w.]+?)(?:-(\w{8}))?\.js):(\d+):(\d+)/.exec(line);
  return found ? [{ line: line.trim(), file: found[1], name: found[2], row: Number(found[4]), column: Number(found[5]) }] : [];
});
if (!asked.length) {
  console.error('node scripts/where.mjs "at a (/hide/app.js:1:2345)"');
  process.exit(1);
}
const built = spawnSync(process.execPath, ["scripts/build.mjs", "--maps"], { stdio: ["ignore", "ignore", "inherit"] });
if (built.status) process.exit(built.status);
const out = "dist/client/hide";
for (const { line, file, name, row, column } of asked) {
  const same = existsSync(join(out, `${file}.map`));
  // (another commit's file has another name: near enough when little changed)
  const other = !same && readdirSync(join(out, "parts")).find((entry) => entry.endsWith(".map") && entry.startsWith(`${name}-`));
  const map = same ? `${file}.map` : other ? `parts/${other}` : null;
  if (!map) {
    console.log(`${line}\n  no file of that name in this version`);
    continue;
  }
  const at = originalPositionFor(new TraceMap(readFileSync(join(out, map), "utf8")), { line: row, column: column - 1 });
  console.log(`${line}\n  ${at.source ? `${at.source.replace(/^(\.\.\/)+/, "")}:${at.line}:${at.column + 1}${at.name ? `  ${at.name}` : ""}` : "not in the map"}${same ? "" : `  (from ${map}: another version of it)`}`);
}
