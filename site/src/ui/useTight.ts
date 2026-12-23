import { useLayoutEffect, useRef } from "react";

/**
 * A long name on a narrow phone ("In All Seriousness"): the house at the top left keeps its place without its
 * word (`data-tight` on the bar, HallButton.css), so the name fits. For a bar whose h1 has the name in a span.
 */
export function useTight(name: string) {
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const fit = () => {
      delete el.dataset.tight;
      const words = el.querySelector("h1 > span");
      if (words && words.scrollWidth > words.clientWidth) el.dataset.tight = "";
    };
    fit();
    const width = new ResizeObserver(fit);
    width.observe(el);
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    return () => {
      on = false;
      width.disconnect();
    };
  }, [name]);
  return bar;
}
