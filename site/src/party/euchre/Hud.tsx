import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import type { ESuit } from "../../shared/protocol";
import { coinPic, tablePic } from "./art";
import { Suit } from "./Cards";
import { BULBS, COIN, EYE, LIE, PIC, PUCK, seen, SOCKETS, spot, type Layout, type Rel } from "./space";

/** A thing lying on the cloth, `d` cloth radii across, its middle at (u, v). */
export function lay(L: Layout, u: number, v: number, d: number, spin = 0): CSSProperties {
  const p = spot(u, v, 0, L.R);
  const w = d * L.R;
  return {
    left: L.cx - w / 2,
    top: L.cy - w / 2,
    width: w,
    height: w,
    transform: `perspective(${EYE * L.R}px) translate3d(${p.x}px, ${p.y}px, ${p.z}px) rotateX(${LIE}deg) rotateZ(${spin}deg)`,
  };
}

/** The table itself: its picture, the suit in the middle of the cloth that lights up when it is trump, the rail's lamps. */
export const TablePic = memo(function TablePic({ L, trump, lamps }: { L: Layout; trump: ESuit | null; lamps: "" | "chase" | "party" }) {
  const w = PIC.w * L.R;
  const h = PIC.h * L.R;
  // (the last suit stays while its light goes out)
  const last = useRef<ESuit>("H");
  if (trump) last.current = trump;
  return (
    <>
      <img className="eu-table" src={tablePic} alt="" draggable={false} fetchPriority="high" style={{ left: L.cx - w / 2, top: L.cy + PIC.mid * L.R - h / 2, width: w, height: h }} />
      <div className={`eu-emblem ${trump ? "is-lit" : ""} ${last.current === "H" || last.current === "D" ? "is-red" : "is-ink"}`} style={lay(L, 0, -0.02, 1.04)}>
        <i />
        <Suit suit={last.current} plain />
      </div>
      <div className={`eu-lamps ${lamps ? `is-${lamps}` : ""}`}>
        {BULBS.map((b, i) => {
          const p = seen(b.u, b.v, b.h, L.R);
          return <i key={i} style={{ left: L.cx + p.x, top: L.cy + p.y, ["--s" as string]: p.s * L.R, ["--i" as string]: i } as CSSProperties} />;
        })}
      </div>
    </>
  );
});

/** A small round thing on the cloth, squashed as the eye sees it (too small for the perspective to show). */
const disc = (L: Layout, u: number, v: number, d: number): CSSProperties => {
  const p = seen(u, v, 0, L.R);
  const w = d * L.R * p.s;
  return { left: L.cx + p.x - w / 2, top: L.cy + p.y - w / 2, width: w, height: w, transform: "scaleY(0.77)" };
};

/**
 * Five places on the cloth, one for each trick of the hand: ours come in from the left, theirs from the
 * right, and whoever fills the middle one has three. No sums, no numbers.
 */
export const Sockets = memo(function Sockets({ L, ours, theirs, show, called }: { L: Layout; ours: number; theirs: number; show: boolean; called: "us" | "them" | null }) {
  return (
    <div className={`eu-sockets ${show ? "is-on" : ""}`} aria-hidden="true">
      {SOCKETS.map((s, i) => {
        const chip = i < ours ? "us" : i > 4 - theirs ? "them" : null;
        return (
          <span key={i} className={`eu-socket ${i === 2 ? "is-mid" : ""} ${called ? `called-${called}` : ""}`} style={disc(L, s.u, s.v, 0.165)}>
            {chip && <i className={`eu-chip is-${chip}`} />}
          </span>
        );
      })}
    </div>
  );
});

/** Beside whoever named trump, a coin with the suit; beside the dealer, the dealer's button. */
export const Markers = memo(function Markers({ L, maker, trump, dealer, zh, show }: { L: Layout; maker: Rel | null; trump: ESuit | null; dealer: Rel | null; zh: boolean; show: boolean }) {
  const at = (p: { u: number; v: number }, d: number): CSSProperties => {
    const q = seen(p.u, p.v, 0.02, L.R);
    const w = d * L.R * q.s;
    return { width: w, height: w, transform: `translate(${L.cx + q.x - w / 2}px, ${L.cy + q.y - w / 2}px)`, fontSize: w };
  };
  return (
    <>
      {dealer !== null && (
        <span className="eu-puck" style={at(PUCK[dealer], 0.24)} aria-hidden="true">
          <img src={coinPic("P")} alt="" draggable={false} />
          <b>{zh ? "庄" : "D"}</b>
        </span>
      )}
      {maker !== null && trump && (
        <span key={`${maker}${trump}`} className={`eu-coin ${show ? "is-on" : ""}`} style={at(COIN[maker], 0.3)} aria-hidden="true">
          <img src={coinPic(trump)} alt="" draggable={false} />
        </span>
      )}
    </>
  );
});

/** A team's score: the number, and one lamp for each point it takes to win. */
export function Score({ side, label, n, target, lit, className = "" }: { side: "us" | "them"; label: string; n: number; target: number; lit: number; className?: string }) {
  const [bump, setBump] = useState(0);
  const was = useRef(lit);
  useEffect(() => {
    if (lit > was.current) setBump((k) => k + 1);
    was.current = lit;
  }, [lit]);
  return (
    <div className={`eu-score is-${side} ${className}`} role="img" aria-label={`${label} ${n} / ${target}`}>
      <span className="eu-score-name">{label}</span>
      <b key={bump} className={`tabular ${bump ? "is-bump" : ""}`}>
        {Math.min(lit, 99)}
      </b>
      <span className={`eu-score-lamps ${target > 5 ? "is-two" : ""}`}>
        {Array.from({ length: target }, (_, i) => (
          <i key={i} className={i < lit ? "is-on" : ""} />
        ))}
      </span>
    </div>
  );
}
