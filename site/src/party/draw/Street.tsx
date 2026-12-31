import { ChevronLeft, ChevronRight, ImageDown, RotateCcw, Share2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { reduced, setLight } from "../../lib/motion";
import { oops } from "../../lib/oops";
import { haptic } from "../../lib/sfx";
import { Cinema } from "./Cinema";
import { brushes, keep as makePicture } from "./keep";
import type { LapProps } from "./LapEnd";
import { holdStreet, streetWorks } from "./neon/ahead";
import { streetPlan, type Street as Plan } from "./neon/plan";
import { FULL_MS, lightsOn, ON_MS } from "./neon/show";
import { DARK, Street } from "./neon/street";
import { PictureSheet, type Picture } from "./PictureSheet";
import { resting, signsOf } from "./signs";
import { drawSound } from "./sound";
import { tuneOf } from "./tune";
import { edges } from "./Wall";
import "../../styles/draw-street.css";

const GEL = "#ff5fa2";
/** a sign coming on as it is walked past (ms) */
const STRIKE_MS = 520;
/** nobody has touched the street for so long (ms): the rain lets up, and the phone has little to do until somebody does */
const LEFT_MS = 60_000;

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x: number) => 1 - (1 - x) ** 3;

/** What each sign is up to: dark, coming on, on, or playing its tune again. */
type Own = { is: "dark" | "strike" | "on" | "run"; t0: number; done?: boolean };

/**
 * The end of a lap of 你画我猜: a street at night in the rain with every drawing on it as a neon sign.
 * It is walked from its far end, each sign coming on as it is passed, to the cinema where the winners
 * are; from there it is a finger's to walk along. A sign that is tapped plays its tune again. Below:
 * what is being looked at, the picture to keep, and what comes next (`actions`).
 */
