import { useLayoutEffect, type RefObject } from "react";

/** What stays of the stage, px: its top, with what to watch for, 收场 and the actors' faces. */
const FACES = 84;
/** With the smallest words still too tall (a long line in English on the smallest phones): the buttons only. */
const TOP = 56;
/** The bottom button's own fade, px above it. */
const AIR = 12;
/** How many sizes smaller the words may go (`data-tight`, act.css). */
const SMALLER = 3;

/**
 * 一眼看完 (Dec 22): nobody scrolls in the middle of a line. On a short phone a card with a line, a
 * question and something to slip in ended under the button. Now it climbs over the stage's feet, as far
 * as the actors' faces, and what still doesn't fit is set smaller, a size at a time. `words`: whatever
 * can change how tall the card is.
 */
export function useOneLook(ref: RefObject<HTMLElement | null>, words: string) {
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    const fit = () => {
      card.style.marginTop = "";
      delete card.dataset.tight;
      const key = document.querySelector(".dm-dock .btn, .game-actions .btn");
      if (!key) return;
      const body = card.closest<HTMLElement>(".net-body, .game-body");
      const room = key.getBoundingClientRect().top - AIR;
      const scrolled = window.scrollY + (body?.scrollTop ?? 0);
      // (by its middle: the card may still be growing into its place, and that's the part that keeps still)
      const middle = () => {
        const r = card.getBoundingClientRect();
        return (r.top + r.bottom) / 2 + scrolled;
      };
      const under = () => Math.ceil(middle() + card.offsetHeight / 2 - room);
      const stage = body?.querySelector<HTMLElement>(".dm-stagebox");
      // (on its side, the phone has the stage beside the card: nothing to climb)
      const above = !!stage && stage.getBoundingClientRect().bottom + scrolled <= middle() - card.offsetHeight / 2 + 1;
      let up = 0;
      const climb = (by: number, keep: number) => {
        up = Math.min(above ? Math.max(0, stage.offsetHeight - keep) : 0, Math.max(0, up + by));
        card.style.marginTop = up ? `${-up}px` : "";
      };
      climb(under(), FACES);
      for (let k = 1; k <= SMALLER && under() > 0; k++) card.dataset.tight = String(k);
      // what the smaller words leave free goes back to the stage
      const left = under();
      climb(left, left > 0 ? TOP : FACES);
    };
    fit();
    // the browser's own bars come and go, and the lettering may arrive after the words
    window.addEventListener("resize", fit);
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    return () => {
      on = false;
      window.removeEventListener("resize", fit);
    };
  }, [ref, words]);
}

/**
 * A role's card, whole, above the button: what wouldn't fit is set smaller, a size at a time (`data-tight`,
 * cards.css). By its wrapper's place, because the card itself is turning over. `words`: what it says;
 * `never`: called when the smallest words are still too many. (In a sheet it scrolls with the sheet.)
 */
export function useWhole(ref: RefObject<HTMLElement | null>, words: string, never?: () => void) {
  useLayoutEffect(() => {
    const card = ref.current;
    const wrap = card?.closest<HTMLElement>(".dm-cardwrap");
    if (!card || !wrap || card.closest("dialog")) return;
    const fit = () => {
      delete card.dataset.tight;
      const key = document.querySelector(".dm-dock .btn, .game-actions .btn");
      if (!key) return;
      const body = card.closest<HTMLElement>(".net-body, .game-body");
      const room = key.getBoundingClientRect().top - AIR - (wrap.getBoundingClientRect().top + window.scrollY + (body?.scrollTop ?? 0));
      for (let k = 1; k <= SMALLER && card.offsetHeight > room; k++) card.dataset.tight = String(k);
      if (card.offsetHeight > room) never?.();
    };
    fit();
    window.addEventListener("resize", fit);
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    return () => {
      on = false;
      window.removeEventListener("resize", fit);
    };
  }, [ref, words]);
}
