import { useLayoutEffect } from "react";

/** How long after an iPhone's keyboard has gone it may still move the page. */
const GOING_MS = 2500;

/**
 * The lobby and every game start at their top, not wherever the page before was left. And they stay there while a keyboard
 * goes: whoever had typed their name at the door on an iPhone sat down looking at the lower half of the lobby, with the table
 * and themselves at it out of sight, because the keyboard had pushed the page up and it was still up when the lobby came (seen
 * in the iPhone simulator, 2027-01-02). A busy phone takes its time over it and Safari doesn't tell of every step, so the page
 * is looked at until the keyboard has been gone for a while, not for so many seconds from here. A finger on the page ends it:
 * from then on it goes where they want.
 */
export function useFromTheTop(on = true) {
  useLayoutEffect(() => {
    if (!on) return;
    window.scrollTo(0, 0);
    const seen = window.visualViewport;
    if (!seen) return;
    const off = new AbortController();
    const { signal } = off;
    const keyboard = () => seen.offsetTop > 1 || window.innerHeight - seen.height > 4;
    let till = performance.now() + GOING_MS;
    const look = () => {
      if (keyboard()) till = performance.now() + GOING_MS;
      if (window.scrollY) window.scrollTo(0, 0);
      if (performance.now() >= till) off.abort();
    };
    // (with no keyboard there is nothing to look for, and a game may move the page by itself)
    const id = keyboard() ? window.setInterval(look, 200) : window.setTimeout(() => off.abort(), GOING_MS);
    signal.addEventListener("abort", () => window.clearInterval(id));
    for (const t of ["resize", "scroll"]) seen.addEventListener(t, look, { signal });
    for (const t of ["touchstart", "wheel", "keydown"]) window.addEventListener(t, () => off.abort(), { signal, passive: true });
    return () => off.abort();
    // (once, as it comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
