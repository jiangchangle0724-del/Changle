import { useCallback, useEffect, useState } from "react";
import { canTick } from "../../lib/switch";

/** after the finger is up, Safari's click comes within this (ms) */
const CLICKS = 400;
/** a finger that just lies there holds nothing up for longer (ms) */
const RESTS = 1200;

/**
 * What a slap changes, on an iPhone, waits for the finger to lift. The pads act as it comes down, but the phone ticks in
 * the hand with the click, which comes as it lifts (lib/tick.tsx), and only if
 *  - the pad is there still: so it stays, unseen, over whatever comes in;
 *  - nothing new may be pressed until then. When something to press turns up between a finger's coming down and its
 *    lifting, Safari takes the tap for a look around (as a mouse passing over a menu) and sends no click.
 * `least`: how long it takes in any case (ms), for the other hands that are still on their way down.
 */
export function useLifting(least = 0): [lifting: boolean, slapped: () => void] {
  const [lifting, setLifting] = useState(false);
  useEffect(() => {
    if (!lifting) return;
    const from = performance.now();
    let id = 0;
    const endIn = (ms: number) => {
      window.clearTimeout(id);
      id = window.setTimeout(() => setLifting(false), Math.max(ms, from + least - performance.now()));
    };
    const up = () => endIn(CLICKS);
    const done = () => endIn(0);
    endIn(Math.max(RESTS, least));
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", done, true);
    window.addEventListener("click", done, true);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", done, true);
      window.removeEventListener("click", done, true);
    };
  }, [lifting, least]);
  return [lifting, useCallback(() => canTick() && setLifting(true), [])];
}
