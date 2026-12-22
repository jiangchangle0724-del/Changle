// Rows that trade places slide to them instead of jumping there. Only their painting moves: the list is in its new order
// at once, for the finger and for the screen reader; with reduced motion nothing slides.
import { useLayoutEffect, useRef } from "preact/hooks";
import { milliseconds } from "./meters";

/** `order`: what the rows are, in order; each row carries its own `data-key`. */
export function useFlip(list: { current: HTMLElement | null }, order: string): void {
  const was = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const rows = [...list.current?.children ?? []] as HTMLElement[];
    const before = was.current;
    was.current = new Map(rows.map((row) => [row.dataset.key!, row.offsetTop]));
    if (!before.size || !rows.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const css = getComputedStyle(rows[0]!);
    const timing = { duration: milliseconds(css, "--dur-enter"), easing: css.getPropertyValue("--ease-out").trim() };
    for (const row of rows) {
      const from = before.get(row.dataset.key!);
      if (from === row.offsetTop) continue;
      row.animate?.(from === undefined ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${from - row.offsetTop}px)` }, { transform: "none" }], timing);
    }
  }, [order]);
}
