import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = path => readFileSync(new URL("../dist/client/tuan/" + path, import.meta.url), "utf8");
const preloads = html => [...html.matchAll(/rel="modulepreload" href="\/tuan\/(.*?)"/g)].map(m => m[1]);

test("T66 #14 production merchant entry and every static import are preloaded only where needed", () => {
  const buyer = read("index.html");
  const merchant = read("merchant.html");
  const files = preloads(merchant);
  const entry = files.find(path => /^assets\/my-[A-Z0-9]+\.js$/.test(path));
  assert.ok(entry);
  assert.ok(!buyer.includes(entry));
  assert.ok(!read("sw.js").includes(entry));
  const seen = new Set();
  function check(file) {
    if (seen.has(file)) return;
    seen.add(file);
    assert.ok(files.includes(file), file);
    for (const [, dep] of read(file).matchAll(/(?:from|import)\s*"\/tuan\/(assets\/[^"]+\.js)"/g)) check(dep);
  }
  check(entry);
  assert.ok(seen.size > 1);
  for (const file of files) {
    assert.match(file, /^assets\/[\w-]+-[A-Z0-9]+\.js$/);
    assert.doesNotMatch(read(file), /"weeklyCoverDates"|"growthFunnelSteps"/);
  }
});
