import { Check } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { AV_COLORS } from "../../../account/Avatar";
import { afterTap, Tick } from "../../../lib/tick";
import { Sitter } from "../../../online/table/Sitter";
import type { Hat } from "../../../shared/looks";
import type { SeatView } from "../../../shared/protocol";
import { isSeated } from "../../../shared/seat";
import { seatArt, warm, type Mood } from "../art";
import { HatOn } from "./Hat";
import { useRoom } from "./room";
import "./night.css";

/** Someone in tonight's show: `color` is their place in the gel palette, theirs all night; `hat`, what they came in; `seat`, theirs at the online table. */
export type Star = { id: string; name: string; color: number; hat?: Hat | null; seat?: SeatView };
/** whoever sits at the table as their own 公仔 is on the stage as it */
export const ownOf = ({ seat }: Star) => (seat?.uid && isSeated(seat.fg) ? seat : undefined);

/** How many side by side, so the rows come out even, as everywhere people are picked (components/PlayerPicker.tsx). */
export const across = (n: number) => (n <= 4 ? Math.max(n, 3) : n <= 6 || n === 9 ? 3 : n <= 12 ? 4 : 5);

/** how wide a name is, in letters: a Chinese character takes nearly two (the display face's letters are wide), an emoji more */
export const widthOf = (name: string) => Array.from(name).reduce((n, c) => n + (c.length > 1 ? 1.75 : c > "\u2e80" ? 1.4 : 1), 0);
/** a name too long to be set at full size under someone */
export const isLong = (name: string, most = 7) => widthOf(name) > most;

/** a steady number from an id, so nobody breathes in time with anybody else */
const beatOf = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 97) / 97;
};

/** Someone: their own 公仔, or a 团子 in their colour; breathing, and blinking now and then. */
export function Doll({ star, mood = "idle", className = "" }: { star: Star; mood?: Mood; className?: string }) {
  const at = beatOf(star.id);
  const own = ownOf(star);
  useEffect(() => {
    if (!own) warm(seatArt(star.color, "blink"));
  }, [star.color, own]);
  if (own)
    return (
      <span className={`aw-doll ${className}`} aria-hidden="true">
        <Sitter seat={own} mood={mood === "wow" || mood === "cheer" ? mood : "idle"} />
      </span>
    );
  return (
    <span className={`aw-doll ${className}`} style={{ "--beat": at } as CSSProperties} aria-hidden="true">
      <img src={seatArt(star.color, mood)} alt="" width={280} height={280} draggable={false} decoding="async" />
      {mood === "idle" && <img className="aw-blink" src={seatArt(star.color, "blink")} alt="" width={280} height={280} draggable={false} decoding="async" />}
      <HatOn hat={star.hat} />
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
  /** who has done their part (voted): a tick over their shoulder */
  done?: string[];
  mood?: Mood;
  /** this phone's own player: "you" instead of their name */
  you?: { id: string; label: string };
  className?: string;
  label?: string;
}) {
  const wide = across(people.length);
  const rows = Math.ceil(people.length / wide);
  const root = useRef<HTMLDivElement>(null);
  useRoom(root, { least: 0.5, keep: [".aw-doll", 60], whole: true, again: `${people.length} ${label}` });
  return (
    <div ref={root} className={`aw-cast ${picked.length ? "has-pick" : ""} ${className}`} data-rows={rows} data-n={people.length} style={{ "--up": wide, "--beside": people.length <= 8 ? people.length : Math.ceil(people.length / 2), "--rows": rows } as CSSProperties} role={onPick ? "group" : "list"} aria-label={label}>
      {people.map((p, i) => {
        const on = picked.includes(p.id);
        const inside = (
          <>
            <Doll star={p} mood={on ? "wow" : mood} />
            {done.includes(p.id) && (
              <span className="aw-done" aria-hidden="true">
                <Check strokeWidth={4} />
              </span>
            )}
            <span className={`aw-name ${isLong(p.name) ? "is-long" : ""}`}>{you?.id === p.id ? you.label : p.name}</span>
          </>
        );
        const style = { "--tc": AV_COLORS[p.color], "--i": i } as CSSProperties;
        return onPick ? (
          <button key={p.id} type="button" className={`aw-star ${on ? "is-on" : ""}`} aria-pressed={on} disabled={off === p.id} style={style} onClick={() => afterTap(() => onPick(p.id))}>
            {inside}
            <Tick />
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
