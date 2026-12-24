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

/** At a popstate, before anything else. The browser reads it as soon as the event is over. */
export function arrived() {
  history.scrollRestoration = "manual";
  setTimeout(() => { history.scrollRestoration = "auto"; });
}

// (this module is loaded with the app's start, so this runs before the pages' own popstate listeners)
addEventListener("popstate", arrived);
