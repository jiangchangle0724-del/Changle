import { BottleWine } from "lucide-react";
import type { MotionValue } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Look } from "../data/truthDare";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { landing } from "../lib/flight";
import { EASE, play, reduced } from "../lib/motion";
import { safely } from "../lib/safely";
import { haptic } from "../lib/sfx";
import type { Season } from "../shared/season";
import { bottlePicture, LaidBottle, LaidTable } from "./TruthBottle";
import { bringDumplings, capOf, Dumpling, type Face, type Wear } from "./TruthDumpling";
import { useFeast } from "./TruthFest";
import { Sparks } from "./TruthReveal";
import { drawLabel, GLASS_MOUTH, GLASS_ROOMS, plainTop, RESTING, tableTop, TruthGlass, type GlassState } from "./truthGlass";
import "./TruthDare.css";

const RAD = Math.PI / 180;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name);
/** the finest the glass is drawn, in device pixels per CSS pixel, and what a phone that can't keep up drops to */
const FINE = [2.5, 1.5, 1];
/** a phone that has just opened the game has its hands full: for so long (ms) the glass only gets coarser; then it is tried once more before it's given up */
const BUSY = 2500;
/** how many times this tab found the glass too much for it: twice, and it's the bottle's picture from the start */
const PLAIN_KEY = "changle.truth.plain";
const plain = () => {
  try {
    return Number(sessionStorage.getItem(PLAIN_KEY) ?? 0);
  } catch {
    return 0;
  }
};

/**
 * The bottle on its table: glass drawn with WebGL (truthGlass.ts), or a picture of the same bottle where
 * there is none. The table itself lies there from the first moment. It turns with `rotation`, the wine and the air inside slosh with it, and it draws
 * only while something moves. `picked`: it has landed on someone, so its light is on them and the cork
 * is off; each new `pop` is the moment it lands (a game picked up again starts at 0 and doesn't pop).
 */
