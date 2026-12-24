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

/** What a page does as it's put away whole (`last`), as it comes back (`first`: before it's known whose it is), and once it's known to be the same person's still (`again`: before any of `onReturn`'s). */
interface Kept {
  last?: () => void;
  first?: () => void;
  again?: () => void;
}
const all: Kept[] = [];
export const whenKept = (kept: Kept): void => void all.push(kept);

const looks = new Set<() => void>();
/** Run `again` whenever this page is looked at again: back from signing in, back from another app, back to it whole. Returns how to stop. */
export function onReturn(again: () => void): () => void {
  looks.add(again);
  return () => void looks.delete(again);
}

/**
 * How far down it was as it was left. iPhone Safari shows a page it kept at its top first, and puts it where it was a
 * quarter of a second later, once the turn to it is over (filmed in the simulator, iOS 26.5): the turn's own picture of it
 * is of the wrong place too. So it stands where it was before anything of it is drawn, and Safari finds it there.
 */
let stood = 0;
const stand = () => {
  if (Math.abs(scrollY - stood) > 1) scrollTo({ top: stood, behavior: "instant" });
};

let away = false;
let whose = "";
let looked = false;
addEventListener("pagehide", (event) => {
  looked = false;
  away = event.persisted;
  if (!away) return;
  stood = scrollY;
  whose = session();
  for (const { last } of all) last?.();
});
function back() {
  if (away) {
    away = false;
    stand();
    for (const { first } of all) first?.();
    // (somebody else's now, or nobody's: it's opened as theirs)
    if (session() !== whose) return location.reload();
    const lang = storedLang();
    if (lang && lang !== getLang()) setLang(lang);
    // (what the other pages read since is in this tab's storage; what they made stale is gone from it)
    forgetMemory();
    for (const { again } of all) again?.();
  }
  looked = true;
  for (const again of [...looks]) again();
}
// (one that comes back whole is said twice, that it's seen and that it's shown: whichever comes first)
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && back());
addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  if (!looked) back();
  // (…and once more just before the first frame, where the browser says when that is: the last chance to be in its place)
  stand();
  addEventListener("pagereveal", stand, { once: true });
});

// (once the page is up: the service worker that answers for it is the one to ask)
if (document.readyState === "complete") void saysItKeeps();
else addEventListener("load", () => void saysItKeeps());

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
