import { needOwnScroll, ownScroller } from "./ownScroll";

/**
 * An iPhone's screen, put right after the keyboard (Steve on Dec 22, the site opened from his home screen: the
 * player of 打碟 floated in the middle of the page). Since iOS 26, once the keyboard has gone Safari can go on
 * thinking the screen is where it was while it was up (`visualViewport` still pushed down, or still short), and lays
 * everything `position: fixed` that far off: WebKit bugs 297779 and 300523, mostly in web apps on the home screen.
 * No style undoes it; the page scrolled by a pixel and back does, as it's measured again.
 * So: whenever typing ends, the page has been scrolled, or the app comes back, look whether it's stuck, and nudge it.
 * And while it is stuck, a nudge or not (a screen that stays short as if the keyboard were still up doesn't mind one),
 * say how far off: `--screen-off`, on <html>. What is pinned to the screen counts that in (ui/Toast.css, 两清's dock),
 * and stands where it should once the page is still. (Steve, Dec 25: 两清's two buttons in the middle of its list,
 * a keyboard's height up: scrolled down, the short screen hangs at the foot of the one things are pinned to.)
 * While a finger scrolls Safari says nothing of where that is, and what is pinned goes up with the page all the same.
 * So where nudging doesn't help, a page that can scrolls by itself from then on, and the window stands still
 * (lib/ownScroll.ts).
 * Every page on an iPhone loads it once it's painted (oopsSend.ts): a keyboard that was up in another app will do.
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
  // (a finger on the glass is let finish: a nudge would take the page out from under it)
  let held = false;
  let typed = typing();
  let off = 0;
  // (something pinned to the top of the screen, to see where that is. It counts nothing in)
  const pin = document.createElement("i");
  pin.className = "screen-top";
  pin.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none";
  document.body.append(pin);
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
      const own = ownScroller();
      // (a page that scrolls by itself: the window has nowhere to be but its top, where a keyboard can leave it)
      if (own && !held && !typing() && window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
      if (!stuck(v, window.innerHeight, typing())) {
        tries = since = 0;
        if (!typing()) needOwnScroll(false);
        return;
      }
      since ||= performance.now();
      if (held || own) return;
      if (tries++ < 3) return nudge(look);
      const left = since + FOR_GOOD - performance.now();
      if (left > 0) return void (timer = window.setTimeout(look, left));
      if (!told) tell?.(`the screen stayed as the keyboard left it: ${Math.round(window.innerHeight)} tall, seen ${Math.round(v.offsetTop)}+${Math.round(v.height)}, pinned at ${Math.round(pin.getBoundingClientRect().top)}`);
      told = true;
      needOwnScroll(true);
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