export function GlassTable({
  rotation,
  turn = 0,
  sway,
  heat,
  dry,
  picked,
  pop,
  behind = false,
}: {
  rotation: MotionValue<number>;
  /** where the first seat is, in degrees clockwise from the top */
  turn?: number;
  /** degrees the bottle still has to go to someone who has just changed seats */
  sway?: MotionValue<number>;
  heat: Look;
  /** nothing in it for a family table or one with its own penalty: 0% on the label */
  dry: boolean;
  picked: boolean;
  pop: number;
  /** someone's cards are over it: it comes to rest at once, so a phone has only the cards to move */
  behind?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const feast = useFeast();
  const [by, setBy] = useState<"wait" | "gl" | "svg">("wait");
  /** each time the browser takes the drawing away (a phone back from its pocket), a fresh one */
  const [tries, setTries] = useState(0);
  const glass = useRef<{ look: () => void; pick: (on: boolean) => void; pop: () => void } | null>(null);
  const now = useRef({ heat, dry, picked, behind, turn });
  now.current = { heat, dry, picked, behind, turn };
  /** which way its mouth points, in degrees clockwise from the top */
  const points = useCallback(() => now.current.turn - rotation.get() + (sway?.get() ?? 0), [rotation, sway]);

  useLayoutEffect(() => {
    const box = host.current;
    if (!box) return;
    const canvas = document.createElement("canvas");
    const gl = plain() > 1 ? null : TruthGlass.create(canvas);
    if (!gl) {
      setBy("svg");
      return;
    }
    box.prepend(canvas);

    const s: GlassState = { ...RESTING, ang: points() * RAD, cork: now.current.picked ? 0 : 1, beam: now.current.picked ? 1 : 0 };
    let sloshV = 0;
    let liftV = 0;
    let spin = 0; // radians a second
    let at = 0;
    let raf = 0;
    let shown = false;
    let gone = false;
    /** the last drawing has been made once more */
    let twice = false;
    // how it is keeping up: which of FINE it is drawn at, and the last dozen frames of motion
    let fine = 0;
    let was = 0;
    let before = 0;
    let own = false;
    let took = 0;
    let frames = 0;
    let late = 0;
    /** when it was first there (0: not yet), and when it is tried again */
    let since = 0;
    let again = 0;
    /** its picture, should it have to go (held on to: Safari forgets one that nothing holds) */
    let spare: HTMLImageElement | null = null;
    /** at rest it is always drawn as fine as it goes */
    let sharp = false;
    let still = 0;

    const measure = () => {
      // (the big screen's stage is scaled to fit: as fine as it is really shown)
      const wide = Math.max(box.clientWidth, box.getBoundingClientRect().width);
      const px = Math.round(wide * Math.min(window.devicePixelRatio || 1, FINE[sharp ? 0 : fine]));
      if (px > 0) gl.resize(Math.min(px, 1600));
    };
    /** nothing makes it fast enough (no graphics chip to speak of, or a machine with its hands full): the bottle's picture instead */
    const giveUp = () => {
      gone = true;
      try {
        sessionStorage.setItem(PLAIN_KEY, String(plain() + 1));
      } catch {
        /* private mode: found out again next time */
      }
      // (gone at once: a canvas without its drawing is a pale square while it fades)
      canvas.style.display = "none";
      setBy("svg");
      gl.dispose();
    };
    /** `each`: seconds a frame took, over the last dozen; hopeless: three in a row under nine a second */
    const pace = (each: number, hopeless: boolean) => {
      took = frames = late = 0;
      const last = FINE.length - 1;
      if (hopeless || each > 0.055) {
        if (fine === last) {
          if (at - since > BUSY) return giveUp();
          // (the wine rocks once more, and it shows before anyone throws)
          again ||= window.setTimeout(() => {
            if (gone) return;
            sloshV += 1.8;
            wake();
          }, since + BUSY - at + 50);
          return;
        }
        fine = last;
        before = 0;
        // (asked for now, so that it's there if it comes to that)
        spare = new Image();
        spare.src = bottlePicture(now.current.heat);
      } else if (each > 0.024 && !own) {
        // coarser didn't help: it isn't the drawing, the phone keeps its own pace (30 a second in low power mode)
        if (before && each > before * 0.85) {
          own = true;
          fine = was;
        } else if (fine < last) {
          before = each;
          was = fine++;
        }
      } else before = 0;
      measure();
    };
    const settled = () => {
      box.dataset.angle = String(Math.round((((points() % 360) + 360) % 360) * 10) / 10);
    };
    const frame = (t: number) => {
      raf = 0;
      if (gone) return;
      window.clearTimeout(still);
      const state = gl.state();
      if (state === "failed") {
        setBy("svg");
        return;
      }
      if (state === "building" || !gl.laid) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const first = !at;
      const real = first ? 1 / 60 : (t - at) / 1000;
      const dt = Math.min(0.05, Math.max(0.004, real));
      at = t;
      const calm = reduced() || now.current.behind;
      // just put on the table: what's in it is still rocking
      if (!shown && !calm) sloshV = 2.3;
      const ang = points() * RAD;
      const turned = ang - s.ang;
      // a jump (a screen catching up) isn't motion
      const now2 = Math.abs(turned) > 1.7 ? 0 : turned / dt;
      const push = now2 - spin;
      spin = now2;
      s.ang = ang;
      s.vel = calm ? 0 : spin / 60;

      // the wine: a spin throws it to both ends, so the air gathers in the middle; a stop rocks it
      const fling = Math.min(1, (spin / 13) ** 2);
      const rest = RESTING.slosh * (1 - fling);
      sloshV += (-62 * (s.slosh - rest) - 3.1 * sloshV - push * 0.16) * dt;
      s.slosh = Math.max(-0.34, Math.min(0.14, s.slosh + sloshV * dt));
      s.gap += (RESTING.gap - 0.13 * fling - s.gap) * Math.min(1, dt * 7);
      // it leaves the plate a little while it flies round, and drops back
      const up = Math.min(1, Math.abs(spin) / 9);
      liftV += (240 * (up - s.lift) - 22 * liftV) * dt;
      s.lift = Math.max(0, s.lift + liftV * dt);

      const on = now.current.picked;
      s.beam += ((on ? 1 : 0) - s.beam) * Math.min(1, dt * (on ? 11 : 16));
      s.cork += ((on ? 0 : 1) - s.cork) * Math.min(1, on ? 1 : dt * 10);
      s.flash *= Math.exp(-dt * 5.5);
      const moving =
        Math.abs(spin) > 0.004 || Math.abs(sloshV) > 0.004 || Math.abs(s.slosh - rest) > 0.002 || Math.abs(s.lift - up) > 0.004 || Math.abs(s.beam - (on ? 1 : 0)) > 0.004 || Math.abs(s.cork - (on ? 0 : 1)) > 0.004 || s.flash > 0.01;
      if (!moving || calm) Object.assign(s, { vel: 0, slosh: RESTING.slosh, gap: RESTING.gap, lift: 0, beam: on ? 1 : 0, cork: on ? 0 : 1, flash: 0 });

      if (moving && !calm) {
        if (sharp) {
          sharp = false;
          measure();
        } else if (shown && real < 1 && !first) {
          took += real;
          frames++;
          late = real > 0.115 ? late + 1 : 0;
          if (late > 2 || frames === 12) pace(took / frames, late > 2);
          if (gone) return;
        }
      }
      gl.draw(s, moving && !calm ? (t % 1000) / 1000 : 0);
      if (!shown) {
        shown = true;
        since = t;
        setBy("gl");
      }
      // (whatever it comes to rest at is drawn twice: Safari's engine can show a canvas one drawing late, and with
      // less motion, where the first is the only one, the bottle and its table were not there at all)
      const goes = moving && !calm;
      if (goes || !twice) {
        twice = !goes;
        raf = requestAnimationFrame(frame);
      } else {
        twice = false;
        at = took = frames = late = 0;
        settled();
        if (fine > 0 && !sharp && !now.current.behind)
          still = window.setTimeout(() => {
            sharp = true;
            measure();
            wake();
          }, 400);
      }
    };
    const wake = () => {
      if (!raf && !gone) raf = requestAnimationFrame(frame);
    };
    const look = () => {
      const { heat: h, dry: d } = now.current;
      const room = GLASS_ROOMS[h];
      gl.room(token(room.gel), token(room.gel2), token(room.hot), feast);
      gl.paper(drawLabel({ heat: h, dry: d, color: token, feast }));
      wake();
    };
    glass.current = {
      look,
      pick: wake,
      pop: () => {
        if (reduced()) return wake();
        s.flash = 1;
        sloshV += 2.6;
        liftV -= 3;
        wake();
      },
    };
    measure();
    look();
    settled();
    // (the bottle doesn't wait for a slow line: it lies on plain lacquer until the table's pictures have come)
    const slow = window.setTimeout(() => {
      if (gone) return;
      gl.table(plainTop());
      wake();
    }, 1500);
    void tableTop().then((picture) => {
      window.clearTimeout(slow);
      if (gone) return;
      gl.table(picture);
      wake();
    });
    const sizes = new ResizeObserver(() => {
      measure();
      // (a new size empties it, and this runs just before the screen is painted)
      if (shown && !gone) gl.draw(s);
      wake();
    });
    sizes.observe(box);
    const turns = [rotation.on("change", wake), sway?.on("change", wake)];
    // the label is set in the site's own type, which may arrive after the first drawing
    void document.fonts?.ready.then(() => !gone && look());
    const lost = (e: Event) => {
      e.preventDefault();
      canvas.style.display = "none";
      setBy("svg");
    };
    canvas.addEventListener("webglcontextlost", lost);
    // given back: a fresh one takes over from the drawn bottle
    const given = () => !gone && setTries((n) => n + 1);
    canvas.addEventListener("webglcontextrestored", given);
    const back = () => {
      if (document.visibilityState === "visible" && gl.state() === "failed") setTries((n) => n + 1);
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      spare = null;
      cancelAnimationFrame(raf);
      window.clearTimeout(still);
      window.clearTimeout(slow);
      window.clearTimeout(again);
      sizes.disconnect();
      for (const off of turns) off?.();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", given);
      document.removeEventListener("visibilitychange", back);
      glass.current = null;
      gl.dispose();
      canvas.remove();
    };
  }, [rotation, sway, points, tries, feast]);

  // the picture of the table stays under the glass one until that has come up
  const [laid, setLaid] = useState(true);
  useEffect(() => {
    if (by !== "gl") return setLaid(true);
    const id = window.setTimeout(() => setLaid(false), 900);
    return () => window.clearTimeout(id);
  }, [by]);

  useEffect(() => glass.current?.look(), [heat, dry]);
  useEffect(() => glass.current?.pick(picked), [picked, turn]);
  const popped = useRef(pop);
  useEffect(() => {
    if (pop === popped.current) return;
    popped.current = pop;
    glass.current?.pop();
  }, [pop]);

  return (
    <div ref={host} className="td-glass" data-by={by} aria-hidden="true">
      {laid && <LaidTable feast={feast} />}
      {by === "svg" && <DrawnBottle rotation={rotation} sway={sway} points={points} turn={turn} host={host} heat={heat} dry={dry} feast={feast} />}
    </div>
  );
}

/** Where there's no WebGL: the bottle's picture on the same table, only turned. */
function DrawnBottle({ rotation, sway, points, turn, host, ...looks }: { rotation: MotionValue<number>; sway?: MotionValue<number>; points: () => number; turn: number; host: { current: HTMLDivElement | null }; heat: Look; dry: boolean; feast?: Season }) {
  const bottle = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let idle = 0;
    const show = () => {
      const a = points();
      if (bottle.current) bottle.current.style.transform = `rotate(${a.toFixed(2)}deg)`;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (host.current) host.current.dataset.angle = String(Math.round((((a % 360) + 360) % 360) * 10) / 10);
      }, 60);
    };
    show();
    const turns = [rotation.on("change", safely(show)), sway?.on("change", safely(show))];
    return () => {
      for (const off of turns) off?.();
      window.clearTimeout(idle);
    };
  }, [rotation, sway, points, turn, host]);
  return <LaidBottle ref={bottle} {...looks} />;
}

