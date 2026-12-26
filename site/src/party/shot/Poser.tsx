import { createContext, memo, useContext, type CSSProperties } from "react";
import { seatColor } from "../../account/Avatar";
import type { Mood } from "../../online/table/Guest";
import { SEAT_COLORS } from "../../shared/looks";
import { SHOT_POSES } from "../../shared/shot/poses";
import { Someone, type Stander } from "../stand/Stand";
import "./poser.css";

/** Who a player is, as they look tonight: whoever draws the squads says (NetShot, TvShot, InTheShot). */
export const Who = createContext<(pid: string) => Stander | undefined>(() => undefined);
export const useWho = (pid: string) => useContext(Who)(pid);
const colorOf = (who: Stander) => SEAT_COLORS["seat" in who ? seatColor(who.seat) : who.c];

/*
 * The body under a big head, on a board 100 wide and 120 tall: joints from the pose's angles (shared/shot/poses.ts,
 * 0 straight down, 90 to the right of the picture), as the freeze poses have them (party/freeze/poses.tsx), only
 * shorter in the back and longer in the arms, so that a hand still gets round that head.
 */
type P = readonly [number, number];
const R = Math.PI / 180;
const at = ([x, y]: P, a: number, len: number): P => [x + Math.sin(a * R) * len, y + Math.cos(a * R) * len];
const LEGS = { ll: [-8, -3], rl: [8, 3] } as const;
const HEAD = 31;
/** the drawing's edges: hats go over the board, a lunge out of it */
const VIEW = { x: -10, y: -14, w: 120, h: 140 };

/** Where the hand of an arm that ends at the pictogram's little head goes on a big one: to its edge, the same way out of it. Null: it doesn't. */
function onHead(from: P, [a, b]: readonly [number, number], reach: number, head0: P, head: P): P | null {
  const end = at(at(from, a, 18 * reach), b, 17 * reach);
  const [dx, dy] = [end[0] - head0[0], end[1] - head0[1]];
  const far = Math.hypot(dx, dy);
  if (far > 14 || far < 1) return null;
  const [ux, uy] = [dx / far, dy / far];
  const edge = Math.min(HEAD * 0.6, HEAD / 2 / Math.max(Math.abs(ux), Math.abs(uy))) + 1;
  return [head[0] + ux * edge, head[1] + uy * edge];
}
/** The elbow between two points, on the outside. */
function elbow(from: P, to: P, l1: number, l2: number, side: number): P[] {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const [ux, uy] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const both = [1, -1].map((k): P => [from[0] + ux * along - uy * off * k, from[1] + uy * along + ux * off * k]);
  return [from, both[0][0] * side > both[1][0] * side ? both[0] : both[1], [from[0] + ux * d, from[1] + uy * d]];
}

function bones(pose: number) {
  const p = SHOT_POSES[pose] ?? SHOT_POSES[SHOT_POSES.length - 1];
  const hip: P = [50, 80 + (p.drop ?? 0)];
  const up = 180 - (p.lean ?? 0);
  const neck = at(hip, up, 26);
  const shoulder = at(hip, up, 21);
  const long = (p.reach ?? 1) * 1.16;
  const limb = (from: P, [a, b]: readonly [number, number], l1: number, l2: number): P[] => {
    const mid = at(from, a, l1);
    return [from, mid, at(mid, b, l2)];
  };
  const head = at(neck, up, 13);
  // (the same body as party/freeze/poses.tsx draws it, to see where its hands are)
  const hip0: P = [50, 70 + (p.drop ?? 0)];
  const shoulder0 = at(hip0, up, 28);
  const arm = (side: 1 | -1, way: readonly [number, number]): P[] => {
    const from = at(shoulder, up - 90 * side, 8);
    const hand = onHead(at(shoulder0, up - 90 * side, 7), way, p.reach ?? 1, at(hip0, up, 44), head);
    return hand ? elbow(from, hand, 17.5 * long, 17 * long, side) : limb(from, way, 17.5 * long, 17 * long);
  };
  return {
    lean: p.lean ?? 0,
    head,
    torso: [hip, at(hip, up, 21)] as P[],
    arms: [arm(-1, p.la), arm(1, p.ra)],
    legs: [limb([hip[0] - 5, hip[1]], p.ll ?? LEGS.ll, 18, 18), limb([hip[0] + 5, hip[1]], p.rl ?? LEGS.rl, 18, 18)],
  };
}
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
