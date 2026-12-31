// Steps in this tab's history, for a page or for a sheet or screen over one.
//
// iPhone Safari shows its picture of a step under a swipe to it only when that step's scroll restoration is "auto",
// or when both steps happen to be scrolled to the same place (WebKit, ViewGestureControllerIOS, `canUseSnapshot`).
// Otherwise the swipe, and the moment after it, are plain white (Steve, 2026-12-20). So a step is "auto" for as long
// as it's looked at: whichever way it's left, by a tap, a swipe either way or a link to the merchants' side (a
// document of its own), there's a picture of it. Only while one is being arrived at is it "manual": the browser would
// scroll the page still on screen, and each page places itself (nav.ts).

/** Leave this step for a new one. */
export function pushStep(state: unknown, url?: string | URL) {
  history.scrollRestoration = "auto";
  history.pushState(state, "", url);
}

/** At a popstate, before anything else. WebKit reads it as soon as the event is over. */
export function arrived() {
  history.scrollRestoration = "manual";
  setTimeout(() => { history.scrollRestoration = "auto"; });
}

/**
 * At a popstate that leaves the page (or the checkout) on screen: it stays as it is till it goes. Chrome has read the
 * restoration before the event (2026-12-31): as that ends it moves what's on screen to where the step arrived at was,
 * and a page at its top showed its end before it slid away. It's put back before it's next painted, unless what's
 * arrived at has been drawn by then and put in its place (`placed`). (Not at every popstate: a link to a place further
 * down the same page is one too, and goes there.)
 */
export function stays() {
  stands = scrollY;
  setTimeout(back);
  requestAnimationFrame(back);
}
let stands: number | null = null;
function back() {
  if (stands !== null && Math.abs(scrollY - stands) > 1) scrollTo({ top: stands, behavior: "instant" });
  placed();
}
/** What's arrived at is on the screen, where it belongs. */
export const placed = () => {
  stands = null;
};

// (this module is loaded with the app's start, so this runs before the pages' own popstate listeners)
addEventListener("popstate", arrived);
