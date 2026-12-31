import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Figure } from "../../../components/Figure";
import { AV_COLORS } from "../../../account/Avatar";
import { gsap, reduced } from "../../../lib/anim";
import { haptic } from "../../../lib/sfx";
import type { SeatView } from "../../../shared/protocol";
import { armArt, piece, winArt } from "../art";
import { widthOf, type Star } from "./Cast";
import { HatOn } from "./Hat";
import { boxIn, type Box } from "./place";
import { useRoom } from "./room";
import { Called, Words } from "./Words";
import { play, type Thrown } from "../sounds";
import "./night.css";

/** seconds from the winner's first frame to their feet on the podium */
export const LAND = 0.5;

export type WinnerHandle = {
  /** where a throw should land: the body of whoever stands there (any of them, when they share it) */
  at: () => Box | null;
  /** something reached them */
  hit: (kind: Thrown) => void;
};

export type WinnerStar = Star & { seat?: SeatView };

/**
 * And the award goes to: they drop onto the podium in the ring of bulbs, the trophy comes up, their name
 * slams in under them. Whoever has a figure of their own (account) stands there as that; everyone else
 * is their 团子. `under`: what else is said below the name.
 */
export const Winner = forwardRef<WinnerHandle, { stars: WinnerStar[]; names: string; title: string; said?: ReactNode; /** what is said has changed: it may need more room */ again?: string; quiet?: boolean; onLand?: () => void }>(function Winner({ stars, names, title, said, again = "", quiet, onLand }, handle) {
  const root = useRef<HTMLDivElement>(null);
  const landed = useRef(onLand);
  landed.current = onLand;
  const few = stars.slice(0, 5);
  const key = stars.map((s) => s.id).join();
  // (before anything moves: how high they fall from is measured on it)
  useRoom(root, { least: 0.55, keep: [".aw-win-scene", 240], again: `${key} ${names} ${title} ${again}` });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    const land = () => {
      if (!quiet) play("land");
      haptic([30, 40, 90]);
      landed.current?.();
    };
    if (reduced()) {
      const t = window.setTimeout(land, 0);
      return () => window.clearTimeout(t);
    }
    /** from over the top of the screen, however small they stand */
    const high = (el.querySelector<HTMLElement>(".aw-win-scene")?.offsetHeight ?? 400) * 1.6;
    const tl = gsap.timeline();
    tl.fromTo(q(".aw-ring"), { scale: 0.55, opacity: 0, rotate: -24 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.62, ease: "back.out(1.5)" }, 0)
      .fromTo(q(".aw-podium"), { yPercent: 46, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.42 }, 0)
      // falling, faster and faster; flat for a moment; then up on its feet
      .fromTo(q(".aw-win-fall"), { y: -high }, { y: 0, duration: LAND - 0.08, ease: "power2.in", stagger: 0.07 }, 0.08)
      .fromTo(q(".aw-win-body"), { scaleX: 0.9, scaleY: 1.12 }, { scaleX: 1.2, scaleY: 0.72, duration: 0.09, ease: "power1.out", stagger: 0.07 }, LAND)
      .to(q(".aw-win-body"), { scaleX: 1, scaleY: 1, duration: 0.9, ease: "elastic.out(1.1, 0.34)", stagger: 0.07 }, LAND + 0.09)
      .call(land, [], LAND)
      .fromTo(q(".aw-podium img"), { y: 0 }, { keyframes: { y: [0, 7, -2, 0] }, duration: 0.42, ease: "power2.out" }, LAND)
      .fromTo(q(".aw-win-arm"), { rotate: 74, opacity: 0 }, { rotate: 0, opacity: 1, duration: 0.55, ease: "back.out(2.2)", stagger: 0.07 }, LAND + 0.16)
      .fromTo(q(".aw-win-name"), { scale: 1.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.34, ease: "back.out(1.6)" }, LAND + 0.04)
      .fromTo(q(".aw-ribbon"), { scaleX: 0.2, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.4 }, LAND + 0.24)
      .fromTo(q(".aw-said"), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }, LAND + 0.5)
      .add(() => el.classList.add("is-up"), LAND + 0.8);
    return () => {
      // (left before the landing: nothing of it goes off late)
      tl.progress(1, true);
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useImperativeHandle(handle, () => ({
    at: () => {
      const all = root.current?.querySelectorAll<HTMLElement>(".aw-win-mark");
      return all?.length ? boxIn(all[Math.floor(Math.random() * all.length)]) : null;
    },
    hit: (kind) => {
      const bodies = root.current?.querySelectorAll<HTMLElement>(".aw-win-body");
      if (!bodies?.length || reduced()) return;
      const el = bodies[Math.floor(Math.random() * bodies.length)];
      const hard = kind === "slipper" || kind === "tomato";
      const side = Math.random() < 0.5 ? -1 : 1;
      gsap.killTweensOf(el);
      gsap.timeline().to(el, { scaleX: hard ? 1.16 : 1.05, scaleY: hard ? 0.84 : 0.95, rotate: hard ? side * 11 : side * 2, duration: 0.07, ease: "power1.out" }).to(el, { scaleX: 1, scaleY: 1, rotate: 0, duration: 0.7, ease: "elastic.out(1.1, 0.34)" });
    },
  }));

  return (
    <div className="aw-winner" data-n={few.length} ref={root} style={{ "--tc": AV_COLORS[few[0]?.color ?? 0] } as CSSProperties}>
      <div className="aw-win-scene" aria-hidden="true">
        <span className="aw-ring">
          <img src={piece("halo-0")} alt="" draggable={false} />
          <img className="is-odd" src={piece("halo-1")} alt="" draggable={false} />
        </span>
        <span className="aw-podium">
          <img src={piece("podium")} alt="" draggable={false} />
        </span>
        <span className="aw-win-row">
          {few.map((s) => (
            <span key={s.id} className="aw-win-one">
              <i className="aw-win-mark" />
              <span className="aw-win-fall">
                <span className="aw-win-body">
                  {s.seat?.uid && s.seat.fg ? (
                    <>
                      <span className="aw-win-own">
                        <Figure seat={s.seat} />
                      </span>
                      <img className="aw-win-cup" src="/art/v1/hero/superlatives.webp" alt="" draggable={false} />
                    </>
                  ) : (
                    <>
                      <span className="aw-win-arm">
                        <img src={armArt(s.color)} alt="" draggable={false} />
                      </span>
                      <img src={winArt(s.color)} alt="" draggable={false} />
                      <HatOn hat={s.hat} />
                    </>
                  )}
                </span>
              </span>
            </span>
          ))}
        </span>
      </div>
      <p className="aw-win-name" style={{ "--wide": widthOf(names) } as CSSProperties}>
        <Called>{names}</Called>
      </p>
      <p className="aw-ribbon">
        <Words>{title}</Words>
      </p>
      {said && <div className="aw-said">{said}</div>}
    </div>
  );
});
