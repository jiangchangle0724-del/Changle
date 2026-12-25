// A menu's sections in a row that stays under the top bar (a group buy's goods, Offer.tsx; a shop's
// own goods, Shop.tsx), as on a delivery app's store: the words in a row, a line under the one in
// view that slides along to the next; tapped, the page goes to that section. The row alone moves to
// keep the lit one in sight: the page keeps its place.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** `ids`: the sections' elements, in the order of `names`. `children`: what stands before them in the row, and stays there. */
export function SectionTabs({ names, ids, label, children }: { names: string[]; ids: string[]; label: string; children?: ComponentChildren }) {
  const [lit, setLit] = useState(0);
  const strip = useRef<HTMLElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const restoring = useRef<number | undefined>(history.state?.rows?.sections);
  const sections = ids.join("\n");
  /** The one tapped, till it has come up under the row: a page that ends before it can (T159) still says it's this one. */
  const tapped = useRef<number | null>(null);
  const look = useRef(() => {});

  // the one in view: the last whose top has come up under the row
  useEffect(() => {
    let frame = 0;
    let first = true;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = (strip.current?.getBoundingClientRect().bottom ?? 0) + 8;
        let current = 0;
        ids.forEach((id, at) => {
          const top = document.getElementById(id)?.getBoundingClientRect().top;
          if (top === undefined || top >= line) return;
          current = at;
          if (at === tapped.current) tapped.current = null;
        });
        if (tapped.current !== null && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = tapped.current;
        if (!first) restoring.current = undefined;
        first = false;
        setLit(current);
      });
    };
    look.current = follow;
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      window.removeEventListener("scroll", follow);
      cancelAnimationFrame(frame);
    };
  }, [sections]);

  const litOne = () => strip.current?.querySelector<HTMLElement>('[aria-current="true"]');
  // the line slides to the lit one (which moves along too, as what's before the names gets wider)…
  useEffect(() => {
    const on = litOne();
    if (!on) return;
    ink.current?.style.setProperty("--ink-x", `${on.offsetLeft}px`);
    ink.current?.style.setProperty("--ink-w", `${on.offsetWidth}px`);
  });
  // …which its row keeps in sight
  useEffect(() => {
    const row = strip.current;
    const on = litOne();
    if (!row || !on) return;
    if (restoring.current !== undefined) {
      row.scrollLeft = restoring.current;
      return;
    }
    // (the middle of what's left of the row, beside what stays before the names)
    const before = (ink.current?.previousElementSibling as HTMLElement | null)?.offsetWidth ?? 0;
    row.scrollTo({ left: on.offsetLeft - before - (row.clientWidth - before - on.offsetWidth) / 2, behavior: smooth() });
  }, [lit, names.join("\n")]);

  const goTo = (at: number) => {
    tapped.current = at;
    document.getElementById(ids[at])?.scrollIntoView({ behavior: smooth(), block: "start" });
    // (at the page's end already: nothing scrolls, and nothing else would say so)
    look.current();
  };
  return (
    <nav data-scroll-row="sections" class="tabs tabs-line" aria-label={label} ref={strip}>
      {children}
      <span class="tab-ink" ref={ink} aria-hidden="true" />
      {names.map((name, at) => (
        <button type="button" key={ids[at]} class="tab" aria-current={lit === at ? "true" : undefined} onClick={() => goTo(at)}>
          {name}
        </button>
      ))}
    </nav>
  );
}
