// A page can be older than the room it's in: a TV left on the lobby overnight, a tab still open when a new
// version goes live. Every page works a dance out for itself (src/shared/show.ts), so an old TV and a new
// phone would teach two different lessons at once. A new version drops every socket, so when one comes back
// the page asks for its own address again and compares the mark of src/shared in it (the "show" meta,
// scripts/build.mjs) with its own. If it's another, the page loads itself anew, as soon as nothing plays.
const markIn = (html: string) => /<meta name="show" content="([^"]*)"/.exec(html)?.[1] ?? null;
/** (once in this long at most: a page that can't get the new version keeps the one it has) */
const AGAIN_MS = 10 * 60_000;
const KEY = "party-fresh";
/** nobody's finger on it for this long */
const STILL_MS = 5000;

/**
 * `rest`: null while something plays or somebody's in the middle of something here; else for how many
 * seconds that should have been so before the page may go. `page`: the one to load anew (one device by
 * itself has its phone half in a frame). Returns what to call each time the room's socket opens.
 */
export function stayFresh(rest: () => number | null, page: Window = window): () => void {
  const mine = document.querySelector<HTMLMetaElement>('meta[name="show"]')?.content;
  let opened = false;
  let old = false;
  let quietFor = 0;
  let touched = -STILL_MS;
  addEventListener("pointerdown", () => (touched = performance.now()), { capture: true, passive: true });

  const freshen = () => {
    const wait = performance.now() - touched < STILL_MS ? null : rest();
    quietFor = wait === null ? 0 : quietFor + 1;
    if (wait === null || quietFor <= wait) return void setTimeout(freshen, 1000);
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < AGAIN_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return;
    }
    page.location.reload();
  };
  const ask = async () => {
    if (old) return;
    try {
      const r = await fetch(location.pathname + location.search, { cache: "no-store" });
      const live = r.ok ? markIn(await r.text()) : null;
      if (old || !live || live === mine) return;
      old = true;
      freshen();
    } catch {
      // the network's gone again: asked the next time it's back
    }
  };
  return () => {
    // (a page that has only just come is the live one; else asked twice: a new version is everywhere in a moment)
    if (opened || performance.now() > AGAIN_MS) for (const ms of [1500, 30_000]) setTimeout(() => void ask(), ms);
    opened = true;
  };
}
