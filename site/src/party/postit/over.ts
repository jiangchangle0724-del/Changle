import { useEffect } from "react";
import { lockScroll } from "../../ui/scrollLock";

/**
 * Something that covers the whole screen (a film, the note coming off your forehead): what is behind it can't
 * be scrolled, tapped or tabbed to, and the keyboard goes back to where it was when it closes. Call it before
 * anything moves the focus.
 */
export function useOver() {
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    const page = document.getElementById("root");
    page?.setAttribute("inert", "");
    return () => {
      unlock();
      page?.removeAttribute("inert");
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, []);
}
