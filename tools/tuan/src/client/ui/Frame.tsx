// What stands around a page of 商家后台 (my.tsx). On a computer the places are at its side (Rail.tsx, T96); on a phone
// the frame is nothing. It's always there, so a window made narrower keeps its page, and what's typed in it.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

/** A screen wide enough for the places to stand at the side, and a page's parts beside each other (styles.css has the same width). */
const WIDE = "(min-width: 900px)";
export function useWide(): boolean {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const query = matchMedia(WIDE);
    const again = () => setWide(query.matches);
    query.addEventListener("change", again);
    return () => query.removeEventListener("change", again);
  }, []);
  return wide;
}

export const Frame = ({ rail, children }: { rail: ComponentChildren; children: ComponentChildren }) => (
  <div class="my-frame" data-rail={rail ? "" : undefined}>
    {rail}
    {children}
  </div>
);