export type TableSeat = {
  id: string;
  name: string;
  /** this player's color (TruthDumpling's seatColor) */
  color: string;
  /** online: what they put on in the lobby, and the host's crown */
  wear?: Wear;
  /** online: their own face instead of a dumpling */
  avatar?: ReactNode;
  /** ...and how far that reaches over their seat, in its size: their name goes over it */
  rise?: number;
  /** penalties so far */
  dots?: number;
  /** how often the bottle has picked them this game (the one it is on its way to isn't counted before it's there) */
  times?: number;
  away?: boolean;
  /** this phone's own player */
  me?: boolean;
};

/**
 * One phone in the middle of a real table: everyone can be put where they really sit, and then the
 * bottle points at the person, not only at a name.
 */
export type SeatMoves = {
  /** arranging now: a finger moves people, and nothing else happens */
  on: boolean;
  /** online: whoever holds this phone stays where they are, at the bottom, and the others go round them */
  own?: number;
  /** online: people can be picked up now even if it is somebody else's turn to spin */
  ready?: boolean;
  /** someone was held for a moment: start arranging */
  onHold: () => void;
  /** these two change places */
  onSwap: (a: number, b: number) => void;
};
/** how long a finger rests on someone before they come off the table */
const HOLD_MS = 420;
/** where people sit, in radii of the plate (the styles' --out) */
const OUT = 1.05;
/** as far up as this, somebody's name is over their head */
const UP = -0.4;

