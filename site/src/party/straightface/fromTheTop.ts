import { useLayoutEffect } from "react";

/** A new screen starts at its top, wherever the last one was scrolled to (on a small phone the result is longer than the screen). */
export function useFromTheTop(screen: string) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    // (a table's phone on its side scrolls inside the frame)
    document.querySelector(".net-body")?.scrollTo(0, 0);
  }, [screen]);
}
