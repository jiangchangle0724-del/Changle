import { useEffect, useRef, useState } from "react";
import { sfx } from "../../../lib/sfx";

/** Where the curtain is: drawn aside (nobody sees it), shut, or on its way apart again. */
export type Cloth = "open" | "shut" | "parting";

/** The curtain, in ms (play.css has them too): shut, what's written on it read, and apart again. */
export const SHUT_MS = 420;
const CARD_MS = 1000;
const BLINK_MS = 240;
export const PART_MS = 520;

/**
 * From the court to another game's screen and back, behind a curtain: it shuts, the one goes and the other comes, it
 * parts. `on`: there's a turn on. `ready`: its screen is here to put up. A page that opens in the middle of one is
 * there already (as soon as it's `ready`). Changed their minds while it moves: it turns round where it is.
 */
export function useSwap(on: boolean, ready: boolean) {
  const [away, setAway] = useState(on);
  const [cloth, setCloth] = useState<Cloth>("open");
  /** which way it's going, for what's written on it */
  const going = useRef(on);
  useEffect(() => {
    if (cloth === "shut") {
      if (on !== away) {
        const id = window.setTimeout(() => setAway(on), SHUT_MS);
        return () => window.clearTimeout(id);
      }
      if (on && !ready) return;
      const id = window.setTimeout(() => {
        sfx.whoosh(0.32, true);
        setCloth("parting");
      }, on ? CARD_MS : BLINK_MS);
      return () => window.clearTimeout(id);
    }
    if (on !== away) {
      going.current = on;
      sfx.whoosh(0.32, false);
      setCloth("shut");
      return;
    }
    if (cloth === "parting") {
      const id = window.setTimeout(() => setCloth("open"), PART_MS);
      return () => window.clearTimeout(id);
    }
  }, [on, away, cloth, ready]);
  return {
    /** the other game's screen is the one that's up */
    away: away && ready,
    cloth,
    going: going.current,
    /** the court's in sight again, or about to be */
    back: !away && !on && cloth !== "shut",
  };
}
