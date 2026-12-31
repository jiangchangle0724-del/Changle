import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { landing } from "../../lib/flight";
import { wants3d } from "../../party/limbo/scene3d/gl";
import { OUTER, Wheel, type Mood, type Painter, type Show } from "./engine";
import { paintFace, type Face } from "./face";
import { createFlat } from "./flat";
import { here, hostPic, picture, toyPic, type StageSlice } from "./pictures";
import { near, ringOf } from "../../shared/wheelSpin";
import type { World } from "./world";
import "./stage.css";

/**
 * 命运转盘 · where the wheel stands. A box in the page says where and how big it is; the picture itself
 * fills the whole screen behind everything else, so the eye can move in close without a frame round
 * it. The flat drawing is there at once; the 3D one takes its place when three.js has arrived and has
 * drawn its first frame, and hands back if the phone can't keep up. The hand drags and flings the
 * disc anywhere on it, and a tap on the hub pokes 骰子团子.
 */

const FONT = `"Unbounded Variable", "Unbounded", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;
let fonts: Promise<unknown> | null = null;
/** The display font, before the first words go onto the disc: a canvas can't change its font later by itself. */
export const fontReady = () => (fonts ??= document.fonts?.load(`800 40px "Unbounded Variable"`, "Aa口").catch(() => null) ?? Promise.resolve(null));

/** The disc's face with these slices, as good as it can be right now (a toy still on its way is left out). */
export function faceOf(slices: readonly StageSlice[], sizes: readonly number[] | undefined, size: number): Face {
  const ring = ringOf(sizes ?? slices.map(() => 1));
  const canvas = document.createElement("canvas");
  const spots = paintFace(
    canvas,
    ring,
    slices.map((s) => ({ label: s.label, color: s.color, toy: (s.pic && here.get(s.pic)) || null, plate: s.plate })),
    FONT,
    size,
  );
  return { canvas, ring, colors: slices.map((s) => s.color), spots };
}

/** 2048 across is sharp up close on any phone; one with little memory gets half. */
const faceSize = () => (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2 ? 1024 : 2048);

/* ---------- whether to draw it in 3D ---------- */

/** (the checks' browsers draw in software: they ask for the 3D, for the 3D with its frames timed, or for none) */
const asked = () => (import.meta.env.DEV ? (window as unknown as { __wheelGl?: boolean | "timed" }).__wheelGl : undefined);
/** once it failed on this phone it isn't tried again until the page is opened anew */
let failed = false;
/** Whether the wheel is drawn in 3D on this phone (a picture of it is too: poster.ts). */
export const inDepth = () => !failed && !!(asked() ?? wants3d());

const sharp = () => Math.max(1, Math.min(2, window.devicePixelRatio || 1));

/* ---------- how it arrives ---------- */

/** Where the wheel is in the picture of its toy on a plate (public/art/v2/dish/wheel.webp): its hub down the picture, its size across it. */
const TOY = { y: 0.375, r: 0.3 };
/** A spring that has all but arrived after half a second and goes 2% too far on the way. */
const arrived = (s: number) => 1 - Math.exp(-8.2 * s) * (Math.cos(6.6 * s) + 1.24 * Math.sin(6.6 * s));

/* ---------- the stage ---------- */

export type StageProps = {
  wheel: Wheel;
  slices: StageSlice[];
  /** how wide each slice is, next to the others; all the same when left out */
  sizes?: number[];
  /** which of the disc's two sides is up; another value turns it over */
  side?: string;
  /** the slice at the flapper when a new set goes on */
  front?: number;
  /** the hand may turn it now */
  hand: boolean;
  /** nobody can see it (a stamp covers the screen): stop drawing */
  covered?: boolean;
  /** the end of the night has the wheel (finale/) */
  show?: Show | null;
  /** what a screen reader says it is */
  label: string;
  /** how far in the eye goes for a spin: 0 to 1 */
  zoom?: number;
  onPoke?: () => void;
  className?: string;
  children?: ReactNode;
};

const SIDEWAYS = "(orientation: landscape) and (max-height: 520px) and (pointer: coarse)";
/** The phone is held sideways: what comes up over the wheel comes up beside it instead (styles/landscape.css). */
export function useSideways() {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(SIDEWAYS).matches);
  useEffect(() => {
    const m = window.matchMedia(SIDEWAYS);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return on;
}

export function WheelStage({ wheel, slices, sizes, side = "", front, hand, covered = false, show = null, label, zoom = 1, onPoke, className = "", children }: StageProps) {
  const box = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion() ?? false;
  const painters = useRef<Painter[]>([]);
  const face = useRef<Face | null>(null);
  /** the wheel's own, while the end of the night has another one on it */
  const own = useRef<Face | null>(null);
  const live = useRef({ covered, show });
  live.current = { covered, show };
  const dirty = useRef(true);

  wheel.still = still;
  wheel.zoom = still ? 0 : zoom;

  // the toy from the home page's table grows into the wheel itself (lib/flight.ts); with none to come from it grows where it stands
  // (`s`: seconds on the way, counted by frames, so that a slow phone's first moments don't skip it)
  const coming = useRef<{ from: DOMRect | null; s: number } | null>(still ? null : { from: null, s: 0 });
  useLayoutEffect(() => {
    const from = landing();
    if (from && coming.current) coming.current.from = from;
  }, []);

  /* ---------- the disc's face ---------- */
  const put = (f: Face) => {
    face.current = f;
    for (const p of painters.current) p.setFace(f.canvas, f.ring, f.colors, f.spots);
    dirty.current = true;
  };
  const wear = (f: Face) => {
    own.current = f;
    if (!live.current.show?.face) put(f);
  };
  const key = JSON.stringify([slices, sizes]);
  const shown = useRef<{ key: string; side: string } | null>(null);
  useLayoutEffect(() => {
    let gone = false;
    const was = shown.current;
    shown.current = { key, side };
    const size = faceSize();
    const pics = slices.map((s) => s.pic).filter((x): x is string => !!x);
    const ready = () => document.fonts?.check(`800 40px "Unbounded Variable"`) !== false && pics.every((p) => here.has(p));
    const turnOver = !!was && was.side !== side;
    const putOn = () => {
      const f = faceOf(slices, sizes, size);
      if (!turnOver) {
        // the same slices in other words (another language, the table's own penalty): the disc is the
        // same disc, and a spin on its way goes on
        const same = was && was.side === side && face.current?.ring.wide.join() === f.ring.wide.join();
        if (!same) wheel.setRing(f.ring, front);
        wear(f);
      } else
        wheel.flip(() => {
          wheel.unlight();
          wheel.setRing(f.ring, front);
          wear(f);
        }, performance.now());
    };
    if (ready() || !was) putOn();
    if (!ready())
      void Promise.all([fontReady(), ...pics.map(picture)]).then(() => {
        if (gone) return;
        if (!was) {
          // the first face went on without its toys: the same wheel again, dressed
          const f = faceOf(slices, sizes, size);
          wear(f);
        } else putOn();
      });
    return () => {
      gone = true;
    };
    // the slices are compared by what they say
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, side, wheel]);

  /* ---------- drawing ---------- */
  // (before the page is shown: the wheel is there in the same moment the loading screen's toy goes)
  useLayoutEffect(() => {
    const el = box.current;
    const flatCv = flatRef.current;
    const glCv = glRef.current;
    if (!el || !flatCv || !glCv) return;
    // (the checks look at the wheel itself: where it is, how fast it goes)
    if (import.meta.env.DEV) (window as unknown as { __wheel?: Wheel }).__wheel = wheel;
    let gone = false;
    let raf = 0;
    let gl: World | null = null;
    /** the 3D is up: the flat one rests */
    let deep = false;
    const flat = createFlat(flatCv);
    let dpr = sharp();
    const gel = () => getComputedStyle(el).getPropertyValue("--gel").trim() || "#5b9bff";
    painters.current = [flat];

    const dress = (p: Painter) => {
      const f = face.current;
      p.setGel(/^#[0-9a-f]{6}$/i.test(gel()) ? gel() : "#5b9bff");
      if (f) p.setFace(f.canvas, f.ring, f.colors, f.spots);
    };
    dress(flat);

    /* where it stands: measured from the page, so whatever the layout does the picture follows */
    const sized = new WeakMap<Painter, string>();
    type Place = { x: number; y: number; r: number };
    /** where the page has it, where it is drawn, and (the end of the night moves it about) where it is coming from */
    let want: Place | null = null;
    let seen: Place | null = null;
    let glide: (Place & { t0: number }) | null = null;
    const place = (scrolled = false) => {
      const c = flatCv.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      if (!c.width || !b.width) return;
      let r = (Math.min(b.width, b.height) / 2) * 0.985;
      // the flapper stands a little proud of the frame: the wheel sits as much lower
      let x = b.left + b.width / 2 - c.left;
      let y = b.top + b.height / 2 - c.top + r * 0.012;
      el.style.setProperty("--wheel-r", `${r}px`);
      if (live.current.show && want && seen && !scrolled && !still && Math.hypot(x - want.x, y - want.y) + Math.abs(r - want.r) > 4) glide = { ...seen, t0: performance.now() };
      want = { x, y, r };
      live.current.show?.place(b.height / 2, r, b.width / 2);
      if (glide) {
        const k = arrived((performance.now() - glide.t0) / 1000);
        x = glide.x + (x - glide.x) * k;
        y = glide.y + (y - glide.y) * k;
        r = glide.r + (r - glide.r) * k;
        if (performance.now() - glide.t0 > 950) glide = null;
      }
      seen = { x, y, r };
      const way = coming.current;
      if (way) {
        const k = arrived(way.s);
        const toy = way.from;
        const from = toy ? { x: toy.left + toy.width / 2 - c.left, y: toy.top + toy.height * TOY.y - c.top, r: toy.width * TOY.r } : { x, y, r: r * 0.8 };
        x = from.x + (x - from.x) * k;
        y = from.y + (y - from.y) * k;
        r = from.r + (r - from.r) * k;
      }
      for (const p of painters.current) {
        const d = p === flat ? sharp() : dpr;
        const k = `${c.width}x${c.height}@${d}`;
        if (sized.get(p) !== k) {
          sized.set(p, k);
          p.resize(c.width, c.height, d);
        }
        p.place(x, y, r);
      }
      dirty.current = true;
    };
    place();
    const ro = new ResizeObserver(() => place());
    ro.observe(el);
    ro.observe(flatCv);
    // (a page longer than the screen: the wheel goes with it)
    const scrolled = () => place(true);
    window.addEventListener("scroll", scrolled, { capture: true, passive: true });

    /* 骰子团子's faces */
    let host = "";
    const wearHost = (mood: Mood = wheel.mood) => {
      const src = here.get(hostPic(mood)) ?? here.get(hostPic("idle"));
      const up = (wheel.hiding && here.get(toyPic("upshut"))) || here.get(toyPic("up")) || null;
      const k = `${src?.src}|${up?.src}`;
      if (!src || k === host) return;
      host = k;
      for (const p of painters.current) p.setHost(src, up);
      dirty.current = true;
    };
    void picture(hostPic("idle"))
      .then(() => picture(toyPic("up")))
      .then(() => {
        if (gone) return;
        dirty.current = true;
        void picture(toyPic("upshut"));
        for (const m of ["blink", "left", "right", "cheer", "wow", "dizzy", "wave"]) void picture(hostPic(m));
      });

    /* the toy that jumps off the slice that landed */
    let popped: string | null = null;
    const wearPop = () => {
      const lit = live.current.show ? null : wheel.landed;
      const src = lit === null ? null : (picks.current[lit] ?? null);
      if (src === popped || (src === null && wheel.busy(performance.now()))) return;
      popped = src;
      for (const p of painters.current) p.setPop(src ? (here.get(src) ?? null) : null);
    };

    const fail = () => {
      failed = true;
      deep = false;
      el.removeAttribute("data-deep");
      gl?.dispose();
      gl = null;
      painters.current = [flat];
      host = "";
      popped = null;
      dress(flat);
      place();
    };

    let last = 0;
    let beat = 0;
    let quietFrom = performance.now();
    /* its first seconds are timed: a chip that can't keep up draws a little less sharply, or not in 3D at all */
    let watchFrom = 0;
    const gaps: number[] = [];
    const watch = (now: number, gap: number) => {
      if (!watchFrom) watchFrom = now;
      else if (gap < 1000) gaps.push(gap);
      if (now - watchFrom < 2200 || gaps.length < 12) return;
      const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      watchFrom = 0;
      gaps.length = 0;
      if (mid > 60) return fail();
      if (mid > 24 && dpr > 1.25) {
        dpr = Math.max(1.25, dpr * 0.75);
        place();
      } else watched = true;
    };
    let watched = asked() === true;

    /** which painters the end of the night has taken over */
    const lent = new WeakMap<Painter, Show | null>();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      const show = live.current.show;
      for (const p of painters.current) {
        if ((lent.get(p) ?? null) === show) continue;
        lent.set(p, show);
        p.open(show);
        place();
      }
      if (glide) place();
      const way = coming.current;
      if (way) {
        if (last) way.s += Math.min(0.034, (now - last) / 1000);
        if (way.s > 0.9) coming.current = null;
        place();
      }
      const busy = show ? !show.calm : wheel.busy(now) || painters.current.some((p) => p.busy());
      if (live.current.covered && !busy) return;
      // at rest only the lights drift: every other frame is plenty, and one in six once nobody has touched
      // it for a while (a phone left on the table keeps its battery); with reduced motion none, but for the end
      // of the night, whose people are still putting themselves on
      if (busy || dirty.current) quietFrom = now;
      beat++;
      if (!busy && !dirty.current && (still ? !show || beat % 6 : beat % (now - quietFrom > 20_000 && (!show || show.resting) ? 6 : 2))) return;
      const gap = now - last;
      const dt = Math.min(0.05, gap / 1000);
      last = now;
      dirty.current = false;
      const look = show ? show.frame(now) : wheel.frame(now);
      const on = show?.face ?? own.current;
      if (on && on !== face.current) put(on);
      wearHost(show ? look.mood : undefined);
      wearPop();
      for (const b of wheel.bursts.splice(0)) (deep && gl ? gl : flat).sparks(b.color, b.n, b.power);
      if (deep && gl) {
        gl.render(look, dt);
        if (!watched && busy) watch(now, gap);
        else if (!busy) watchFrom = 0;
      } else flat.render(look, dt);
    };
    frame();

    const lost = (e: Event) => {
      e.preventDefault();
      if (!gone) fail();
    };
    glCv.addEventListener("webglcontextlost", lost);
    if (inDepth())
      void (async () => {
        try {
          const { createWorld } = await import("./world");
          if (gone) return;
          const w = createWorld(glCv);
          gl = w;
          painters.current = [flat, w];
          dress(w);
          host = "";
          popped = null;
          wearHost();
          place();
          await w.warm();
          // take over between two turns, never in the middle of one
          const swap = () => {
            if (gone || gl !== w) return;
            if (wheel.busy(performance.now()) && asked() !== true) {
              window.setTimeout(swap, 200);
              return;
            }
            w.render(wheel.frame(performance.now()), 5);
            deep = true;
            el.dataset.deep = "";
            dirty.current = true;
          };
          swap();
        } catch {
          if (!gone) fail();
        }
      })();

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", scrolled, { capture: true });
      glCv.removeEventListener("webglcontextlost", lost);
      gl?.dispose();
      flat.dispose();
      painters.current = [];
    };
    // (`still` changes what is drawn when: start again)
  }, [wheel, still]);

  const picks = useRef<(string | null)[]>([]);
  picks.current = slices.map((s) => s.pic);

  /* ---------- the hand ---------- */
  const hold = useRef<{ id: number; x: number; y: number; r: number; a: number | null; hub: boolean; moved: number } | null>(null);
  const read = (e: ReactPointerEvent) => {
    const h = hold.current!;
    const dx = e.clientX - h.x;
    const dy = e.clientY - h.y;
    // too near the middle to say which way it points
    return Math.hypot(dx, dy) < h.r * 0.16 ? null : (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (hold.current || (e.pointerType === "mouse" && e.button)) return;
    const b = e.currentTarget.getBoundingClientRect();
    const h = { id: e.pointerId, x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2, a: null as number | null, hub: false, moved: 0 };
    hold.current = h;
    h.a = read(e);
    h.hub = Math.hypot(e.clientX - h.x, e.clientY - h.y) < h.r * 0.24;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (hand && !h.hub && !wheel.grab(performance.now())) hold.current = null;
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    const a = read(e);
    if (a !== null && h.a !== null) {
      const by = near(a - h.a);
      h.moved += Math.abs(by);
      if (hand && h.hub && h.moved > 4 && Math.hypot(e.clientX - h.x, e.clientY - h.y) > h.r * 0.24) {
        // a drag that started on 骰子团子 and went out over the disc
        h.hub = false;
        if (!wheel.grab(performance.now())) hold.current = null;
      } else if (hand && !h.hub) wheel.drag(by, performance.now());
    }
    if (a !== null) h.a = a;
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    const now = performance.now();
    if (h.hub) {
      if (e.type === "pointerup") onPoke?.();
      return;
    }
    if (hand) wheel.release(now, e.type === "pointerup" ? 0 : 999);
  };

  return (
    <div ref={box} className={`wheel-svg wheel-stage ${className}`} role="img" aria-label={label}>
      <div className="wheel-sky" aria-hidden="true">
        <canvas ref={flatRef} className="wheel-flat" />
        <canvas ref={glRef} className="wheel-deep" />
      </div>
      {show ? <Carousel show={show} /> : <div className={`wheel-grip ${hand ? "is-ready" : ""}`} style={{ aspectRatio: 1, width: `calc(var(--wheel-r, 180px) * ${(2 * 1.03) / OUTER})` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
      {children}
    </div>
  );
}

/** The end of the night: a finger across the stage turns it. */
function Carousel({ show }: { show: Show }) {
  const at = useRef<{ x: number; t: number; v: number } | null>(null);
  const end = () => {
    if (at.current) show.drop(performance.now() - at.current.t > 90 ? 0 : at.current.v);
    at.current = null;
  };
  return (
    <div
      className="wheel-turn"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        at.current = { x: e.clientX, t: performance.now(), v: 0 };
      }}
      onPointerMove={(e) => {
        const was = at.current;
        if (!was) return;
        const now = performance.now();
        // (whoever stands in front goes with the finger)
        const by = (was.x - e.clientX) * 0.46;
        if (!by) return;
        show.drag(by);
        at.current = { x: e.clientX, t: now, v: 0.6 * was.v + (0.4 * by * 1000) / Math.max(8, now - was.t) };
      }}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
}
