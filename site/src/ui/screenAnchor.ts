import { useLayoutEffect, type RefObject } from "react";

const ua = navigator.userAgent;
/** An iPhone or an iPad (an iPad's Safari says it's a Mac, but has a touch screen). */
export const IOS = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(ua);

/**
 * Keeps an open layer on the screen by its own numbers instead of `position: fixed`, on an iPhone or
 * an iPad. Their Safari can lose track of where fixed things go after a while (a web app left in the
 * background, the keyboard put away): a game's card then opened at the top of the page, scrolled out
 * of sight (Steve, 2026-11-19). The layer is laid into the page where the screen is (the visual
 * viewport) and follows it while it's open: the keyboard coming up, the phone turning.
 * - by default it covers the screen (a sheet's dimmed backdrop, with the sheet at its foot);
 * - `bottom`: it stands on the screen's bottom edge, whatever its height (a dialog that is the sheet).
 * `scrolls`: a finger dragged anywhere else on the layer doesn't scroll the page away under it; only
 * what's inside this (the sheet's own list) moves.
 * On Android `position: fixed` does the job, until the keyboard comes up: Chrome lays it over the page,
 * and what stands at the foot of a sheet, its button, was behind it (a finger on Android, 2026-12-22).
 * While it's up the layer keeps to what it leaves, as on an iPhone.
 * Elsewhere nothing changes. (Kept small: it's in the home page's first download.)
 */
export function useScreenAnchor(ref: RefObject<HTMLElement | null>, active: boolean, bottom?: boolean, scrolls?: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!(IOS || ANDROID) || !active || !el || !vv) return;
    const place = () => {
      const h = vv.height;
      const own = IOS || innerHeight - h * vv.scale > 1;
      const set = (name: string, to: string) => el.style.setProperty(name, own ? to : "");
      if (IOS) set("position", "absolute");
      set("bottom", "auto");
      set("--screen-h", h + "px");
      set("top", (IOS ? vv.pageTop : vv.offsetTop) + (bottom ? h : 0) + "px");
      if (bottom) set("translate", "0 -100%");
      else set("height", h + "px");
    };
    const stop = (e: TouchEvent) => {
      if (scrolls && !(e.target as Element).closest?.(scrolls)) e.preventDefault();
    };
    const on = ["scroll", "resize"];
    place();
    for (const t of on) {
      window.addEventListener(t, place);
      vv.addEventListener(t, place);
    }
    if (IOS) el.addEventListener("touchmove", stop, { passive: false });
    return () => {
      for (const t of on) {
        window.removeEventListener(t, place);
        vv.removeEventListener(t, place);
      }
      el.removeEventListener("touchmove", stop);
    };
  }, [ref, active, bottom, scrolls]);
}
