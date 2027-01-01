// First paint (C65). Limits in gzip bytes, 10% above the measured split build.
// Keep these fixed between builds. Explain any increase in the PR.
// C78, 2026-12-20: 110,642 bytes of initial JS after deferring findings, gesture
// effects and screen-specific words and helpers. Round 10% headroom up to a byte.
// C75, 2026-12-20: first CSS after the screen split, including C69 home insights,
// measured 12,262 bytes gzip. Round the 10% headroom up to the next byte.
// 2026-12-24: the dictionary goes out packed (pack.mjs), 5 KB less: 118,220 bytes of
// initial JS. The limit comes down with it, so that the room is not used up unseen.
// 2026-12-24: the home adds up accounts in several currencies in one (src/app/onemoney.ts), 1.5 KB of rules that every
// sum on it goes through. The rates, their table and what is said of them load later, for such a book only.
// 2026-12-24: Chinese names and words are filed by themselves (src/core/han.ts), 2.4 KB of words that every sum by
// category goes by, and a way to write a line down by hand beside the home's hello (its sheet loads when it is opened).
// 2026-12-31: the merchants the app knows come beside the opening of a vault, in a file of their own (pack.mjs), 17 KB
// less before the first screen: 108,099 bytes. The limit comes down with it, to some 3% above.
// 2026-12-31: what is left to spend and what comes next go by the day each thing keeps to (src/core/rhythm.ts: twice a
// month, every two months, thirty days, off a weekend), 2.2 KB of rules that the home's first figures are made with:
// 112,521 bytes, and 1% above.
// 2026-12-31: what only screens opened later use is out of the files the first one shares with them (amounts read from
// text, a budget's bar and ring, the overview's bars, a file handed over, what a rule would change), and their words with
// it, 4 KB: 109,221 bytes. The limit comes down with it, to some 3% above.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET = { js: 112_500, css: 13_489 };
// The demo is where most people see MoneyLens first. Until 2026-12-31 it brought all its screens before it showed its home,
// 308,462 bytes of script and 32,455 of styles; now the home comes first and the others behind it (web/app/ui/Demo.tsx):
// 99,560 and 13,096. The limits are some 3% and 7% above.
export const DEMO_BUDGET = { js: 102_000, css: 14_000 };

// esbuild names both entry points and lazy screens as entries. Start at the app
// and follow only static imports, counting a chunk shared by several files once.
export function firstScripts({ outputs }, entry = "web/app/main.tsx") {
  const root = Object.keys(outputs).find((path) => outputs[path].entryPoint === entry);
  if (!root) throw new Error(`No script built for ${entry}`);
  const scripts = new Set([root]);
  for (const path of scripts) {
    if (!outputs[path]) throw new Error(`Missing static script: ${path}`);
    for (const file of outputs[path].imports) {
      if (file.kind === "import-statement" && !file.external) scripts.add(file.path);
    }
  }
  return [...scripts];
}

// The stylesheet is built separately. Each response has its own gzip stream,
// at the same level as site/scripts/budget.ts. Compare before rounding.
export function checkBudget(metafile, styles, { limits = BUDGET, entry, name = "MoneyLens", read = readFileSync, log = console.log } = {}) {
  const over = [];
  for (const [kind, files] of [["js", firstScripts(metafile, entry)], ["css", [styles].flat()]]) {
    let raw = 0;
    let gzip = 0;
    for (const path of files) {
      const bytes = read(path);
      raw += bytes.length;
      gzip += gzipSync(bytes, { level: 9 }).length;
    }
    const ok = gzip <= limits[kind];
    if (!ok) over.push(kind);
    log(`${ok ? "ok  " : "OVER"} ${name} first ${kind}: ${gzip} bytes gzip (budget ${limits[kind]}), ${raw} bytes raw, ${files.length} file(s)`);
  }
  if (over.length) throw new Error(`${name} first download over budget: ${over.join(", ")}. Load the new part later or explain the increase in the PR.`);
}
