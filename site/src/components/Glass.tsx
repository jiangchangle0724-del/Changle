import type { CSSProperties } from "react";
import { prop } from "../ui/props";
import "./Glass.css";

/** Where the beer starts and where the lip is, down the picture, as shares of its side (scripts/art/props.py: GH, the eye 8° up). */
const FOOT = 0.8175;
const LIP = 0.104;

/**
 * A glass of beer in three layers: the beer, drawn to the lip and shown up to `level` (0..1), the foam
 * floating on it as wide as the glass is there, and the empty glass in front.
 */
export function Glass({ level, size = 120, label }: { level: number; size?: number; label?: string }) {
  const full = Math.max(0, Math.min(1, level));
  const top = FOOT - (FOOT - LIP) * full;
  const side = size * 1.62;
  return (
    <div className="glass-wrap" style={{ width: size }}>
      <span className="glass" style={{ width: size, height: size * 1.36, "--side": `${side}px`, "--top": `${(top * 100).toFixed(2)}%`, "--rise": `${((top - 0.5) * 100).toFixed(2)}%`, "--wide": (0.79 + 0.21 * full).toFixed(3) } as CSSProperties} aria-hidden="true">
        <span className="glass-beer">
          <img src={prop("beer")} alt="" draggable={false} />
          <i />
          <i />
          <i />
        </span>
        <img className="glass-foam" src={prop("foam")} alt="" draggable={false} style={{ opacity: full > 0.02 ? 1 : 0 }} />
        <img src={prop("glass")} alt="" draggable={false} />
      </span>
      {label && <div className="glass-label">{label}</div>}
    </div>
  );
}
