import { useEffect, useMemo, useRef, type CSSProperties, type PointerEvent as RPE, type ReactNode, type RefObject } from "react";
import { reduced } from "../../lib/motion";
import { songMeter } from "../../lib/preview";
import "./deck.css";

/**
 * The record player: the site's own turning table, seen from above, with a record on it. It says
 * everything the round has to say without a word: how far in the needle is, which ring it's on, and so
 * what the song is worth (3, 2, then 1); the bulbs round the edge are the music itself.
 *
 * One loop turns the record, swings the arm and lights the bulbs. Nothing else on the page moves with
 * it, no React render, no style worked out again (the old stage's lights did, and a phone's memory
 * paid for it): one element gets a rotation, one a swing, and the bulbs are one small canvas.
 *
 * Its shape is scripts/art/deck.py's: a record's radius is 1, the picture 2.56 across.
 */
const SPAN = 2.56;
const PIVOT = { x: 1.02, y: 0.98 };
const ARM = 1.16;
const FAR = Math.hypot(PIVOT.x, PIVOT.y);
/** the groove: where it starts and where the label begins */
export const EDGE = 0.935;
export const INNER = 0.43;
const BULBS = 36;
const BULB_R = 1.135;
/** a long player's speed, degrees a second */
const RPM33 = 200;
const REST = 286;

/** Which way the arm points (degrees, 270 straight down) with its needle `r` from the middle. */
const armTo = (r: number) => {
  const inside = Math.acos((FAR * FAR + ARM * ARM - r * r) / (2 * FAR * ARM));
  return ((Math.atan2(-PIVOT.y, -PIVOT.x) + inside) * 180) / Math.PI + 360;
};
/** Where the needle is, in percent of the picture. */
const needleAt = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: 50 + ((PIVOT.x + ARM * Math.cos(a)) / SPAN) * 100, y: 50 - ((PIVOT.y + ARM * Math.sin(a)) / SPAN) * 100 };
};
/** `f` of the way through the groove, as a distance from the middle. */
const grooveAt = (f: number) => EDGE - (EDGE - INNER) * Math.max(0, Math.min(1, f));

/** What the deck reads every frame. */
export type DeckLive = {
  /** the record is turning under its own power */
  turning: boolean;
  /** how far through the round the needle is, 0 to 1 (null: the arm is at rest) */
  at: number | null;
};
export type DeckMood = "idle" | "play" | "held" | "right" | "wrong" | "over";

type Props = {
  live: () => DeckLive;
  mood: DeckMood;
  /** the record's own colours */
  gel: string;
  deep: string;
  /** where each price ends, as shares of the round (3 points, 2, 1); none: no rings */
  prices?: number[];
  /** the ring it's on now: 0, 1, 2 (null: not playing for points) */
  stage?: number | null;
  /** the colour of whoever stopped it */
  hand?: string;
  label: ReactNode;
  /** turn it by hand: degrees since the finger went down, then the finger's gone */
  onGrab?: () => void;
  onTurn?: (deg: number, speed: number) => void;
  onLetGo?: () => void;
  children?: ReactNode;
  className?: string;
  /** the turning part, for a record that flies in from its sleeve */
  discRef?: RefObject<HTMLDivElement | null>;
  /** nothing on it yet */
  empty?: boolean;
  zh: boolean;
};

