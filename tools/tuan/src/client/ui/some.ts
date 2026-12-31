// 长名单 (T212): a list of hundreds is drawn a part at a time, the first so many and more as their end comes near. A shop with
// three hundred orders had every one of them drawn again for each letter typed in its search and each view picked: most of
// a second on a slow phone, each time. How far down a list somebody has been is kept for this tab, so gone back to, it's as
// long as it was, and the page finds its place in it (nav.ts).
import { useEffect, useRef, useState } from "preact/hooks";

const FIRST = 40;
const MORE = 60;
const AHEAD = "1500px 0px";
const KEPT = "tuan.some";

let far: Record<string, number> | null = null;
function reached(): Record<string, number> {
  if (far) return far;
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEPT) ?? "{}");
    far = kept && typeof kept === "object" ? (kept as Record<string, number>) : {};
  } catch {
    far = {};
  }
  return far;
}

/** How many of a list (`key`: which; "": one that starts over, what a search found) to draw of `all`; `end` goes after the last of them, while there are more; `need`: at least so many, now. */
export function useSome<T extends Element>(key: string, all: number) {
  const [, turn] = useState(0);
  const at = useRef({ key, n: reached()[key] || FIRST });
  if (at.current.key !== key) at.current = { key, n: reached()[key] || FIRST };
  const end = useRef<T>(null);
  const some = Math.min(all, at.current.n);
  const need = (n: number) => {
    if (n <= at.current.n) return;
    at.current = { key, n };
    if (key) {
      far = { ...reached(), [key]: n };
      try {
        sessionStorage.setItem(KEPT, JSON.stringify(far));
      } catch {
        // (a phone that keeps nothing: for as long as this page is open)
      }
    }
    turn((times) => times + 1);
  };
  useEffect(() => {
    if (some >= all || !end.current) return;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && need(at.current.n + MORE), { rootMargin: AHEAD });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [key, some, all]);
  return { some, end, need };
}
