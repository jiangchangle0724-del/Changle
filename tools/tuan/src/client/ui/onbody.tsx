// Something drawn on <body> from anywhere in a page: a sheet opened from a card that moves, clips what's in it, or is
// a layer of its own. preact/compat's createPortal does the same and brings all of compat along (2.4 KB gzipped on
// everyone's first visit); this is the part the pages need: drawn in the same frame as what it's in, and gone with it.
import { render, type VNode } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

function OnBody({ children }: { children: VNode }) {
  const place = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    place.current ??= document.body.appendChild(document.createElement("div"));
    render(children, place.current);
  });
  useLayoutEffect(
    () => () => {
      if (!place.current) return;
      render(null, place.current);
      place.current.remove();
      place.current = null;
    },
    [],
  );
  return null;
}
export const onBody = (what: VNode) => <OnBody>{what}</OnBody>;
