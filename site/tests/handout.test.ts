/*
 * A picture goes out the same way from everywhere (src/lib/handOut.ts, src/split/share.ts). Run with
 * `npx tsx tests/handout.test.ts`.
 *
 * WeChat's own browser has no share sheet and saves nothing: eight buttons that made a link with `download` and
 * clicked it did nothing at all there, and nobody could tell from a computer or from Safari (2026-12-22). So one
 * file makes such links and one asks the share sheet, and a new game uses them.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src", import.meta.url));
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
let failed = 0;
for (const f of walk(root)) {
  if (!/\.tsx?$/.test(f) || f.endsWith(join("split", "share.ts"))) continue;
  const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
  const name = f.slice(root.length + 1);
  if (/\.download\s*=/.test(code)) {
    failed++;
    console.log(`FAIL ${name} makes a download of its own: hand the picture out with handOut() (src/lib/handOut.ts), which WeChat can do too`);
  }
  // (a link with `download` in the page itself: only where WeChat gets something else)
  if (/<a\b[^>]*\bdownload=/.test(code) && !/inWeChat\(\)/.test(code)) {
    failed++;
    console.log(`FAIL ${name} shows a download link in WeChat, where it does nothing: leave it out there (inWeChat()) and let the picture be pressed`);
  }
}
console.log(failed ? `\n${failed} failure(s)` : "ok  every picture can be had in WeChat");
process.exit(failed ? 1 : 0);
