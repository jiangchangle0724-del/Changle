import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { Die } from "../../components/Dice";
import { Glass } from "../../components/Glass";
import { wants3d } from "../../party/limbo/scene3d/gl";
import { screenTurn } from "../../party/sensors";
import type { DiceFling } from "../../shared/protocol";
import { useStore } from "../../store";
import { prop } from "../../ui/props";
import { HAND, type Happening, type Shot, type Table } from "./table";
import { leftOf } from "./words";
import type { World } from "./world";
import "./stage.css";

/**
 * 七八九 · where the table stands. A box in the page says where and how big the picture is; the picture
 * itself fills the whole screen behind everything else, so the eye can go right into the glass without
 * a frame round it. A still one (a photograph of the same table, with the two dice and the glass laid on
 * it) is there at once; the live one takes its place when three.js has arrived and has drawn its first
 * frame, and hands back if the phone can't keep up. The finger picks the dice up out of the bowl.
 */

/** (the checks' browsers draw in software: they ask for the 3D, for the 3D with its frames timed, or for none) */
const asked = () => (import.meta.env.DEV ? (window as unknown as { __diceGl?: boolean | "timed" }).__diceGl : undefined);
/*
 * A browser that gives a page up while it is drawing it live (a phone short of memory opens it again by
 * itself) would do so again and again. So a note says while the picture is being drawn in front of somebody:
 * a page that finds it still there stays with the photograph, for as long as this tab is open. Leaving,
 * opening it again, or a tab that was put aside and thrown away take the note off, and don't count.
 */
const NOTE = "changle:dice-3d";
const note = (what: "drawing" | "never" | null) => {
  try {
    if (what) sessionStorage.setItem(NOTE, what);
    else sessionStorage.removeItem(NOTE);
  } catch {
    /* a private window */
  }
};
const wentDown = () => {
  try {
    return sessionStorage.getItem(NOTE) !== null;
  } catch {
    return false;
  }
};
/** once it failed on this phone it isn't tried again until the page is opened anew */
let failed = wentDown();
if (failed) note("never");
/** the screen's own pixels, two to a dot at most; and a big screen never more of them than a chip can paint sixty times a second */
const MOST = 2_600_000;
const sharp = (w: number, h: number) => Math.min(Math.max(1, Math.min(2, window.devicePixelRatio || 1)), Math.max(0.5, Math.sqrt(MOST / Math.max(1, w * h))));

/** Nothing has happened for this long: the picture rests, in ms. */
const DOZE = 20_000;

/** The still picture: this many sides of a die across, and where the eye's middle is in it (scripts/dice_still.py makes it). */
const STILL = { wide: 28, tall: 24 };
/** the eye's own framing of the whole table (table.ts) */
const FIT = { wide: 6.75, tall: 7.7 };

export type StageProps = {
  table: Table;
  /** what the finger does here: takes the dice, holds the bottle, or only taps */
  hand: "dice" | "press" | "tap" | null;
  /** thrown out of the hand, this way */
  onThrow: (f: DiceFling) => void;
  onPress?: (on: boolean) => void;
  onTap?: () => void;
  onNews: (h: Happening) => void;
  /** what a screen reader says it is */
  label: string;
  /** for the still picture: what the dice show, and the sweets in the glass (null: beer) */
  dice: readonly [number, number];
  sweets: number | null;
  /** the tag that goes with the glass */
  tag?: RefObject<HTMLElement | null>;
  /** whoever drinks, when it isn't the one who holds this phone: their name stands by what is left */
  drinker?: string;
  /** on the big screen, which is a 1600 × 900 page shown larger or smaller (and on its side on an upright phone) */
  tv?: boolean;
  className?: string;
  children?: ReactNode;
};

/** The finger stays this one's own wherever it goes. (A browser that has lost sight of it already says so with an error: nothing hangs on it.) */
export const follow = (e: ReactPointerEvent) => {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    /* it is followed as far as the element goes */
  }
};
/** how fast a hard flick is, in sides of a die a second */
const HARD = 27;
const part = (v: number) => Math.round(Math.max(-1, Math.min(1, v / HARD)) * 100);
const newSeed = () => Math.floor(Math.random() * 0xffffff);
/** Thrown without a hand on it (the button, a shake): up the screen, a little to one side. */
export const tossed = (): DiceFling => ({ x: Math.round(Math.random() * 90 - 45), z: -55 - Math.round(Math.random() * 40), seed: newSeed() });

