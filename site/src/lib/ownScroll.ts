/**
 * A page that scrolls inside #root, with the window standing still. For an iPhone that goes on thinking its keyboard
 * is up (lib/unstick.ts): whatever is pinned to its screen then goes up with the page for as much as the keyboard took,
 * and only comes back once the finger is still (Steve, Dec 25: 两清's two buttons in the middle of its list, twice).
 * A page whose window never moves has nothing for Safari to be wrong about. Everybody else's pages, and this phone's
 * until it is stuck, scroll as pages do: an iPhone goes to the top at a tap on its status bar, and only the window does.
 *
 * Only for pages that ask for it (useOwnScroll) and go by their scroll through what is here: 两清's. How #root then
 * lies on the screen is in those pages' styles, under html.is-own-scroll.
 */
import { useLayoutEffect } from "react";

const CLASS = "is-own-scroll";
/** the screen is stuck and stays so */
let needed = false;
/** pages up that can do with it */
let pages = 0;

/** What scrolls the page, while it isn't the window. */
export const ownScroller = () => (document.documentElement.classList.contains(CLASS) ? document.getElementById("root") : null);

/** How far down the page is. */
export const pageY = () => ownScroller()?.scrollTop ?? window.scrollY;
export function scrollPage(y: number) {
  const own = ownScroller();
  if (own) own.scrollTop = y;
  else window.scrollTo(0, y);
}
export function scrollPageBy(y: number) {
  const own = ownScroller();
  if (own) own.scrollTop += y;
  else window.scrollBy(0, y);
}
/** Is the page no taller than the screen? */
export const pageFits = () => {
  const own = ownScroller();
  // (in there every page is a pixel taller than the screen)
  if (own) return own.scrollHeight <= own.clientHeight + 2;
  const page = document.scrollingElement;
  return !page || page.scrollHeight <= window.innerHeight + 1;
};

/** From the window to #root, where it is, before the next frame is drawn. */
function take() {
  const root = document.getElementById("root");
  if (!needed || !pages || !root || ownScroller()) return;
  const y = window.scrollY;
  document.documentElement.classList.add(CLASS);
  root.scrollTop = y;
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

/** The screen is stuck for good, or is itself again (then the page that is up stays as it is, and the next one is as ever). */
export function needOwnScroll(on: boolean) {
  needed = on;
  take();
}

/** A page that can scroll by itself is up: it does from its first moment where that is needed. As it goes, the window has it back. */
export function allowOwnScroll() {
  pages++;
  take();
  return () => {
    if (!--pages) document.documentElement.classList.remove(CLASS);
  };
}
export const useOwnScroll = () => useLayoutEffect(allowOwnScroll, []);
