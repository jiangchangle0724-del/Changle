import { useEffect, useRef } from "react";
import { DANCE_BEATS, type Look } from "./dancer/dances";
import { gels, HIGH_M, makeScreen } from "./film/draw";
import { fetchFilm, Reel } from "./film/reel";
import { Tape, tapes } from "./film/tape";
import { ACT_BPM, actIn, actRate, FILMS, filmFile, filmOn, filmRate, goesOn, idleFilm, KISS, standOf, tapeFile, type FilmId } from "./film/films";
import { oops } from "../../lib/oops";
import { anyGl, glOf, ratioFor, SLOW_MS, watchFrames } from "./robot3d";

type Clock = { beat: () => number; energy: () => number; bpm: () => number };
type Is = "trying" | "on" | "none" | "slow" | "failed";
const tell = (is: Is, more = {}) => {
  if (import.meta.env.DEV) (window as unknown as { __film?: unknown }).__film = { is, ...more };
};

/** The flash of light one dance goes over to the next in, and the longer one she changes outfits in: seconds, and how bright. (Faded into each other, there were two of her for half a second.) */
const NEXT = { s: 0.36, k: 0.8 };
const CHANGE = { s: 0.5, k: 0.95 };
/** How many beats before the next film comes on its first frames are read. */
const SOON = 4;
/** A film that comes late comes in with a picture up to this many frames old: a slow TV's are never quite this moment's. */
const OLD = 8;
/** With no song, how much slower than danced she goes. */
const EASY = 0.62;
/** How often it's looked at whether the TV keeps up, and what's too slow: this share of frames shown late. */
const LOOK_MS = 5000;
const LATE = 0.3;
/** Her first seconds aren't judged: a page that has just opened has everything else to start too. */
const SETTLE_MS = 10_000;
/**
 * Too slow twice running, she's drawn a little coarser and, a film of WebP pictures, read every second frame only (what's between is drawn all the same); then
 * coarser still and every third, every fourth at the most; still too slow, the drawn figure.
 */
const COARSER = [1, 0.85, 0.7, 0.6];
/**
 * Her films as video gone wrong here: till when they aren't tried (performance.now()), how many times it has been, in which song. By another song later on they
 * are: an iPad's decoder breaks while another app is in front, and her newest clothes and her walk are only on video. One that can't isn't asked for ever more.
 */
const wrong: { till: number; times: number; song: string | null } = { till: 0, times: 0, song: null };
const AGAIN_MS = [3, 10, 30].map((min) => min * 60_000);
/**
 * And back again, one step at a time, after this many good looks in a row (twice as many after each time it didn't last): a busy half minute, a slow line
 * or a song starting, had her on every fourth picture for the rest of the night (Jan 1, Steve: "模特有时候会很卡，进入slow mode").
 */
const WELL = 4;
const WELL_MOST = 48;
/** The follow spot goes this much of the way with her (its pool wider than she goes): she moves in the light, not the floor under her. */
const SPOT = 0.45;
/** How long her light takes to go over to where she stands for the next dance (she's there in the flash): ms. */
const SPOT_MS = 250;
/** How many films are kept (each four or five megabytes). */
const KEEP = 4;
/**
 * She comes up to the glass (films.ts ACTS): by herself once a song, between two of her dances, from this far into it (s); called from a phone, on the next
 * bar, and a call waits this long for her film to come (ms).
 */
const BY_HERSELF_S = 42;
const CALL_MS = 20_000;
/** her light stays where she dances: gone by when she's this much nearer (m) */
const LEAVES_M = 1.1;
/** The floor she stands on at her place, from the top of her corner of the stage (.dj-coach, dj.css), in its heights. */
const FLOOR = 707 / 760;
/** What the TV page says of her walk up to the glass: whether she may now, how many times a phone has called her, which song this is, and how long it still goes (s; null: nobody knows). */
export type Act = { may: boolean; calls: number; song: string | null; left: number | null };

