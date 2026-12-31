import { useEffect, useRef } from "react";
import { DANCE_BEATS, type Look } from "./dancer/dances";
import { gels, HIGH_M, makeScreen } from "./film/draw";
import { fetchFilm, Reel } from "./film/reel";
import { FILMS, filmAt, filmFile, filmRate, idleFilm, type FilmId } from "./film/films";
import { anyGl, glOf, ratioFor, SLOW_MS, watchFrames } from "./robot3d";

type Clock = { beat: () => number; energy: () => number; bpm: () => number };
type Is = "trying" | "on" | "none" | "slow" | "failed";
const tell = (is: Is, more = {}) => {
  if (import.meta.env.DEV) (window as unknown as { __film?: unknown }).__film = { is, ...more };
};

/** The flash of light one dance goes over to the next in, and the longer one she changes outfits in: seconds, and how bright. (Faded into each other, there were two of her for half a second.) */
const NEXT = { s: 0.36, k: 0.8 };
const CHANGE = { s: 0.5, k: 0.95 };
/** With no song, how much slower than danced she goes. */
const EASY = 0.62;
/** How often it's looked at whether the TV keeps up, and what's too slow: this share of frames shown late. */
const LOOK_MS = 5000;
const LATE = 0.3;
/** Her first seconds aren't judged: a page that has just opened has everything else to start too. */
const SETTLE_MS = 10_000;
/** Too slow twice running, she's shown every second frame, then every third, every fourth at the most (what's between is drawn all the same); still too slow, the drawn figure. */
const EVERY = 4;
/** The follow spot goes this much of the way with her (its pool wider than she goes): she moves in the light, not the floor under her. */
const SPOT = 0.45;
/** How many films are kept (each four or five megabytes). */
const KEEP = 4;

/**
 * The dancer on the big screen as a film (film/reel.ts says why): her films fetched as the music wants them, their frames
 * picked by the speaker's beat, drawn in the room's light (film/draw.ts). `onFail`, before she's shown or after: no WebGL,
 * a file that can't be had, no film for this music, or a TV that can't read her frames fast enough. The figure drawn on the
 * page (Dancer3D) goes on from there.
 */
