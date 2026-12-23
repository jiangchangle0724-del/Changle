import { useLayoutEffect } from "react";

/**
 * Held upright a dictionary is at its biggest, and it goes round the table that way: no hint to turn the
 * phone (ui/ScreenHints.tsx), which on an iPhone lay over 开始 and the books. Held sideways, the one about
 * the toolbar may come. (Before the hint's own effect: it hears of a turn in the order it asked.)
 */
export function useUpright() {
  useLayoutEffect(() => {
    const upright = window.matchMedia("(orientation: portrait)");
    const page = document.documentElement;
    const say = () => {
      if (upright.matches) page.dataset.portrait = "";
      else delete page.dataset.portrait;
    };
    say();
    upright.addEventListener("change", say);
    return () => {
      upright.removeEventListener("change", say);
      delete page.dataset.portrait;
    };
  }, []);
}

/** A new screen starts at its top, wherever the last one was scrolled to (on a small phone the result is longer than the screen). */
export function useFromTheTop(screen: string) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    // (a table's phone on its side scrolls inside the frame)
    document.querySelector(".net-body")?.scrollTo(0, 0);
  }, [screen]);
}
