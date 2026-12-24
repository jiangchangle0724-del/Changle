import { useLayoutEffect, useRef, useState } from "react";

/**
 * What a page in one language (changle.ca/en/…, changle.ca/zh/…) says besides, for somebody a search engine sent: how a
 * round goes, a few of the cards, what people ask. It is written into the page as the site is built (scripts/guide.tsx)
 * and only takes its place on the screen here, so the app carries none of it. `of`: whose it is. Any other page has none.
 */
export function Guide({ of }: { of: string }) {
  const [here] = useState(() => (typeof document === "undefined" ? null : document.getElementById("guide")));
  const place = useRef<HTMLDivElement>(null);
  const mine = here?.dataset.of === of;
  useLayoutEffect(() => {
    if (!mine) return;
    // (somebody who has read on before the app was here stays at their place)
    const down = here.closest(".sheet-body")?.scrollTop;
    place.current!.append(here);
    here.hidden = false;
    if (down) here.closest(".sheet-body")!.scrollTop = down;
  }, [mine, here]);
  return mine ? <div ref={place} /> : null;
}
