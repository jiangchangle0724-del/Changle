// Past a page's name, a slim bar along the top says whose page it is (a shop's, a group buy's, a good's), with the way back
// where it was over the picture (T241).
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";
import { WayBack } from "./common";

/** `of`: the name on the page, which is drawn with this; `children`: what else there's to say, at the end. */
export function Mini({ of, title, children }: { of: RefObject<HTMLElement>; title: string; children?: ComponentChildren }) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!of.current) return;
    const seen = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    seen.observe(of.current);
    return () => seen.disconnect();
  }, []);
  return (
    <div class={past ? "mini mini-on" : "mini"}>
      <WayBack />
      <span class="mini-title" aria-hidden="true">
        {title}
      </span>
      {children}
    </div>
  );
}
