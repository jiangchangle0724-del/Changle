import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

/** how much smaller than it's meant to be a headline may get to stay on one line; past that it takes two */
const LEAST = 0.68;

/** What's said at the top, on one line whenever it can be: a long name makes it smaller, not taller, and the court under it stays where it is. */
export function Say({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const fit = () => {
    const el = ref.current;
    const box = el?.closest<HTMLElement>(".kg-says, .tvk2-says");
    if (!el || !box) return;
    el.style.fontSize = "";
    el.style.whiteSpace = "nowrap";
    const k = (box.clientWidth - 4) / el.scrollWidth;
    const size = parseFloat(getComputedStyle(el).fontSize);
    el.style.whiteSpace = "";
    if (k < 1) el.style.fontSize = `${(size * Math.max(LEAST, k)).toFixed(2)}px`;
  };
  useLayoutEffect(fit);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <h2 className={className} ref={ref}>
      {children}
    </h2>
  );
}
