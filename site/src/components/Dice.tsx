import { useEffect, type CSSProperties } from "react";
import { prop, warm } from "../ui/props";
import "./Dice.css";

const FACES = [1, 2, 3, 4, 5, 6];

/**
 * A die from the table's own set (scripts/art/props.py; the 1 and the 4 in red, as Chinese dice have
 * them). Thrown, it tumbles through a strip of frames while it is in the air, then lands on its number.
 */
export function Die({ value, rolling, size = 96, delay = 0 }: { value: number; rolling: boolean; size?: number; delay?: number }) {
  useEffect(() => warm(["tumble", ...FACES.map((n) => `die-${n}`)]), []);
  return (
    <span className={rolling ? "die is-rolling" : "die"} style={{ width: size, height: size, "--die-delay": `${delay}s` } as CSSProperties} role="img" aria-label={String(value)}>
      <i className="die-shade" />
      <span className="die-toss">
        {/* (kept while it tumbles, so the number is there the moment it lands) */}
        <img key={rolling ? "air" : value} className="die-face" src={prop(`die-${value}`)} alt="" draggable={false} />
        <i className="die-tumble" style={{ backgroundImage: `url(${prop("tumble")})` }} />
      </span>
    </span>
  );
}
