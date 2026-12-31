import { createContext, memo, useContext, type CSSProperties } from "react";
import { seatColor } from "../../account/Avatar";
import type { Mood } from "../../online/table/Guest";
import { SEAT_COLORS } from "../../shared/looks";
import { Someone, worn, type Stander } from "../stand/Stand";
import { bones, HEAD, VIEW, type P } from "./bones";
import "./poser.css";

/** Who a player is, as they look tonight: whoever draws the squads says (NetShot, TvShot, InTheShot). */
export const Who = createContext<(pid: string) => Stander | undefined>(() => undefined);
export const useWho = (pid: string) => useContext(Who)(pid);
const colorOf = (who: Stander) => SEAT_COLORS["seat" in who ? seatColor(who.seat) : who.c];

const line = (ps: P[]) => ps.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** A limb as a soft tube: its edge, itself, and the light along it. */
const Tube = ({ ps, w, hand }: { ps: P[]; w: number; hand?: number }) => {
  const end = ps[ps.length - 1];
  return (
    <>
      <polyline className="poser-edge" points={line(ps)} strokeWidth={w + 2.6} />
      {hand && <circle className="poser-edge" cx={end[0]} cy={end[1]} r={hand + 0.2} strokeWidth={2.2} />}
      <polyline className="poser-fill" points={line(ps)} strokeWidth={w} />
      {hand && <circle className="poser-hand" cx={end[0]} cy={end[1]} r={hand} />}
      <polyline className="poser-light" points={line(ps.map(([x, y]) => [x - w * 0.18, y - w * 0.18]))} strokeWidth={w * 0.26} />
    </>
  );
};
const box = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`;

/**
 * Somebody in one of 追着镜头跑's sixty poses: their own face and hat, on a body that does it. Without `who`, a
 * plain one in the colour round it.
 */
export const Poser = memo(function Poser({ pose, who, mood = "idle", className = "" }: { pose: number; who?: Stander; mood?: Mood; className?: string }) {
  const b = bones(pose);
  // (in a guest's picture the head is 0.55 wide, its middle 0.627 down: online/table/guest.css)
  const size = HEAD / 0.55;
  const head: CSSProperties = {
    width: `${(100 * size) / VIEW.w}%`,
    left: `${(100 * (b.head[0] - VIEW.x)) / VIEW.w}%`,
    top: `${(100 * (b.head[1] - VIEW.y)) / VIEW.h}%`,
    rotate: `${b.lean}deg`,
  };
  return (
    <span className={`poser ${className}`} style={who ? ({ ["--c" as string]: colorOf(who) } as CSSProperties) : undefined} aria-hidden="true">
      <svg viewBox={box}>
        <ellipse className="poser-floor" cx="50" cy="119" rx="38" ry="6" />
        {b.legs.map((l, i) => (
          <Tube key={i} ps={l} w={8.6} />
        ))}
        {b.legs.map((l, i) => (
          <ellipse key={i} className="poser-shoe" cx={l[2][0] + (i ? 2 : -2)} cy={l[2][1] + 1} rx="7.4" ry="4.8" />
        ))}
        <Tube ps={b.torso} w={21} />
      </svg>
      {who ? (
        <span className="poser-head" style={head}>
          <Someone who={who} mood={mood} />
        </span>
      ) : (
        <svg viewBox={box}>
          <g transform={`rotate(${b.lean} ${b.head[0]} ${b.head[1]})`}>
            <rect className="poser-edge poser-block" x={b.head[0] - HEAD / 2} y={b.head[1] - HEAD / 2} width={HEAD} height={HEAD} rx="9" strokeWidth="2.2" />
            <circle className="poser-eye" cx={b.head[0] - 6.4} cy={b.head[1] + 3} r="2.3" />
            <circle className="poser-eye" cx={b.head[0] + 6.4} cy={b.head[1] + 3} r="2.3" />
          </g>
        </svg>
      )}
      <svg viewBox={box}>
        {b.arms.map((l, i) => (
          <Tube key={i} ps={l} w={7.6} hand={5.2} />
        ))}
      </svg>
    </span>
  );
});

/** Whoever films: themselves, the phone held up in one hand. */
export function Filming({ pid }: { pid: string | null }) {
  const who = useWho(pid ?? "");
  if (!who) return null;
  return (
    <span className="filming" aria-hidden="true">
      <Someone who={who} mood="wave" />
      <img src={worn("camera")} alt="" width={360} height={360} draggable={false} />
    </span>
  );
}