export function DancerFilm({ clock, look, outfit, light = false, onReady, onFail }: { clock: Clock; look: () => Look; outfit: () => string; light?: boolean; onReady: () => void; onFail: (why: "slow" | "none" | "failed") => void }) {
  const box = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  const fail = useRef(onFail);
  const lookNow = useRef(look);
  const outfitNow = useRef(outfit);
  ready.current = onReady;
  fail.current = onFail;
  lookNow.current = look;
  outfitNow.current = outfit;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const gl = glOf();
    if (!FILMS.length || gl === "none" || (gl === "software" && !anyGl())) {
      tell("none");
      fail.current("none");
      return;
    }
    tell("trying");
    let raf = 0;
    let over = false;
    /** every how many of her frames are read (every film's) */
    let every = 1;
    const canvas = document.createElement("canvas");
    const stop = (why?: Is) => {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      for (const r of reels.values()) r.dispose();
      screen?.dispose();
      canvas.remove();
      if (why) {
        tell(why);
        fail.current(why === "slow" || why === "none" ? why : "failed");
      }
    };
    const reels = new Map<string, Reel>();
    const loading = new Map<string, Promise<void>>();
    let screen: ReturnType<typeof makeScreen> | null = null;
    const load = (f: FilmId) => {
      let p = loading.get(f.id);
      if (!p) {
        p = fetchFilm(filmFile(f.id)).then((file) => {
          if (over) return;
          const r = new Reel(file);
          r.step = every;
          reels.set(f.id, r);
        });
        loading.set(f.id, p);
        // (one that didn't come is asked for again in a while)
        p.catch(() => setTimeout(() => loading.delete(f.id), 20_000));
      }
      return p;
    };
    try {
      screen = makeScreen(canvas);
    } catch {
      stop("none");
      return;
    }
    el.appendChild(canvas);
    canvas.addEventListener("webglcontextlost", () => stop("failed"));
    const coach = el.closest(".dj-coach") as HTMLElement | null;
    const stage = el.closest(".dj-stage") ?? document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const kOf = (name: string, or: number) => {
      const v = parseFloat(getComputedStyle(stage).getPropertyValue(name));
      return Number.isFinite(v) ? v : or;
    };
    let tall = 1;
    /** the stage's pixels to a metre of hers */
    let perM = 310;
    let slid = "";
    let gel = "";
    let lamps = gels("#b072ff");
    let beamK = 0.9;
    let flashK = 0.7;
    const start = performance.now();
    let prev = start;
    let readAt = -1e9;
    let shown = 0;
    let cur: { film: FilmId; reel: Reel; /** the frames on the screen: where she is, and the one after */ frame: number; then: number } | null = null;
    let next: { film: FilmId; reel: Reel; at: number; flash: typeof NEXT; swapped: boolean } | null = null;
    // whether the TV keeps up
    let lookAt = start;
    let seen = 0;
    let late = 0;
    let slow = 0;
    let bad = 0;
    const frame = () => {
      const t = performance.now();
      raf = requestAnimationFrame(frame);
      const gap = t - prev;
      prev = t;
      if (t - readAt > 1000) {
        readAt = t;
        const g = getComputedStyle(stage).getPropertyValue("--gel").trim() || "#b072ff";
        if (g !== gel) lamps = gels((gel = g));
        beamK = kOf("--beam-k", beamK);
        flashK = kOf("--flash-k", flashK);
        // (her canvas as sharp as it's shown, and no sharper than her frames)
        const k = Math.min(1.25, ratioFor(el));
        const w = Math.round(el.clientWidth * k);
        const h = Math.round(el.clientHeight * k);
        if (w && h && (canvas.width !== w || canvas.height !== h)) Object.assign(canvas, { width: w, height: h });
        // (her frame as high as her place on the stage; the canvas goes on below it, for the floor. Measured once a second: every frame it made the page lay itself out)
        tall = (coach?.clientHeight || el.clientHeight) / (el.clientHeight || 1);
        perM = (coach?.clientHeight || el.clientHeight) / HIGH_M;
      }
      const b = clock.beat();
      const on = Number.isFinite(b) && b >= 0;
      const bpm = clock.bpm() || 120;
      const only = import.meta.env.DEV ? (window as unknown as { __djFilm?: string }).__djFilm : undefined;
      const want = (only && FILMS.find((f) => f.id === only)) || (on ? filmAt(Math.floor(b), lookNow.current(), bpm, outfitNow.current()) : idleFilm());
      if (!want && !cur) return stop("failed");
      if (want) {
        if (!reels.has(want.id))
          void load(want).catch(() => {
            if (!cur) stop("failed");
          });
        const then = on ? filmAt(Math.floor(b) + DANCE_BEATS, lookNow.current(), bpm, outfitNow.current()) : null;
        if (then && cur && !reels.has(then.id)) void load(then).catch(() => {});
      }
      /** where a film is now: on the song's beat (half-time to one too fast for it), or slowly at its own tempo */
      const beatOf = (f: FilmId, r: Reel) => (on ? b * filmRate(f, bpm).rate : (((t - start) / 60_000) * r.film.head.bpm) * EASY);
      if (want && (!cur || (!next && cur.film.id !== want.id))) {
        const r = reels.get(want.id);
        if (r?.has(r.frameAt(beatOf(want, r)))) {
          if (!cur) {
            cur = { film: want, reel: r, frame: -1, then: -1 };
            shown = t;
            tell("on");
            ready.current();
          } else next = { film: want, reel: r, at: t, flash: want.wears === cur.film.wears ? NEXT : CHANGE, swapped: false };
        }
      }
      if (!cur) return;
      let flash = 0;
      if (next) {
        const k = (t - next.at) / 1000 / next.flash.s;
        flash = Math.sin(Math.min(1, k) * Math.PI) * next.flash.k * (still.matches ? 0.4 : 1);
        // (its frames kept coming till it's on)
        if (!next.swapped) next.reel.at(next.reel.frameAt(beatOf(next.film, next.reel)));
        if (k >= 0.5 && !next.swapped) {
          next.swapped = true;
          cur.reel.rest();
          cur = { film: next.film, reel: next.reel, frame: -1, then: -1 };
        }
        if (k >= 1) {
          next = null;
          // (the ones longest not worn let go)
          for (const id of [...reels.keys()].slice(0, Math.max(0, reels.size - (light ? 2 : KEEP))))
            if (id !== cur.film.id) {
              reels.get(id)!.dispose();
              reels.delete(id);
              loading.delete(id);
            }
        }
      }
      const now = beatOf(cur.film, cur.reel);
      const place = cur.reel.place(now);
      const p = cur.reel.at(place.frame);
      if (p && p.frame !== cur.frame) {
        // (the one after is the one she's at now: it's on the screen already)
        if (p.frame === cur.then) {
          screen!.swap();
          cur.then = -1;
        } else screen!.put(0, p.picture);
        cur.frame = p.frame;
      }
      // between two frames she's drawn between them
      let tween = 0;
      if (p && !p.late) {
        const then = cur.then === place.then ? null : cur.reel.get(place.then);
        if (then) {
          screen!.put(1, then);
          cur.then = place.then;
        }
        if (cur.then === place.then) tween = place.on;
      }
      // (a TV that can't read them all in time, or draws too few, reads fewer of them: what's between is drawn from them)
      if (gap < 1000) {
        seen++;
        if (!p || p.late > 1 + cur.reel.step) late++;
        if (gap > SLOW_MS) slow++;
      }
      if (t - lookAt > LOOK_MS) {
        if (watchFrames() && seen > 20 && document.visibilityState === "visible" && t - shown > SETTLE_MS) {
          bad = late > seen * LATE || slow > seen * 0.6 ? bad + 1 : 0;
          if (bad > 1) {
            bad = 0;
            if (every >= EVERY) return stop("slow");
            every++;
            for (const r of reels.values()) r.step = every;
          }
        }
        lookAt = t;
        seen = late = slow = 0;
      }
      const lift = on && !still.matches ? Math.exp(-(b - Math.floor(b)) * 6) * Math.min(1, flashK) : 0;
      const { width: w } = canvas;
      const high = canvas.height * tall;
      const wide = (high * cur.reel.film.head.w) / cur.reel.film.head.h;
      // where the dance takes her: her canvas goes with her (it's only as wide as her arms), her feet stay on the floor
      const aside = cur.reel.aside(now);
      const slide = aside ? `translate3d(${(aside * perM).toFixed(2)}px, 0, 0)` : "";
      if (slide !== slid) el.style.transform = slid = slide;
      screen!.draw({ frame: [(w - wide) / 2, 0, wide, high], foot: cur.reel.film.head.foot, tween, apart: cur.reel.step, far: cur.reel.film.head.far, spotAt: ((SPOT - 1) * aside * high) / HIGH_M, lift, beam: beamK, flash, shows: Math.min(1, (t - shown) / 600), ...lamps, seconds: still.matches ? 0 : (t - start) / 1000 });
      if (import.meta.env.DEV) tell("on", { film: cur.film.id, frame: cur.frame, late: p?.late ?? -1, step: cur.reel.step, films: [...reels.keys()], next: next?.film.id ?? null });
    };
    raf = requestAnimationFrame(frame);
    return () => stop();
  }, [clock, light]);
  return <div className="dj-coach-3d is-film" ref={box} aria-hidden="true" />;
}
