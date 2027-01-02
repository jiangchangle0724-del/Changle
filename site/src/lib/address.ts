// The site has one address. Its pages can be copied and put up at another one: whoever opens them there is taken to the
// real site, to the page they were after, and nothing of the copy is drawn (main.tsx).
const HOME = "changle.ca";

/**
 * Where the pages run besides: at Pages' own address and each version's, on this computer and the network round it, where
 * they are tried (.invalid is nowhere: some tests), and at two places that only pass a page on, Google's translator and the
 * Internet Archive. To try the built site anywhere else (through a tunnel, say), name the place here first.
 */
const KNOWN = /(^|\.)(changle\.ca|changle-ets\.pages\.dev|translate\.goog|archive\.org|local|invalid)$|^(127|10|192\.168|172)\.|^\[|^[^.]+$/;

type Place = { hostname: string; pathname: string; search: string; hash: string };

/**
 * The same page on the real site, which hears where it was opened instead (`copy`, lib/oopsSend.ts); "" where it may be.
 * (One saved to a disk says nothing of where it came from: the front page.)
 */
export const homeOf = (at: Place) =>
  // (in pieces: some copying tools change every whole address they find in a script)
  KNOWN.test(at.hostname) ? "" : ["https:", "", HOME + (at.hostname ? at.pathname : "/") + (at.search ? at.search + "&" : "?") + "copy=" + at.hostname + at.hash].join("/");

/** Leaves for the real site from a page that is somewhere else. True: it's on its way, so there is nothing to draw. */
export function goHome(): boolean {
  const home = homeOf(location);
  try {
    // (a network that shows every site under an address of its own would bring it straight back: then it stays)
    if (!home || Date.now() - (sessionStorage.home ?? 0) < 10_000) return false;
    sessionStorage.home = Date.now();
  } catch {
    // no storage there: it goes all the same
  }
  location.replace(home);
  return true;
}
