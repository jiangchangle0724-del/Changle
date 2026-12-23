/**
 * An iPhone's screen, put right after the keyboard (Steve on Dec 22, the site opened from his home screen: the
 * player of 打碟 floated in the middle of the page). Since iOS 26, once the keyboard has gone Safari can go on
 * thinking the screen is where it was while it was up (`visualViewport` still pushed down, or still short), and lays
 * everything `position: fixed` that far off: WebKit bugs 297779 and 300523, mostly in web apps on the home screen.
 * No style undoes it; the page scrolled by a pixel and back does, as it's measured again.
 * So: whenever typing ends, the page has been scrolled, or the app comes back, look whether it's stuck, and nudge it.
 * Loaded the first time somebody types on an iPhone (oopsSend.ts, which every page loads once it's painted).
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

let on = false;
/** Watches from now on. */
export function startUnstick() {
  const v = window.visualViewport;
  if (on || !v) return;
  on = true;
  let timer = 0;
  // (nudged three times in a row without its giving in: left alone until something changes)
  let tries = 0;
  const look = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!stuck(v, window.innerHeight, typing())) {
        tries = 0;
        return;
      }
      if (tries++ < 3) nudge(look);
    }, 120);
  };
  const again = () => {
    tries = 0;
    look();
    // (the keyboard takes a quarter of a second to go, and Safari says nothing once it has)
    window.setTimeout(look, 420);
  };
  document.addEventListener("focusout", again);
  document.addEventListener("visibilitychange", again);
  window.addEventListener("pageshow", again);
  window.addEventListener("scroll", look, { passive: true });
  v.addEventListener("resize", look);
  v.addEventListener("scroll", look);
  again();
}
