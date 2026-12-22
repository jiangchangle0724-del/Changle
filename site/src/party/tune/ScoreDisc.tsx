import type { CSSProperties, ReactNode } from "react";
import "./scoreDisc.css";

/** one song's stretch of the groove: in whose colours (none: nobody got it), and the most it was worth */
export type Cut = { colors: string[]; pts: number };

/** what each price looks like on a record of your own */
export const PTS_COLOR = ["#4a4672", "#ff8c42", "#ffcf6b", "#4be38f"];

/** The grooves of one stretch, from the rim in, as shares of the disc: one each for whoever got it, side by side. */
export function bandsOf(c: Cut): { r: number; w: number; color: string }[] {
  if (!c.colors.length) return [{ r: 0.972, w: 0.055, color: PTS_COLOR[0] }];
  const all = (9 + c.pts * 6) / 90;
  const w = all / c.colors.length;
  return c.colors.map((color, k) => ({ r: 1 - w * (k + 0.5), w: w * (c.colors.length > 1 ? 0.94 : 1), color }));
}

const R = 100;
const arc = (r: number, a0: number, a1: number) => {
  const p = (a: number) => `${(R + r * Math.sin(a)).toFixed(2)} ${(R - r * Math.cos(a)).toFixed(2)}`;
  return `M${p(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
};

/**
 * Tonight's record: a game pressed into a disc. Every song is a stretch of its groove, the wider the
 * more it was worth, in the colour of whoever got it; the score is on the label.
 */
export function ScoreDisc({ cuts, gel, deep, children, still = false }: { cuts: Cut[]; gel: string; deep: string; children: ReactNode; still?: boolean }) {
  const n = Math.max(1, cuts.length);
  const gap = n > 1 ? 0.05 : 0;
  return (
    <div className={`sd ${still ? "is-still" : ""}`} style={{ ["--sd-gel" as string]: gel, ["--sd-deep" as string]: deep } as CSSProperties}>
      <span className="sd-wax" aria-hidden="true">
        <img src="/art/v1/deck/vinyl.webp" alt="" draggable={false} />
      </span>
      <svg className="sd-cuts" viewBox="0 0 200 200" aria-hidden="true">
        {cuts.map((c, i) => {
          const a0 = (i / n) * 2 * Math.PI + gap / 2;
          const a1 = Math.min(((i + 1) / n) * 2 * Math.PI - gap / 2, a0 + 6.27);
          return bandsOf(c).map((b, k) => <path key={`${i}-${k}`} d={arc(90 * b.r, a0, a1)} stroke={b.color} strokeWidth={90 * b.w} style={{ ["--i" as string]: i } as CSSProperties} />);
        })}
      </svg>
      <span className="sd-label">{children}</span>
    </div>
  );
}
