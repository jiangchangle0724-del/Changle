import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { AV_COLORS } from "../../../account/Avatar";
import { gsap, reduced } from "../../../lib/anim";
import { haptic } from "../../../lib/sfx";
import { feelOn } from "../../../lib/feel";
import { art } from "../../../lib/art";
import { seatNumber } from "../../../lib/people";
import { backArt, piece } from "../art";
import { play, type Thrown } from "../sounds";
import type { Star } from "./Cast";
import { HatOn } from "./Hat";
import { boxIn } from "./place";
import type { WinnerHandle } from "./Winner";
import "./night.css";

const PICTURE: Record<Thrown, string> = { rose: art("thumb", "rose"), heart: art("thumb", "heart"), clap: art("thumb", "clap"), tomato: piece("tomato"), slipper: piece("slipper") };
/** the order the wire says them in (a number each) */
export const KINDS: Thrown[] = ["rose", "heart", "clap", "tomato", "slipper"];
/** mostly flowers; now and then a tomato, or somebody's slipper */
export const pickThrown = (r = Math.random()): Thrown => (r < 0.44 ? "rose" : r < 0.6 ? "heart" : r < 0.74 ? "clap" : r < 0.88 ? "tomato" : "slipper");

/** things in the air at once; more and the oldest is let go */
const MOST = 26;
/** roses left lying round the podium */
const LYING = 12;

/**
 * The name on somebody's back, in the middle of it. One there is no room for starts at their side and fades out; a seat
 * nobody has put a name to has its number there, as a shirt does ("Seat 12" cut short would be somebody else's).
 */
export function BackName({ name }: { name: string }) {
  const at = useRef<HTMLSpanElement>(null);
  const [long, setLong] = useState(false);
  // (every time: how much room there is depends on who else came)
  useLayoutEffect(() => {
    const el = at.current;
    if (el) setLong(el.scrollWidth > el.clientWidth + 1);
  });
  return (
    <span ref={at} className={`aw-back-name ${long ? "is-long" : ""}`}>
      {name.startsWith("Seat ") ? (seatNumber(name) ?? name) : name}
    </span>
  );
}

/** In something to drum on: an iPhone ticks at every tap, each finger its own (a tap's click is one finger's at a time). */
function Drum() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    const host = at.current?.parentElement;
    const feel = host ? feelOn(host) : null;
    feel?.mode("drum");
    return () => feel?.stop();
  }, []);
  return <i ref={at} hidden />;
}

export type HouseHandle = {
  /** someone threw something (this phone's finger, or another phone's) */
  toss: (from: string, kind: Thrown) => void;
};

/**
 * The house: everyone who didn't win, seen from behind in the front row, their names on their backs. Tap
 * one and they throw something at the stage: a rose, a kiss, a hand, a tomato, a slipper. The things fly in
 * a layer over the stage and land on whoever `target` says; roses stay lying round the podium.
 */
