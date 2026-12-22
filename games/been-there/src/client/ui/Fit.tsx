import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

/** What a column that's too tall leaves out first, one step after another (tv.css): the small print; then
 * the cards of the world event and the news, a few words of each left; then some of the picture. */
const LESS = ["less", "least", "bare"];

/**
 * A column of cards that fits, whatever's in it (nobody scrolls a TV): an arrival card, the news and a
 * question, or a game's report, can be taller than a smaller screen, in English especially. What matters
 * least goes first, so what's left stays big enough to read from the sofa. Only what's still too tall is
 * shrunk, laid out wider by the same factor, so its text wraps into fewer lines rather than getting
 * squeezed.
 */
export function FitColumn({ class: cls, children }: { class: string; children: ComponentChildren }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      i.classList.remove("shrunk", ...LESS);
      const room = o.clientHeight;
      if (room <= 0) return;
      for (const step of LESS) if (i.offsetHeight > room) i.classList.add(step);
      const need = i.offsetHeight;
      if (need > room) {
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
