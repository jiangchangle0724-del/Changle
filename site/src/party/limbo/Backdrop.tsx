import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import type { Hour } from "./hours";

/**
 * What is behind everyone on the limbo stage: the evening sky, its mirror image in the water, the sun
 * going down with the bar, and one giant word standing on the horizon (whose turn it is, the count,
 * how far back they are, how it went). It is the page's, not the 3D canvas's: the canvas in front is
 * see-through, so the word stands behind the people and in front of the sun, sharp at any size, and
 * read out by a screen reader like any other text. A phone without 3D has the same sky and the same word.
 */

/** The word: what it says and in which light. */
export type Word = {
  text: string;
  /** a new id is a new word: it comes in; the same id with other text just changes (a live angle) */
  id: string;
  tone?: "moon" | "gel" | "stop" | "night";
  /** size it for this text instead (a live angle keeps the size of its widest) */
  fit?: string;
  /** a line over it, and one under it on the water */
  over?: ReactNode;
  /** the element's own class and role, for the page around it (a verdict, a count) */
  className?: string;
  /** how it comes in: up out of the water, or slammed down (a count, a verdict) */
  enter?: "rise" | "slam";
  /** say it to a screen reader as it changes */
  live?: boolean;
};

export type BackdropHandle = {
  /** The horizon's height (pixels from the top of the stage) and how far round the camera is (degrees). */
  place(horizon: number, yaw: number): void;
};

/** A text's ink at SAMPLE pixels: how wide, how far above and below its baseline, and how far that is under the top of a line one em tall. */
type Ink = { w: number; up: number; down: number; base: number };
const SAMPLE = 200;
let pen: CanvasRenderingContext2D | null = null;
function inkOf(text: string, font: CSSStyleDeclaration): Ink {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return { w: text.length * SAMPLE * 0.8, up: SAMPLE * 0.75, down: 0, base: SAMPLE * 0.85 };
  pen.font = `${font.fontWeight} ${SAMPLE}px ${font.fontFamily}`;
  const m = pen.measureText(text || " ");
  // (the line's baseline goes by the first font of the family, whichever font has the letters)
  const up = m.fontBoundingBoxAscent ?? SAMPLE * 0.95;
  const down = m.fontBoundingBoxDescent ?? SAMPLE * 0.25;
  return { w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, base: SAMPLE / 2 + (up - down) / 2 };
}

/** The giant word: as wide as the stage lets it be, its ink standing exactly on the horizon, and upside down in the water under it. */
function Giant({ word, room, aside }: { word: Word; room: number; aside: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ px: 120, drop: 102, up: 90 });
  const fit = word.fit ?? word.text;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const css = getComputedStyle(el);
      const ink = inkOf(fit, css);
      // (clientWidth: the page may be turned against the phone, and a turned box still knows its own size)
      const wide = el.clientWidth * 0.9;
      // (a small phone with the standings under the stage: a smaller word, so that the sign over it stays off the page's buttons)
      const tall = Math.max(34, Math.min(room, 300));
      const px = Math.max(16, Math.min((wide / Math.max(1, ink.w)) * SAMPLE, (tall / Math.max(1, ink.up + Math.max(0, ink.down))) * SAMPLE));
      const k = px / SAMPLE;
      const drop = (ink.base + ink.down) * k;
      // (from the ink's own foot to its top: a Chinese character reaches below the line Latin letters stand on)
      const up = (ink.up + Math.max(0, ink.down)) * k;
      setSize((s) => (Math.abs(s.px - px) < 0.5 && Math.abs(s.drop - drop) < 0.5 && Math.abs(s.up - up) < 0.5 ? s : { px, drop, up }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // (the display face may still be on its way: measured again when it's here)
    let gone = false;
    void document.fonts?.ready.then(() => !gone && measure());
    return () => {
      gone = true;
      ro.disconnect();
    };
  }, [fit, room, aside]);
  const style = { right: `${aside * 100}%`, "--px": `${size.px}px`, "--drop": `${size.drop}px`, "--rise": `${size.up}px` } as CSSProperties;
  const letters = <span className="lbs-ink">{word.text}</span>;
  return (
    <div className="lbs-giant" ref={box} style={style}>
      <div className={`lbs-word is-${word.tone ?? "moon"} is-${word.enter ?? "rise"}`} key={word.id}>
        {word.over && <div className="lbs-over">{word.over}</div>}
        <div className={`lbs-letters ${word.className ?? ""}`} aria-live={word.live ? "polite" : undefined}>
          {letters}
        </div>
        <div className="lbs-letters lbs-under" aria-hidden="true">
          {letters}
        </div>
      </div>
    </div>
  );
}

/** A few hundred stars and their dimmer doubles in the water, drawn once on two sheets (they brighten and dim in turn). */
function Stars({ show }: { show: number }) {
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  const on = show > 0.02;
  useEffect(() => {
    if (!on) return;
    [a.current, b.current].forEach((cv, k) => {
      const g = cv?.getContext("2d");
      if (!cv || !g) return;
      const w = (cv.width = 460);
      const h = (cv.height = 1000);
      let seed = 11 + k * 97;
      const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      for (let i = 0; i < 130; i++) {
        const x = next() * w;
        // (thicker overhead, few near the horizon, where the air is bright)
        const y = next() ** 0.8 * h * 0.44;
        const r = 0.5 + next() ** 6 * 1.7;
        const alpha = 0.35 + next() * 0.65;
        g.fillStyle = next() > 0.8 ? "#cfe4ff" : "#ffffff";
        g.globalAlpha = alpha;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        // its double under the horizon: dimmer, drawn out by the ripples
        g.globalAlpha = alpha * 0.42;
        g.beginPath();
        g.ellipse(x, h - y, r * 0.8, r * 2.1, 0, 0, Math.PI * 2);
        g.fill();
      }
    });
  }, [on]);
  if (!on) return null;
  return (
    <div className="lbs-stars" style={{ opacity: show }}>
      <canvas ref={a} />
      <canvas ref={b} />
    </div>
  );
}

