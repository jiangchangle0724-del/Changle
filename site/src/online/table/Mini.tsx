import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SEAT_COLORS } from "../../shared/looks";
import { SEAT, type SeatMood } from "../../shared/seat";
import { CROWN, drawMood, moodsOf, type Moods } from "./moods";
import "./guest.css";

function paint(c: HTMLCanvasElement | null, m: Moods | null | undefined, mood: SeatMood) {
  if (!c || !m) return;
  c.width = c.height = Math.round(m.sheet.width / SEAT.cols);
  drawMood(c.getContext("2d")!, m, mood, 0, 0, c.width);
}

/**
 * Someone signed in, at the table as their own 公仔 (from the waist up: the table hides the rest). In the
 * same box as Guest.tsx and moving like it. `instead`: what sits there when its picture doesn't come.
 */
export const Mini = memo(function Mini({ uid, v, mood, crown, own, className = "", instead }: { uid: string; v: number; mood: SeatMood; /** a layer for the top of its head */ crown?: ReactNode; /** their colour: what sits there while the picture is on its way, and which of the crowd's own times it breathes in */ own: number; className?: string; instead: ReactNode }) {
  const [moods, setMoods] = useState(() => moodsOf(uid, v).moods);
  useEffect(() => {
    let on = true;
    const k = moodsOf(uid, v);
    if (k.moods !== undefined) setMoods(k.moods);
    else void k.coming.then((m) => on && setMoods(m));
    return () => {
      on = false;
    };
  }, [uid, v]);
  // (a block of their colour for a frame or more first: then it wakes up in its place, as a 团子 does)
  const late = useRef(false);
  useEffect(() => {
    if (moods) return;
    const id = requestAnimationFrame(() => (late.current = true));
    return () => cancelAnimationFrame(id);
  }, [moods]);
  const face = useRef<HTMLCanvasElement>(null);
  const shut = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    paint(face.current, moods, mood);
    paint(shut.current, moods, "blink");
  }, [moods, mood]);
  if (moods === null) return instead;
  return (
    <span className={`guest mini ${className}`} data-mood={mood} data-whole={moods ? "" : undefined} data-late={(moods && late.current) || undefined} style={{ ["--c" as string]: SEAT_COLORS[own], ["--own" as string]: `${-((own * 7) % 11) * 0.43}s`, ["--crown" as string]: moods && `${((moods.top - CROWN.head + CROWN.sink) * 100).toFixed(1)}%` }} aria-hidden="true">
      <span className="guest-body">
        <canvas ref={face} className="guest-face" />
        {mood === "idle" && <canvas ref={shut} className="guest-blink" />}
        {crown && <span className="mini-crown">{crown}</span>}
      </span>
      {mood === "sleep" && (
        <span className="guest-zzz">
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  );
});
