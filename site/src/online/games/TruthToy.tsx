import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toyRise, type Face } from "../../games/TruthDumpling";
import { art } from "../../lib/art";
import type { SeatView } from "../../shared/protocol";
import { SEAT, type SeatMood } from "../../shared/seat";
import { FeltOff } from "../table/Felt";
import { ACTS, useFeel } from "../table/feel";
import { CROWN, drawFelt, moodsOf } from "../table/moods";
import "./truthToy.css";

/** What each of this table's faces (TruthDumpling.tsx) is on a 公仔. */
const MOOD: Record<Face, SeatMood> = { idle: "idle", near: "wow", phew: "happy", hit: "squeeze", picked: "wow", laugh: "cheer", away: "sleep" };

/**
 * Someone's own 公仔 at the bottle, where the others are 骰子团子, with the same faces: here (`face`), or the
 * ones the table writes on the seat round it many times a spin (TruthTable.tsx), its head turned to the
 * bottle in between (`data-look`), and the finale on whoever floats there (TruthFinale.tsx). React has no part in those: this listens to the seat and paints.
 * `instead`: who sits there when its picture doesn't come.
 */
export function TruthToy({ uid, v, color, crown, feel: put, quiet, face, instead }: { uid: string; v: number; /** what sits there while it is on its way */ color: string; crown?: boolean; /** the mood they have put on (table/feel.ts) */ feel?: SeatView["feel"]; /** the host keeps them quiet: tape over the mouth */ quiet?: boolean; face?: Face; instead: ReactNode }) {
  const [moods, setMoods] = useState(() => moodsOf(uid, v).moods);
  useEffect(() => {
    let on = true;
    const k = moodsOf(uid, v);
    setMoods(k.moods);
    if (k.moods === undefined) void k.coming.then((m) => on && setMoods(m));
    return () => {
      on = false;
    };
  }, [uid, v]);

  const feel = useFeel(put);
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current;
    const at = box.current?.closest<HTMLElement>(".td-seat, .tf-doll, .tf-face") ?? box.current;
    if (!c || !at || !moods) return;
    const size = Math.round(moods.sheet.width / SEAT.cols);
    c.width = c.height = size;
    const pen = c.getContext("2d")!;
    const paint = () => {
      const { face: is = "idle", look } = at.dataset;
      const mood = is === "idle" ? (feel ? ACTS[feel].as : ((look as SeatMood) ?? "idle")) : MOOD[is as Face];
      if (c.dataset.mood === mood) return;
      c.dataset.mood = mood;
      drawFelt(pen, moods, mood, feel, size);
    };
    delete c.dataset.mood;
    paint();
    const watch = new MutationObserver(paint);
    watch.observe(at, { attributes: true, attributeFilter: ["data-face", "data-look"] });
    return () => watch.disconnect();
  }, [moods, face, feel]);

  if (moods === null) return instead;
  return (
    <span ref={box} className="td-doll td-toy" data-face={face} data-here={moods ? "" : undefined} aria-hidden="true" style={{ "--dp": color, ...(moods && { "--crown": `${((moods.top - CROWN.head + CROWN.sink) * 100).toFixed(1)}%`, "--rise": toyRise(moods.top, crown).toFixed(3) }) } as CSSProperties}>
      <canvas ref={canvas} />
      {quiet && moods && <img className="td-toy-hush" src={art("guest", "hush")} alt="" width={360} height={360} draggable={false} decoding="async" />}
      {crown && moods && <img className="td-toy-crown" src={art("guest", "hat-crown")} alt="" width={360} height={360} draggable={false} decoding="sync" />}
      {feel && moods && <FeltOff f={feel} className="dp-hat" />}
    </span>
  );
}