/** Changing seats: how long it takes to walk round the table, and how (the bottle turns after them at the same pace: truthSeat.tsx). */
export const WALK = { ms: 520, ease: [0.45, 0, 0.15, 1] as const };
/** The way round the rim from one seat to another (degrees from the top), as steps from where it ends: going clockwise they keep inside of whoever comes the other way. */
function walk(from: number, by: number, reach: number): Keyframe[] {
  const at = (deg: number, r: number) => ({ x: Math.sin(deg * RAD) * r * reach, y: -Math.cos(deg * RAD) * r * reach });
  const end = at(from + by, 1);
  return Array.from({ length: 13 }, (_, k) => {
    const p = at(from + (by * k) / 12, 1 - (by > 0 ? 0.24 : 0) * Math.sin((Math.PI * k) / 12) * Math.min(1, by / 60));
    return { transform: `translate(${(p.x - end.x).toFixed(1)}px, ${(p.y - end.y).toFixed(1)}px)` };
  });
}

/** how far somebody reaches over their seat */
const riseOf = (p: TableSeat) => p.rise ?? capOf(p.wear);

/** The seats drawn in a table, in order. */
const seatsIn = (stage: HTMLElement | null) => [...(stage?.querySelectorAll<HTMLElement>(".td-seat") ?? [])];

/** Someone at the table jumps, with a face for it. */
export function hop(stage: HTMLElement | null, i: number, face: Face) {
  const el = seatsIn(stage)[i];
  // (someone who is away stays away)
  if (!el || el.dataset.face === "away") return;
  el.dataset.face = face;
  el.classList.remove("is-hop");
  void el.offsetWidth;
  el.classList.add("is-hop");
  window.setTimeout(() => {
    el.classList.remove("is-hop");
    if (el.dataset.face === face) el.dataset.face = "idle";
  }, 900);
}

/** Whose face a tap landed on (a little past its edge counts), or -1. */
export function seatUnder(stage: HTMLElement | null, x: number, y: number) {
  return seatsIn(stage).findIndex((el) => {
    const r = (el.querySelector(".td-seat-face") ?? el).getBoundingClientRect();
    return x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6;
  });
}

/** Below this (degrees a second) a face has time to change as the bottle goes by. */
const SEE = 760;
/** ...and their eyes can follow it. */
const WHIRL = 900;

/**
 * Everyone round the table with the bottle in the middle, filling whatever room it is given. As the
 * bottle turns, every pair of eyes follows it, whoever it points at jumps, and breathes out when it
 * has gone past. When it stops on someone (`picked`) the cork pops, goes up and lands on their head,
 * and the rest laugh.
 */
