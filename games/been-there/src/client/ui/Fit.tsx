import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

/**
 * A column of cards that shrinks them when they'd run off the bottom (nobody scrolls a TV): an arrival
 * card, the news and a question, or a game's report, can be taller than a smaller screen, in English
 * especially. They're laid out wider by the same factor, so the text wraps into fewer lines rather than
 * getting squeezed.
 */
export function FitColumn({ class: cls, children }: { class: string; children: ComponentChildren }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      i.classList.remove("shrunk");
      const room = o.clientHeight;
      const need = i.offsetHeight;
      if (room > 0 && need > room) {
        i.style.setProperty("--fit", (room / need).toFixed(3));
        i.classList.add("shrunk");
      }
    };
    // Straight away, before the change is painted, so a card never shows cut off. (Both observers report
    // before the next paint; fit() changes only a class and a style, which neither of them watches.)
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    const mo = new MutationObserver(fit);
    mo.observe(i, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(fit);
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
  return (
    <div class={cls} ref={outer}>
      <div class="fit" ref={inner}>
        {children}
      </div>
    </div>
  );
}
