// A menu's sections in a row that stays under the top bar (a group buy's goods, Offer.tsx; a shop's
// own goods, Shop.tsx), as on a delivery app's store: the words in a row, a line under the one in
// view that slides along to the next; tapped, the page goes to that section. The row alone moves to
// keep the lit one in sight: the page keeps its place.
import { useEffect, useRef, useState } from "preact/hooks";

const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** `ids`: the sections' elements, in the order of `names`. */
export function SectionTabs({ names, ids, label }: { names: string[]; ids: string[]; label: string }) {
  const [lit, setLit] = useState(0);
  const strip = useRef<HTMLElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const restoring = useRef<number | undefined>(history.state?.rows?.sections);
  const sections = ids.join("\n");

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
          if (top !== undefined && top < line) current = at;
        });
        if (!first) restoring.current = undefined;
        first = false;
        setLit(current);
      });
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      window.removeEventListener("scroll", follow);
      cancelAnimationFrame(frame);
    };
  }, [sections]);

  // the line slides to the lit one, which its row keeps in sight
  useEffect(() => {
    const row = strip.current;
    const on = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row || !on) return;
    ink.current?.style.setProperty("--ink-x", `${on.offsetLeft}px`);
    ink.current?.style.setProperty("--ink-w", `${on.offsetWidth}px`);
    if (restoring.current !== undefined) {
      row.scrollLeft = restoring.current;
      return;
    }
    row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: smooth() });
  }, [lit, names.join("\n")]);

  return (
    <nav data-scroll-row="sections" class="tabs tabs-line" aria-label={label} ref={strip}>
      <span class="tab-ink" ref={ink} aria-hidden="true" />
      {names.map((name, at) => (
        <button type="button" key={ids[at]} class="tab" aria-current={lit === at ? "true" : undefined} onClick={() => document.getElementById(ids[at])?.scrollIntoView({ behavior: smooth(), block: "start" })}>
          {name}
        </button>
      ))}
    </nav>
  );
}
