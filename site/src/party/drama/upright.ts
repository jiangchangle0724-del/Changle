import { useEffect } from "react";

/**
 * Held upright this game is at its best: a card, a line to read and one button under the thumb. So the hint
 * that says a phone on its side has a bigger picture (ui/ScreenHints.tsx) stays away: it stood on 「开演」 for
 * everyone who had just come in (the iPhone film of Dec 22; a browser that a script drives never sees it).
 * On its side, the one about the browser's toolbar may still come.
 */
export function useUpright() {
  useEffect(() => {
    const html = document.documentElement;
    const upright = window.matchMedia("(orientation: portrait)");
    const say = () => {
      if (upright.matches) html.dataset.portrait = "";
      else delete html.dataset.portrait;
    };
    say();
    upright.addEventListener("change", say);
    return () => {
      upright.removeEventListener("change", say);
      delete html.dataset.portrait;
    };
  }, []);
}
