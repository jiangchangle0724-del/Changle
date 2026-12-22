import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { AV_COLORS, colorFor } from "../../account/Avatar";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Backdrop, type BackdropHandle, type Word } from "./Backdrop";
import { hourAt, hourOf } from "./hours";
import { LimboScene, type Sway } from "./parts";
import { wants3d } from "./scene3d/gl";
import { Scene3D, type SceneHandle, type StagePerson } from "./scene3d/Scene3D";
import type { ShotName } from "./scene3d/world";
import "../../styles/limbo.css";

export type { StagePerson } from "./scene3d/Scene3D";
export type { Word } from "./Backdrop";

/** Someone's colour, as their avatar and their drawn figure have it. */
export const seatHue = (seat: SeatView) => (seat.uid ? (seat.ac ?? 0) : colorFor(seat.id)) % AV_COLORS.length;

/** A finger's travel that turns the picture (degrees a pixel), and how far it may go and still be a tap. */
const TURN = 0.38;
const TAP = 9;

/**
 * The stage: the whole screen, behind everything else on the page (Backdrop.tsx has the sky and the
 * giant word, scene3d/ the people, the stands and the bar). Where a phone has no 3D, the same sky and
 * word with a drawn bar in front.
 *
 * `free` is the part of the screen the page leaves empty for it: the camera frames in there, and a
 * finger there turns the picture (drag) or picks someone (tap).
 */
export function LimboStage({
  angle,
  level,
  side = 0,
  sway,
  people,
  shot,
  word,
  near = 0,
  flood = 0,
  floodTone = "gel",
  names = false,
  celebrate = false,
  free,
  onPick,
  drawn,
}: {
  angle: number;
  level: number;
  side?: number;
  sway?: Sway;
  people: StagePerson[];
  shot: ShotName;
  word: Word | null;
  near?: number;
  flood?: number;
  floodTone?: "gel" | "stop";
  names?: boolean;
  celebrate?: boolean;
  free: RefObject<HTMLElement | null>;
  onPick?: (id: string) => void;
  drawn?: ReactNode;
}) {
  const [three, setThree] = useState(() => wants3d());
  const [up, setUp] = useState(false);
  const { lang } = useStore();
  const zh = lang === "zh";
  const stage = useRef<HTMLDivElement>(null);
  const backdrop = useRef<BackdropHandle>(null);
  const world = useRef<SceneHandle | null>(null);
  const evening = hourOf(level);
  const hour = useMemo(() => hourAt(evening), [evening]);
  const swaying = !!sway && sway.bar.kind === "moving";
  const label =
    (zh ? `第 ${level + 1} 杆，后仰 ${angle} 度` : `Bar ${level + 1}: lean back ${angle} degrees`) +
    (side ? (zh ? `，往${side > 0 ? "右" : "左"}歪 ${Math.abs(side)} 度` : `, tilt ${side > 0 ? "right" : "left"} ${Math.abs(side)} degrees`) : "") +
    (swaying ? (zh ? "，横杆上下浮动" : ", the bar floats up and down") : "");

  // drawn: the horizon where the drawn floor is
  useEffect(() => {
    if (three) return;
    const el = stage.current;
    if (!el) return;
    const place = () => backdrop.current?.place(el.clientHeight * 0.47, 30);
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [three]);

  // the finger, on the part of the screen left free
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const el = free.current;
    if (!el || !three) return;
    let id = -1;
    let x0 = 0;
    let y0 = 0;
    let x = 0;
    let t0 = 0;
    let t = 0;
    let speed = 0;
    let dragging = false;
    const down = (e: PointerEvent) => {
      if (id !== -1 || (e.pointerType === "mouse" && e.button !== 0)) return;
      id = e.pointerId;
      x0 = x = e.clientX;
      y0 = e.clientY;
      t0 = t = e.timeStamp;
      speed = 0;
      dragging = false;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (!dragging) {
        if (Math.abs(e.clientX - x0) < TAP) return;
        dragging = true;
        x = e.clientX;
        // (it's a turn now: the finger may leave the free part and still hold the picture)
        el.setPointerCapture(id);
      }
      const dx = e.clientX - x;
      const dt = Math.max(1, e.timeStamp - t);
      speed += ((-dx * TURN * 1000) / dt - speed) * 0.35;
      x = e.clientX;
      t = e.timeStamp;
      world.current?.drag(-dx * TURN);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (dragging) {
        // (held still before letting go: it stays where it was put)
        world.current?.release(e.timeStamp - t > 90 ? 0 : speed);
        return;
      }
      if (e.type === "pointerup" && e.timeStamp - t0 < 500 && Math.abs(e.clientY - y0) < TAP && pick.current) {
        const r = stage.current?.getBoundingClientRect();
        const who = r && world.current?.pick(e.clientX - r.left, e.clientY - r.top);
        if (who) {
          world.current?.hop(who);
          pick.current(who);
        }
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
    };
  }, [free, three]);

  return (
    <div className={`lbs ${up ? "is-up" : ""} ${three ? "" : "is-drawn"}`} ref={stage}>
      <Backdrop hour={hour} angle={evening} word={word} near={near} flood={flood} floodTone={floodTone} handle={backdrop} />
      {three ? (
        <div className="lbs-scene limbo-3d" role="img" aria-label={label}>
          <Scene3D
            scene={{ angle, side, sway, people, shot, hour, flood, floodTone, names, celebrate }}
            free={free}
            stage={stage}
            backdrop={backdrop}
            handle={world}
            onReady={() => setUp(true)}
            onFail={() => setThree(false)}
          />
        </div>
      ) : (
        <LimboScene angle={angle} level={level} side={side} sway={sway}>
          {drawn}
        </LimboScene>
      )}
    </div>
  );
}
