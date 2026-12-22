import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Phrases } from "../components/Phrases";
import { art } from "../lib/art";
import { landing, takeOff } from "../lib/flight";
import { EASE, play } from "../lib/motion";
import type { GameId } from "./registry";
import "./GameToy.css";

/**
 * A game before it starts: its toy on its plate, in the middle of the screen under one lamp, and what is
 * about to happen in a line. It is the dish that stood at the front of the home page's table: it comes
 * over from there (lib/flight.ts), waits here while the game's file downloads (GameLoading), and stays
 * where it is when the game takes over.
 */
export function GameToy({ id, children, waiting }: { id: GameId; children?: ReactNode; waiting?: boolean }) {
  const toy = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const el = toy.current;
    const from = landing();
    if (el && from) {
      const to = el.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      // (all but still: the loading screen's toy handing over to the game's)
      if (Math.hypot(dx, dy) > 1 || Math.abs(from.width / to.width - 1) > 0.02)
        play(el, [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 520, easing: EASE.settle });
    }
    return () => {
      if (waiting) takeOff(el);
    };
  }, [waiting]);
  return (
    <div className="game-toy">
      <img ref={toy} className="game-toy-art side-picture" src={art("dish", id)} alt="" width={448} height={448} decoding="sync" draggable={false} />
      {children && <div className="game-toy-line">{typeof children === "string" ? <Phrases>{children}</Phrases> : children}</div>}
    </div>
  );
}
