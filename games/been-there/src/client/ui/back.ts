// The phone's back button (or a swipe back) closes the sheet that's up, instead of leaving the game.
// While a sheet is open an entry of its own sits on the history, with the page's own address; closing the
// sheet any other way takes the entry off again.
import { useEffect, useRef } from "preact/hooks";

interface Over {
  id: string;
  close(): void;
}
const up: Over[] = [];
let made = 0;
/** An entry on its way off, unless another sheet opens in the same moment and takes it over. */
let leaving: ReturnType<typeof setTimeout> | null = null;
/** Steps back of our own making, still to be told of. */
let own = 0;

const mark = (): string | undefined => (history.state as { sheet?: string } | null)?.sheet;

if (typeof window !== "undefined")
  // (this file is read before main.tsx, whose own listener opens the page's address again: it isn't to
  // hear of these)
  window.addEventListener("popstate", (e) => {
    if (!e.isTrusted) return;
    if (own > 0) {
      own--;
      e.stopImmediatePropagation();
      return;
    }
    const top = up.pop();
    if (!top) return;
    e.stopImmediatePropagation();
    top.close();
  });

export function useBackCloses(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const o: Over = { id: `${++made}`, close: () => close.current() };
    try {
      if (leaving !== null) {
        clearTimeout(leaving);
        leaving = null;
        history.replaceState({ sheet: o.id }, "");
      } else history.pushState({ sheet: o.id }, "");
    } catch {
      // (Safari lets a page add only so many in half a minute: this one just has no entry)
      return;
    }
    up.push(o);
    return () => {
      const i = up.indexOf(o);
      if (i < 0) return;
      up.splice(i, 1);
      if (mark() !== o.id) return;
      leaving = setTimeout(() => {
        leaving = null;
        own++;
        history.back();
      }, 0);
    };
  }, [open]);
}
