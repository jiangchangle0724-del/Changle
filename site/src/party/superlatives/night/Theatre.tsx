import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { reduced } from "../../../lib/anim";
import { confetti, type ConfettiOpts } from "../../../lib/confetti";
import { piece } from "../art";
import { play } from "../sounds";
import "./night.css";

/** What the lights are doing: full for the title, low for the envelope, all on one spot for the winner… */
export type Scene = "wait" | "title" | "pick" | "ballot" | "open" | "win" | "shut" | "photo" | "hush";

const Air = createContext<RefObject<HTMLCanvasElement | null> | null>(null);

/** Paper over the whole stage, from a point (fractions of the screen). */
export function usePaper() {
  const ref = useContext(Air);
  return useCallback((o: ConfettiOpts) => !reduced() && confetti(ref?.current ?? null, o), [ref]);
}

/** The colours of a night's confetti: gold, lamplight, and whoever won it. */
export const paperFor = (color: string) => ["#ffcf5a", "#ffe9b8", "#ffb82e", color, color, "#f5f4fd"];

/**
 * The little theatre behind the whole screen (scripts/art/awards.py): velvet, a stage with its footlights,
 * two lamps, and the house curtain, which shuts between one person's secret and the next. The game's own
 * things stand on it as children.
 */
export function Theatre({ scene, heat = 0, shut = false, quiet, wide = false, className = "", children, inner }: { /** an 18+ night (data/superlatives.ts, heatOf): the lamps go red (2), then the room beats like a heart (3) */ heat?: 0 | 2 | 3; /** the big screen: always the wide picture, however its window stands */ wide?: boolean; scene: Scene; /** the house curtain is closed */ shut?: boolean; /** no sounds from here */ quiet?: boolean; className?: string; children: ReactNode; /** in front of the closed curtain */ inner?: RefObject<HTMLDivElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const was = useRef(shut);
  useEffect(() => {
    if (was.current !== shut && !quiet) play("curtain");
    was.current = shut;
  }, [shut, quiet]);
  // the page's own room light is behind the picture: the stage has lamps of its own
  useLayoutEffect(() => {
    document.documentElement.classList.add("aw-on");
    return () => document.documentElement.classList.remove("aw-on");
  }, []);
  return (
    <Air.Provider value={canvas}>
      <div className={`aw ${className}`} data-scene={scene} data-heat={heat || undefined} data-shut={shut || undefined} ref={inner}>
        <div className="aw-set" aria-hidden="true">
          <picture>
            {!wide && <source media="(min-aspect-ratio: 7/10)" srcSet={piece("stage-wide")} />}
            <img className="aw-stage" src={piece(wide ? "stage-wide" : "stage-tall")} alt="" draggable={false} decoding="async" />
          </picture>
          <i className="aw-beam is-l" />
          <i className="aw-beam is-r" />
          {heat > 0 && <i className="aw-heat" />}
          <i className="aw-hush" />
        </div>
        <div className="aw-drapes" aria-hidden="true">
          <i className="is-l" />
          <i className="is-r" />
        </div>
        {children}
        <canvas className="aw-paper" ref={canvas} aria-hidden="true" />
      </div>
    </Air.Provider>
  );
}
