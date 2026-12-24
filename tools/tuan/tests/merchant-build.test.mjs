import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = path => readFileSync(new URL("../dist/client/tuan/" + path, import.meta.url), "utf8");
const preloads = html => [...html.matchAll(/rel="modulepreload" href="\/tuan\/(.*?)"/g)].map(m => m[1]);

const marked = (html, page) => [...html.matchAll(/<(?:link rel="modulepreload"|script type="module") data-for="(\w+)" (?:href|src)="\/tuan\/(.*?)"/g)].filter(m => m[1] === page).map(m => m[2]);
const scripts = html => [...html.matchAll(/<script type="module"(?: data-for="(\w+)")? src="\/tuan\/(.*?)"/g)].map(m => ({ page: m[1], file: m[2] }));

test("T66 #14, T107: every page of the merchant's comes with its own script, everything that imports named, and the app's last", () => {
  const buyer = read("index.html");
  const merchant = read("merchant.html");
  const always = preloads(merchant);
  const [words, ...rest] = scripts(merchant);
  assert.equal(words.page, undefined, "what every page says comes first");
  const boot = rest.pop();
  assert.match(boot.file, /^assets\/app-[A-Z0-9]+\.js$/);
  assert.equal(boot.page, undefined);
  const routes = rest.map(one => one.page);
  for (const route of ["home", "list", "goods", "mine", "site", "apply", "orders", "edit", "create", "shop", "bookings", "booking", "customs", "custom", "words"]) assert.ok(routes.includes(route), route);
  // (WebKit can reuse a modulepreload across reloads, even a failure: what the app may ask for again is never one)
  for (const { file } of scripts(merchant)) assert.ok(!always.includes(file), file);
  for (const { page, file } of rest) {
    assert.ok(!buyer.includes(file));
    assert.ok(!read("sw.js").includes(file));
    const named = new Set([...always, words.file, boot.file, ...marked(merchant, page)]);
    const seen = new Set();
    const check = one => {
      if (seen.has(one)) return;
      seen.add(one);
      assert.ok(named.has(one), `${page}: ${one}`);
      for (const [, dep] of read(one).matchAll(/(?:from|import)\s*"\/tuan\/(assets\/[^"]+\.js)"/g)) check(dep);
    };
    check(file);
    check(words.file);
    check(boot.file);
    if (page !== "home") continue;
    assert.ok(seen.size > 1);
    for (const one of seen) assert.doesNotMatch(read(one), /"weeklyCoverDates"|"growthFunnelSteps"/);
  }
});

test("T107: each side names its build and the other's, and what the other brings in is all there", () => {
  const sides = Object.fromEntries(["index.html", "merchant.html"].map(file => {
    const html = read(file);
    const meta = name => new RegExp(`<meta name="${name}" content="([bm][A-Z0-9]{8})"`).exec(html)?.[1];
    assert.ok(html.includes(`/tuan/assets/app-${meta("build").slice(1)}.js`));
    return [file, { build: meta("build"), other: meta("other-side") }];
  }));
  assert.equal(sides["index.html"].build[0], "b");
  assert.equal(sides["index.html"].other, sides["merchant.html"].build);
  assert.equal(sides["merchant.html"].other, sides["index.html"].build);
  for (const { build } of Object.values(sides)) {
    const { pages, files } = JSON.parse(read(`assets/side-${build}.json`));
    assert.ok(pages.includes("home"));
    for (const file of files) assert.ok(read(`assets/${file}`).length > 0, file);
    assert.ok(files.some(file => file.endsWith(".css")));
    assert.ok(files.includes(`app-${build.slice(1)}.js`));
  }
  // nothing holds the first frame by itself: the Worker says who may (src/server/worker.ts held)
  for (const file of ["index.html", "merchant.html"]) assert.doesNotMatch(read(file), /blocking=/);
});
