import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = path => readFileSync(new URL("../dist/client/tuan/" + path, import.meta.url), "utf8");
const preloads = html => [...html.matchAll(/rel="modulepreload" href="\/tuan\/(.*?)"/g)].map(m => m[1]);

test("T66 #14 start the home in parallel and preload the merchant bootstrap and static imports", () => {
  const buyer = read("index.html");
  const merchant = read("merchant.html");
  const files = preloads(merchant);
  const entry = merchant.match(/<script type="module" async src="\/tuan\/(assets\/my-[A-Z0-9]+\.js)"><\/script>/)?.[1];
  assert.ok(entry);
  assert.ok(!files.includes(entry), "WebKit must not reuse a failed modulepreload for the retryable home");
  const boot = files.find(path => /^assets\/app-[A-Z0-9]+\.js$/.test(path));
  assert.ok(boot);
  assert.ok(!buyer.includes(entry));
  assert.ok(!read("sw.js").includes(entry));
  const seen = new Set();
  function check(file) {
    if (seen.has(file)) return;
    seen.add(file);
    assert.ok(file === entry || files.includes(file), file);
    for (const [, dep] of read(file).matchAll(/(?:from|import)\s*"\/tuan\/(assets\/[^"]+\.js)"/g)) check(dep);
  }
  check(entry);
  assert.ok(seen.size > 1);
  check(boot);
  for (const file of [...files, entry]) {
    assert.match(file, /^assets\/[\w-]+-[A-Z0-9]+\.js$/);
    assert.doesNotMatch(read(file), /"weeklyCoverDates"|"growthFunnelSteps"/);
  }
});
