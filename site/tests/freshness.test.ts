/*
 * What a page does when one of the site's files isn't there (src/lib/freshness.ts). Run with `npx tsx tests/freshness.test.ts`
 * At once the first time; and while an update is still getting around, only when the site has said the same thing
 * several times running. Never on and on, never under the DJ's music, never for a phone that has no connection.
 */
import { mock } from "node:test";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

const kept = new Map<string, string>();
let reloads = 0;
let asked = 0;
/** What the site answers with, one after another; the last one goes on. "" is no answer. */
let site: string[] = [];
Object.assign(globalThis, {
  sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
  location: { reload: () => void reloads++ },
  fetch: async () => {
    const says = site[Math.min(asked++, site.length - 1)];
    if (!says) throw new TypeError("Failed to fetch");
    return { text: async () => `<script type="module" src="/assets/index-${says}.js"></script>` };
  },
});
mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_800_000_000_000 });
const pass = async (seconds: number) => {
  for (let t = 0; t < seconds * 2; t++) {
    mock.timers.tick(500);
    for (let i = 0; i < 12; i++) await Promise.resolve();
  }
};
let copies = 0;
/** The page as it is after loading: the module starts over, the tab's storage stays. */
const load = async () => {
  reloads = 0;
  asked = 0;
  return (await import(`../src/lib/freshness?${copies++}`)) as typeof import("../src/lib/freshness");
};

{
  const page = await load();
  ok(page.isStaleBuild(new TypeError("Failed to fetch dynamically imported module: https://changle.ca/assets/x.js")) && page.isStaleBuild(new TypeError("Importing a module script failed.")), "a missing file, in Chrome's words and in Safari's");
  ok(!page.isStaleBuild(new TypeError("Cannot read properties of undefined")), "an ordinary mistake isn't one");
  ok(page.loadNewVersion() && reloads === 1, "the first time the page loads itself afresh at once");
  ok(page.loadNewVersion() && reloads === 1, "asked again before it's gone, it doesn't start over");
}
{
  const page = await load();
  ok(!page.loadNewVersion() && reloads === 0, "seconds later it won't do that again");
  let gaveUp = 0;
  site = ["old", "new", "old", "new", "new", "old", "new", "new", "new"];
  page.waitForNewVersion(() => gaveUp++);
  await pass(9);
  ok(reloads === 0 && asked === 6, "while old and new answer in turns it waits");
  await pass(4.5);
  ok(reloads === 1 && gaveUp === 0, "the same version three times running: it loads that one");
}
{
  const page = await load();
  let gaveUp = 0;
  site = ["new"];
  page.waitForNewVersion(() => gaveUp++);
  await pass(6);
  ok(reloads === 0, "the next time it takes more to be sure");
  await pass(1.5);
  ok(reloads === 1, "five times running");
}
{
  const page = await load();
  let gaveUp = 0;
  page.waitForNewVersion(() => gaveUp++);
  await pass(12);
  ok(reloads === 1 && gaveUp === 0, "and a last time, after eight");
  const last = await load();
  last.waitForNewVersion(() => gaveUp++);
  await pass(1);
  ok(reloads === 0 && gaveUp === 1 && asked === 0, "after four in three minutes it says so instead of going on");
  await pass(180);
  ok(last.loadNewVersion() && reloads === 1, "three minutes later it can again");
}
{
  kept.clear();
  await pass(1);
  const page = await load();
  page.loadNewVersion();
  const next = await load();
  let gaveUp = 0;
  site = [""];
  next.waitForNewVersion(() => gaveUp++);
  await pass(5);
  ok(gaveUp === 1 && reloads === 0 && asked === 3, "no connection: it says so after three tries, not a minute later");
  site = ["new"];
  const stop = next.waitForNewVersion(() => gaveUp++);
  await pass(1.5);
  stop();
  await pass(20);
  ok(reloads === 0 && gaveUp === 1, "whoever went back to the home page isn't loaded away from it");
  next.holdNewVersion(true);
  next.waitForNewVersion(() => gaveUp++);
  await pass(1);
  ok(gaveUp === 2 && reloads === 0, "the DJ's speaker doesn't reload while it plays");
  await pass(60);
  ok(!next.loadNewVersion() && reloads === 0, "nor when asked outright");
  next.holdNewVersion(false);
  ok(reloads === 1, "and does once the music is let go");
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
