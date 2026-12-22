// The phone's back button (or a swipe back) closes the sheet that's up, instead of leaving the game.
// While a sheet is open an entry of its own sits on the history, with the page's own address; closing the
// sheet any other way takes the entry off again. One sheet giving way to another keeps the one entry.
import { useEffect, useRef } from "preact/hooks";

interface Over {
  id: string;
  close(): void;
}
const up: Over[] = [];
let made = 0;
/** An entry on its way off, unless another sheet opens in the same moment and takes it over. */
let leaving: ReturnType<typeof setTimeout> | null = null;
/** A step back of our own making that the browser hasn't taken yet: nothing is put on the history
 * meanwhile (the step would take that off instead), only noted, and put on once it's done. */
let own: ReturnType<typeof setTimeout> | null = null;

const mark = (): string | undefined => (history.state as { sheet?: string } | null)?.sheet;

/** An entry for the sheet on top, unless it has one or the browser won't take any more. */
function enter() {
  const top = up[up.length - 1];
  if (!top || mark() === top.id) return;
  try {
    history.pushState({ sheet: top.id }, "");
  } catch {
    // (Safari lets a page add only so many in half a minute: this one just has no entry)
  }
}

/** Our own step back is done (or never came: a browser with nothing to go back to). */
function stepped() {
  if (own) clearTimeout(own);
  own = null;
  enter();
}

if (typeof window !== "undefined")
  // (this file is read before main.tsx, whose own listener opens the page's address again: it isn't to
  // hear of these)
  window.addEventListener("popstate", (e) => {
    if (!e.isTrusted) return;
    if (own) {
      e.stopImmediatePropagation();
      return stepped();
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
    up.push(o);
    if (leaving !== null) {
      clearTimeout(leaving);
      leaving = null;
      try {
        history.replaceState({ sheet: o.id }, "");
      } catch {
        // (as above)
      }
    } else if (!own) enter();
    return () => {
      const i = up.indexOf(o);
      if (i < 0) return;
      up.splice(i, 1);
      if (mark() !== o.id) return;
      leaving = setTimeout(() => {
        leaving = null;
        own = setTimeout(stepped, 600);
        history.back();
      }, 0);
    };
  }, [open]);
}
