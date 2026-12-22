import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import { AV_COLORS } from "../../../account/Avatar";
import { gsap, reduced } from "../../../lib/anim";
import type { T } from "../../../i18n";
import { art } from "../../../lib/art";
import type { LastTitle } from "../last";
import { play } from "../sounds";
import { across, Doll, type Star } from "./Cast";
import { Words } from "./Words";
import "./night.css";

const CUP = art("thumb", "superlatives");
/** this many trophies stand at someone's feet; more are said as a number */
export const SHOWN = 4;
/** when each flash of the photograph goes, in seconds */
const FLASHES = [1.05, 1.5, 1.86];
/** the smallest the people are drawn, of the size the screen would give them */
const LEAST = 0.6;

/** The people as large as the stage has room for: names, titles and reasons take the lines they need, the 团子 get the rest. */
function useRoom(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.closest<HTMLElement>(".aw");
    // (the big screen's canvas has sizes of its own)
    if (!el || !stage || stage.classList.contains("is-tv")) return;
    /** how tall the stage gets with the people at this size: more than its least, and the page would scroll */
    const tall = (k: number) => {
      el.style.setProperty("--fit", k.toFixed(2));
      return stage.offsetHeight;
    };
    const fit = () => {
      delete el.dataset.tight;
      if (tall(LEAST) && document.documentElement.scrollHeight > window.innerHeight + 1) el.dataset.tight = "";
      const least = tall(LEAST);
      let k = 1;
      while (k > LEAST && tall(k) > least + 1) k -= 0.04;
    };
    fit();
    let gone = false;
    void document.fonts?.ready.then(() => !gone && fit());
    window.addEventListener("resize", fit);
    return () => {
      gone = true;
      window.removeEventListener("resize", fit);
    };
  }, [ref]);
}

/**
 * The night's photograph: everyone on the stage at once, arms up, the trophies they won standing at their
 * feet, each with the one title they go home as. Three flashes, and the titles are there. `onPick`: touch
 * someone for their own picture to send.
 */
export function Finale({ people, titles, awards, best, tr, onPick, quiet, label }: { people: Star[]; titles: Record<string, LastTitle>; awards: Record<string, unknown[]>; best: string[]; tr: (t: T) => string; onPick?: (id: string) => void; quiet?: boolean; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  useRoom(root);
  // (four stand two by two: larger, and the photograph is a square of people, not a line)
  const wide = people.length === 4 ? 2 : across(people.length);
  /** on a screen wider than tall: one row up to eight, then two */
  const beside = people.length <= 8 ? people.length : Math.ceil(people.length / 2);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduced()) return;
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline();
    tl.fromTo(q(".aw-last .aw-last-doll"), { y: 130, scaleY: 1.2, opacity: 0 }, { y: 0, scaleY: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)", stagger: { each: 0.05, from: "center" } }, 0.15);
    for (const at of FLASHES) tl.fromTo(q(".aw-flash"), { opacity: 0.92 }, { opacity: 0, duration: 0.32, ease: "power2.out", immediateRender: false }, at);
    if (!quiet) tl.call(() => play("flash"), [], FLASHES[0] - 0.44);
    tl.fromTo(q(".aw-last-cups > *"), { y: -46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.34, ease: "bounce.out", stagger: 0.035 }, 0.55);
    tl.fromTo(q(".aw-last-words"), { opacity: 0, y: -10, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)", stagger: 0.07 }, FLASHES[2] + 0.1);
    return () => {
      tl.progress(1, true);
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="aw-finale" data-rows={Math.ceil(people.length / wide)} data-beside={Math.ceil(people.length / beside)} ref={root} style={{ "--up": wide, "--beside": beside } as CSSProperties} role="list" aria-label={label}>
      <i className="aw-flash" aria-hidden="true" />
      {people.map((p) => {
        const last = titles[p.id];
        const cups = awards[p.id]?.length ?? 0;
        const inside = (
          <>
            <span className="aw-last-doll" aria-hidden="true">
              <Doll star={p} mood="cheer" />
              {cups > 0 && (
                <span className="aw-last-cups" data-n={Math.min(cups, SHOWN)}>
                  {Array.from({ length: Math.min(cups, SHOWN) }, (_, i) => (
                    <img key={i} src={CUP} alt="" draggable={false} />
                  ))}
                  {cups > SHOWN && <b className="tabular">×{cups}</b>}
                </span>
              )}
            </span>
            <span className="aw-last-words">
              <span className="aw-last-name">{p.name}</span>
              <strong className="aw-last-title">
                <Words>{tr(last.title)}</Words>
              </strong>
              <small className="aw-last-why">{tr(last.why)}</small>
            </span>
          </>
        );
        const cls = `aw-last ${last.won ? "is-won" : ""} ${best.includes(p.id) ? "is-best" : ""}`;
        const style = { "--tc": AV_COLORS[p.color] } as CSSProperties;
        return (
          <div role="listitem" key={p.id} className="aw-last-cell">
            {onPick ? (
              <button type="button" className={cls} style={style} onClick={() => onPick(p.id)}>
                {inside}
              </button>
            ) : (
              <span className={cls} style={style}>
                {inside}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
