import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import type { Metafile } from "esbuild";
import { checkBudget, firstScripts } from "../scripts/budget.mjs";

type Output = Metafile["outputs"][string];
function script(entryPoint: string | undefined, ...imports: Output["imports"]): Output {
  return { entryPoint, imports, exports: [], inputs: {}, bytes: 0 };
}
const link = (path: string) => ({ path, kind: "import-statement" as const });
const meta: Metafile = {
  inputs: {},
  outputs: {
    "demo.js": script("web/demo/main.tsx", link("shared.js")),
    "app.js": script("web/app/main.tsx", link("home.js"), link("common.js"), { kind: "dynamic-import", path: "later.js" }),
    "home.js": script(undefined, link("shared.js")),
    "common.js": script(undefined, link("shared.js")),
    "shared.js": script(undefined, link("common.js")),
    "later.js": script("web/app/ui/Report.tsx", link("shared.js")),
  },
};

test("first download follows static imports once, even in cycles, excluding the demo and lazy entries", () => {
  assert.deepEqual(firstScripts(meta), ["app.js", "home.js", "common.js", "shared.js"]);
  assert.throws(() => firstScripts({ inputs: {}, outputs: {} }), /No script built/);
  const outputs = { ...meta.outputs };
  delete outputs["shared.js"];
  assert.throws(() => firstScripts({ inputs: {}, outputs }), /Missing static script/);
});

test("the budget accepts the exact gzip size of separate responses and rejects one extra byte of JS or CSS", () => {
  const read = (path: string) => Buffer.from(path.repeat(100));
  const gz = (path: string) => gzipSync(read(path), { level: 9 }).length;
  const js = gz("app.js") + gz("home.js") + gz("common.js") + gz("shared.js");
  const css = gz("app.css");
  const lines: string[] = [];
  const check = (limits: { js: number; css: number }) => checkBudget(meta, "app.css", { limits, read, log: (line) => lines.push(line) });
  check({ js, css });
  assert.ok(lines[0]?.includes(`js: ${js} bytes gzip`));
  assert.ok(lines[1]?.includes(`css: ${css} bytes gzip`));
  assert.throws(() => check({ js: js - 1, css }), /over budget: js\./);
  assert.throws(() => check({ js, css: css - 1 }), /over budget: css\./);
});

test("the demo has a limit of its own, over its own first scripts and every sheet its page links", () => {
  const read = (path: string) => Buffer.from(path.repeat(100)), gz = (...paths: string[]) => paths.reduce((sum, path) => sum + gzipSync(read(path), { level: 9 }).length, 0);
  const js = gz("demo.js", "shared.js", "common.js"), css = gz("app.css", "Demo.css"), lines: string[] = [];
  const check = (limits: { js: number; css: number }) => checkBudget(meta, ["app.css", "Demo.css"], { limits, entry: "web/demo/main.tsx", name: "The demo's", read, log: (line) => lines.push(line) });
  check({ js, css });
  assert.deepEqual(lines.map((line) => /^ok {3}The demo's first (?:js|css): (\d+) bytes/.exec(line)?.[1]), [String(js), String(css)]);
  assert.throws(() => check({ js: js - 1, css }), /^Error: The demo's first download over budget: js\./);
  assert.throws(() => check({ js, css: css - 1 }), /over budget: css\./);
});
