import { boxed, boxPage, windowTo, windowY } from "./ownScroll";

/**
 * An iPhone's screen after its keyboard (Steve on Dec 22, the site opened from his home screen: the player of 打碟
 * floated in the middle of the page). Since iOS 26, once the keyboard has gone Safari can go on thinking the screen is
 * where it was while it was up (`visualViewport` still pushed down, or still short), and lays everything
 * `position: fixed` that far off, for as long as the app is open: WebKit bugs 297779 and 300523, mostly in web apps on the
 * home screen. While a finger scrolls it says nothing of it, so nothing that is pinned can be told where to go instead.
 *
 * What does help is a window that never moves (lib/ownScroll.ts): the whole page scrolls in a box, and stays there.
 *  - Opened from the home screen, every page is in its box from the start. That is where this happens, and the first moment
 *    after a keyboard is one too many. (Until Dec 25 only 两清's pages were, and only once stuck: the front page's bar stood
 *    in the middle of the games, on the way back from 真心话大冒险.)
 *  - In Safari itself, or a chat's own browser, once the screen is found stuck: whenever typing ends, the page has been
 *    scrolled or the app comes back, look; nudge it, which can be enough; and if it stays so, in it goes, and so does every
 *    page this tab opens after it. Everybody else's pages scroll as pages do: only then does Safari fold its bars away, and
 *    a tap on the clock go to the top.
 * Until it is in there, `--screen-off` on <html> says how far off a stuck screen is, for what can count it in (ui/Toast.css,
 * 两清's dock). Every page on an iPhone loads this once it's painted (oopsSend.ts): a keyboard that was up in another app
 * will do.
 */

/** what the keyboard comes up for */
const TYPED = "input:not([type=button],[type=checkbox],[type=radio],[type=range],[type=file],[type=submit],[type=color]), textarea, select, [contenteditable]:not([contenteditable=false])";
export const typing = () => !!document.activeElement?.matches(TYPED);

type Screen = { offsetTop: number; height: number; scale: number };
/** Is the screen still where the keyboard had pushed it? (Not while somebody types, or with the page zoomed by hand.) */
export function stuck(v: Screen, inner: number, typed: boolean): boolean {
  if (typed || Math.abs(v.scale - 1) > 0.01) return false;
  return v.offsetTop > 1 || inner - v.height > 4;
}

/** How far too high whatever is pinned to the screen is drawn: nothing, unless the screen says it hangs further down than
 * what it is pinned to, and something pinned to its top (`top`: where that is) is above it indeed. Nothing while somebody
 * types or with the page zoomed by hand; and past the page's last line (`end`), where a finger can pull any page for a
 * moment, only while the screen is short too. */
export function offBy(v: Screen & { pageTop: number }, inner: number, typed: boolean, end: () => number, top: () => number): number {
  if (typed || Math.abs(v.scale - 1) > 0.01 || v.offsetTop <= 1) return 0;
  return inner - v.height > 4 || v.pageTop <= end() + 1 ? Math.max(0, Math.round(-top())) : 0;
}

/** The page a pixel on and back. One too short to scroll is made a little taller for that moment. */
export function nudge(done?: () => void) {
  const y = window.scrollY;
  const s = document.body.style;
  const short = document.documentElement.scrollHeight - window.innerHeight < 2;
  const was = s.minHeight;
  if (short) s.minHeight = `${window.innerHeight + 4}px`;
  const to = (top: number) => window.scrollTo({ top, left: window.scrollX, behavior: "instant" });
  to(y > 0 ? y - 1 : 1);
  requestAnimationFrame(() => {
    to(y);
    if (short) s.minHeight = was;
    done?.();
  });
}

/** stuck this long with nobody typing, it isn't a keyboard on its way out */
const FOR_GOOD = 900;
/** this tab's screen was found stuck: its next page is in the box from the start as well */
const STUCK = "changle.stuck";
const stuckBefore = () => {
  try {
    return !!sessionStorage.getItem(STUCK);
  } catch {
    return false;
  }
};
/** opened from an iPhone's home screen, as an app */
const asApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true;

let on = false;
/** Watches from now on. `tell` hears, once, of a screen that stays stuck: its numbers, and nothing of what is on it. */
export function startUnstick(tell?: (what: string) => void) {
  const v = window.visualViewport;
  if (on || !v) return;
  on = true;
  const root = document.documentElement;
  let timer = 0;
  // (nudged three times in a row without its giving in: left alone, but for once more at each later look)
  let tries = 0;
  /** when it was first found stuck; 0 while it isn't */
  let since = 0;
  let told = false;
  // (a finger on the glass is let finish: a nudge would take the page out from under it, and so would the box)
  let held = false;
  /** into the box as soon as the page is still */
  const wanted = asApp() || stuckBefore();
  let typed = typing();
  let off = 0;
  // (something pinned to the top of the screen, to see where that is. It counts nothing in)
  const pin = document.createElement("i");
  pin.className = "screen-top";
  pin.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none";
  document.body.appendChild(pin);
  const say = () => {
    const now = offBy(v, window.innerHeight, typing(), () => root.scrollHeight - window.innerHeight, () => pin.getBoundingClientRect().top);
    if (now === off) return;
    off = now;
    if (now) root.style.setProperty("--screen-off", `${now}px`);
    else root.style.removeProperty("--screen-off");
  };
  const look = () => {
    say();
    // (a field taken away while somebody was typing in it, a page saved and left, says nothing as it goes)
    if (typed && !typing()) return again();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      say();
      if (held) return;
      // (in its box the page has the window at its top. A keyboard can leave it further down; two fingers put it there on purpose)
      if (boxed() && !typing() && Math.abs(v.scale - 1) <= 0.01 && windowY()) windowTo(0);
      if (wanted && !typing()) boxPage();
      if (!stuck(v, window.innerHeight, typing())) return void (tries = since = 0);
      since ||= performance.now();
      if (!boxed() && tries++ < 3) return nudge(look);
      const left = since + FOR_GOOD - performance.now();
      if (left > 0) return void (timer = window.setTimeout(look, left));
      if (!told) tell?.(`the screen stayed as the keyboard left it: ${Math.round(window.innerHeight)} tall, seen ${Math.round(v.offsetTop)}+${Math.round(v.height)}, pinned at ${Math.round(pin.getBoundingClientRect().top)}${boxed() ? ", in its box" : ""}`);
      told = true;
      try {
        sessionStorage.setItem(STUCK, "1");
      } catch {
        /* the next page finds out for itself */
      }
      boxPage();
      say();
    }, 120);
  };
  const again = () => {
    typed = typing();
    tries = 0;
    look();
    // (the keyboard takes a quarter of a second to go, more on a busy phone, and Safari says nothing once it has)
    for (const ms of [420, 1000, 2000])
      window.setTimeout(() => {
        tries = Math.min(tries, 2);
        look();
      }, ms);
  };
  const touch = (e: TouchEvent) => {
    held = e.touches.length > 0;
    if (!held) look();
  };
  for (const what of ["touchstart", "touchend", "touchcancel"] as const) window.addEventListener(what, touch, { passive: true, capture: true });
  document.addEventListener("focusin", () => (typed = typing()));
  document.addEventListener("focusout", again);
  document.addEventListener("visibilitychange", again);
  window.addEventListener("pageshow", again);
  window.addEventListener("scroll", look, { passive: true });
  v.addEventListener("resize", look);
  v.addEventListener("scroll", look);
  again();
}