/** Where the still picture stands: in the middle of the box, as large as fits there. `u`: one of its units, in the page's own pixels. */
function stillIn(el: HTMLElement, canvas: HTMLElement, tv: boolean): { u: number; x: number; y: number } | null {
  const c = canvas.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  if (!c.width || !b.width) return null;
  const at = tv ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : { x: b.left - c.left, y: b.top - c.top, w: b.width, h: b.height };
  return { u: Math.min(at.w / FIT.wide, at.h / FIT.tall), x: at.x + at.w / 2, y: at.y + at.h / 2 };
}

export function DiceStage({ table, hand, onThrow, onPress, onTap, onNews, label, dice, sweets, tag, drinker, tv = false, className = "", children }: StageProps) {
  const { tr } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  /** the flat beer (a phone that shows the photograph), and what is written in the glass while somebody drinks */
  const beer = useRef<HTMLElement>(null);
  const count = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState<number | null>(null);
  const still = useReducedMotion() ?? false;
  const live = useRef({ onNews, tag, hand });
  live.current = { onNews, tag, hand };
  const world = useRef<World | null>(null);
  table.still = still;

  /* the still picture follows the table loosely: where the eye is, whether they roll, how full it is */
  const [deep, setDeep] = useState(false);
  /** this phone will draw it live (until it turns out that it can't): the still picture is only up for a moment */
  const [live3d, setLive3d] = useState(() => !failed && (asked() ? true : asked() === undefined && wants3d()));
  /** a phone that took the picture's memory back while it was away: a fresh canvas, a few times at most */
  const [canvasNo, setCanvasNo] = useState(0);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!deep) return setSettled(false);
    const id = window.setTimeout(() => setSettled(true), 700);
    return () => window.clearTimeout(id);
  }, [deep]);
  const [flat, setFlat] = useState<{ shot: Shot; rolling: boolean; held: boolean; level: number; u: number; x: number; y: number }>({ shot: "table", rolling: false, held: false, level: 0.3, u: 40, x: 0, y: 0 });
  // (before the first of it is painted: for a moment the table stood small in the corner of the screen, then jumped)
  useLayoutEffect(() => {
    const at = box.current && cv.current && stillIn(box.current, cv.current, tv);
    if (at) setFlat((f) => ({ ...f, ...at }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = box.current;
    const canvas = cv.current;
    if (!el || !canvas) return;
    if (import.meta.env.DEV) (window as unknown as { __dice?: Table }).__dice = table;
    let gone = false;
    let raf = 0;
    let gl: World | null = null;
    let up = false;
    /** (a chip that can't keep up draws fewer of them) */
    let less = 1;
    let dirty = true;

    /* where it stands: measured from the page, so whatever the layout does the picture follows */
    let sized = "";
    type Frame = { x: number; y: number; w: number; h: number; foot: number };
    let want: Frame = { x: 0, y: 0, w: 1, h: 1, foot: 0 };
    let have: Frame | null = null;
    /** how much larger the page is shown than it is laid out (the big screen) */
    let shown = 1;
    const place = () => {
      const c = canvas.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      if (!c.width || !b.width) return;
      // (held sideways, what the dice say stands beside the picture, not over its foot)
      const say = el.querySelector<HTMLElement>(".dc-say");
      const foot = say && say.offsetLeft < el.offsetWidth ? say.offsetHeight : 0;
      shown = tv ? Math.sqrt((c.width * c.height) / (canvas.offsetWidth * canvas.offsetHeight)) : 1;
      table.screen.wide = canvas.offsetWidth / Math.max(1, canvas.offsetHeight);
      table.screen.turn = tv ? 0 : screenTurn();
      want = tv ? { x: el.offsetLeft * shown, y: el.offsetTop * shown, w: el.offsetWidth * shown, h: el.offsetHeight * shown, foot: foot * shown } : { x: b.left - c.left, y: b.top - c.top, w: b.width, h: b.height, foot };
      if (gl) {
        const [w, h] = tv ? [canvas.offsetWidth * shown, canvas.offsetHeight * shown] : [c.width, c.height];
        const dpr = Math.max(0.5, sharp(w, h) * less);
        const k = `${w}x${h}@${dpr}`;
        if (k !== sized) {
          // (another screen altogether: there at once. Something came or went on the page: the picture moves over)
          gl.resize(w, h, dpr);
          have = null;
        }
        sized = k;
      }
      const at = stillIn(el, canvas, tv);
      if (at) setFlat((f) => (Math.abs(f.u - at.u) < 0.05 && Math.abs(f.x - at.x) < 0.5 && Math.abs(f.y - at.y) < 0.5 ? f : { ...f, ...at }));
      dirty = true;
    };
    const settle = (dt: number) => {
      if (!have || still) have = { ...want };
      const k = 1 - Math.exp(-dt * 11);
      let far = 0;
      for (const n of ["x", "y", "w", "h", "foot"] as const) {
        const d = want[n] - have[n];
        far = Math.max(far, Math.abs(d));
        have[n] = Math.abs(d) < 0.4 ? want[n] : have[n] + d * k;
      }
      gl!.place(have, have.foot);
      return far > 0.4;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    ro.observe(canvas);
    // (turned from one side straight to the other, nothing changes its size)
    window.addEventListener("orientationchange", place);
    window.addEventListener("scroll", place, { capture: true, passive: true });

    /* (see NOTE) */
    const noting = () => note(gl && document.visibilityState === "visible" ? "drawing" : null);
    const away = () => note(null);
    if (live3d) {
      document.addEventListener("visibilitychange", noting);
      window.addEventListener("pagehide", away);
    }

    /** (the tag went with the glass; in the still the glass is where the tag's own styles have it: it stayed behind, half a table off) */
    const flatten = () => {
      up = table.whole = false;
      setDeep(false);
      live.current.tag?.current?.style.removeProperty("transform");
    };
    const fail = () => {
      failed = true;
      note(null);
      flatten();
      setLive3d(false);
      gl?.dispose();
      gl = world.current = null;
      dirty = true;
    };

    /* its first seconds are timed: a chip that can't keep up draws a little less sharply, or not in 3D at all */
    let last = 0;
    let quietFrom = performance.now();
    let watchFrom = 0;
    let watched = asked() === true;
    const gaps: number[] = [];
    const watch = (now: number, gap: number) => {
      if (!watchFrom) watchFrom = now;
      else if (gap < 1000) gaps.push(gap);
      if (now - watchFrom < 2200 || gaps.length < 12) return;
      const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      watchFrom = 0;
      gaps.length = 0;
      if (mid > 60) return fail();
      if (mid > 24 && less > 0.5) {
        less *= 0.75;
        place();
      } else watched = true;
    };

    let flatAt = 0;
    let shot = "";
    let seen = -1;
    let drinking: string | null = null;
    let goneAt = 0;
    let aside = false;
    let going: number | null = null;
    /** while somebody drinks: the words make way for the beer (table.css), and how much is left stands in it, level */
    const drinks = (L: ReturnType<Table["frame"]>) => {
      const root = document.documentElement;
      if (L.drinking !== drinking) {
        // (it is over: the words that made way for it don't come back for the moment their stamp takes to leave)
        const over = !L.drinking && drinking && drinking !== "wait";
        drinking = L.drinking;
        goneAt = over ? performance.now() : 0;
        if (over) root.dataset.sipping = "gone";
        else if (drinking && drinking !== "wait") root.dataset.sipping = drinking;
        else delete root.dataset.sipping;
      } else if (goneAt && performance.now() - goneAt > 700) {
        goneAt = 0;
        delete root.dataset.sipping;
      }
      const n = drinking && drinking !== "wait" ? L.left : null;
      if (n !== going) setLeft((going = n));
      if (count.current) count.current.style.rotate = `${L.face.toFixed(1)}deg`;
      if (L.seen > 0 !== aside) count.current?.toggleAttribute("data-aside", (aside = !aside));
      const flat = beer.current;
      if (flat && !up) {
        flat.style.setProperty("--roll", `${((Math.atan2(L.up.x, L.up.y) * 180) / Math.PI).toFixed(1)}deg`);
        flat.style.setProperty("--line", `${((-L.line * canvas.offsetHeight) / 2).toFixed(1)}px`);
      }
    };
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      table.dozes = now - quietFrom > DOZE;
      const L = table.frame(now);
      for (const h of table.happenings()) live.current.onNews(h);
      if (seen !== table.done) {
        seen = table.done;
        dirty = true;
      }
      if (L.busy || dirty) quietFrom = now;
      // (what is dimmed for the words depends on where the eye is: stage.css)
      if (shot !== table.at) el.dataset.shot = shot = table.at;
      drinks(L);
      if (!up) {
        dirty = false;
        if (now - flatAt < 50) return;
        flatAt = now;
        const next = { shot: table.at, rolling: table.flying, held: table.held, level: Math.round(L.level * 50) / 50 };
        setFlat((f) => (f.shot === next.shot && f.rolling === next.rolling && f.held === next.held && f.level === next.level ? f : { ...f, ...next }));
        return;
      }
      // at rest only the lights run, and the eye goes round a little with the hand: thirty pictures a second
      // are plenty (all of them only for whoever's turn it is), and ten once nothing has happened for a while
      // (a phone left on the table keeps its battery), however fast the screen is; with reduced motion none
      // (the checks let time pass without drawing every frame of it)
      if (import.meta.env.DEV && (window as unknown as { __diceSkip?: boolean }).__diceSkip) return;
      const quick = L.busy || (L.sways && live.current.hand);
      if (!quick && !dirty && (still || now - last < (table.dozes ? 95 : 30))) return;
      const gap = now - last;
      last = now;
      dirty = settle(Math.min(0.05, gap / 1000));
      gl!.render(L, now);
      if (gl!.broken()) return fail();
      const t = live.current.tag?.current;
      if (t) {
        const at = gl!.lip();
        t.style.transform = `translate(${((at.x - want.x) / shown).toFixed(1)}px, ${((at.y - want.y) / shown).toFixed(1)}px)`;
      }
      if (!watched && L.busy) watch(now, gap);
      else if (!L.busy) watchFrom = 0;
    };
    frame();

    const lost = (e: Event) => {
      e.preventDefault();
      if (gone) return;
      if (canvasNo >= 3) return fail();
      flatten();
      setCanvasNo(canvasNo + 1);
    };
    canvas.addEventListener("webglcontextlost", lost);
    if (live3d)
      void (async () => {
        try {
          const [{ createWorld }] = await Promise.all([import("./world"), document.fonts?.load(`800 40px "Unbounded Variable"`, "789").catch(() => null)]);
          if (gone) return;
          note("drawing");
          const w = createWorld(canvas);
          gl = world.current = w;
          noting();
          const gel = getComputedStyle(el).getPropertyValue("--gel").trim();
          if (/^#[0-9a-f]{6}$/i.test(gel)) w.gel(gel);
          place();
          await w.warm();
          if (gone || gl !== w) return;
          settle(1);
          w.render(table.frame(performance.now()), performance.now());
          up = table.whole = true;
          dirty = true;
          setDeep(true);
        } catch {
          if (!gone) fail();
        }
      })();

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      delete document.documentElement.dataset.sipping;
      ro.disconnect();
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("orientationchange", place);
      canvas.removeEventListener("webglcontextlost", lost);
      if (live3d) {
        document.removeEventListener("visibilitychange", noting);
        window.removeEventListener("pagehide", away);
        note(null);
      }
      gl?.dispose();
      world.current = null;
    };
    // (`live3d` only ever goes from yes to no, and then this has cleaned up after itself)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, still, tv, canvasNo]);

  /* ---------------- the finger ---------------- */

  const held = useRef<{ id: number; from: number; far: number; x0: number; y0: number; trail: { t: number; x: number; z: number }[] } | null>(null);
  /** the spot over the bowl under the finger (a little above it, so the dice show over the fingertip) */
  const spot = (e: ReactPointerEvent) => {
    const w = world.current;
    const c = cv.current!.getBoundingClientRect();
    const lift = e.pointerType === "mouse" ? 12 : 44;
    if (w && deep) return w.over(e.clientX - c.left, e.clientY - c.top - lift, HAND);
    return { x: (e.clientX - c.left - flat.x) / flat.u, z: (e.clientY - c.top - lift - flat.y) / flat.u / 0.7 };
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (held.current || !hand || (e.pointerType === "mouse" && e.button)) return;
    const now = performance.now();
    if (hand === "press") {
      held.current = { id: e.pointerId, from: now, far: 0, x0: e.clientX, y0: e.clientY, trail: [] };
      follow(e);
      onPress?.(true);
      return;
    }
    if (hand !== "dice") return;
    const s = spot(e);
    if (!table.grab(s.x, s.z, now) && !still) return;
    follow(e);
    held.current = { id: e.pointerId, from: now, far: 0, x0: e.clientX, y0: e.clientY, trail: [{ t: now, ...s }] };
    onNews({ kind: "rattle", hard: 0.2 });
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId || hand !== "dice") return;
    const now = performance.now();
    h.far = Math.max(h.far, Math.hypot(e.clientX - h.x0, e.clientY - h.y0));
    const s = spot(e);
    h.trail.push({ t: now, ...s });
    while (h.trail.length > 2 && now - h.trail[0].t > 90) h.trail.shift();
    const a = h.trail[0];
    const dt = Math.max(0.008, (now - a.t) / 1000);
    table.carry(s.x, s.z, (s.x - a.x) / dt, (s.z - a.z) / dt, now);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    const now = performance.now();
    if (!h.trail.length) {
      onPress?.(false);
      return;
    }
    // (a call came in, the browser took the gesture: they go back where they lay)
    if (e.type !== "pointerup") return table.putBack(now);
    const from = table.release(now);
    const a = h.trail[0];
    const b = h.trail[h.trail.length - 1];
    const fresh = now - b.t < 70 && h.trail.length > 1;
    const dt = Math.max(0.012, (b.t - a.t) / 1000);
    const x = fresh ? part((b.x - a.x) / dt) : 0;
    const z = fresh ? part((b.z - a.z) / dt) : 0;
    // put down softly, or only tapped: a throw all the same, up the screen
    onThrow(Math.hypot(x, z) < 12 ? { ...tossed(), from } : { x, z, seed: newSeed(), from });
  };

  const u = flat.u;
  const to = left === null ? null : leftOf(left);
  return (
    <div ref={box} className={`dc-box ${tv ? "" : "side-picture"} ${className}`} data-deep={deep || undefined}>
      <div className="dc-sky" aria-hidden="true">
        {/* (it stays under the live one while that fades in) */}
        {!settled && (
          <div className="dc-still" style={{ left: flat.x, top: flat.y, ["--u" as string]: `${u}px` }}>
            <i className="dc-still-table" style={{ width: STILL.wide * u, height: STILL.tall * u }} />
            {/* (the bowl stands in front of the glass: stage.css cuts its rim out of this) */}
            <div className="dc-still-behind">
              <div className="dc-still-glass">
                <Glass level={sweets === null ? flat.level : 0} size={2.5 * u} />
                {sweets !== null && (
                  <span className="dc-still-sweets">
                    {Array.from({ length: Math.min(6, sweets) }, (_, i) => (
                      <i key={i} data-n={i} />
                    ))}
                  </span>
                )}
              </div>
            </div>
            <div className={`dc-still-dice ${flat.held ? "is-held" : flat.rolling ? "is-rolling" : ""}`}>
              {live3d ? (
                // (the pictures of all six sides, and of a die in the air, are for a phone that stays with this)
                dice.map((n, i) => <img key={i} className="dc-still-die" src={prop(`die-${n}`)} alt="" draggable={false} />)
              ) : (
                <>
                  <Die value={dice[0]} rolling={flat.rolling} size={1.35 * u} />
                  <Die value={dice[1]} rolling={flat.rolling} size={1.35 * u} delay={0.08} />
                </>
              )}
            </div>
          </div>
        )}
        {!settled && <i ref={beer} className="dc-still-beer" />}
        <canvas key={canvasNo} ref={cv} />
        <div ref={count} className="dc-left" data-on={to ? "" : undefined} aria-hidden="true">
          {to && drinker && <em>{drinker}</em>}
          {to?.done ? (
            <strong>{tr(to.done)}</strong>
          ) : (
            to && (
              <span>
                <small>{tr(to.lead!)}</small>
                <b className="tabular" key={to.n}>
                  {to.n}
                </b>
                <small>{tr(to.unit!)}</small>
              </span>
            )
          )}
        </div>
      </div>
      <div
        className={`dc-grip ${hand ? `is-${hand}` : ""}`}
        role="img"
        aria-label={label}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={hand === "tap" ? onTap : undefined}
        onContextMenu={(e) => e.preventDefault()}
      />
      {/* (measured by its own size: on the box itself that would shut the picture in, on phones before 2025) */}
      <div className="dc-front">{children}</div>
    </div>
  );
}