/** A name short enough for the sign over the word, which has other things to say on its one line (a Chinese character counts for two letters). */
export function brief(name: string, most = 14) {
  let n = 0;
  let out = "";
  for (const c of name) {
    n += c > "\u2e7f" ? 2 : 1;
    if (n > most) return `${out}…`;
    out += c;
  }
  return name;
}

export function Backdrop({
  hour,
  angle,
  word,
  room,
  aside = 0,
  clear = 0,
  near = 0,
  flood,
  floodTone = "gel",
  handle,
}: {
  hour: Hour;
  /** this bar's angle: the green light of the last ones comes with it */
  angle: number;
  word: Word | null;
  /** how tall the word may be: the sky between whatever is at the top of the screen and the horizon (pixels) */
  room: number;
  /** how much of the width on the right the word leaves alone (a stand comes up there while someone leans) */
  aside?: number;
  /** how much of the top of the screen something is written on: the sun stays under it (pixels) */
  clear?: number;
  /** how near the bar whoever leans is (0 to 1): the game's colour comes up over the water */
  near?: number;
  /** the whole picture in one colour (0 or 1), the game's or a miss's */
  flood: number;
  floodTone?: "gel" | "stop";
  handle?: Ref<BackdropHandle>;
}) {
  const sky = useRef<HTMLDivElement>(null);
  const tide = useRef<HTMLElement>(null);
  const line = useRef(0);
  const up = useRef(near);
  up.current = near;
  /** the tide's edge: from the foot of the screen (0) to just under the horizon (1) */
  const lift = () => {
    const el = tide.current;
    const h = el?.parentElement?.clientHeight ?? 0;
    if (!el || !h) return;
    const k = Math.max(0, Math.min(1, up.current));
    el.style.transform = `translate3d(0, ${(h - k * (h - line.current)).toFixed(1)}px, 0)`;
    el.style.opacity = k > 0 ? "" : "0";
  };
  const far = useRef<HTMLDivElement>(null);
  const type = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  /** the stage's own size, and how big the sun is now (1: as big as the sky has room for) */
  const room0 = useRef({ w: 0, h: 0 });
  const sun = useRef(0);
  const high = useRef({ clear, sun: hour.sun });
  high.current = { clear, sun: hour.sun };
  useLayoutEffect(() => {
    const el = sky.current?.parentElement;
    if (!el) return;
    const fit = () => (room0.current = { w: el.clientWidth, h: el.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useImperativeHandle(
    handle,
    () => ({
      place(horizon, yaw) {
        const y = `translate3d(0, ${horizon.toFixed(1)}px, 0)`;
        line.current = horizon;
        if (sky.current) sky.current.style.transform = y;
        if (type.current) type.current.style.transform = y;
        // (the sun keeps near the middle and only leans a little against the camera: this is a poster, not a map)
        if (far.current) far.current.style.transform = `translate3d(${(-(yaw - 30) * 0.42).toFixed(1)}px, 0, 0)`;
        // the sun's top edge stays under whatever is written at the top of the screen (its size in limbo.css, `--r`)
        const { w, h } = room0.current;
        const tall = Math.min(0.33 * w, 0.21 * h) * (1 + high.current.sun);
        const to = tall > 1 ? Math.max(0.5, Math.min(1, (horizon - high.current.clear) / tall)) : 1;
        sun.current = sun.current ? sun.current + (to - sun.current) * 0.14 : to;
        const s = `scale(${sun.current.toFixed(3)})`;
        if (above.current) above.current.style.transform = s;
        if (below.current) below.current.style.transform = s;
      },
    }),
    [],
  );
  useLayoutEffect(lift, [near]);
  const css = {
    "--sky-top": hour.top,
    "--sky-mid": hour.mid,
    "--sky-low": hour.low,
    "--sky-glow": hour.glow,
    "--sun": hour.sun,
    "--sun-top": hour.sunTop,
    "--sun-low": hour.sunLow,
    "--moon-up": hour.moon,
  } as CSSProperties;
  const aurora = Math.max(0, Math.min(1, (angle - 74) / 12));
  // (as it goes out it keeps the colour it had: somebody going over backwards had the red flash green on its way)
  const lit = useRef(floodTone);
  if (flood > 0) lit.current = floodTone;
  return (
    <div className={`lbs-back is-${word?.tone ?? "moon"}`} style={css}>
      <div className="lbs-sky" ref={sky} aria-hidden="true">
        <i className="lbs-air" />
        <i className="lbs-dusk" />
        <Stars show={hour.stars} />
        {aurora > 0 && (
          <div className="lbs-aurora" style={{ opacity: aurora }}>
            <i />
            <i />
            <i />
          </div>
        )}
        <div className="lbs-far" ref={far}>
          <div className="lbs-above" ref={above}>
            <i className="lbs-sun" />
            <i className="lbs-moon" />
          </div>
          <div className="lbs-below" ref={below}>
            <i className="lbs-sun" />
            <i className="lbs-moon" />
          </div>
        </div>
        <i className="lbs-haze" />
      </div>
      <i className="lbs-tide" ref={tide} aria-hidden="true" />
      <i className={`lbs-flood is-${lit.current}`} style={{ opacity: flood }} aria-hidden="true" />
      <div className="lbs-type" ref={type}>
        {word && <Giant word={word} room={room} aside={aside} />}
      </div>
    </div>
  );
}
