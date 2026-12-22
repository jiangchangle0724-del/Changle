// When a new version of the site goes live, a page opened before it may ask for one of the old version's
// files. The last few versions' files are kept beside the new one's for that (scripts/keep.ts), so it is
// there most of the time. Two things are left, and both end with the page loading itself afresh:
//
// - the page is older than that, and its files are gone;
// - an update takes the better part of a minute to reach all of Cloudflare's servers, and in that time one
//   request gets the new version and the next one the old (measured on 2026-12-22, a day of 94 updates):
//   a page can be new and its files not there yet. Loading it again at once may well end the same way, so
//   the second time it waits, under 「网站刚更新」, until the site says the same thing several times running.
//
// Never more than four times in three minutes, so a version that is really broken can't keep a phone reloading.
const KEY = "changle:new-versions";
const WITHIN = 180_000;
const MOST = 4;
/** Asked this often, the site has to name the same version this many times running: more each time it went wrong. */
const EVERY = 1_500;
const RUNNING = [3, 3, 5, 8];
const PATIENCE = 60_000;

let reloading = false;
/**
 * A page that mustn't reload now: the DJ's speaker while it plays (Steve on Nov 21, the shared phone
 * mirrored to the TV: "偶尔还是会突然刷新": the site was updated, the page asked for a file it hadn't
 * yet, and reloading stopped the music). Then the part that wanted the file goes without it (the
 * dancer falls back to the drawn one), and the new version loads once it's let go.
 */
let held = false;
let waiting = false;

/** Hold off (or allow again) loading a new version; let go with one waiting, it loads then. */
export function holdNewVersion(on: boolean) {
  held = on;
  if (!on && waiting) {
    waiting = false;
    loadNewVersion();
  }
}

/** The error is one of the site's own files failing to load (most often: the site was updated). */
export function isStaleBuild(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|importing a module script failed|not a valid javascript mime type|unable to preload css/i.test(message);
}

/** When this tab loaded itself afresh lately; null when it can't tell (no session storage), and then it never does. */
function lately(): number[] | null {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((at): at is number => typeof at === "number" && Date.now() - at < WITHIN) : [];
  } catch {
    return null;
  }
}

function reload(before: number[]): boolean {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...before, Date.now()]));
  } catch {
    return false;
  }
  reloading = true;
  location.reload();
  return true;
}

/** Load the site afresh, as it is now. False when it already did in the last minute (or can't tell). */
export function loadNewVersion(): boolean {
  if (reloading) return true;
  if (held) {
    waiting = true;
    return false;
  }
  const before = lately();
  if (!before || before.some((at) => Date.now() - at < 60_000)) return false;
  return reload(before);
}

/** The version the site answers with right now: the name of its main file. */
async function version(): Promise<string> {
  try {
    const page = await (await fetch(`/?now=${Date.now()}`, { cache: "no-store" })).text();
    return /\/assets\/index-[\w-]+\.js/.exec(page)?.[0] ?? "";
  } catch {
    return "";
  }
}

/**
 * For a screen that still can't open right after the page was loaded afresh: waits until the update has got
 * around, then loads the page once more. `giveUp` when that has been tried enough. Returns how to call it off
 * (whoever was waiting went somewhere else).
 */
export function waitForNewVersion(giveUp: () => void): () => void {
  let on = true;
  void (async () => {
    const before = lately();
    if (held || !before || before.length >= MOST) return giveUp();
    const enough = RUNNING[before.length];
    const until = Date.now() + PATIENCE;
    let last = "";
    let running = 0;
    let silent = 0;
    // (three times no answer: that's the phone's connection, not an update)
    while (on && running < enough && silent < 3 && Date.now() < until) {
      await new Promise((next) => setTimeout(next, EVERY));
      const now = await version();
      silent = now ? 0 : silent + 1;
      running = !now ? 0 : now === last ? running + 1 : 1;
      last = now;
    }
    if (!on) return;
    if (held || running < enough || !reload(before)) giveUp();
  })();
  return () => {
    on = false;
  };
}
