/* A copy of the site at somebody else's address leads to the real one (src/lib/address.ts). Run with `npx tsx tests/address.test.ts` */
import assert from "node:assert/strict";

const kept: { home?: number } = {};
let went = "";
/** this page is opened there */
const openAt = (href: string) => {
  const { hostname, pathname, search, hash } = new URL(href);
  went = "";
  Object.assign(globalThis, { location: { hostname, pathname, search, hash, replace: (to: string) => void (went = to) } });
};
Object.assign(globalThis, { sessionStorage: kept });
const { goHome, homeOf } = await import("../src/lib/address");
let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

for (const at of [
  "https://changle.ca/", "https://changle.ca/g/truth?from=wx#now", "https://www.changle.ca/", "https://jian.changle.ca/",
  // (the daily walk, scripts/patrol.mjs, and a version's own address)
  "https://changle-ets.pages.dev/tools", "https://e6da48ae.changle-ets.pages.dev/",
  // (this computer, a phone on the same wifi, the tests)
  "http://localhost:5173/", "http://127.0.0.1:4173/g/king/play", "http://[::1]:4173/", "http://192.168.1.20:4173/", "http://10.0.0.5/", "http://172.20.10.2:5173/", "http://steves-pc:4173/", "http://steves-mac.local:4173/", "https://table.invalid/g/king/play",
  // (a page passed on, by a translator or an archive)
  "https://changle-ca.translate.goog/?_x_tr_tl=ja", "https://web.archive.org/web/20270102000000/https://changle.ca/",
]) assert.equal(homeOf(new URL(at)), "", at);
ok("at home, where it's tried, and where it's only passed on: it stays");

for (const [at, home] of [
  ["https://copy.example/", "/?copy=copy.example"],
  ["https://copy.example/g/truth?from=xhs#rules", "/g/truth?from=xhs&copy=copy.example#rules"],
  ["http://203.0.113.7:8080/zh/tools", "/zh/tools?copy=203.0.113.7"],
  // (a copying tool gives every page an ending, which the real site takes off again)
  ["https://copy.example/g/truth.html", "/g/truth.html?copy=copy.example"],
  ["https://copy.example/index.html", "/index.html?copy=copy.example"],
  ["https://changle.ca.copy.example/en", "/en?copy=changle.ca.copy.example"],
  // (a name that only looks like ours)
  ["https://changle.ca-games.example/", "/?copy=changle.ca-games.example"],
  ["https://xchangle.ca/", "/?copy=xchangle.ca"],
  ["https://changle-ets.pages.dev.copy.example/", "/?copy=changle-ets.pages.dev.copy.example"],
  ["https://latest.example/", "/?copy=latest.example"],
  ["http://100.20.30.40/", "/?copy=100.20.30.40"],
  // (saved to a disk: where it lay says nothing)
  ["file:///C:/Users/someone/Downloads/changle.ca/g/truth.html", "/?copy="],
  // (never anywhere but home, whatever the address says)
  ["https://copy.example//elsewhere.example/x", "//elsewhere.example/x?copy=copy.example"],
  ["https://copy.example/@elsewhere.example", "/@elsewhere.example?copy=copy.example"],
] as const) {
  assert.equal(homeOf(new URL(at)), `https://changle.ca${home}`, at);
  assert.equal(new URL(homeOf(new URL(at))).origin, "https://changle.ca");
}
ok("anywhere else: the same page on the real site, which hears where it was");

openAt("https://changle.ca/g/king");
assert.equal(goHome(), false);
assert.equal(went, "");
openAt("https://copy.example/g/king");
assert.equal(goHome(), true);
assert.equal(went, "https://changle.ca/g/king?copy=copy.example");
ok("it goes, and says so");

openAt("https://copy.example/g/king");
assert.equal(goHome(), false);
assert.equal(went, "");
ok("brought straight back to the same place, it stays instead of going round in circles");

kept.home = Date.now() - 11_000;
assert.equal(goHome(), true);
assert.equal(went, "https://changle.ca/g/king?copy=copy.example");
openAt("https://copy.example/");
Object.defineProperty(globalThis, "sessionStorage", { get() { throw new Error("no storage"); } });
assert.equal(goHome(), true);
assert.equal(went, "https://changle.ca/?copy=copy.example");
ok("opened again later, or where nothing can be stored: it goes");
