// Steps in this tab's history, for a page or for a sheet or screen over one.
//
// iPhone Safari draws its picture of a step during a swipe back only when that step's scroll restoration is
// "auto", or when both steps happen to be scrolled to the same place (WebKit, ViewGestureControllerIOS,
// `canUseSnapshot`). Otherwise the swipe, and the moment after it, show plain white (Steve, 2026-12-20).
// So the step being left keeps "auto"; arriving at a step (popstate, before the browser would scroll it)
// turns it back to "manual", so each page still places itself (nav.ts) as it always has.

/** Leave this step for a new one. */
export function pushStep(state: unknown, url?: string | URL) {
  history.scrollRestoration = "auto";
  history.pushState(state, "", url);
}

/** At a popstate, before anything else: the page arrived at scrolls itself, not the browser. */
export function arrived() {
  history.scrollRestoration = "manual";
}

// (this module is loaded with the app's start, so this runs before the pages' own popstate listeners)
addEventListener("popstate", arrived);