export const House = forwardRef<HouseHandle, { people: Star[]; target: RefObject<WinnerHandle | null>; onToss?: (from: string, kind: Thrown) => void; /** the one of them whose phone this is (nobody: "") */ only?: string; /** the whole stage throws for `only`: a tap anywhere */ pad?: boolean; /** the host keeps that phone quiet: nothing flies, and a tap says so */ shh?: boolean; label: string; quiet?: boolean; hint?: string; /** AI 写你们的奖: the title was about this one, who thought they had got away with it */ caught?: string | null }>(function House({ people, target, onToss, only, pad, shh, label, quiet, hint, caught }, handle) {
  const row = useRef<HTMLDivElement>(null);
  const air = useRef<HTMLDivElement>(null);
  const flying = useRef<HTMLElement[]>([]);
  const lying = useRef<HTMLElement[]>([]);
  const [count, setCount] = useState<Record<string, number>>({});
  const [used, setUsed] = useState(false);

  const toss = useCallback(
    (from: string, kind: Thrown) => {
      const layer = air.current;
      const seat = row.current?.querySelector<HTMLElement>(`[data-who="${CSS.escape(from)}"]`) ?? row.current;
      const to = target.current?.at();
      setUsed(true);
      setCount((c) => ({ ...c, [from]: (c[from] ?? 0) + 1 }));
      if (!layer || !seat || !to || document.visibilityState !== "visible") return;
      if (!quiet) play("toss");
      const doll = seat.querySelector(".aw-back");
      const calm = reduced();
      if (doll && !calm) gsap.fromTo(doll, { y: 0 }, { keyframes: { y: [0, -16, 0] }, duration: 0.34, ease: "power1.inOut", overwrite: true });
      const a = boxIn(seat);
      if (!a) return;
      const x0 = a.left + a.width / 2;
      const y0 = a.top + a.height * 0.2;
      const x1 = to.left + to.width * (0.15 + Math.random() * 0.7);
      const y1 = to.top + to.height * (0.15 + Math.random() * 0.6);
      const el = document.createElement("img");
      el.src = PICTURE[kind];
      el.alt = "";
      el.className = "aw-thrown";
      el.style.width = `${Math.max(44, Math.min(170, a.width * 0.92))}px`;
      layer.appendChild(el);
      flying.current.push(el);
      while (flying.current.length > MOST) {
        const old = flying.current.shift();
        gsap.killTweensOf(old ?? null);
        old?.remove();
      }
      const t = 0.56 + Math.random() * 0.2;
      const high = Math.min(y0, y1) - 60 - Math.random() * 70;
      const drop = () => {
        flying.current = flying.current.filter((x) => x !== el);
      };
      /** a rose stays where it fell; past a dozen the oldest goes */
      const lies = () => {
        lying.current.push(el);
        drop();
        while (lying.current.length > LYING) {
          const old = lying.current.shift();
          if (old) gsap.to(old, { opacity: 0, duration: 0.3, onComplete: () => old.remove() });
        }
      };
      const floor = (at: { top: number; height: number }) => at.top + at.height + 6 + Math.random() * at.height * 0.32;
      if (calm) {
        // nothing flies: it is there, and a rose stays
        if (!quiet) play(kind);
        gsap.set(el, { xPercent: -50, yPercent: -50, x: x1, y: kind === "rose" ? floor(to) : y1, scale: 0.7, rotate: Math.random() * 60 - 30 });
        gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.18 });
        if (kind === "rose") lies();
        else gsap.to(el, { opacity: 0, duration: 0.3, delay: 0.8, onComplete: () => (el.remove(), drop()) });
        return;
      }
      gsap.set(el, { xPercent: -50, yPercent: -50, x: x0, y: y0, scale: 1.15, rotate: Math.random() * 60 - 30 });
      gsap.to(el, { x: x1, duration: t, ease: "none" });
      gsap.to(el, { rotate: `+=${(Math.random() < 0.5 ? -1 : 1) * (kind === "slipper" ? 720 : 260)}`, scale: 0.74, duration: t, ease: "none" });
      gsap
        .timeline()
        .to(el, { y: high, duration: t * 0.5, ease: "power2.out" })
        .to(el, { y: y1, duration: t * 0.5, ease: "power2.in" })
        .add(() => {
          target.current?.hit(kind);
          if (!quiet) play(kind);
          if (kind === "rose") {
            // it falls at their feet, and stays there
            const at = target.current?.at() ?? to;
            gsap.to(el, { x: at.left + at.width * (Math.random() * 1.9 - 0.45), y: floor(at), rotate: Math.random() * 180 - 90, scale: 0.66, duration: 0.42, ease: "bounce.out" });
            lies();
          } else if (kind === "tomato") {
            const splat = document.createElement("img");
            splat.src = piece("splat");
            splat.alt = "";
            splat.className = "aw-splat";
            splat.style.width = `${Math.max(70, Math.min(240, a.width * 1.35))}px`;
            layer.appendChild(splat);
            gsap.set(splat, { xPercent: -50, yPercent: -50, x: x1, y: y1, rotate: Math.random() * 360 });
            gsap.timeline({ onComplete: () => splat.remove() }).fromTo(splat, { scale: 0.2 }, { scale: 1, duration: 0.16, ease: "back.out(2.5)" }).to(splat, { y: y1 + 46, opacity: 0, duration: 1.1, ease: "power1.in" }, 0.7);
            el.remove();
            drop();
          } else if (kind === "slipper") {
            gsap.to(el, { x: x1 + (Math.random() < 0.5 ? -90 : 90), y: y1 + 210, rotate: "+=300", opacity: 0, duration: 0.6, ease: "power2.in", onComplete: () => el.remove() });
            drop();
          } else {
            gsap.to(el, { scale: 1.1, opacity: 0, y: y1 - 26, duration: 0.42, onComplete: () => el.remove() });
            drop();
          }
        });
    },
    [target, quiet],
  );
  useImperativeHandle(handle, () => ({ toss }), [toss]);
  useEffect(() => {
    const layer = air.current;
    return () => layer?.replaceChildren();
  }, []);

  const throwOne = (id: string) => {
    const kind = pickThrown();
    if (shh) return onToss?.(id, kind);
    haptic(9);
    toss(id, kind);
    onToss?.(id, kind);
  };
  const rows = people.length > 8 ? 2 : 1;
  return (
    <>
      {pad && only && (
        <button type="button" className="aw-pad" aria-label={label} onPointerDown={() => throwOne(only)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && throwOne(only)}>
          <Drum />
        </button>
      )}
      <div className="aw-house" data-rows={rows} style={{ "--n": Math.ceil(people.length / rows) } as CSSProperties}>
        {hint && (
          <p className="aw-house-hint" data-used={used || undefined}>
            {hint}
          </p>
        )}
        <div className="aw-house-row" role="group" aria-label={label} ref={row}>
          {people.map((p, i) => {
            const mine = only === undefined || only === p.id;
            const inside = (
              <>
                <span className="aw-back">
                  <img src={backArt(p.color)} alt="" width={240} height={240} draggable={false} />
                  {/* (two rows deep, the front row's would hide the names behind it) */}
                  {rows === 1 && <HatOn hat={p.hat} back />}
                </span>
                <BackName name={p.name} />
                {!!count[p.id] && (
                  <span key={count[p.id]} className="aw-back-n tabular" aria-hidden="true">
                    {count[p.id]}
                  </span>
                )}
              </>
            );
            const style = { "--tc": AV_COLORS[p.color], "--i": i } as CSSProperties;
            return mine ? (
              // (the finger going down is the throw: a table mashing its own 团子 shouldn't wait for each lift)
              <button key={p.id} type="button" data-who={p.id} data-caught={p.id === caught || undefined} className="aw-fan" style={style} aria-label={p.name} onPointerDown={() => throwOne(p.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && throwOne(p.id)}>
                {inside}
                <Drum />
              </button>
            ) : (
              <span key={p.id} data-who={p.id} data-caught={p.id === caught || undefined} className="aw-fan" style={style}>
                {inside}
              </span>
            );
          })}
        </div>
      </div>
      <div className="aw-air" ref={air} aria-hidden="true" />
    </>
  );
});
