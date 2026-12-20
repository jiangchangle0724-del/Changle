// First paint (C65). Limits in gzip bytes, 10% above the measured split build.
// Keep these fixed between builds. Explain any increase in the PR.
// C78, 2026-12-20: 110,565 bytes of initial JS after deferring findings, gesture
// effects and screen-specific words and helpers. Round 10% headroom up to a byte.
// CSS re-measured 2026-12-20 after round 3 (C62 to C66: 16,798 bytes, the install notices,
// net worth, polish and the money flow), so round 4's motion and gestures have room; C75
// moves the screens' own rules into files loaded with their screens.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET = { js: 121_622, css: 18_478 };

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
export function checkBudget(metafile, cssPath, { limits = BUDGET, read = readFileSync, log = console.log } = {}) {
  const over = [];
  for (const [kind, files] of [["js", firstScripts(metafile)], ["css", [cssPath]]]) {
    let raw = 0;
    let gzip = 0;
    for (const path of files) {
      const bytes = read(path);
      raw += bytes.length;
      gzip += gzipSync(bytes, { level: 9 }).length;
    }
    const ok = gzip <= limits[kind];
    if (!ok) over.push(kind);
    log(`${ok ? "ok  " : "OVER"} MoneyLens first ${kind}: ${gzip} bytes gzip (budget ${limits[kind]}), ${raw} bytes raw, ${files.length} file(s)`);
  }
  if (over.length) throw new Error(`MoneyLens first download over budget: ${over.join(", ")}. Load the new part later or explain the increase in the PR.`);
}