export function Deck({ live, mood, gel, deep, prices, stage = null, hand, label, onGrab, onTurn, onLetGo, children, className = "", discRef, empty = false, zh }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const spin = useRef<HTMLDivElement>(null);
  const arm = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ live, mood, gel, hand });
  now.current = { live, mood, gel, hand };
  /** the finger on the record: how far it has turned it since it went down */
  const grab = useRef<{ id: number; last: number; turned: number; t: number; speed: number } | null>(null);
  const angle = useRef(0);

  useEffect(() => {
    const cv = canvas.current;
    const el = root.current;
    if (!cv || !el) return;
    const g = cv.getContext("2d");
    const calm = reduced();
    let raf = 0;
    let last = performance.now();
    let speed = 0;
    let armDeg = REST;
    let armV = 0;
    let size = 0;
    let shown = "";
    const bins = new Uint8Array(512);
    const level = new Float32Array(BULBS / 2 + 1);
    const glows = new Map<string, HTMLCanvasElement>();
    const glow = (color: string) => {
      let c = glows.get(color);
      if (!c) {
        c = document.createElement("canvas");
        c.width = c.height = 96;
        const x = c.getContext("2d")!;
        const r = x.createRadialGradient(48, 48, 0, 48, 48, 48);
        r.addColorStop(0, "#ffffff");
        r.addColorStop(0.16, "#ffffff");
        r.addColorStop(0.3, color);
        r.addColorStop(0.55, `${color}55`);
        r.addColorStop(1, `${color}00`);
        x.fillStyle = r;
        x.fillRect(0, 0, 96, 96);
        glows.set(color, c);
      }
      return c;
    };
    const fit = () => {
      size = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (cv.width !== size) cv.width = cv.height = size;
    };
    fit();
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    sized?.observe(el);
    let skip = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const { live: read, mood: how, gel: color, hand: by } = now.current;
      const is = read();

      // the record: under a finger it goes where the finger goes, else it picks up or runs down
      if (!grab.current) {
        const want = is.turning ? RPM33 : 0;
        speed += (want - speed) * Math.min(1, dt * (want ? 5.5 : 9));
        if (Math.abs(speed) > 0.5) angle.current = (angle.current + speed * dt) % 360;
      } else speed = grab.current.speed;
      if (spin.current && !(calm && !grab.current)) spin.current.style.transform = `rotate(${angle.current.toFixed(2)}deg)`;

      // the arm swings over and settles like something with weight
      const goal = is.at === null ? REST : armTo(grooveAt(is.at));
      armV += ((goal - armDeg) * 58 - armV * 13) * dt;
      armDeg = calm ? goal : armDeg + armV * dt;
      const deg = armDeg.toFixed(2);
      if (deg !== shown) {
        shown = deg;
        if (arm.current) arm.current.style.transform = `rotate(${(270 - armDeg).toFixed(2)}deg)`;
        if (tag.current) {
          const n = needleAt(armDeg);
          // (in shares of the player, so it stays on the needle when a phone is turned while the arm stands still)
          tag.current.style.transform = `translate(${n.x.toFixed(2)}cqw, ${n.y.toFixed(2)}cqw)`;
        }
      }

      // the bulbs: quiet ones a few times a second, the music every other frame
      skip = (skip + 1) % (how === "idle" ? 4 : 2);
      if (!g || skip) return;
      const meter = is.turning ? songMeter() : null;
      let loud = 0;
      if (meter) {
        meter.getByteFrequencyData(bins);
        for (let i = 0; i < level.length; i++) {
          // low notes at the top, high ones at the foot, both ways round
          const lo = Math.floor(2 + 1.27 ** i * 1.6);
          const hi = Math.max(lo + 1, Math.floor(2 + 1.27 ** (i + 1) * 1.6));
          let sum = 0;
          for (let k = lo; k < hi && k < bins.length; k++) sum += bins[k];
          const v = Math.max(0, sum / (hi - lo) / 255 - 0.28 + i * 0.012) * 1.5;
          level[i] = Math.max(v, level[i] * 0.86);
          loud += v;
        }
      } else for (let i = 0; i < level.length; i++) level[i] *= 0.9;
      g.clearRect(0, 0, size, size);
      g.globalCompositeOperation = "lighter";
      const s = t / 1000;
      const quiet = is.turning && loud < 0.05;
      for (let i = 0; i < BULBS; i++) {
        const j = Math.min(i, BULBS - i);
        let a = level[j];
        let c = color;
        if (how === "held") {
          // whoever stopped it: their colour, running round
          a = calm ? 0.85 : 0.35 + 0.65 * Math.max(0, Math.cos((i / BULBS - s * 0.55) * Math.PI * 4));
          c = by ?? color;
        } else if (how === "right") {
          a = calm ? 0.8 : 0.45 + 0.55 * Math.max(0, Math.cos((i / BULBS - s * 0.9) * Math.PI * 6));
          c = PARTY[(i + (calm ? 0 : Math.floor(s * 6))) % PARTY.length];
        } else if (how === "wrong") {
          a = calm ? 0.7 : 0.25 + 0.75 * Math.abs(Math.sin(s * 7));
          c = STOP;
        } else if (how === "idle" || quiet) {
          a = Math.max(a, calm ? (i % 3 ? 0.12 : 0.6) : 0.12 + 0.5 * Math.max(0, Math.cos((i / BULBS - s * 0.11) * Math.PI * 6)) ** 6);
        } else if (how === "over") a = Math.max(a, 0.18);
        if (a < 0.04) continue;
        const at = ((90 - (360 * i) / BULBS) * Math.PI) / 180;
        const k = size / SPAN;
        const x = size / 2 + BULB_R * Math.cos(at) * k;
        const y = size / 2 - BULB_R * Math.sin(at) * k;
        const r = k * (0.075 + 0.085 * Math.min(1, a));
        g.globalAlpha = Math.min(1, 0.25 + a);
        g.drawImage(glow(c), x - r, y - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      sized?.disconnect();
    };
  }, []);

  /* ---------- a finger on the record ---------- */

  const degAt = (e: RPE) => {
    const b = root.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) * 180) / Math.PI;
  };
  const down = (e: RPE<HTMLDivElement>) => {
    if (!onTurn || grab.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    grab.current = { id: e.pointerId, last: degAt(e), turned: 0, t: performance.now(), speed: 0 };
    onGrab?.();
  };
  const move = (e: RPE<HTMLDivElement>) => {
    const f = grab.current;
    if (!f || f.id !== e.pointerId) return;
    const d = degAt(e);
    let by = d - f.last;
    if (by > 180) by -= 360;
    else if (by < -180) by += 360;
    const t = performance.now();
    f.speed = f.speed * 0.5 + (by / Math.max(0.008, (t - f.t) / 1000)) * 0.5;
    f.t = t;
    f.last = d;
    f.turned += by;
    angle.current = (angle.current + by) % 360;
    onTurn?.(f.turned, f.speed);
  };
  const up = (e: RPE<HTMLDivElement>) => {
    if (grab.current?.id !== e.pointerId) return;
    grab.current = null;
    onLetGo?.();
  };

  const rings = useMemo(() => {
    if (!prices?.length) return null;
    let from = 0;
    return prices.map((to, i) => {
      const a = grooveAt(from);
      const b = grooveAt(to);
      from = to;
      return { r: (a + b) / 2, w: a - b, edge: b, i };
    });
  }, [prices]);

  return (
    <div ref={root} className={`tt is-${mood} ${onTurn ? "is-loose" : ""} ${empty ? "is-empty" : ""} ${className}`} style={{ ["--tt-gel" as string]: gel, ["--tt-deep" as string]: deep, ["--tt-hand" as string]: hand ?? gel } as CSSProperties}>
      <img className="tt-base" src="/art/v1/deck/base.webp" alt="" draggable={false} />
      <canvas className="tt-bulbs" ref={canvas} aria-hidden="true" />
      <div className="tt-disc" ref={discRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img className="tt-wax" src="/art/v1/deck/vinyl.webp" alt="" draggable={false} />
        {rings && (
          <svg className="tt-rings" viewBox={`${-SPAN / 2} ${-SPAN / 2} ${SPAN} ${SPAN}`} aria-hidden="true">
            {rings.map((x) => (
              <g key={x.i} className={stage === null ? "" : x.i === stage ? "is-now" : x.i < stage ? "is-past" : ""}>
                <circle className="tt-ring" r={x.r} strokeWidth={x.w - 0.012} />
                {x.i < rings.length - 1 && <circle className="tt-line" r={x.edge} strokeWidth={0.01} />}
                <text className="tt-pts" x={-x.r} y={0.036}>
                  {3 - x.i}
                </text>
              </g>
            ))}
          </svg>
        )}
        <div className="tt-spin" ref={spin}>
          <span className="tt-dust" />
          <div className="tt-label">{label}</div>
          <span className="tt-hole" />
        </div>
      </div>
      <div className="tt-arm" ref={arm} aria-hidden="true">
        <img src="/art/v1/deck/arm.webp" alt="" draggable={false} />
      </div>
      {stage !== null && prices && (
        <div className="tt-tag" ref={tag} aria-hidden="true">
          <b key={stage} className="tabular">
            {3 - stage}
            <small>{zh ? "分" : stage === 2 ? "pt" : "pts"}</small>
          </b>
        </div>
      )}
      {children}
    </div>
  );
}

/** the right answer's lights, and the wrong one's (the site's gels and its Stop Red) */
const PARTY = ["#ff5fa2", "#ffb82e", "#4be38f", "#2ed3d9", "#b072ff"];
const STOP = "#ff4d6d";
