import { useLayoutEffect } from "react";

/** How long an iPhone's keyboard may still be on its way out. */
const GOING_MS = 2500;

/**
 * The lobby and every game start at their top, not wherever the page before was left. And they stay there while a keyboard
 * goes: whoever had typed their name at the door on an iPhone sat down looking at the lower half of the lobby, with the table
 * and themselves at it out of sight, because the keyboard had pushed the page up and it was still up when the lobby came (seen
 * in the iPhone simulator, 2027-01-02). A finger on the page ends it: from then on it goes where they want.
 */
export function useFromTheTop(on = true) {
  useLayoutEffect(() => {
    if (!on) return;
    window.scrollTo(0, 0);
    const seen = window.visualViewport;
    if (!seen) return;
    const off = new AbortController();
    const { signal } = off;
    const done = () => off.abort();
    for (const t of ["resize", "scroll"]) seen.addEventListener(t, () => window.scrollY && window.scrollTo(0, 0), { signal });
    for (const t of ["touchstart", "wheel", "keydown"]) window.addEventListener(t, done, { signal, passive: true });
    const id = window.setTimeout(done, GOING_MS);
    return () => {
      window.clearTimeout(id);
      done();
    };
    // (once, as it comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
