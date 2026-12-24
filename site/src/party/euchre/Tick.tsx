import { useEffect, useRef, type RefObject } from "react";
import { feelOn, type Feel } from "../../lib/feel";

/**
 * What an iPhone feels in the hand of cards: a tick for a tap, one for each card a finger slides along to,
 * one as a card comes out over the table (lib/tick.tsx: a switch nobody sees, laid over the cards' buttons;
 * the touches come up from it to the hand as they did before). On anything else there is nothing here.
 */
export function HandFeel({ feel }: { feel: RefObject<Feel | null> }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mine = feelOn(at.current!);
    feel.current = mine;
    mine?.mode("drag");
    return () => {
      mine?.stop();
      feel.current = null;
    };
  }, [feel]);
  return <div className="eu-feel" ref={at} />;
}
