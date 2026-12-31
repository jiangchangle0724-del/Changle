import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { reduced } from "../../../lib/motion";
import { haptic, sfx } from "../../../lib/sfx";
import type { PassView } from "../../../shared/drawPass";
import type { Neon } from "../neon/neon";

/*
 * 传画: the pages change hands. What was on this phone's board flies off to the next one round the table (to the right), and
 * the one before's comes in (from the left). The wall draws the board wherever its place on the page is, so the glass and its
 * light fly along.
 */

/** which page this is: another one, and the board flies */
const pageOf = (v: PassView) => `${v.round}.${v.phase}.${v.step}`;
/** from one page to another round the table (not from choosing a word to drawing it, nor to the telling) */
const flies = (a: PassView, b: PassView) => a.round === b.round && (a.phase === "draw" || a.phase === "guess") && (b.phase === "draw" || b.phase === "guess");

const AWAY_MS = 430;
const COME_MS = 620;

/** The view to show: the table's, but a page that is on its way out stays until it has gone. */
export function useHand(live: PassView, board: RefObject<HTMLElement | null>, neon: Neon | null): PassView {
  const [held, setHeld] = useState(live);
  const latest = useRef(live);
  latest.current = live;
  const coming = useRef(false);
  const going = useRef(0);
  const same = pageOf(live) === pageOf(held);
  useEffect(() => {
    if (pageOf(live) === pageOf(held)) return;
    // (still on its way out: it will find the newest there is)
    if (going.current) return;
    const el = board.current;
    if (!el || !flies(held, live) || reduced()) {
      setHeld(live);
      return;
    }
    sfx.whoosh(0.4, true);
    haptic([10, 40, 16]);
    el.animate(
      [
        { transform: "none", easing: "ease-out" },
        { transform: "translate(-3%, 2%) scale(0.94)", offset: 0.28, easing: "cubic-bezier(0.6, 0, 1, 0.6)" },
        { transform: "translate(140%, -10%) scale(0.5)" },
      ],
      { duration: AWAY_MS, fill: "forwards" },
    );
    neon?.wake(AWAY_MS + COME_MS + 200);
    going.current = window.setTimeout(() => {
      going.current = 0;
      coming.current = true;
      setHeld(latest.current);
    }, AWAY_MS);
  }, [live, held, board, neon]);
  useEffect(() => () => window.clearTimeout(going.current), []);
  const page = pageOf(held);
  useLayoutEffect(() => {
    if (!coming.current) return;
    coming.current = false;
    board.current?.animate(
      [
        { transform: "translate(-140%, -8%) scale(0.5)", easing: "cubic-bezier(0.1, 0.6, 0.3, 1)" },
        { transform: "translate(4%, 1%) scale(1.03)", offset: 0.68, easing: "ease-in-out" },
        { transform: "none" },
      ],
      { duration: COME_MS },
    );
    neon?.wake(COME_MS + 200);
  }, [page, board, neon]);
  return same ? live : held;
}
