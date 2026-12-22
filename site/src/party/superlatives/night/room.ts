import { useLayoutEffect, type RefObject } from "react";

/** smaller than this (of the size the screen would give them), something else goes first */
const SMALL = 0.76;

/**
 * The people as large as the stage has room for. Names, titles and questions take the lines they need; the
 * 团子 get the rest: `--fit` comes down from 1 until the stage is no taller than the screen gives it, so
 * nobody stands behind the buttons and the page never scrolls. A small phone with ten people round it needs
 * this; most never leave 1. `whole`: the stage wears it, and the sign gives up some of its size too (a
 * ballot); otherwise the element itself does. `again`: measure once more when this changes. The big
 * screen's canvas has sizes of its own.
 */
export function useRoom(ref: RefObject<HTMLElement | null>, { least, whole = false, again }: { least: number; whole?: boolean; again: string }) {
  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.closest<HTMLElement>(".aw");
    if (!el || !stage || stage.classList.contains("is-tv")) return;
    const wears = whole ? stage : el;
    /** how tall the stage is with the people at this size */
    const tall = (k: number) => {
      wears.style.setProperty("--fit", k.toFixed(2));
      return stage.offsetHeight;
    };
    const largest = () => {
      const low = tall(least);
      let k = 1;
      while (k > least && tall(k) > low + 1) k = Math.max(least, k - 0.04);
      return k;
    };
    const fit = () => {
      delete el.dataset.tight;
      // rather than draw everyone tiny, the element leaves out what it can: Finale the reasons, then the sign too
      for (const less of ["", "more"]) {
        const over = document.documentElement.scrollHeight > window.innerHeight + 1;
        if (less ? !over : largest() >= SMALL && !over) break;
        el.dataset.tight = less;
        largest();
      }
    };
    fit();
    let gone = false;
    // the first one of a visit is measured before its font is in
    void document.fonts?.ready.then(() => !gone && fit());
    window.addEventListener("resize", fit);
    return () => {
      gone = true;
      window.removeEventListener("resize", fit);
      wears.style.removeProperty("--fit");
    };
  }, [ref, least, whole, again]);
}
