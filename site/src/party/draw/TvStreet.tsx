import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { reduced } from "../../lib/motion";
import { Cinema } from "./Cinema";
import type { LapProps } from "./LapEnd";
import { holdStreet, streetWorks } from "./neon/ahead";
import { streetPlan } from "./neon/plan";
import { FULL_MS, lightsOn, ON_MS } from "./neon/show";
import { DARK, Street } from "./neon/street";
import { resting, signsOf } from "./signs";
import { drawSound } from "./sound";
import { tuneOf } from "./tune";
import "../../styles/draw-street.css";

/** the big screen's stage (styles/tv.css) */
const W = 1600;
const H = 900;
/** how long the view stands in front of a sign, and in front of the cinema, before it walks on (ms) */
const STAND_MS = 5600;
const CINEMA_MS = 9500;
const WALK_MS = 1500;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x: number) => 1 - (1 - x) ** 3;

/**
 * The street of a lap's drawings on the big screen: it walks by itself. First from the far end to the
 * cinema, every sign coming on as it passes; then from sign to sign, each playing its tune again, and
 * back to the winners, for as long as the table looks. `inside`: the stage's back, where the picture goes.
 */
export function TvStreet({ zh, top, awards, pieces, passed, inside, sound, onArrive, onFlat }: Omit<LapProps, "lap" | "actions"> & { inside: RefObject<HTMLElement | null>; sound: boolean; onArrive: () => void; onFlat: () => void }) {
  const cinema = useRef<HTMLDivElement>(null);
  const signs = useMemo(() => signsOf(pieces, zh), [pieces, zh]);
  const plan = useMemo(() => streetPlan(pieces.length, { w: W, h: H, top: 104, foot: H - 26, rows: awards.length }), [pieces.length, awards.length]);
  const [at, setAt] = useState(0);
  const latest = useRef({ signs, plan, pieces, sound, onArrive, onFlat });
  latest.current = { signs, plan, pieces, sound, onArrive, onFlat };
  const street = useRef<Street | null>(null);

  useLayoutEffect(() => {
    const letGo = holdStreet();
    let s: Street;
    try {
      s = new Street(streetWorks());
    } catch {
      letGo();
      latest.current.onFlat();
      return;
    }
    const canvas = s.canvas;
    canvas.className = "dg-wall is-inside";
    canvas.setAttribute("aria-hidden", "true");
    (inside.current ?? document.body).append(canvas);
    street.current = s;
    if (import.meta.env.DEV) (window as unknown as { __street?: Street }).__street = s;
    const still = reduced();
    s.rain = still ? 0 : 1;
    if (still) s.idle = 0;
    s.show = 0;
    const n = latest.current.signs.length;
    const on = Array.from({ length: n }, (): number => (still ? -1e6 : 0));
    // the walk: from here to there, then a while in front of it
    let arrived = still || !n;
    let here = arrived ? 0 : n;
    let leg = { from: latest.current.plan.stops[here], to: latest.current.plan.stops[0], t0: performance.now() + 700, ms: arrived ? 1 : Math.min(9500, 2200 + n * 800) };
    let next = 0;
    let lit = 0;
    let run: { i: number; t0: number; done: boolean } | null = null;
    let stop: (chord: boolean) => void = () => {};
    if (arrived) {
      lit = performance.now();
      latest.current.onArrive();
    }
    s.tick = (now) => {
      const { plan: p, signs: all, pieces: got, sound: loud } = latest.current;
      const f = clamp((now - leg.t0) / leg.ms);
      s.cam = leg.from + (leg.to - leg.from) * ease(f);
      if (f >= 1 && !next) {
        if (!arrived) {
          arrived = true;
          here = 0;
          lit = now;
          setAt(0);
          if (loud) drawSound.cinema();
          latest.current.onArrive();
        } else if (here > 0 && !still && all[here - 1]?.lines.length) {
          run = { i: here - 1, t0: now, done: false };
          stop(false);
          if (loud) stop = drawSound.tune(tuneOf(all[here - 1].lines));
        }
        next = now + (here ? STAND_MS : CINEMA_MS);
      }
      if (next && now > next && n && !still) {
        here = (here + 1) % (n + 1);
        leg = { from: s.cam, to: p.stops[here], t0: now, ms: here ? WALK_MS : 2600 };
        next = 0;
        setAt(here);
      }
      const middle = s.cam + W / 2;
      let moving = f < 1;
      p.signs.forEach((q, i) => {
        const rest = resting(!!got[i]?.got.length, still ? 1500 : now, i);
        if (!on[i] && Math.abs(q.x + q.size / 2 - middle) < W * 0.24) {
          on[i] = now;
          if (loud && !arrived) drawSound.sign(i);
        }
        if (!on[i]) s.lit[i] = DARK;
        else if (run?.i === i) {
          const ms = now - run.t0;
          const l = lightsOn(ms, all[i].color).look;
          s.lit[i] = { lit: l.lit ?? 1, ahead: l.ahead ?? 1, behind: l.behind ?? 1, gain: l.gain ?? 0, head: l.head ?? -1, wide: l.wide ?? 0.1 };
          moving = true;
          if (ms >= FULL_MS && !run.done) {
            run.done = true;
            const lines = all[i].lines;
            for (let k = 0; k < 30; k++) {
              const line = lines[Math.floor(Math.random() * lines.length)];
              const m = Math.floor((Math.random() * line.p.length) / 2) * 2;
              if (line.c.startsWith("#")) s.spark(i, line.p[m], line.p[m + 1], line.c);
            }
          }
          if (ms >= ON_MS) run = null;
        } else {
          const g = (now - on[i]) / 520;
          s.lit[i] = g >= 1 ? rest : { ...rest, lit: g < 0.3 ? 1.75 * out(g / 0.3) : 1.75 + (rest.lit - 1.75) * out((g - 0.3) / 0.7) };
          if (g < 1) moving = true;
        }
      });
      s.show = lit ? out(clamp((now - lit) / 420)) : 0;
      if (cinema.current) {
        cinema.current.style.transform = `translate3d(${p.cinema.x - s.cam}px, 0, 0)`;
        cinema.current.style.opacity = `${s.show}`;
      }
      return moving;
    };
    // (the stage is laid out at one size and shown at another: as many pixels as it has on the screen)
    const fit = () => {
      const c = canvas.getBoundingClientRect();
      if (c.width < 2) return;
      s.resize(W, H, Math.min(1.5, Math.sqrt((c.width * c.height) / (W * H)) * Math.min(2, window.devicePixelRatio || 1)));
    };
    fit();
    const refit = () => {
      fit();
      s.settle();
    };
    const ro = new ResizeObserver(refit);
    ro.observe(canvas);
    window.addEventListener("resize", refit);
    let gone = 0;
    const lost = () => {
      gone = window.setTimeout(() => latest.current.onFlat(), 1500);
    };
    const back = () => window.clearTimeout(gone);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", back);
    void document.fonts?.ready.then(() => street.current?.letters());
    return () => {
      window.clearTimeout(gone);
      stop(false);
      ro.disconnect();
      window.removeEventListener("resize", refit);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      street.current = null;
      s.destroy();
      letGo();
    };
    // (put up once; what hangs on it follows below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => street.current?.set(signs, plan), [signs, plan]);

  const seen = at > 0 ? pieces[at - 1] : null;
  return (
    <>
      <Cinema ref={cinema} zh={zh} top={top} awards={awards} passed={passed} plan={plan} />
      {seen && (
        <p className="tvdr-by" key={at} style={{ "--ink": signs[at - 1]?.color } as CSSProperties}>
          <b>{zh ? `${seen.by} 画` : `by ${seen.by}`}</b>
          <span>{seen.note ? seen.note : seen.got.length ? (zh ? `${seen.got.join("、")} 猜中` : `got it: ${seen.got.join(", ")}`) : zh ? "没人看出来" : "nobody saw it"}</span>
        </p>
      )}
    </>
  );
}
