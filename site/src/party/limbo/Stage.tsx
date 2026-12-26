import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { seatColor } from "../../account/Avatar";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Backdrop, type BackdropHandle, type Word } from "./Backdrop";
import { hourAt, hourOf, showAt } from "./hours";
import type { Sway } from "./parts";
import { stageIs, wants3d } from "./scene3d/gl";
import { Scene3D, freeOf, type SceneHandle, type StagePerson } from "./scene3d/Scene3D";
import { squeak } from "./music";
import { MASCOT, SKY, type ShotName } from "./scene3d/shots";
import { watchTip } from "./tip";
import "../../styles/limbo.css";

export type { StagePerson } from "./scene3d/Scene3D";
export type { Word } from "./Backdrop";

export type Still = SceneHandle["still"];

/** Someone's colour, as their avatar and their drawn figure have it. */
export const seatHue = (seat: SeatView) => seatColor(seat);

/** Over the giant word: the little sign above it, and the air round both (pixels). */
const SIGN = 50;

/** What is written at the top of the screen (the game's name, the buttons beside it) ends about here. */
const HEADER = 64;

/** A finger's travel that turns the picture (degrees a pixel), and how far it may go and still be a tap. */
const TURN = 0.38;
const TAP = 9;

/**
 * The stage: the whole screen, behind everything else on the page (Backdrop.tsx has the sky and the
 * giant word, scene3d/ the people, the stands and the bar).
 *
 * `free` is the part of the screen the page leaves empty for it: the camera frames in there, and a
 * finger there turns the picture (drag), picks someone or just pokes them (tap). Tipping the phone in
 * your hand leans the picture round a little (tip.ts).
 */
export function LimboStage({
  angle,
  level,
  no = level + 1,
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
  fire = false,
  alone = false,
  loud = 1,
  cut = 0,
  wipe = 0,
  rest = false,
  free,
  still,
  onPick,
  onAway,
}: {
  angle: number;
  level: number;
  /** which bar this is, counted as the page counts them (two notches down at once are one bar) */
  no?: number;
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
  /** ...with fireworks, and the sky dark for them */
  fire?: boolean;
  /** nothing at the top of the screen just now: the word may have that sky too */
  alone?: boolean;
  /** how loud a splash is on this screen (0 to 1): the one whose player went in makes it, not the whole room's */
  loud?: number;
  /** goes up when the picture jumps to something else at once, behind a wipe of the bar's stripes (which goes by each time `wipe` does): replay.ts */
  cut?: number;
  wipe?: number;
  /** a film is being made in front of it (film/film.ts), and that wants all the phone has: the stage stands still */
  rest?: boolean;
  free: RefObject<HTMLElement | null>;
  /** a picture of everybody as they are now, for a poster (poster.ts); there is none without a stage */
  still?: RefObject<Still | null>;
  onPick?: (id: string) => void;
  /** a tap on nobody at all */
  onAway?: () => void;
}) {
  /** in 3D; or the same stage drawn flat, where there is no graphics chip or it is too slow; or, with neither, the sky and the word */
  const [how, setHow] = useState<"3d" | "drawn" | "none">(() => (wants3d() ? "3d" : "drawn"));
  useEffect(() => stageIs(how), [how]);
  const [up, setUp] = useState(false);
  const { lang } = useStore();
  const zh = lang === "zh";
  const stage = useRef<HTMLDivElement>(null);
  const backdrop = useRef<BackdropHandle>(null);
  const world = useRef<SceneHandle | null>(null);
  useImperativeHandle(still, () => (...how) => world.current?.still(...how), []);
  // (fireworks light up a dark sky: night falls for them, and it's the bar's own hour again after)
  const evening = hourOf(level);
  const show = celebrate && fire;
  const hour = useMemo(() => (show ? showAt(evening) : hourAt(evening)), [show, evening]);
  const swaying = !!sway && sway.bar.kind === "moving";
  const label =
    (zh ? `第 ${no} 杆，后仰 ${angle} 度` : `Bar ${no}: lean back ${angle} degrees`) +
    (side ? (zh ? `，往${side > 0 ? "右" : "左"}歪 ${Math.abs(side)} 度` : `, tilt ${side > 0 ? "right" : "left"} ${Math.abs(side)} degrees`) : "") +
    (swaying ? (zh ? "，横杆上下浮动" : ", the bar floats up and down") : "");

  // how much sky the word may fill; and, with no camera to say so, where the horizon is
  const [room, setRoom] = useState(120);
  // (on a phone the near stand comes up on the right of the picture while someone leans: the word keeps clear of it)
  const [slim, setSlim] = useState(true);
  const signed = !!word?.over;
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const v = freeOf(free.current, el);
      const top = alone ? 10 : v.y - v.h / 2;
      const line = v.y + (SKY[shot] - 0.5) * v.h;
      setRoom(Math.round(line - top - (signed ? SIGN : 12)));
      setSlim(el.clientWidth < 600);
      if (how === "none") backdrop.current?.place(line, 30);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (free.current) ro.observe(free.current);
    return () => ro.disconnect();
  }, [how, shot, alone, signed, free]);

  // the finger, on the part of the screen left free
  const pick = useRef(onPick);
  pick.current = onPick;
  const away = useRef(onAway);
  away.current = onAway;
  const here = useRef(people);
  here.current = people;
  useEffect(() => {
    const el = free.current;
    if (!el || how === "none") return;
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
      if (e.type === "pointerup" && e.timeStamp - t0 < 500 && Math.abs(e.clientY - y0) < TAP) {
        const r = stage.current?.getBoundingClientRect();
        const who = r && world.current?.pick(e.clientX - r.left, e.clientY - r.top);
        if (!who) return away.current?.();
        world.current?.hop(who);
        // (anybody can be poked, and the mascot most of all; each has a voice of their own)
        if (who === MASCOT) squeak();
        else if (pick.current) pick.current(who);
        else squeak(0.5 + 0.06 * ((here.current.find((p) => p.id === who)?.seat ?? 0) % 6));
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
  }, [free, how]);

  // (not while it's on a chest: the friends are looking at it then, and it goes every way)
  const inHand = up && how !== "none" && shot !== "lean" && shot !== "count";
  useEffect(() => (inHand ? watchTip((deg) => world.current?.tip(deg)) : undefined), [inHand]);

  return (
    <div className={`lbs ${up ? "is-up" : ""} is-${how}`} ref={stage}>
      <Backdrop hour={hour} angle={evening} word={word} room={room} aside={shot === "lean" && slim ? 0.12 : 0} clear={alone ? 8 : HEADER} near={near} flood={flood} floodTone={floodTone} handle={backdrop} />
      <div className="lbs-scene limbo-3d" role="img" aria-label={label}>
        {how !== "none" && (
          <Scene3D
            key={how}
            drawn={how === "drawn"}
            scene={{ angle, side, sway, people, shot, hour, flood, floodTone, names, celebrate, fire, loud, cut, rest }}
            free={free}
            stage={stage}
            backdrop={backdrop}
            handle={world}
            onReady={() => setUp(true)}
            onFail={() => setHow((h) => (h === "3d" ? "drawn" : "none"))}
          />
        )}
      </div>
      {wipe > 0 && <i className="lbs-wipe" key={wipe} aria-hidden="true" />}
    </div>
  );
}