export function StreetEnd({ zh, lap, top, awards, pieces, actions, alone, passed, onArrive, onFlat }: LapProps & { onArrive: () => void; onFlat: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const walk = useRef<HTMLDivElement>(null);
  const cinema = useRef<HTMLDivElement>(null);
  const street = useRef<Street | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const planRef = useRef<Plan | null>(null);
  /** what the view stands in front of: 0 the cinema, then each drawing */
  const [at, setAt] = useState(0);
  const atRef = useRef(0);
  const [picture, setPicture] = useState<Picture | null>(null);

  const signs = useMemo(() => signsOf(pieces, zh), [pieces, zh]);
  const guessed = pieces.map((p) => p.got.length > 0);
  const latest = useRef({ signs, guessed, onArrive, onFlat });
  latest.current = { signs, guessed, onArrive, onFlat };
  const own = useRef<Own[]>([]);
  const pan = useRef<{ from: number; to: number; t0: number; ms: number; end?: () => void } | null>(null);
  /** the walk down the street at the beginning is over (or was cut short) */
  const arrived = useRef(false);
  const show = useRef({ on: false, t0: 0 });
  /** the last time anything here moved for a finger */
  const touched = useRef(0);
  const stopTune = useRef<(chord: boolean) => void>(() => {});

  const rows = awards.length;

  /* ------------------------------------------------------------ the picture, and what is over it */

  const arrive = useCallback(() => {
    if (arrived.current) return;
    arrived.current = true;
    show.current = { on: true, t0: performance.now() };
    drawSound.cinema();
    haptic([14, 40, 14]);
    latest.current.onArrive();
  }, []);

  useLayoutEffect(() => {
    const letGo = holdStreet();
    let s: Street;
    try {
      s = new Street(streetWorks());
    } catch (e) {
      oops("error", e);
      letGo();
      latest.current.onFlat();
      return;
    }
    const canvas = s.canvas;
    canvas.className = "dg-wall st-street";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    const noEdges = edges();
    street.current = s;
    if (import.meta.env.DEV) (window as unknown as { __street?: Street }).__street = s;
    const still = reduced();
    s.rain = still ? 0 : 1;
    if (still) s.idle = 0;
    s.show = still ? 1 : 0;
    let then = performance.now();
    own.current = latest.current.signs.map(() => ({ is: still ? "on" : "dark", t0: 0 }));

    s.tick = (now) => {
      const p = planRef.current;
      const el = walk.current;
      if (!p || !el) return false;
      let moving = false;
      if (!still) {
        const left = arrived.current && now - Math.max(touched.current, show.current.t0) > LEFT_MS;
        s.rain = clamp(s.rain + Math.min(200, now - then) / (left ? -6000 : 1500));
        s.idle = s.rain > 0 ? 31 : 120;
        then = now;
      }
      const going = pan.current;
      if (going) {
        const f = clamp((now - going.t0) / going.ms);
        s.cam = going.from + (going.to - going.from) * ease(f);
        el.scrollLeft = s.cam;
        moving = true;
        if (f >= 1) {
          pan.current = null;
          el.classList.remove("is-led");
          going.end?.();
        }
      } else s.cam = clamp(el.scrollLeft, 0, Math.max(0, p.long - s.wide));
      const middle = s.cam + s.wide / 2;

      own.current.forEach((o, i) => {
        const sign = p.signs[i];
        if (!sign) return;
        const rest = resting(latest.current.guessed[i], still ? 1500 : now, i);
        if (o.is === "dark" && Math.abs(sign.x + sign.size / 2 - middle) < s.wide * 0.3) {
          o.is = "strike";
          o.t0 = now;
          if (!arrived.current) drawSound.sign(i);
        }
        if (o.is === "dark") s.lit[i] = DARK;
        else if (o.is === "strike") {
          // (one quick rise, a little too bright, and it settles: nothing blinks)
          const f = (now - o.t0) / STRIKE_MS;
          s.lit[i] = { ...rest, lit: f < 0.3 ? 1.75 * out(f / 0.3) : 1.75 + (rest.lit - 1.75) * out(clamp((f - 0.3) / 0.7)) };
          moving = true;
          if (f >= 1) o.is = "on";
        } else if (o.is === "run") {
          const ms = now - o.t0;
          const l = lightsOn(ms, latest.current.signs[i]?.color ?? GEL).look;
          s.lit[i] = { lit: l.lit ?? 1, ahead: l.ahead ?? 1, behind: l.behind ?? 1, gain: l.gain ?? 0, head: l.head ?? -1, wide: l.wide ?? 0.1 };
          moving = true;
          if (ms >= FULL_MS && !o.done) {
            o.done = true;
            haptic([18, 30, 40]);
            const lines = latest.current.signs[i]?.lines ?? [];
            if (lines.length)
              for (let k = 0; k < 34; k++) {
                const line = lines[Math.floor(Math.random() * lines.length)];
                const n = Math.floor((Math.random() * line.p.length) / 2) * 2;
                if (line.c.startsWith("#")) s.spark(i, line.p[n], line.p[n + 1], line.c);
              }
          }
          if (ms >= ON_MS) o.is = "on";
        } else s.lit[i] = rest;
      });
      const c = show.current;
      s.show = still ? 1 : c.on ? out(clamp((now - c.t0) / 420)) : 0;
      if (c.on && now - c.t0 < 500) moving = true;

      if (cinema.current) {
        cinema.current.style.transform = `translate3d(${p.cinema.x - s.cam}px, 0, 0)`;
        cinema.current.style.opacity = `${s.show}`;
      }
      let here = 0;
      for (let i = 1; i < p.stops.length; i++) if (Math.abs(p.stops[i] - s.cam) < Math.abs(p.stops[here] - s.cam) - 0.5) here = i;
      if (here !== atRef.current) {
        atRef.current = here;
        setAt(here);
      }
      return moving;
    };

    const awake = () => {
      touched.current = performance.now();
      s.wake(400);
    };
    const el = walk.current;
    el?.addEventListener("scroll", awake, { passive: true });
    const seen = () => document.visibilityState === "visible" && s.wake();
    document.addEventListener("visibilitychange", seen);
    let gone = 0;
    const lost = () => {
      gone = window.setTimeout(() => latest.current.onFlat(), 1500);
    };
    const back = () => window.clearTimeout(gone);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", back);
    return () => {
      window.clearTimeout(gone);
      stopTune.current(false);
      el?.removeEventListener("scroll", awake);
      document.removeEventListener("visibilitychange", seen);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      s.destroy();
      noEdges();
      letGo();
      street.current = null;
    };
    // (the street is put up once; what hangs on it follows below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // where everything stands: as the screen gives room, measured from the header to the buttons
  useLayoutEffect(() => {
    const s = street.current;
    const el = root.current;
    if (!s || !el || !foot.current) return;
    const fit = () => {
      const c = s.canvas.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const under = foot.current!.getBoundingClientRect();
      if (c.width < 2 || under.top - box.top < 80) return;
      const p = streetPlan(latest.current.signs.length, { w: Math.round(c.width), h: Math.round(c.height), top: Math.round(box.top - c.top), foot: Math.round(under.top - c.top), rows, wordy: !zh });
      const was = planRef.current;
      planRef.current = p;
      s.resize(c.width, c.height);
      s.set(latest.current.signs, p);
      setPlan(p);
      // (the phone was turned: still in front of the same thing)
      if (was && walk.current && was.long !== p.long) {
        const to = p.stops[atRef.current] ?? 0;
        requestAnimationFrame(() => {
          if (walk.current) walk.current.scrollLeft = to;
        });
      }
    };
    fit();
    void document.fonts?.ready.then(() => street.current?.letters());
    const ro = new ResizeObserver(() => {
      fit();
      s.settle();
    });
    ro.observe(s.canvas);
    ro.observe(foot.current);
    ro.observe(el);
    return () => ro.disconnect();
  }, [signs, rows, zh]);

  // the walk down the street, from its far end to the cinema
  // (before anything is shown: the first picture is the far end already)
  const began = useRef(false);
  useLayoutEffect(() => {
    const el = walk.current;
    const s = street.current;
    if (!plan || began.current || !el || !s) return;
    began.current = true;
    const n = plan.signs.length;
    if (reduced() || !n) {
      arrive();
      return;
    }
    const from = plan.stops[n];
    el.classList.add("is-led");
    el.scrollLeft = from;
    s.cam = from;
    atRef.current = n;
    setAt(n);
    // (a moment to see the dark street, and for the letters to come)
    pan.current = { from, to: 0, t0: performance.now() + 420, ms: Math.min(6400, 1500 + n * 620), end: arrive };
    s.wake();
  }, [plan, arrive]);

  // under the picture to keep, it stands still
  useEffect(() => street.current?.stop(!!picture), [picture]);

  /** A finger on the street: it is theirs from here on. */
  const take = () => {
    touched.current = performance.now();
    if (pan.current) {
      pan.current = null;
      walk.current?.classList.remove("is-led");
    }
    if (!arrived.current) {
      arrived.current = true;
      show.current = { on: true, t0: performance.now() };
    }
    street.current?.wake();
  };

  const goTo = useCallback((i: number, then?: () => void) => {
    const p = planRef.current;
    const el = walk.current;
    const s = street.current;
    if (!p || !el || !s) return;
    touched.current = performance.now();
    const to = p.stops[clamp(i, 0, p.stops.length - 1)];
    if (reduced() || Math.abs(to - el.scrollLeft) < 2) {
      el.scrollLeft = to;
      s.wake();
      then?.();
      return;
    }
    el.classList.add("is-led");
    pan.current = { from: el.scrollLeft, to, t0: performance.now(), ms: 420 + Math.min(700, Math.abs(to - el.scrollLeft) * 0.35), end: then };
    s.wake();
  }, []);

  /** Tapped: its light goes, runs through it to its tune, and it comes on again. */
  const play = (i: number) => {
    const lines = signs[i]?.lines ?? [];
    if (!lines.length) return;
    stopTune.current(false);
    own.current.forEach((o) => o.is === "run" && (o.is = "on"));
    if (reduced()) {
      drawSound.cinema();
      return;
    }
    stopTune.current = drawSound.tune(tuneOf(lines));
    touched.current = performance.now();
    own.current[i] = { is: "run", t0: touched.current };
    setLight(signs[i].color, 0.4);
    street.current?.wake();
  };

  const tapped = (x: number, y: number) => {
    const p = planRef.current;
    const s = street.current;
    if (!p || !s) return;
    const c = s.canvas.getBoundingClientRect();
    const sx = x - c.left + s.cam;
    const i = p.signs.findIndex((q) => sx > q.x - 12 && sx < q.x + q.size + 12 && y - c.top > q.y - 12);
    if (i < 0) return;
    if (atRef.current === i + 1) play(i);
    else goTo(i + 1, () => play(i));
  };

  // a mouse has no finger to swipe with: its wheel walks too, and there are two arrows
  useEffect(() => {
    const el = walk.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      take();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------------ the screen */

  const seen = at > 0 ? pieces[at - 1] : null;
  const names = (list: string[]) => list.join(zh ? "、" : ", ");
  const by = (p: LapProps["pieces"][number]) => (zh ? `${p.by} 画` : `by ${p.by}`);
  const pictureOf = (what: Picture["what"]): Picture => ({ what, zh, lap, alone, passed, top: top.slice(0, 3).map(({ name, pts }) => ({ name, pts })), pieces: what === "street" ? pieces : [pieces[what]] });
  const keep = (what: Picture["what"]) => setPicture(pictureOf(what));

  // the picture of the street is made before anyone asks for it: the walk is over, no finger has been down for a
  // while, nothing but the rain moves. (Not in the checks' browsers, which draw without a graphics chip)
  const ahead = useRef(() => {});
  ahead.current = () => void makePicture(pictureOf("street")).catch(() => {});
  useEffect(() => void brushes().catch(() => {}), []);
  useEffect(() => {
    if (navigator.webdriver) return;
    const t = window.setInterval(() => {
      const now = performance.now();
      if (!arrived.current || pan.current || picture || document.visibilityState !== "visible") return;
      if (now - Math.max(touched.current, show.current.t0) < 1600 || own.current.some((o) => o.is === "strike" || o.is === "run")) return;
      window.clearInterval(t);
      ahead.current();
    }, 240);
    return () => window.clearInterval(t);
  }, [signs, picture]);

  return (
    <div ref={root} className="dg st" data-at={at}>
      <div
        ref={walk}
        className="st-walk"
        role="group"
        aria-label={zh ? "这一圈的画，左右划" : "This lap's drawings: swipe along the street"}
        tabIndex={-1}
        onPointerDown={take}
        onClick={(e) => tapped(e.clientX, e.clientY)}
      >
        <i style={{ width: plan?.long ?? 0 }} />
        {plan?.stops.map((x, i) => <i key={i} className="st-stop" style={{ left: x }} />)}
      </div>

      {plan && <Cinema ref={cinema} zh={zh} top={top} awards={awards} alone={alone} passed={passed} plan={plan} />}

      <div ref={foot} className="st-foot">
        <div className="st-about" key={at} aria-live="polite">
          {seen ? (
            <>
              <p>
                <b>{by(seen)}</b>
                <span>{!seen.ink ? (zh ? "这幅画没留下来" : "This drawing wasn't kept") : seen.note ? seen.note : seen.got.length ? (zh ? `${names(seen.got)} 猜中` : `got it: ${names(seen.got)}`) : zh ? "没人看出来" : "nobody saw it"}</span>
              </p>
              {seen.ink && (
                <>
                  <button type="button" className="icon-btn" onClick={() => play(at - 1)} aria-label={zh ? "再亮一遍" : "Light it again"}>
                    <RotateCcw size={20} aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => keep(at - 1)} aria-label={zh ? `这幅存成图片：${seen.word.zh}` : `Keep this one as a picture: ${seen.word.en}`}>
                    <Share2 size={20} aria-hidden="true" />
                  </button>
                </>
              )}
            </>
          ) : (
            <p>
              <b>{passed ? passed.about : alone ? (alone.today ? (zh ? "今天的六个词" : "Today's six") : zh ? "画给团子猜" : "Draw for Dumpling") : zh ? `第 ${lap} 圈 · ${pieces.length} 幅画` : `Lap ${lap} · ${pieces.length} ${pieces.length === 1 ? "drawing" : "drawings"}`}</b>
              <span>{zh ? "往左划，看每一幅" : "Swipe to see them"}</span>
            </p>
          )}
        </div>
        <div className="st-dots">
          <button type="button" className="icon-btn st-arrow" onClick={() => (take(), goTo(at - 1))} disabled={at === 0} aria-label={zh ? "上一幅" : "Back"}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <span aria-hidden="true">
            {[GEL, ...signs.map((s) => s.color)].map((c, i) => (
              <i key={i} data-on={i === at ? "" : undefined} style={{ "--ink": c } as CSSProperties} />
            ))}
          </span>
          <button type="button" className="icon-btn st-arrow" onClick={() => (take(), goTo(at + 1))} disabled={at === pieces.length} aria-label={zh ? "下一幅" : "Next"}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="st-actions">
          {/* (in 传画 the picture people want is a whole book, from its word to what became of it: the one they stand in front of) */}
          <button
            type="button"
            className="btn btn-lg btn-ghost st-keep"
            onClick={() => keep(seen?.chain ? at - 1 : "street")}
            aria-label={seen?.chain ? (zh ? "这一本从头到尾存成图" : "Keep this book as a picture") : zh ? "整条街存成图" : "Keep the street as a picture"}
          >
            <ImageDown size={20} aria-hidden="true" />
            <span>{seen?.chain ? (zh ? "存这一本" : "This book") : zh ? "存成图" : "Picture"}</span>
            <span className="st-short">{zh ? "存图" : "Save"}</span>
          </button>
          {actions}
        </div>
      </div>

      {/* the same for a reader that doesn't see the street */}
      <ul className="ui-visually-hidden">
        {pieces.map((p) => (
          <li key={p.key}>
            {zh ? p.word.zh : p.word.en}, {by(p)}, {p.note ? p.note : p.got.length ? (zh ? `${names(p.got)} 猜中` : `got it: ${names(p.got)}`) : zh ? "没人猜中" : "nobody got it"}
          </li>
        ))}
      </ul>
      <PictureSheet picture={picture} onClose={() => setPicture(null)} />
    </div>
  );
}
