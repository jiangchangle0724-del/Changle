import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { T } from "../../i18n";
import { seatArt } from "../../games/rogueArt";
import { confetti } from "../../lib/confetti";
import { play, reduced } from "../../lib/motion";
import { afterTap, feelOn, Tick, type Feel } from "../../lib/tick";
import { useBackCloses } from "../../router";
import { Button } from "../../ui/Button";
import { paperHex, paperRgb, warm, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { ASK, NoteCard, NoteSays, Who } from "./notes";
import { useOver } from "./over";
import { Paper, type Ink, type Sheet } from "./paper/engine";
import { line, sheetInk } from "./paper/ink";
import { markerReady } from "./paper/marker";
import { noteInk } from "./WriteNote";
import "./reveal.css";

const WORN = { x: 0.4975, y: 0.3975, w: 0.4 };
/** the same on whoever is up, who wears it a size bigger (net.css, .pi-spot) */
const BIG = { x: 0.4968, y: 0.3548, w: 0.512 };
/** pulled this far of its way, it goes the rest by itself */
const LOOSE = 0.3;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where the note ends up on a screen w by h: in the middle, or on a phone held sideways on its left. */
function ends(w: number, h: number) {
  const wide = w > h * 1.3 && h < 620;
  return wide ? { big: Math.min(w * 0.44, 460, (h * 0.8) / 0.8), x: -w * 0.23, y: 0 } : { big: Math.min(w * 0.84, 380, h * 0.56), x: 0, y: h * 0.07 };
}

/**
 * They got it: their own note, on their own forehead, for them to take off. It comes with the finger,
 * turning over on the way, and lands in front of them with the word on it.
 */
export function Reveal({ from, color, paper, note: said, ink, by, title, zh, onDone, onNotYet }: { /** where they stand on the page behind */ from?: RefObject<DOMRect | null>; color: number; paper: PaperColor; note: T | null | undefined; ink?: string; /** who wrote it */ by?: string; /** what it says over them, when it isn't their own phone */ title?: string; zh: boolean; onDone: () => void; /** they hadn't said it: offered until the note is off */ onNotYet?: () => void }) {
  // (the same words come anew with everything anybody at the table does: only other words start it over)
  const [zhSaid, enSaid] = [said?.zh, said?.en];
  const note = useMemo<T | null>(() => (zhSaid === undefined || enSaid === undefined ? null : { zh: zhSaid, en: enSaid }), [zhSaid, enSaid]);
  const root = useRef<HTMLDivElement>(null);
  const who = useRef<HTMLDivElement>(null);
  const hold = useRef<HTMLDivElement>(null);
  const bits = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  /** no WebGL, or less motion: a plain note instead of the live one */
  const [plain, setPlain] = useState(() => reduced() || /[?&]paper=flat\b/.test(location.href));
  const gl = useRef<{ paper: Paper; front: Ink; back: Ink; w: number; h: number } | null>(null);
  const p = useRef(0);
  const worn = useRef(WORN);
  const raf = useRef(0);
  /** which way it is going by itself */
  const going = useRef<0 | 1 | null>(null);
  const opened = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  useBackCloses(true, () => done.current());
  useEffect(() => warm(seatArt(color, "cheer")), [color]);

  const draw = useCallback(() => {
    const g = gl.current;
    const box = who.current?.getBoundingClientRect();
    if (!g || !box) return;
    const { w, h } = g;
    const t = Math.max(0, Math.min(1, p.current));
    // it comes away from the bottom first, then turns over on its way to the middle
    const off = Math.min(1, t / 0.28);
    const go = ease(Math.max(0, (t - 0.12) / 0.88));
    const to = ends(w, h);
    const on = worn.current;
    const from = { x: box.left + box.width * on.x - w / 2, y: h / 2 - (box.top + box.height * on.y), w: box.width * on.w };
    const sw = mix(from.w, to.big, go);
    const angle = Math.PI * go;
    const face = angle < Math.PI / 2;
    const loose = Math.sin(Math.PI * Math.min(1, t * 1.05));
    const sh = sw * 0.8;
    const sheet: Sheet = {
      w: sw,
      h: sh,
      x: mix(from.x, to.x, go),
      y: mix(from.y, to.y, go) + loose * 24,
      z: loose * 90,
      ry: face ? angle : angle - Math.PI,
      rz: mix(0.02, -0.035, go) + loose * 0.08,
      paper: paperRgb(paper),
      lamp: 0.32,
      ink: face ? g.front : g.back,
      bow: { dx: 0, dy: -1, from: -sh * 0.3, k: ((0.0016 + 0.005 * loose * off) * 300) / sw },
      ...(t >= 1 ? { curl: { dx: Math.SQRT1_2, dy: -Math.SQRT1_2, at: (sw + sh) * 0.5 * Math.SQRT1_2 - sh * 0.16, r: sh * 0.08, wrap: 1.6 } } : {}),
    };
    g.paper.draw([{ shade: { x: (sheet.x ?? 0) + 6 + loose * 10, y: (sheet.y ?? 0) - 10 - loose * 34, w: sw * Math.max(0.12, Math.abs(Math.cos(angle))), h: sh * 0.95, soft: 12 + loose * 30, dark: 0.34 * Math.min(1, t * 4) } }, { sheet }]);
  }, [paper]);

  const finish = useCallback(() => {
    if (opened.current) return;
    opened.current = true;
    setOpen(true);
    buzz(BUZZ.timeUp);
    sound.stick();
    const [w, h] = [root.current?.clientWidth ?? 0, root.current?.clientHeight ?? 0];
    const to = w ? ends(w, h) : null;
    const at = to && { x: 0.5 + to.x / w, y: 0.42 - to.y / h / 2 };
    if (!reduced()) confetti(bits.current, { x: at?.x ?? 0.5, y: at?.y ?? 0.42, count: 150, spread: 110, power: 15, colors: [paperHex(paper), "#f5f4fd", "#4be38f", "#ff5fa2", "#ffb82e"] });
  }, [paper]);

  /** The rest of the way by itself, or back. */
  const run = useCallback(
    (to: 0 | 1) => {
      // (a tap on the button is a tap on the screen as well)
      if (going.current === to) return;
      cancelAnimationFrame(raf.current);
      if (plain || !gl.current) {
        if (to) finish();
        return;
      }
      if (to) sound.flip();
      going.current = to;
      let was = performance.now();
      const step = (now: number) => {
        const dt = Math.min(48, now - was);
        was = now;
        p.current += to ? dt / 620 : -dt / 260;
        const end = to ? p.current >= 1 : p.current <= 0;
        if (end) {
          p.current = to;
          going.current = null;
        }
        draw();
        if (end && to) return finish();
        if (!end) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [draw, finish, plain],
  );

  useLayoutEffect(() => {
    const at = hold.current;
    if (!at || plain) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const pg = Paper.on(canvas);
    if (!pg) {
      canvas.remove();
      setPlain(true);
      return;
    }
    const measure = () => {
      const [w, h] = [at.clientWidth, at.clientHeight];
      if (!w) return;
      pg.resize(w, h);
      const { big } = ends(w, h);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      gl.current = { paper: pg, w, h, front: sheetInk(big, big * 0.8, dpr, (ctx) => line(ctx, ASK.en, big / 2, big * 0.42, big * 0.5)), back: noteInk(big, big * 0.8, note, ink, zh) };
      draw();
    };
    measure();
    pg.onRestore = measure;
    const ro = new ResizeObserver(measure);
    ro.observe(at);
    let on = true;
    void markerReady().then(() => on && measure());
    // (the picture of them may still be on its way: where the forehead is, is known by then)
    const id = window.setTimeout(measure, 350);
    return () => {
      on = false;
      window.clearTimeout(id);
      ro.disconnect();
      cancelAnimationFrame(raf.current);
      going.current = null;
      gl.current = null;
      pg.end();
      canvas.remove();
    };
  }, [plain, note, ink, zh, draw]);

  // they come forward from where they stood, and the note on their forehead with them (moved by hand, picture
  // by picture: an animation of the browser's own runs ahead of the canvas the note is drawn on)
  useLayoutEffect(() => {
    const el = who.current;
    const was = from?.current;
    if (!el || !was?.width || reduced()) return;
    const to = el.getBoundingClientRect();
    const since = performance.now();
    let id = 0;
    el.style.transformOrigin = "0 0";
    const step = () => {
      const t = Math.min(1, (performance.now() - since) / 520);
      const left = Math.pow(1 - t, 3.4);
      worn.current = { x: mix(WORN.x, BIG.x, left), y: mix(WORN.y, BIG.y, left), w: mix(WORN.w, BIG.w, left) };
      el.style.transform = t < 1 ? `translate(${(was.left - to.left) * left}px, ${(was.top - to.top) * left}px) scale(${1 + (was.width / to.width - 1) * left})` : "";
      draw();
      if (t < 1) id = requestAnimationFrame(step);
    };
    step();
    return () => {
      cancelAnimationFrame(id);
      worn.current = WORN;
      el.style.transform = "";
    };
    // (once, as it opens)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Seen: it clears away, and the game is behind it. */
  const leave = () => {
    const a = play(root.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-in", fill: "forwards" });
    if (a) a.onfinish = () => done.current();
    else done.current();
  };

  useOver();
  // a keyboard, or a screen reader, is on the one button there is; Escape puts the whole thing away
  const press = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = press.current ?? root.current?.querySelector<HTMLElement>(".pi-reveal-foot button");
    el?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && done.current();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // nobody is kept waiting for ever: it turns over by itself, and later puts itself away
  useEffect(() => {
    const id = window.setTimeout(() => (open ? leave() : run(1)), 9000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, run]);

  // an iPhone's finger feels the glue give (lib/tick): it lies over everything until the note is off
  const feel = useRef<Feel | null>(null);
  useEffect(() => {
    if (open || plain || !root.current) return;
    const it = (feel.current = feelOn(root.current));
    it?.mode("drag");
    return () => {
      it?.stop();
      feel.current = null;
    };
  }, [open, plain]);
  const grip = useRef<{ id: number; from: number; x: number; y: number; last: number; at: number; v: number; moved: boolean; gave: number } | null>(null);
  const far = (e: React.PointerEvent, g: { x: number; y: number }) => Math.hypot(e.clientX - g.x, e.clientY - g.y);
  // (over everything: inside the frame, on a phone held sideways, it would only cover the page's column)
  return createPortal(
    <div
      className={`pi-reveal ${open ? "is-open" : ""}`}
      ref={root}
      style={{ "--gel": "var(--gel-lemon)" } as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label={zh ? "撕下来看看" : "Take it off and look"}
      onPointerDown={(e) => {
        if (open || !e.isPrimary || grip.current) return;
        // (caught on its way back: it stays with the finger)
        if (going.current === 1) return;
        cancelAnimationFrame(raf.current);
        going.current = null;
        grip.current = { id: e.pointerId, from: p.current, x: e.clientX, y: e.clientY, last: 0, at: e.timeStamp, v: 0, moved: false, gave: 0 };
      }}
      onPointerMove={(e) => {
        const g = grip.current;
        if (!g || g.id !== e.pointerId || open || plain) return;
        const d = far(e, g);
        if (!g.moved && d < 8) return;
        if (!g.moved) sound.slide(1);
        g.moved = true;
        const dt = Math.max(1, e.timeStamp - g.at);
        g.v += ((d - g.last) / dt - g.v) * Math.min(1, dt / 40);
        g.last = d;
        g.at = e.timeStamp;
        p.current = Math.min(0.92, g.from + d / 300);
        draw();
        // (its glue: a bit at a time, until it would come off by itself)
        const gives = Math.min(4, Math.floor(p.current / (LOOSE / 4)));
        if (gives > g.gave) {
          sound.give(gives / 4);
          buzz(gives === 4 ? BUZZ.pass : BUZZ.notch);
          feel.current?.tick(gives === 4 ? 2 : 1);
        }
        g.gave = gives;
      }}
      onPointerUp={(e) => {
        const g = grip.current;
        if (!g || g.id !== e.pointerId || open) return;
        grip.current = null;
        run(!g.moved || p.current > LOOSE || g.v > 0.4 ? 1 : 0);
      }}
      onPointerCancel={() => {
        grip.current = null;
        if (!open) run(0);
      }}
    >
      <p className="pi-reveal-title">{open ? (zh ? "你是……" : "You are…") : (title ?? (zh ? "猜对了！" : "You got it!"))}</p>
      <div className="pi-reveal-who" ref={who}>
        {open ? (
          <img src={seatArt(color, "cheer")} alt="" width={280} height={280} draggable={false} />
        ) : (
          <Who color={color} paper={paper} bare={!plain}>
            <NoteSays note={null} zh={zh} />
          </Who>
        )}
      </div>
      <div className="pi-reveal-sheet" ref={hold} aria-hidden="true" />
      {plain && open && (
        <div className="pi-reveal-plain">
          <NoteCard paper={paper}>
            <NoteSays note={note} ink={ink} zh={zh} both />
          </NoteCard>
        </div>
      )}
      <canvas className="pi-reveal-bits" ref={bits} aria-hidden="true" />
      <div className="pi-reveal-foot">
        {open ? (
          <>
            {by && <p>{zh ? `${by} 写的` : `${by} wrote it`}</p>}
            <Button tone="primary" size="lg" onClick={() => (tick(), afterTap(leave))}>
              {zh ? "好" : "Nice"}
              <Tick />
            </Button>
          </>
        ) : (
          <>
            <button type="button" className="pi-reveal-pull" ref={press} onClick={() => run(1)}>
              {zh ? "把额头上的便利贴撕下来" : "Peel the note off your forehead"}
            </button>
            {onNotYet && (
              // (a tap beside it: the note is still on, so nothing has been given away. The screen itself hears nothing of this finger)
              <button type="button" className="pi-reveal-not" onPointerDown={(e) => e.stopPropagation()} onClick={() => (tick(), afterTap(onNotYet))}>
                {zh ? "点错了，还没猜中" : "Not yet, that was a slip"}
                <Tick />
              </button>
            )}
          </>
        )}
      </div>
      <p className="ui-visually-hidden" role="status">
        {open && note ? (zh ? note.zh : note.en) : ""}
      </p>
    </div>,
    document.body,
  );
}
