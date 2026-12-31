import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BigScreen } from "../components/bigScreen";
import { stageOf } from "./stageOf";
import "../styles/tv.css";

/**
 * While the big screen's picture is up: the page says so (`html[data-stage]`), and the sizes a phone held
 * sideways gives a game (styles/landscape.css) leave the stage alone. And two fingers don't zoom it (tv.css):
 * a page that is zoomed in already says that too (`is-zoomed`), so it can still be pinched back out.
 */
export function useStage() {
  useLayoutEffect(() => {
    document.documentElement.dataset.stage = "";
    return () => {
      delete document.documentElement.dataset.stage;
    };
  }, []);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const check = () => root.classList.toggle("is-zoomed", vv.scale > 1.01);
    check();
    vv.addEventListener("resize", check);
    return () => {
      vv.removeEventListener("resize", check);
      root.classList.remove("is-zoomed");
    };
  }, []);
}

/**
 * The TV's canvas, also used while the rest of its files download. `outside` goes on the screen
 * itself, next to the canvas, in the page's own units (a word for a phone held upright). `behind`
 * is on the canvas's scale but under it, and not cut off at its edges (the room: Room.tsx). `grow`: a game is on.
 *
 * The scale follows the box the canvas sits in, as the browser lays it out (Steve on Nov 14, the
 * DJ booth's shared phone: sometimes the stage came up small in the middle after the phone turned
 * sideways, or too big with its top and bottom cut off). An iPhone can tell a page its new size a
 * moment after it turns, so the box is watched, and looked at again a moment after a turn.
 */
export function Fit({ children, outside, behind, grow = false, loose = false, main = false }: { children: ReactNode; outside?: ReactNode; behind?: ReactNode; grow?: boolean; /** what goes past the stage's edges is seen there too, as the room behind it is (the lobby) */ loose?: boolean; /** this is what the page is about (one that has a <main> of its own in it says so itself) */ main?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [[w, h], setSize] = useState<[number, number]>(() => [window.innerWidth, window.innerHeight]);
  useStage();
  useLayoutEffect(() => {
    const el = box.current;
    const fit = () => {
      const now: [number, number] = [el?.clientWidth || window.innerWidth, el?.clientHeight || window.innerHeight];
      if (now[0] > 0 && now[1] > 0) setSize((was) => (was[0] === now[0] && was[1] === now[1] ? was : now));
    };
    fit();
    let later: number[] = [];
    const turned = () => {
      fit();
      later.forEach((id) => window.clearTimeout(id));
      later = [150, 500, 1200].map((ms) => window.setTimeout(fit, ms));
    };
    window.addEventListener("resize", turned);
    window.addEventListener("orientationchange", turned);
    window.visualViewport?.addEventListener("resize", turned);
    const seen = typeof ResizeObserver === "undefined" || !el ? null : new ResizeObserver(fit);
    if (el) seen?.observe(el);
    return () => {
      window.removeEventListener("resize", turned);
      window.removeEventListener("orientationchange", turned);
      window.visualViewport?.removeEventListener("resize", turned);
      seen?.disconnect();
      later.forEach((id) => window.clearTimeout(id));
    };
  }, []);
  return (
    <BigScreen.Provider value>
      <div className="tv-fit" ref={box}>
        {behind && (
          <div className="tv-behind" style={stageOf(w, h, false)}>
            {behind}
          </div>
        )}
        <div className={`tv-canvas ${behind ? "has-room" : ""} ${loose ? "is-loose" : ""}`} style={stageOf(w, h, grow)} role={main ? "main" : undefined}>
          {children}
        </div>
        {outside}
      </div>
    </BigScreen.Provider>
  );
}
