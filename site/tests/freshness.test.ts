/*
 * The site was updated and a page asks for a file that is gone, or not there yet (src/lib/freshness.ts): it
 * loads the new version by itself, and never goes round in a circle.
 *   npx tsx tests/freshness.test.ts
 */
import assert from "node:assert/strict";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

const kept = new Map<string, string>();
let blocked = false;
let now = 1_800_000_000_000;
/** every reload, and how long it was put off */
let reloads: number[] = [];
let wait = 0;
const store = (run: () => unknown) => {
  if (blocked) throw new Error("SecurityError");
  return run();
};
Object.assign(globalThis, {
  sessionStorage: { getItem: (k: string) => store(() => kept.get(k) ?? null), setItem: (k: string, v: string) => store(() => kept.set(k, v)) },
  location: { reload: () => reloads.push(wait) },
  setTimeout: (run: () => void, ms: number) => {
    wait = ms;
    run();
    wait = 0;
  },
});
Date.now = () => now;

let page = 0;
type Freshness = typeof import("../src/lib/freshness");
/** the page as it is after a reload: the code starts afresh, what the browser keeps for the visit is still there */
const opened = () => import(`../src/lib/freshness.ts?page=${++page}`) as Promise<Freshness>;
const later = (seconds: number) => {
  now += seconds * 1000;
};
const start = () => {
  kept.clear();
  reloads = [];
  blocked = false;
};

{
  start();
  const first = await opened();
  first.fileMissing();
  assert.ok(first.loadNewVersion() && first.loadNewVersion() && first.loadingNewVersion());
  assert.deepEqual(reloads, [0], "one page loads the new version once, however many files it misses");
  later(5);
  assert.equal((await opened()).loadNewVersion(), false);
  later(60);
  assert.equal((await opened()).loadNewVersion(), true);
  assert.deepEqual(reloads, [0, 0]);
  ok("a file nobody is waiting for: once a minute");
}

{
  start();
  for (const waited of [0, 2000, 4000, 6000]) {
    // (Vite says it first, for any file; then the screen that needed it)
    const p = await opened();
    p.fileMissing();
    assert.ok(p.loadNewVersion(true), "the screen says the new version is on its way");
    assert.equal(reloads.at(-1), waited);
    later(waited / 1000 + 1);
  }
  const p = await opened();
  assert.equal(p.loadNewVersion(true), false, "then it says something went wrong, and there is a button");
  assert.equal(p.loadingNewVersion(), false);
  assert.equal(reloads.length, 4);
  later(60);
  assert.equal((await opened()).loadNewVersion(true), true);
  ok("a screen somebody is looking at: four times in a minute, a little later each time, and no more");
}

{
  start();
  const p = await opened();
  // a part fetched ahead of time doesn't come: Vite says so, and whoever fetched it hears it too
  const gone = async () => {
    p.fileMissing();
    throw new Error("Failed to fetch dynamically imported module");
  };
  await assert.rejects(p.quietly(gone));
  assert.equal(await p.quietly(async () => "here"), "here");
  assert.deepEqual(reloads, [], "the page they are looking at stays");
  p.fileMissing();
  assert.deepEqual(reloads, [0], "asked for by a tap, it loads the new version");
  ok("fetched ahead of time, a file that is missing changes nothing on the page");
}

{
  start();
  const p = await opened();
  p.holdNewVersion(true);
  assert.equal(p.loadNewVersion(true), false);
  assert.deepEqual(reloads, []);
  p.holdNewVersion(false);
  assert.deepEqual(reloads, [0]);
  ok("music is playing: not now, but as soon as it is let go");
}

{
  start();
  kept.set("changle:new-version-at", String(now - 5000));
  assert.equal((await opened()).loadNewVersion(), false, "what the site kept before today is still read");
  assert.equal((await opened()).loadNewVersion(true), true);
  blocked = true;
  assert.equal((await opened()).loadNewVersion(true), false, "nothing can be kept: it can't count, so it doesn't start");
  ok("an old note is understood; without any, it leaves it alone");
}

{
  const p = await opened();
  for (const said of ["Failed to fetch dynamically imported module: https://changle.ca/assets/WishlistTab-x.js", "Importing a module script failed.", "error loading dynamically imported module", "'text/html' is not a valid JavaScript MIME type.", "Unable to preload CSS for /assets/WishlistTab-x.css"])
    assert.ok(p.isStaleBuild(new Error(said)), said);
  for (const said of [new TypeError("undefined is not an object"), null, "Load failed"]) assert.ok(!p.isStaleBuild(said));
  ok("Chrome, Safari and Firefox each have their own words for it");
}
console.log(`${n} passed`);
