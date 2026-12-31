// When one of the site's own files doesn't load. Most often the site was updated since this page was opened: the
// files of the last few versions stay (scripts/keep.ts), but not for ever, and then every game fails until the page
// is loaded afresh. Or the connection was away for a moment, or a new version is still on its way to the nearest
// data centre. A screen that needs the file waits until loading afresh helps, and then does (ScreenGuard); what
// only runs beside a game never takes the game away.
//
// Loading afresh once isn't always enough: for the 40 seconds or so an update takes to get around, the old and the
// new version answer in turns (measured on 2026-12-22, a day of 94 updates), so the page that opens can miss a file
// too. The next time it wants to hear the same good answer three times running, then five, then seven; and after
// four times in three minutes it says so, so a version that is really broken can't keep a phone reloading.
const KEY = "changle:new-version-at";
const WITHIN = 180_000;
const MOST = 4;
/** When this tab did that lately. (Throws without session storage: it couldn't tell a second time from the first, so it doesn't try.) */
const lately = () => ([JSON.parse(sessionStorage.getItem(KEY) ?? "[]")].flat() as number[]).filter((at) => Date.now() - at < WITHIN);
let leaving = false;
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
    void loadAfresh();
  }
}

/** The error is one of the site's own files failing to load (most often: the site was updated). */
export function isStaleBuild(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|importing a module script failed|not a valid javascript mime type|unable to preload css/i.test(message);
}

const live = () => fetch("/", { cache: "no-store" }).then((r) => r.text());
const filesOf = (page: string) => page.match(/\/assets\/[\w.-]+\.(?:js|css)/g) ?? [];
/** The page is of the version that is live now. */
const newest = (files: string[]) => Array.from(document.scripts).some((s) => files.some((f) => s.src.endsWith(f)));

/** The site's files this page was told to fetch, in that order, and the one that the error names. */
const wantedHere = () => Array.from(document.querySelectorAll<HTMLLinkElement>("link[href*='/assets/']"), (l) => l.href);
const namedIn = (error: unknown) => /\/assets\/[\w.-]+/.exec(error instanceof Error ? error.message : "")?.[0];

/**
 * Loads the page again, with the files it missed fetched by themselves first: Safari goes on saying that a file didn't come,
 * once it hasn't, over one reload after another and without asking for it (a stylesheet and a module wanted with no signal,
 * its engine on 2026-12-26: the page came up at the fourth). Fetched whole once, it is there for the page as well.
 */
export async function reload(error?: unknown) {
  const named = namedIn(error);
  const files = new Set([...(named ? [new URL(named, location.href).href] : []), ...wantedHere()]);
  // (the ones this phone has come from its own store: only what was missed goes over the line)
  await Promise.race([Promise.allSettled([...files].map((f) => fetch(f).then((r) => r.blob()))), new Promise((r) => setTimeout(r, 4000))]);
  location.reload();
}

/**
 * Loads the site afresh once that helps: there is a connection, and the version that is live is there with its files
 * (or, when this page is of that version, the file that was missing). `tell` hears whether it's the connection that
 * is waited for, and says whether the screen is still waiting. False: it won't (ten seconds went by with a
 * connection and without the files, longer when it isn't the first time; or it did so four times just now).
 */
export async function loadAfresh(error?: unknown, tell: (offline: boolean) => boolean = () => true): Promise<boolean> {
  if (held) {
    waiting = true;
    return false;
  }
  // (Safari doesn't say which file it was: one of the last it was told to fetch)
  const named = namedIn(error);
  const late = named ? [named] : wantedHere().slice(-9);
  let before: number[];
  try {
    before = lately();
  } catch {
    return false;
  }
  if (before.length >= MOST) return false;
  let sure = 0;
  let last = "";
  for (let tries = 0; tries < 12 * (1 + before.length); await new Promise((r) => setTimeout(r, 800))) {
    let files: string[] | null = null;
    let all = false;
    try {
      files = filesOf(await live());
      const wanted = newest(files) ? late : files;
      all = wanted.length > 0 && (await Promise.all(wanted.map((f) => fetch(f, { method: "HEAD", cache: "no-store" })))).every((r) => r.ok);
      tries++;
    } catch {
      files = null;
    }
    if (leaving) return true;
    if (!tell(!files)) return false;
    const says = files?.join() ?? "";
    sure = !all ? 0 : says === last ? sure + 1 : 1;
    last = says;
    if (sure < 1 + 2 * before.length) continue;
    sessionStorage.setItem(KEY, JSON.stringify([...before, Date.now()]));
    leaving = true;
    await reload(error);
    return true;
  }
  return false;
}

/**
 * Something didn't load that no screen waits for (a poster's painter, a sound, a page fetched ahead of a tap): when
 * the site was updated the next tap would fail as well, so the new version is opened, unless a game is going on.
 */
export async function missed(error: unknown) {
  if (/\/play$|^\/(t|tv|dj)\b/.test(location.pathname)) return;
  const old = await live().then((page) => !newest(filesOf(page)), () => false);
  if (old) void loadAfresh(error);
}
