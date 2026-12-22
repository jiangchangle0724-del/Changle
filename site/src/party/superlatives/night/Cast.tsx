import { Check } from "lucide-react";
import { useEffect, type CSSProperties } from "react";
import { AV_COLORS } from "../../../account/Avatar";
import { seatArt, warm, type Mood } from "../art";
import "./night.css";

/** Someone in tonight's show: `color` is their place in the gel palette, theirs all night. */
export type Star = { id: string; name: string; color: number };

/** How many side by side, so the rows come out even, as everywhere people are picked (components/PlayerPicker.tsx). */
export const across = (n: number) => (n <= 4 ? Math.max(n, 3) : n <= 6 || n === 9 ? 3 : n <= 12 ? 4 : 5);

/** a name too long to be set at full size under someone: a Chinese character takes nearly two letters */
export const isLong = (name: string, most = 8) => Array.from(name).reduce((n, c) => n + (c > "\u2e80" ? 1.8 : 1), 0) > most;

/** a steady number from an id, so nobody breathes in time with anybody else */
const beatOf = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 97) / 97;
};

/** A 团子 in someone's colour, breathing, and blinking now and then. */
export function Doll({ star, mood = "idle", className = "" }: { star: Star; mood?: Mood; className?: string }) {
  const at = beatOf(star.id);
  useEffect(() => warm(seatArt(star.color, "blink")), [star.color]);
  return (
    <span className={`aw-doll ${className}`} style={{ "--beat": at } as CSSProperties} aria-hidden="true">
      <img src={seatArt(star.color, mood)} alt="" width={280} height={280} draggable={false} decoding="async" />
      {mood === "idle" && <img className="aw-blink" src={seatArt(star.color, "blink")} alt="" width={280} height={280} draggable={false} decoding="async" />}
    </span>
  );
}

/**
 * Everyone on the stage, in even rows, their names at their feet. With `onPick` each of them is a button;
 * `picked` step into the light, `off` can't be picked (nobody votes for themselves).
 */
export function Cast({
  people,
  onPick,
  picked = [],
  off,
  done = [],
  mood = "idle",
  you,
  className = "",
  label,
}: {
  people: Star[];
  onPick?: (id: string) => void;
  picked?: string[];
  off?: string | null;
  /** who has done their part (voted): a tick by their name */
  done?: string[];
  mood?: Mood;
  /** this phone's own player: "you" instead of their name */
  you?: { id: string; label: string };
  className?: string;
  label?: string;
}) {
  const wide = across(people.length);
  const rows = Math.ceil(people.length / wide);
  return (
    <div className={`aw-cast ${picked.length ? "has-pick" : ""} ${className}`} style={{ "--across": wide, "--rows": rows } as CSSProperties} role={onPick ? "group" : "list"} aria-label={label}>
      {people.map((p, i) => {
        const on = picked.includes(p.id);
        const inside = (
          <>
            <Doll star={p} mood={on ? "wow" : mood} />
            <span className={`aw-name ${isLong(p.name) ? "is-long" : ""}`}>
              {done.includes(p.id) && <Check size={14} strokeWidth={3.4} aria-hidden="true" />}
              <span>{you?.id === p.id ? you.label : p.name}</span>
            </span>
          </>
        );
        const style = { "--tc": AV_COLORS[p.color], "--i": i } as CSSProperties;
        return onPick ? (
          <button key={p.id} type="button" className={`aw-star ${on ? "is-on" : ""}`} aria-pressed={on} disabled={off === p.id} style={style} onClick={() => onPick(p.id)}>
            {inside}
          </button>
        ) : (
          <div key={p.id} role="listitem" className={`aw-star ${on ? "is-on" : ""}`} style={style}>
            {inside}
          </div>
        );
      })}
    </div>
  );
}