/**
 * The dancer on the big screen as a film (film/reel.ts says why): her films fetched as the music wants them, their frames
 * picked by the speaker's beat, drawn in the room's light (film/draw.ts). `onFail`, before she's shown or after: no WebGL,
 * a file that can't be had, no film for this music, or a TV that can't read her frames fast enough. The figure drawn on the
 * page (Dancer3D) goes on from there. `first`: which of her dances this song starts with (any number, the song's own).
 */
export function DancerFilm({ clock, look, outfit, first, light = false, act, onNear, onKiss, onWalks, onReady, onFail }: { clock: Clock; look: () => Look; outfit: () => string; first?: () => number; light?: boolean; act?: () => Act; /** she's on her way up to the glass, or back in her place */ onNear?: (on: boolean) => void; /** her kiss has left her hand */ onKiss?: () => void; /** whether she can come up to the glass here at all: as video only */ onWalks?: (can: boolean) => void; onReady: () => void; onFail: (why: "slow" | "none" | "failed") => void }) {
  const box = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  const fail = useRef(onFail);
  const lookNow = useRef(look);
  const outfitNow = useRef(outfit);
  const firstNow = useRef(first);
  firstNow.current = first;
  const actNow = useRef(act);
  actNow.current = act;
  const nearNow = useRef(onNear);
  nearNow.current = onNear;
  const kissNow = useRef(onKiss);
  kissNow.current = onKiss;
  const walksNow = useRef(onWalks);
  walksNow.current = onWalks;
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
    /** how much easier it's made for the TV: 0 not at all (COARSER) */
    let ease = 0;
    const stepFor = (r: Reel) => (r instanceof Tape ? 1 : 1 + ease);
    /** her films as video, where the browser can read one picture at a time; not, once that's gone wrong here */
    let video = performance.now() >= wrong.till;
    /** whether it can (null: not known for a moment yet) */
    let reads: boolean | null = null;
    void tapes().then((can) => {
      reads = can;
      if (!over) walksNow.current?.(can && video);
    });
    const canvas = document.createElement("canvas");
    const stop = (why?: Is) => {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      if (near) nearNow.current?.(false);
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
        const pictures = () => (f.video ? Promise.reject(new Error(`${f.id}: only a video`)) : fetchFilm(filmFile(f.id)));
        p = tapes()
          .then((can) => (can && video ? fetchFilm(tapeFile(f.id)).catch(pictures) : pictures()))
          .then((file) => {
            if (over) return;
            // (given up on as video while this one was on its way)
            if (file.head.video && !video) return void loading.delete(f.id);
            const r = file.head.video ? new Tape(file) : new Reel(file);
            r.step = stepFor(r);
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
    /** her canvas's place in her corner of the stage, its own pixels to one of the stage's, and where she stands at home in it */
    let home = { x: 293, floor: 707, scale: 1 };
    const measure = () => {
      // (her canvas as sharp as it's shown, and no sharper than her frames)
      const k = Math.min(1.25, ratioFor(el)) * COARSER[ease];
      const w = Math.round(el.clientWidth * k);
      const h = Math.round(el.clientHeight * k);
      if (w && h && (canvas.width !== w || canvas.height !== h)) Object.assign(canvas, { width: w, height: h });
      // (her frame as high as her place on the stage; the canvas goes on below it, for the floor. Measured once a second: every frame it made the page lay itself out)
      const high = coach?.clientHeight || el.clientHeight;
      tall = high / (el.clientHeight || 1);
      perM = high / HIGH_M;
      home = { x: (coach?.clientWidth || el.clientWidth) / 2 - el.offsetLeft, floor: high * FLOOR - el.offsetTop, scale: w / (el.clientWidth || 1) };
    };
    /** she's out of her corner, on her way to the glass: her canvas is half the stage then */
    let near = false;
    const come = (on: boolean) => {
      if (on === near) return;
      near = on;
      el.classList.toggle("is-near", on);
      measure();
      nearNow.current?.(on);
    };
    /** her walk up to the glass: its film, the beats of the song it's on from and till (ahead of it too: she's asked for from the next bar on) */
    let walk: { film: FilmId; from: number; till: number } | null = null;
    let calls = actNow.current?.().calls ?? 0;
    let calledAt = -1e9;
    /** the song she came up in by herself last, and the film of it kept here for the next time */
    let cameIn: string | null = null;
    let kept = "";
    let kissed = false;
    let slid = "";
    /** where her light stands, metres to the right of her place */
    let lit = Number.NaN;
    let gel = "";
    let lamps = gels("#b072ff");
    let beamK = 0.9;
    let flashK = 0.7;
    const start = performance.now();
    let prev = start;
    let readAt = -1e9;
    /** when she first was there (0: not yet) */
    let shown = 0;
    // (`from`: the beat of the song she began this film on)
    let cur: { film: FilmId; reel: Reel; from: number; /** how far into her dance she is, in its beats */ at: number; /** the frames on the screen: where she is, and the one after */ frame: number; then: number } | null = null;
    /** whether there was a beat to go by a picture ago; and where she was in her dance when there stopped being one, since when */
    let was = false;
    let lastB = 0;
    let easy = { at: 0, t: start };
    let next: { film: FilmId; reel: Reel; from: number; at: number; flash: typeof NEXT; swapped: boolean } | null = null;
    /** The two after the one that's on: fetched ahead (on an iPhone or iPad only the first). */
    let coming: string[] = [];
    /** The films longest here let go, but for the one that's on and those after it. */
    const tidy = () => {
      const old = [...reels.keys()].filter((id) => id !== cur?.film.id && id !== kept && !coming.includes(id));
      for (const id of old.slice(0, Math.max(0, reels.size - (light ? 2 : KEEP)))) {
        reels.get(id)!.dispose();
        reels.delete(id);
        loading.delete(id);
      }
    };
    // whether the TV keeps up
    let lookAt = start;
    let seen = 0;
    let late = 0;
    let slow = 0;
    let bad = 0;
    let well = 0;
    let enough = WELL / 2;
    /** made easier, or less so again */
    const easier = (n: number) => {
      ease = n;
      well = 0;
      readAt = -1e9;
      for (const r of reels.values()) r.step = stepFor(r);
    };
    /** no more video here (its decoder keeps breaking, or can't keep up): her films as WebP pictures for a good while. She stands in the picture she's in till the first is there. */
    const noVideo = () => {
      video = false;
      wrong.till = performance.now() + ((import.meta.env.DEV && (window as unknown as { __djAgain?: number }).__djAgain) || AGAIN_MS[Math.min(wrong.times++, AGAIN_MS.length - 1)]);
      wrong.song = actNow.current?.().song ?? null;
      walksNow.current?.(false);
      for (const [id, r] of reels)
        if (r instanceof Tape) {
          r.dispose();
          reels.delete(id);
          loading.delete(id);
        }
      if (cur?.reel instanceof Tape) cur = null;
      if (next?.reel instanceof Tape) next = null;
      // (in the middle of her walk: back in her corner, and the song's video where it was)
      walk = null;
      come(false);
      bad = well = seen = late = slow = 0;
      lookAt = performance.now();
      oops("error", "dj tv: her films as video don't go here");
    };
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
        measure();
      }
      if (reads === null) return;
      // (before it's settled which film is wanted: one that's only a video can't be had without. And any of them: the first may break before it's ever on)
      if ([...reels.values()].some((r) => r.broken)) noVideo();
      else if (!video && reads && t >= wrong.till && (actNow.current?.().song ?? null) !== wrong.song) {
        video = true;
        walksNow.current?.(true);
      }
      const b = clock.beat();
      const on = Number.isFinite(b) && b >= 0;
      const bpm = clock.bpm() || 120;
      const only = import.meta.env.DEV ? (window as unknown as { __djFilm?: string }).__djFilm : undefined;
      const pick = only ? FILMS.find((f) => f.id === only) : undefined;
      const see = (beat: number) => filmOn(beat, lookNow.current(), bpm, outfitNow.current(), firstNow.current?.() ?? 0, reads! && video);
      const now = on && !pick ? see(b) : null;
      const rateOf = (f: FilmId) => (f.bpm === ACT_BPM && f.dance === "closer" ? actRate(bpm) : filmRate(f, bpm).rate);
      // up to the glass: when a phone calls her, from the next bar on; by herself once a song, where one of her dances ends
      const a = actNow.current?.();
      if (a && a.calls !== calls) {
        calls = a.calls;
        calledAt = t;
      }
      const may = !!a?.may && on && !!now && reads && video;
      if (walk && (!may || b >= walk.till || b < walk.from - 12)) walk = null;
      if (may && !walk && cur && !next) {
        const film = actIn(now!.film.wears);
        const secs = (b * 60) / bpm;
        const called = t - calledAt < CALL_MS;
        const due = !called && !still.matches && a!.song !== null && a!.song !== cameIn && secs > BY_HERSELF_S && now!.left < SOON && (a!.left ?? 99) > 30;
        // (its film here before anybody asks)
        if ((called || secs > 12) && !reels.has(film.id)) void load(film).catch(() => {});
        const r = reels.get(film.id);
        if (r && kept !== film.id) {
          kept = film.id;
          new Image().src = KISS.file;
        }
        if (r && (called || due)) {
          r.at(0);
          const flash = film.wears === cur.film.wears ? NEXT : CHANGE;
          const soonest = b + ((flash.s / 2 + 0.05) * bpm) / 60;
          const from = called ? Math.ceil(soonest / 4) * 4 : b + now!.left;
          if (from >= soonest && r.has(0)) {
            walk = { film, from, till: from + film.beats! / actRate(bpm) };
            kissed = false;
            calledAt = -1e9;
            cameIn = a!.song;
          }
        }
      }
      const walking = walk && b >= walk.from ? walk : null;
      if (walking && !kissed && near && (b - walking.from) * actRate(bpm) >= KISS.beat) {
        kissed = true;
        kissNow.current?.();
      }
      const want = walking?.film ?? pick ?? (on ? now?.film : idleFilm());
      if (!want && !cur) return stop("failed");
      /** when the film that's wanted began */
      const from = walking ? walking.from : now ? b - now.beat / filmRate(now.film, bpm).rate : pick ? b - (b % ((pick.beats ?? DANCE_BEATS) / filmRate(pick, bpm).rate)) : 0;
      if (want) {
        if (!reels.has(want.id))
          void load(want).catch(() => {
            if (!cur) stop("failed");
          });
        if (now && cur) {
          const two = light ? null : see(b + now.left + 0.01)?.next;
          coming = [now.next.id, ...(two ? [two.id] : [])];
          if (!reels.has(now.next.id)) void load(now.next).catch(() => {});
          else if (two && !reels.has(two.id)) void load(two).catch(() => {});
        }
      }
      // (a song paused, dragged, or over and the next one on: she goes on from where she is, slowly while there's no beat, and from there on the new one's. Jan 2: counted
      // from where the last one had been, or from no number at all, she stood like a photo till her next film was here)
      if (on !== was || (on && Math.abs(b - lastB - (gap * bpm) / 60_000) > 0.5)) {
        was = on;
        if (!on) easy = { at: cur?.at ?? 0, t };
        else {
          if (cur) cur.from = b - cur.at / rateOf(cur.film);
          if (next && !next.swapped) next.from = b;
          // (the same film, but the song has her somewhere else in it by now: over to there in the flash, not in a jump)
          else if (cur && want?.id === cur.film.id && Math.abs((b - from) * rateOf(want) - cur.at) > 0.5) next = { film: want, reel: cur.reel, from, at: t, flash: NEXT, swapped: false };
        }
      }
      lastB = b;
      /** where a film is now: on the song's beat (half-time to one too fast for it), or slowly at its own tempo (one that isn't on yet: at its start) */
      const beatOf = (f: FilmId, r: Reel, since: number) => (on ? (b - since) * rateOf(f) : r === cur?.reel ? easy.at + ((t - easy.t) / 60_000) * r.film.head.bpm * EASY : 0);
      /** a film comes on, `from` that beat of the song */
      const put = (film: FilmId, reel: Reel, since: number) => {
        cur = { film, reel, from: since, at: 0, frame: -1, then: -1 };
        easy = { at: 0, t };
      };
      if (cur && want && cur.film.id === want.id && (!next || next.swapped || next.film.id !== want.id)) cur.from = from;
      if (want && (!cur || (!next && cur.film.id !== want.id))) {
        const r = reels.get(want.id);
        const p = r?.at(r.frameAt(beatOf(want, r, from)));
        if (r && p && p.late <= OLD * r.step) {
          if (!cur) {
            put(want, r, from);
            if (!shown) {
              shown = t;
              tell("on");
              ready.current();
            }
          } else if (goesOn(cur.film, want)) {
            // (the same dance's next eight bars: she's where she was, there's nothing to hide)
            cur.reel.rest();
            put(want, r, from);
            tidy();
          } else next = { film: want, reel: r, from, at: t, flash: want.wears === cur.film.wears ? NEXT : CHANGE, swapped: false };
        } else if (cur && cur.film.dance !== "closer" && cur.reel.over(beatOf(cur.film, cur.reel, cur.from))) {
          // (a dance played through is over and the next one isn't here yet, the line's slow: this one once more, not standing still. Her walk isn't: she's back in her place,
          // looking over her shoulder, and stays so)
          next = { film: cur.film, reel: cur.reel, from: on ? b : 0, at: t, flash: NEXT, swapped: false };
        }
      } else if (walk && !walking && cur && !next) {
        // her walk: the flash begun so that it's brightest, and she steps out of it, on the bar
        const r = reels.get(walk.film.id);
        const flash = walk.film.wears === cur.film.wears ? NEXT : CHANGE;
        const wait = ((walk.from - b) * 60_000) / bpm - flash.s * 500;
        r?.at(0);
        if (r && wait < Math.min(gap, 400)) next = { film: walk.film, reel: r, from: walk.from, at: t + Math.max(0, wait), flash, swapped: false };
      } else if (walking && cur && !next && walking.till - b < SOON) {
        // and back in her place: where the song has her then, ready in time, and she's in it on that beat
        const then = see(walking.till + 1e-3);
        const r = then && reels.get(then.film.id);
        if (then && !r) void load(then.film).catch(() => {});
        if (then && r) {
          const start = r.frameAt(then.beat);
          r.at(start);
          const flash = then.film.wears === cur.film.wears ? NEXT : CHANGE;
          const wait = ((walking.till - b) * 60_000) / bpm - flash.s * 500;
          if (r.has(start) && wait < Math.min(gap, 400)) next = { film: then.film, reel: r, from: walking.till - then.beat / filmRate(then.film, bpm).rate, at: t + Math.max(0, wait), flash, swapped: false };
        }
      } else if (now && cur && !next && !walk && now.next.id !== cur.film.id) {
        // the one after: its first frames ready, and the flash begun so that it's brightest, and she's in the next dance, on the beat
        const r = reels.get(now.next.id);
        if (r && now.left < SOON) {
          // (its first beat may be a little way into it, or at the end of the round before: beats.ts)
          const then = see(b + now.left + 1e-3);
          const into = then?.film.id === now.next.id ? then.beat : 0;
          const start = r.frameAt(into);
          r.at(start);
          const here = r.has(start);
          const flash = now.next.wears === cur.film.wears ? NEXT : CHANGE;
          /** how long till the flash begins (a TV that draws seldom may not draw again before it has: it's set a picture early) */
          const wait = (now.left * 60_000) / bpm - flash.s * 500;
          if (here && !goesOn(cur.film, now.next) && wait < Math.min(gap, 400)) next = { film: now.next, reel: r, from: b + now.left - into / filmRate(now.next, bpm).rate, at: t + Math.max(0, wait), flash, swapped: false };
        }
      }
      if (!cur) return;
      let flash = 0;
      if (next) {
        const k = Math.max(0, (t - next.at) / 1000 / next.flash.s);
        flash = Math.sin(Math.min(1, k) * Math.PI) * next.flash.k * (still.matches ? 0.4 : 1);
        // (its frames kept coming till it's on)
        if (!next.swapped) next.reel.at(next.reel.frameAt(Math.max(0, beatOf(next.film, next.reel, next.from))));
        if (k >= 0.5 && !next.swapped) {
          next.swapped = true;
          cur.reel.rest();
          // (out of her walk into the next dance, a picture before it's over as it may be: not back into it)
          if (walk && cur.film.id === walk.film.id) walk = null;
          put(next.film, next.reel, next.from);
          come(next.film.dance === "closer");
        }
        if (k >= 1) {
          next = null;
          tidy();
        }
      }
      const at = Math.max(on ? 0 : -Infinity, beatOf(cur.film, cur.reel, cur.from));
      cur.at = at;
      const place = cur.reel.place(at);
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
            // (a video's every picture has to be read: where that's what is too slow, a WebP film can leave some out)
            if (cur.reel instanceof Tape && late > seen * LATE) return noVideo();
            if (ease >= COARSER.length - 1) return stop("slow");
            enough = Math.min(WELL_MOST, enough * 2);
            easier(ease + 1);
          }
          well = late < (seen * LATE) / 6 && slow < seen * 0.2 ? well + 1 : 0;
          if (ease && well >= enough) easier(ease - 1);
        }
        lookAt = t;
        seen = late = slow = 0;
      }
      const lift = on && !still.matches ? Math.exp(-(b - Math.floor(b)) * 6) * Math.min(1, flashK) : 0;
      const { width: w } = canvas;
      const high = canvas.height * tall;
      const wide = (high * cur.reel.film.head.w) / cur.reel.film.head.h;
      // where she stands for this dance, beside the video (over one that fills the TV there's room for her arms), and where the dance takes her from
      // there: her canvas goes with her (it's only as wide as her arms), her feet stay on the floor
      const there = cur.reel.seen(at);
      const stand = there || coach?.classList.contains("is-over") ? 0 : standOf(cur.film);
      const aside = there ? 0 : cur.reel.aside(at);
      lit = Number.isNaN(lit) || still.matches ? stand : lit + (stand - lit) * (1 - Math.exp(-gap / SPOT_MS));
      const slide = stand + aside ? `translate3d(${((stand + aside) * perM).toFixed(2)}px, 0, 0)` : "";
      if (slide !== slid) el.style.transform = slid = slide;
      // where her picture goes, where she stands on the floor and how big she is there
      let her = { frame: [(w - wide) / 2, 0, wide, high] as [number, number, number, number], foot: high * cur.reel.film.head.foot, mid: w / 2, m: high / HIGH_M };
      let away = 0;
      if (there) {
        // (the camera stood still: as much nearer as she is, so much bigger; the floor under her comes nearer too, down past the TV's edge)
        const { eye, w: fw, h: fh } = cur.reel.film.head;
        const k = eye![2] / (eye![2] - there.ground[1]);
        const s = home.scale;
        const tallM = there.box[2] * perM * s;
        const wideM = (tallM * fw) / fh;
        const x = home.x * s;
        const y = (home.floor - eye![1] * perM) * s;
        her = { frame: [x + there.box[0] * perM * s - wideM / 2, y - there.box[1] * perM * s - tallM / 2, wideM, tallM], foot: y + eye![1] * k * perM * s, mid: x + there.ground[0] * k * perM * s, m: perM * k * s };
        away = Math.min(1, Math.max(0, there.ground[1] / LEAVES_M));
      }
      screen!.draw({ ...her, tall: cur.reel.film.head.h, tween, apart: place.apart, far: cur.reel.film.head.far, spotAt: ((lit - stand + (SPOT - 1) * aside) * high) / HIGH_M, lift, beam: beamK * (1 - away), flash, shows: Math.min(1, (t - shown) / 600), ...lamps, seconds: still.matches ? 0 : (t - start) / 1000 });
      if (import.meta.env.DEV) tell("on", { film: cur.film.id, stand, frame: cur.frame, late: p?.late ?? -1, step: cur.reel.step, ease, video: cur.reel instanceof Tape, films: [...reels.keys()], next: next?.film.id ?? null, beat: at, song: on ? b : null, left: now?.left ?? null, bpm: on ? bpm : null, t });
    };
    raf = requestAnimationFrame(frame);
    return () => stop();
  }, [clock, light]);
  return <div className="dj-coach-3d is-film" ref={box} aria-hidden="true" />;
}
