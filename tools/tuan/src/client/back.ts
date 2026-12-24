// 回来就是原来的样子 (T124): a browser can keep a page whole while another document is shown (over to the merchants' side, a
// shop's Instagram, a map), and show it again at once when it's gone back to: where it was, with what was open and
// typed. It may (src/server/worker.ts `stays`) on a phone that has said it can take such a page (`saysItKeeps`). Here is
// what's put right as one comes back, before anything on it looks again: whose it is, what language it's in, and what
// was changed meanwhile; and the two ways a page looks again for what's new.
import { useEffect, useRef } from "preact/hooks";
import { session } from "./api";
import { saysItKeeps } from "./has";
import { getLang, setLang, storedLang } from "./i18n";
import { forgetMemory } from "./kept";

let away = false;
let whose = "";
/** What a page does as it's put away whole (`last`), as it comes back (`first`: before it's known whose it is), and once it's known to be the same person's still (`again`: before any of `onReturn`'s). */
interface Kept {
  last?: () => void;
  first?: () => void;
  again?: () => void;
}
const all: Kept[] = [];
export const whenKept = (kept: Kept): void => void all.push(kept);

addEventListener("pagehide", (event) => {
  away = event.persisted;
  if (!away) return;
  whose = session();
  for (const { last } of all) last?.();
});
function back() {
  if (!away) return;
  away = false;
  for (const { first } of all) first?.();
  // (somebody else's now, or nobody's: it's opened as theirs)
  if (session() !== whose) return location.reload();
  const lang = storedLang();
  if (lang && lang !== getLang()) setLang(lang);
  // (what the other pages read since is in this tab's storage; what they made stale is gone from it)
  forgetMemory();
  for (const { again } of all) again?.();
}
// (whichever comes first: Chrome says that it's seen before it says that it's shown)
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && back());
addEventListener("pageshow", back);

// (once the page is up: the service worker that answers for it is the one to ask)
if (document.readyState === "complete") void saysItKeeps();
else addEventListener("load", () => void saysItKeeps());

/** Run `again` whenever this page is looked at again: back from signing in, back from another app, back to it whole. Returns how to stop. */
export function onReturn(again: () => void): () => void {
  let last = -Infinity;
  const once = () => {
    // (one return may be said twice)
    if (performance.now() - last < 1000) return;
    last = performance.now();
    again();
  };
  const seen = () => document.visibilityState === "visible" && once();
  const shown = (event: PageTransitionEvent) => event.persisted && once();
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("pageshow", shown);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("pageshow", shown);
  };
}

/** A buyer's page looked at again after a while: what it shows is read again (`read`), if it's been longer than `fresh`. */
export function useLookAgain(read: () => void, fresh = 60_000): void {
  const latest = useRef(read);
  latest.current = read;
  useEffect(() => {
    let last = Date.now();
    return onReturn(() => {
      if (Date.now() - last < fresh) return;
      last = Date.now();
      latest.current();
    });
  }, []);
}
