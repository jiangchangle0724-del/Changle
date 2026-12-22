import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { AV_COLORS } from "../../../account/Avatar";
import { gsap, reduced } from "../../../lib/anim";
import type { T } from "../../../i18n";
import { armArt, winArt } from "../art";
import type { LastTitle } from "../last";
import { play } from "../sounds";
import { across, Doll, type Star } from "./Cast";
import "./night.css";

/** when each flash of the photograph goes, in seconds */
const FLASHES = [1.05, 1.5, 1.86];

/**
 * The night's photograph: everyone on the stage at once, whoever won with their cup up, each with the one
 * title they go home as. Three flashes, and the titles are there. Touch someone and they take a bow
 * (`onPick`: their own picture to send).
 */
export function Finale({ people, titles, awards, best, tr, onPick, quiet, label }: { people: Star[]; titles: Record<string, LastTitle>; awards: Record<string, unknown[]>; best: string[]; tr: (t: T) => string; onPick?: (id: string) => void; quiet?: boolean; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const wide = across(people.length);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduced()) return;
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline();
    tl.fromTo(q(".aw-last .aw-last-doll"), { y: 130, scaleY: 1.2, opacity: 0 }, { y: 0, scaleY: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)", stagger: { each: 0.05, from: "center" } }, 0.15);
    for (const at of FLASHES) tl.fromTo(q(".aw-flash"), { opacity: 0.92 }, { opacity: 0, duration: 0.32, ease: "power2.out", immediateRender: false }, at);
    if (!quiet) tl.call(() => play("flash"), [], FLASHES[0] - 0.44);
    tl.fromTo(q(".aw-last-words"), { opacity: 0, y: -10, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)", stagger: 0.07 }, FLASHES[2] + 0.1);
    return () => {
      tl.progress(1);
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="aw-finale ceremony" data-rows={Math.ceil(people.length / wide)} ref={root} style={{ "--across": wide } as CSSProperties} role="list" aria-label={label}>
      <i className="aw-flash" aria-hidden="true" />
      {people.map((p) => {
        const last = titles[p.id];
        const cups = awards[p.id]?.length ?? 0;
        const inside = (
          <>
            <span className="aw-last-doll" aria-hidden="true">
              {cups ? (
                <span className="aw-last-win">
                  <span className="aw-win-arm">
                    <img src={armArt(p.color)} alt="" draggable={false} />
                  </span>
                  <img src={winArt(p.color)} alt="" draggable={false} />
                </span>
              ) : (
                <Doll star={p} mood="cheer" />
              )}
              {cups > 1 && <span className="aw-last-n tabular">×{cups}</span>}
            </span>
            <span className="aw-last-words">
              <span className="aw-last-name">{p.name}</span>
              <strong className="aw-last-title">{tr(last.title)}</strong>
              <small className="aw-last-why">{tr(last.why)}</small>
            </span>
          </>
        );
        const cls = `aw-last shelf ${last.won ? "is-won" : ""} ${best.includes(p.id) ? "is-best" : ""}`;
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