export function TruthTable({
  seats,
  slots,
  rotation,
  turn = 0,
  sway,
  heat,
  dry,
  lang,
  picked,
  pop,
  onBonk,
  behind,
  grab,
  handlers,
  finger = false,
  cheer,
  moves,
}: {
  seats: TableSeat[];
  /** places round the table (online: never fewer than 2) */
  slots: number;
  rotation: MotionValue<number>;
  /** where the first seat is, in degrees clockwise from the top (online: whatever puts this phone's own player at the bottom) */
  turn?: number;
  /** degrees the bottle still has to go to someone who has just changed seats */
  sway?: MotionValue<number>;
  heat: Look;
  dry: boolean;
  lang: Lang;
  /** whoever the bottle has landed on */
  picked: string | null;
  /** counts the landings: a new number pops the cork */
  pop: number;
  /** the cork lands on their head */
  onBonk?: () => void;
  /** the scene of whoever is up covers it */
  behind?: boolean;
  /** this phone may spin it now */
  grab: boolean;
  handlers: {
    onPointerDown: (e: ReactPointerEvent<Element>) => void;
    onPointerMove: (e: ReactPointerEvent<Element>) => void;
    onPointerUp: (e: ReactPointerEvent<Element>) => void;
    onPointerCancel: (e: ReactPointerEvent<Element>) => void;
  };
  /** a finger showing how to spin it (someone's first game) */
  finger?: boolean;
  /** whoever just did it: sparks round them, once for each `n` (`warm`: hearts, after a card of 走心) */
  cheer?: { id: string; n: number; warm?: boolean } | null;
  moves?: SeatMoves;
}) {
  const n = Math.max(1, slots);
  const box = useRef<HTMLDivElement>(null);
  // the dish that was tapped on the home page (or waited while this downloaded) grows into the table:
  // both in the same place for a moment, one going as the other comes
  useLayoutEffect(() => {
    const from = landing();
    const el = box.current;
    if (!from?.width || !el) return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    const start = `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`;
    if (!play(el, [{ transform: start }, { transform: "none" }], { duration: 620, easing: EASE.settle })) return;
    play(el.querySelector(".td-glass"), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    const dish = new Image();
    dish.src = art("dish", "truth");
    dish.alt = "";
    dish.className = "td-dish";
    el.append(dish);
    const gone = play(dish, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-in", fill: "forwards" });
    if (gone) gone.onfinish = () => dish.remove();
    else dish.remove();
  }, []);
  const els = useRef<(HTMLLIElement | null)[]>([]);
  const cork = useRef<HTMLElement>(null);
  const bonk = useRef(onBonk);
  bonk.current = onBonk;
  const spots = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * Math.PI + turn * RAD;
        return { x: Math.sin(a), y: -Math.cos(a) };
      }),
    [n, turn],
  );
  // (the furthest down and out anyone sits: the plate is as big as they leave room for)
  const low = Math.max(0.3, ...spots.map((p) => p.y));
  const wide = Math.max(0.86, ...spots.map((p) => p.x));
  /** how tall the tallest hat up there is, in seats: the names go over it */
  const cap = Math.max(0, ...seats.map((p, i) => ((spots[i]?.y ?? 0) < UP ? riseOf(p) : 0)));
  const pickedAt = picked ? seats.findIndex((p) => p.id === picked) : -1;

  // someone changes seats, or everyone makes room for someone new: they walk round to where they sit now
  const satAt = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const was = satAt.current;
    satAt.current = new Map(seats.map((p, i) => [p.id, turn + (i * 360) / n]));
    // (while they're being put in their places the finger moves one, and the styles whoever makes room)
    if (reduced() || moves?.on || !box.current) return;
    const reach = (box.current.clientWidth / 2) * OUT;
    seats.forEach((p, i) => {
      const from = was.get(p.id);
      if (from === undefined) return;
      const by = ((((turn + (i * 360) / n - from + 180) % 360) + 360) % 360) - 180;
      if (Math.abs(by) > 0.5) play(els.current[i], walk(from, by, reach), { duration: WALK.ms, easing: `cubic-bezier(${WALK.ease.join(", ")})` });
    });
  });

  // (and the white one on the two cards)
  useEffect(() => bringDumplings([...seats.filter((p) => !p.avatar), {}]), [seats]);

  // the faces: written straight onto the page, a spin changes them many times a second
  const live = useRef({ pickedAt, pop });
  live.current = { pickedAt, pop };
  useEffect(() => {
    const timers = new Map<number, number>();
    const face = (i: number, f: Face, then?: Face) => {
      const el = els.current[i];
      if (!el || el.dataset.face === "away") return;
      window.clearTimeout(timers.get(i));
      if (el.dataset.face !== f) el.dataset.face = f;
      if (then) timers.set(i, window.setTimeout(() => (el.dataset.face = then), 420));
    };
    let front = -1;
    let last = rotation.get();
    let lastT = performance.now();
    let looked = 0;
    let idle = 0;
    const mark = (i: number) => {
      els.current[front]?.classList.remove("is-front");
      front = i;
      els.current[i]?.classList.add("is-front");
    };
    const look = (r: number) => {
      const a = (turn - r) * RAD;
      const mx = Math.sin(a) * GLASS_MOUTH;
      const my = -Math.cos(a) * GLASS_MOUTH;
      spots.forEach(({ x, y }, i) => {
        const el = els.current[i];
        const dx = mx - x;
        const dy = my - y;
        const eyes = el?.querySelector<SVGGElement>(".dp-look");
        const mouth = el?.querySelector<SVGGElement>(".dp-mouth");
        if (!eyes || !mouth) {
          // (somebody's own 公仔 turns its head, one of four ways: online/games/TruthToy.tsx)
          const way = Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx < 0 ? "left" : "right") : dy > 0 ? "down" : "idle";
          if (el && el.dataset.look !== way) el.dataset.look = way;
          return;
        }
        const far = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, far / 0.5) * 2.6;
        // (the mouth goes along a little: the whole head turns)
        eyes.style.transform = `translate(${((dx / far) * reach).toFixed(1)}px, ${((dy / far) * reach).toFixed(1)}px)`;
        mouth.style.transform = `translate(${((dx / far) * reach * 0.4).toFixed(1)}px, ${((dy / far) * reach * 0.3).toFixed(1)}px)`;
      });
    };
    const calm = () => {
      if (live.current.pickedAt >= 0) return;
      els.current[front]?.classList.remove("is-front");
      front = -1;
      els.current.forEach((_, i) => face(i, "idle"));
      look(rotation.get());
    };
    // (someone came or left: whatever the last table was doing is over)
    calm();
    look(last);
    const follow = (r: number) => {
      const t = performance.now();
      const dt = Math.max(1, t - lastT);
      const speed = Math.abs(r - last) > 90 && dt < 40 ? 0 : (Math.abs(r - last) / dt) * 1000;
      last = r;
      lastT = t;
      // (too fast to follow while it whirls; then often enough to look smooth)
      if (speed < WHIRL && t - looked > 45) {
        looked = t;
        look(r);
      }
      if (speed) {
        const i = ((Math.round(-r / (360 / n)) % n) + n) % n;
        if (i !== front) {
          if (speed < SEE && front >= 0) face(front, "phew", "idle");
          mark(i);
          if (speed < SEE) face(i, "near");
        }
      }
      window.clearTimeout(idle);
      idle = window.setTimeout(calm, 170);
    };
    const off = rotation.on("change", safely(follow));
    return () => {
      off();
      window.clearTimeout(idle);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [rotation, n, turn, spots]);

  // who it landed on, and everyone else; a landing just now sends the cork at them first
  const flown = useRef(pop);
  useLayoutEffect(() => {
    const fresh = pop !== flown.current;
    flown.current = pop;
    const set = (i: number, f: Face) => {
      const el = els.current[i];
      if (el && el.dataset.face !== "away") el.dataset.face = f;
    };
    els.current.forEach((el, i) => {
      el?.classList.toggle("is-picked", i === pickedAt);
      if (pickedAt < 0) set(i, "idle");
    });
    if (pickedAt < 0) return;
    const others = () => els.current.forEach((_, i) => i !== pickedAt && set(i, "laugh"));
    const spot = spots[pickedAt];
    const c = cork.current;
    const el = els.current[pickedAt];
    const half = (box.current?.clientWidth ?? 0) / 2;
    if (!fresh || reduced() || !c || !el || !half || typeof c.animate !== "function") {
      set(pickedAt, "picked");
      others();
      return;
    }
    set(pickedAt, "near");
    // up out of the neck, high over the table, and down on their head
    const turn = Math.atan2(spot.x, -spot.y) / RAD;
    const spotAt = (r: number, lift: number) => `translate(${(spot.x * r * half).toFixed(1)}px, ${(spot.y * r * half - lift).toFixed(1)}px)`;
    const fly = c.animate(
      [
        { opacity: 1, transform: `${spotAt(0.83, 0)} rotate(${turn}deg) scale(1)`, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
        { opacity: 1, transform: `${spotAt(0.78, half * 0.34)} rotate(${turn + 300}deg) scale(2.5)`, offset: 0.52, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
        { opacity: 1, transform: `${spotAt(1, half * 0.1)} rotate(${turn + 560}deg) scale(1.25)` },
      ],
      { duration: 400 },
    );
    let off = false;
    let sober = 0;
    fly.onfinish = () => {
      if (off) return;
      bonk.current?.();
      set(pickedAt, "hit");
      sober = window.setTimeout(() => set(pickedAt, "picked"), 1100);
      others();
      el.classList.add("is-bonked");
      // and off it, over the edge
      c.animate(
        [
          { opacity: 1, transform: `${spotAt(1, half * 0.1)} rotate(${turn + 560}deg) scale(1.25)`, easing: "cubic-bezier(0.2, 0.6, 0.5, 1)" },
          { opacity: 1, transform: `${spotAt(1.2, half * 0.32)} rotate(${turn + 760}deg) scale(1.3)`, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
          { opacity: 0, transform: `${spotAt(1.4, half * -0.3)} rotate(${turn + 1000}deg) scale(1)` },
        ],
        { duration: 460 },
      );
    };
    return () => {
      off = true;
      window.clearTimeout(sober);
      fly.cancel();
      el.classList.remove("is-bonked");
    };
  }, [pickedAt, pop, spots]);

  /* ---------- putting people where they really sit ---------- */
  /** who is in the air, and whose place they are over: that one already sits where they came from */
  const [held, setHeld] = useState<{ i: number; to: number } | null>(null);
  const grip = useRef<{ i: number; to: number; pointer: number; dx: number; dy: number; x: number; y: number } | null>(null);
  const press = useRef({ timer: 0, x: 0, y: 0 });
  const dropped = useRef<{ id: string; x: number; y: number } | null>(null);
  const middle = () => {
    const r = box.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, reach: (r.width / 2) * OUT };
  };
  const letGoTimer = () => {
    window.clearTimeout(press.current.timer);
    press.current.timer = 0;
  };
  useEffect(() => letGoTimer, []);
  const carryTo = (x: number, y: number) => {
    const g = grip.current;
    const el = g && els.current[g.i];
    if (!g || !el || !box.current) return;
    const m = middle();
    g.x = x - g.dx - m.x;
    g.y = y - g.dy - m.y;
    el.style.transform = `translate(${(g.x - spots[g.i].x * m.reach).toFixed(1)}px, ${(g.y - spots[g.i].y * m.reach).toFixed(1)}px) scale(1.2)`;
    // whose place that is goes by direction, however far out; over the bottle it stays the last one
    if (Math.hypot(g.x, g.y) < m.reach * 0.4) return;
    const to = ((Math.round(((Math.atan2(g.x, -g.y) - turn * RAD) / (2 * Math.PI)) * n) % n) + n) % n;
    if (to === g.to || to >= seats.length || to === moves?.own) return;
    g.to = to;
    setHeld({ i: g.i, to });
    haptic(6);
  };
  const lift = (i: number, pointer: number, x: number, y: number) => {
    const el = els.current[i];
    if (!el || !box.current) return;
    const r = el.getBoundingClientRect();
    grip.current = { i, to: i, pointer, dx: x - (r.left + r.width / 2), dy: y - (r.top + r.height / 2), x: 0, y: 0 };
    try {
      box.current.setPointerCapture(pointer);
    } catch {
      /* the finger has already gone: the next one can try again */
    }
    el.style.transition = "none";
    el.dataset.face = "near";
    setHeld({ i, to: i });
    haptic(14);
    carryTo(x, y);
  };
  const drop = () => {
    const g = grip.current;
    grip.current = null;
    setHeld(null);
    if (!g || !seats[g.i]) return;
    dropped.current = { id: seats[g.i].id, x: g.x, y: g.y };
    if (g.to !== g.i) moves?.onSwap(g.i, g.to);
  };
  // let go: from under the finger into the seat they were over
  useLayoutEffect(() => {
    const d = dropped.current;
    if (!d || held) return;
    dropped.current = null;
    const i = seats.findIndex((p) => p.id === d.id);
    const el = els.current[i];
    if (!el) return;
    el.style.transform = "";
    el.dataset.face = "phew";
    // (not undone by the next drawing of the table: it is only this seat's own afterwards)
    window.setTimeout(() => {
      if (grip.current?.i === els.current.indexOf(el)) return;
      el.style.transition = "";
      if (el.dataset.face === "phew") el.dataset.face = "idle";
    }, 420);
    if (!reduced()) {
      const m = middle();
      el.animate([{ transform: `translate(${d.x - spots[i].x * m.reach}px, ${d.y - spots[i].y * m.reach}px) scale(1.2)` }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(0.2, 1.3, 0.4, 1)" });
    }
  });
  // stopped arranging with someone in the air
  useEffect(() => {
    if (!moves?.on && grip.current) drop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves?.on]);

  const hands = !moves
    ? handlers
    : {
        onPointerDown: (e: ReactPointerEvent<Element>) => {
          if (moves.on) {
            const i = e.isPrimary && !grip.current ? seatUnder(box.current, e.clientX, e.clientY) : -1;
            if (i >= 0 && i !== moves.own) lift(i, e.pointerId, e.clientX, e.clientY);
            return;
          }
          handlers.onPointerDown(e);
          const i = (grab || moves.ready) && e.isPrimary ? seatUnder(box.current, e.clientX, e.clientY) : -1;
          if (i < 0 || i === moves.own) return;
          letGoTimer();
          press.current = {
            x: e.clientX,
            y: e.clientY,
            timer: window.setTimeout(() => {
              press.current.timer = 0;
              // (the bottle lets go of the finger, and they take hold of it)
              handlers.onPointerCancel(e);
              moves.onHold();
              lift(i, e.pointerId, press.current.x, press.current.y);
            }, HOLD_MS),
          };
        },
        onPointerMove: (e: ReactPointerEvent<Element>) => {
          if (grip.current) {
            if (e.pointerId === grip.current.pointer) carryTo(e.clientX, e.clientY);
            return;
          }
          if (press.current.timer && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 7) letGoTimer();
          if (!moves.on) handlers.onPointerMove(e);
        },
        onPointerUp: (e: ReactPointerEvent<Element>) => {
          letGoTimer();
          if (grip.current) {
            if (e.pointerId === grip.current.pointer) drop();
          } else if (!moves.on) handlers.onPointerUp(e);
        },
        onPointerCancel: (e: ReactPointerEvent<Element>) => {
          letGoTimer();
          if (grip.current) {
            if (e.pointerId === grip.current.pointer) drop();
          } else if (!moves.on) handlers.onPointerCancel(e);
        },
      };

  return (
    <div ref={box} className="td-table" data-seating={moves?.on || undefined} data-heat={heat} data-picked={pickedAt >= 0 || undefined} data-grab={grab || undefined} data-many={n > 8 || undefined} style={{ "--n": n, "--low": low.toFixed(3), "--wide": wide.toFixed(3), "--cap": cap } as CSSProperties} {...hands} onContextMenu={(e) => e.preventDefault()}>
      <GlassTable rotation={rotation} turn={turn} sway={sway} heat={heat} dry={dry} picked={pickedAt >= 0} pop={pop} behind={behind} />
      <ul className="td-seats">
        {seats.map((p, i) => {
          // (whoever's place someone is held over moves to the empty one)
          const spot = spots[held && held.to !== held.i && i === held.to ? held.i : i];
          return (
            <li
              key={p.id}
              ref={(el) => {
                els.current[i] = el;
                // (the face belongs to the table from here on; React never writes it again)
                if (el && !el.dataset.face) el.dataset.face = p.away ? "away" : "idle";
                else if (el && p.away) el.dataset.face = "away";
                else if (el?.dataset.face === "away") el.dataset.face = "idle";
              }}
              className="td-seat"
              onAnimationEnd={(e) => e.animationName === "td-sit" && e.currentTarget.classList.add("is-sat")}
              data-held={held?.i === i ? "" : undefined}
              data-up={spot && spot.y < UP ? "" : undefined}
              data-side={spot && spot.x > 0.01 ? "right" : undefined}
              data-me={p.me ? "" : undefined}
              data-own={moves?.on && moves.own === i ? "" : undefined}
              style={{ "--x": spot?.x ?? 0, "--y": spot?.y ?? 0, "--i": i, "--dp": p.color, "--hat": riseOf(p) || undefined } as CSSProperties}
            >
              <span
                className="td-seat-face"
                {...(moves?.on && moves.own !== i
                  ? {
                      // (without a finger: the arrow keys)
                      role: "button",
                      tabIndex: 0,
                      "aria-label": lang === "zh" ? `${p.name} 第 ${i + 1} 个座位，用左右方向键换座位` : `${p.name}, seat ${i + 1}. Left and right arrows change seats`,
                      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                        if (!step) return;
                        e.preventDefault();
                        const next = (from: number) => (from + step + seats.length) % seats.length;
                        moves.onSwap(i, next(i) === moves.own ? next(next(i)) : next(i));
                      },
                    }
                  : {})}
              >
                {p.avatar ?? <Dumpling color={p.color} wear={p.wear} />}
                {!!p.dots && !moves?.on && (
                  <span className="td-seat-dots tabular" role="img" aria-label={lang === "zh" ? `受罚 ${p.dots} 次` : `${p.dots} ${p.dots === 1 ? "penalty" : "penalties"}`}>
                    {p.dots}
                  </span>
                )}
                {!!p.times && !moves?.on && (
                  // (a new number is a new badge: it lands with a bump)
                  <span key={`x${p.times}`} className="td-seat-times tabular" role="img" aria-label={lang === "zh" ? `被抽中 ${p.times} 次` : `picked ${p.times} ${p.times === 1 ? "time" : "times"}`}>
                    <BottleWine aria-hidden="true" />
                    {p.times}
                  </span>
                )}
                {cheer?.id === p.id && <Sparks key={cheer.n} warm={cheer.warm} />}
              </span>
              <span className="td-seat-name">{p.name}</span>
            </li>
          );
        })}
      </ul>
      <i ref={cork} className="td-cork" aria-hidden="true" />
      {finger && (
        <svg className="td-finger" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="17" cy="11" r="8.5" />
          <path d="M13 27V11a4 4 0 0 1 8 0v11l10.5 2.2A6 6 0 0 1 36 30l-1.2 7.5A8 8 0 0 1 27 44h-4.500a9 9 0 0 1-7.400-3.900L8.300 30.200a3.300 3.300 0 0 1 4.700-4.500Z" />
        </svg>
      )}
    </div>
  );
}
