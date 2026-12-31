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
 * viewport) and follows it while it's open: the keyboard coming up, the phone turning. On a page 林波舞 has
 * turned back upright its own styles say where a layer goes (styles/limbo.css), and these numbers stay out of it.
 * - by default it covers the screen (a sheet's dimmed backdrop, with the sheet at its foot);
 * - `bottom`: it stands on the screen's bottom edge, whatever its height (a dialog that is the sheet).
 * `scrolls`: a finger dragged anywhere else on the layer doesn't scroll the page away under it; only
 * what's inside this (the sheet's own list) moves.
 * On Android `position: fixed` does the job, until the keyboard comes up: Chrome lays it over the page,
 * and what a sheet has at its foot, its button, was behind it (a finger on an Android phone, 2026-12-22).
 * While it's up the layer keeps to what it leaves, as on an iPhone.
 * Elsewhere nothing changes. (Kept small: it's in the home page's first download.)
 */
export function useScreenAnchor(ref: RefObject<HTMLElement | null>, active: boolean, bottom?: boolean, scrolls?: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!(IOS || ANDROID) || !active || !el || !vv) return;
    const s = el.style;
    const root = document.documentElement;
    const place = () => {
      // (what Safari says of the visual viewport counts while the keyboard is up, and only then: once it has been
      // up, that can stay wrong for good, and a sheet stands a keyboard's height off. Steve, 2026-12-22)
      const typing = !IOS || document.activeElement?.matches("input, textarea, select");
      const h = typing ? vv.height : window.innerHeight;
      // (asked before anything is changed: asking has the page laid out, and with the layer's height not written yet
      // a sheet was as tall as its list for that moment, and a list scrolled down was back at its top)
      // (a page that scrolls in its box, lib/ownScroll.ts: a sheet laid into it goes by the box, one in the top layer doesn't move with it)
      const box = root.matches(".is-boxed") && (el.matches("dialog") ? 0 : document.body.scrollTop);
      const y = !IOS ? vv.offsetTop : typing ? vv.pageTop + +box : box === false ? window.scrollY : box;
      for (const own of ["position", "inset", "height", "--screen-h"]) s.removeProperty(own);
      if (root.dataset.turned || (!IOS && innerHeight - vv.height * vv.scale < 1)) return;
      if (IOS) s.position = "absolute";
      s.bottom = "auto";
      s.setProperty("--screen-h", h + "px");
      // (its own height counted off, not a `translate` of -100%: with that left out for a moment, as while a sheet's
      // way in plays on an iPhone, the sheet stands under the screen and only the dimmed page is seen)
      if (!bottom) s.height = h + "px";
      s.top = y + (bottom ? h - el.offsetHeight : 0) + "px";
    };
    const grown = bottom && "ResizeObserver" in window ? new ResizeObserver(place) : null;
    grown?.observe(el);
    const stop = (e: TouchEvent) => {
      if (scrolls && !(e.target as Element).closest?.(scrolls)) e.preventDefault();
    };
    place();
    const off = new AbortController();
    const { signal } = off;
    for (const at of [window, vv]) for (const t of ["scroll", "resize"]) at.addEventListener(t, place, { signal });
    // (a field in it tapped, or left: the keyboard is a moment behind)
    for (const t of ["focusin", "focusout"]) el.addEventListener(t, () => window.setTimeout(place, 60), { signal });
    if (IOS) el.addEventListener("touchmove", stop, { passive: false, signal });
    return () => {
      grown?.disconnect();
      off.abort();
    };
  }, [ref, active, bottom, scrolls]);
}
