import { ArrowUp, Dices, Eraser, Keyboard, PenLine } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { T } from "../../i18n";
import { EASE, play, reduced } from "../../lib/motion";
import { afterTap, Tick } from "../../lib/tick";
import { paperRgb, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { NoteSays, Who } from "./notes";
import { Paper, type Shade, type Sheet } from "./paper/engine";
import { sheetInk, writeWord } from "./paper/ink";
import { markerReady } from "./paper/marker";
import { drawInk, drawStrokes } from "./paper/scribbled";
import { hasMark, pack, type Point, type Stroke } from "./scribble";
import "./paper/marker-more.css";
import "./write.css";

export type Made = { text: string } | { ink: string } | { random: true };

/** Where the note is on the forehead, in the picture of whoever wears it (scripts/art/postit.py, stuck()). */
const WORN = { x: 0.4975, y: 0.3975, w: 0.4 };
const FLY_MS = 600;
const plain = () => /[?&]paper=flat\b/.test(location.href);

/**
 * Writing somebody's note: a sheet of paper under the thumb, whoever it is for waiting above it. Write or
 * draw on it with a finger, or type, or take a word from the deck; then up it goes, by the button or
 * pulled and flicked, and sticks to their forehead.
 */
export function WriteNote({
  name,
  color,
  paper,
  zh,
  stuck,
  note,
  ink,
  deck,
  onMade,
}: {
  /** whose forehead it is for, and their seat colour */
  name: string;
  color: number;
  paper: PaperColor;
  zh: boolean;
  /** it is on their forehead (the server says so) */
  stuck: boolean;
  note: T | null | undefined;
  ink?: string;
  /** what the deck the words come from is called */
  deck: string;
  onMade: (m: Made) => void;
}) {
  const [how, setHow] = useState<"draw" | "type">("draw");
  const [text, setText] = useState("");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  /** stuck on, and they want to do it again */
  const [redo, setRedo] = useState(false);
  /** how many times the deck has picked: each new note is slapped on */
  const [dealt, setDealt] = useState(0);
  /** on its way up (the paper), before the server has it */
  const [flying, setFlying] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const who = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const hold = useRef<HTMLDivElement>(null);
  const gl = useRef<{ paper: Paper; flat: false } | { ctx: CanvasRenderingContext2D; flat: true } | null>(null);
  const writing = !stuck || redo;
  const ready = how === "draw" ? hasMark(strokes) : !!text.trim();

  /* ---- the sheet ---- */
  const size = useRef({ w: 0, h: 0, nw: 0, nh: 0, x: 0, y: 0 });
  const inked = useRef<ReturnType<typeof sheetInk> | null>(null);
  const live = useRef<Stroke | null>(null);
  /** pulled this far up (px), and which way it leans */
  const pull = useRef({ y: 0, v: 0 });
  const raf = useRef(0);
  const flight = useRef<{ since: number; from: { x: number; y: number; w: number; rz: number }; then: () => void } | null>(null);
  const state = useRef({ how, text, strokes, zh });
  state.current = { how, text, strokes, zh };

  const paint = useCallback(() => {
    const g = gl.current;
    const { w, h, nw, nh, x, y } = size.current;
    if (!g || !w) return;
    const f = flight.current;
    let sheet: Partial<Sheet> & { w: number; h: number };
    let lift = Math.min(1, pull.current.y / 140);
    /** on whoever it is coming down onto */
    let shade: Shade | null = null;
    if (f) {
      const t = Math.min(1, (performance.now() - f.since) / FLY_MS);
      const box = who.current?.getBoundingClientRect();
      const at = root.current?.getBoundingClientRect();
      if (!box || !at) return;
      // most of the way at once; then over the top, and down flat onto the forehead
      const e = 1 - Math.pow(1 - t, 2.6);
      const over = Math.sin(Math.PI * t);
      const to = { x: box.left - at.left + box.width * WORN.x - w / 2, y: h / 2 - (box.top - at.top + box.height * WORN.y), w: box.width * WORN.w };
      const nowW = f.from.w + (to.w - f.from.w) * e;
      // (by the time it is on, it has the shape and the shade of the one in their picture)
      const nowH = nowW * (nh / nw + (0.78 - nh / nw) * e);
      const near = Math.max(0, (t - 0.4) / 0.6);
      sheet = {
        w: nowW,
        h: nowH,
        x: f.from.x + (to.x - f.from.x) * e,
        y: f.from.y + (to.y - f.from.y) * e + over * 40,
        z: over * 80,
        rz: f.from.rz * (1 - e) + over * 0.22 + 0.02 * e,
        rx: -0.4 * over,
        // (its top edge leads and the rest trails, by as much whatever size it is by then)
        bow: { dx: 0, dy: -1, from: -nowH / 2, k: (0.9 * over) / nowH },
        wave: { up: nowH * 0.025 * over, many: 7 / nowH, at: t * 14 },
        dim: 1 - 0.13 * near,
      };
      shade = { x: to.x + 3, y: to.y - 4 - over * 22, w: nowW * 0.96, h: nowH * 0.94, soft: 5 + over * 26, dark: 0.4 * near };
      lift = 1 - t;
      if (t >= 1) {
        const then = f.then;
        flight.current = null;
        requestAnimationFrame(then);
      }
    } else {
      const c = Math.min(nw, nh);
      const s = Math.SQRT1_2;
      sheet = {
        w: nw,
        h: nh,
        x,
        y: y + pull.current.y,
        rz: 0.035 - lift * 0.05,
        rx: -0.16 * lift,
        bow: { dx: 0, dy: -1, from: -nh * 0.1, k: 0.0009 + 0.0022 * lift + Math.max(-0.002, Math.min(0.002, pull.current.v * 0.0012)) },
        curl: { dx: s, dy: -s, at: (nw + nh) * 0.5 * s - c * 0.17, r: c * 0.085, wrap: 1.7 },
      };
    }
    if (g.flat) {
      const { ctx } = g;
      const k = ctx.canvas.width / w;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2 + (sheet.x ?? 0), h / 2 - (sheet.y ?? 0));
      ctx.rotate(-(sheet.rz ?? 0));
      ctx.fillStyle = `rgb(${paperRgb(paper).map((c) => Math.round(c * 255)).join(",")})`;
      ctx.fillRect(-sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h);
      if (inked.current) ctx.drawImage(inked.current.canvas, -sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h);
      return;
    }
    const soft = 10 + lift * 34;
    g.paper.draw([
      { shade: shade ?? { x: (sheet.x ?? 0) + 5 + lift * 8, y: (sheet.y ?? 0) - 8 - lift * 30, w: sheet.w * 0.97, h: sheet.h * 0.96, soft, dark: 0.5 - lift * 0.2 } },
      { sheet: { paper: paperRgb(paper), lamp: 0.35, ink: inked.current, ...sheet } },
    ]);
  }, [paper]);

  /** Put on the sheet what is being written, all of it. */
  const inkAgain = useCallback(() => {
    const { nw, nh } = size.current;
    if (!nw) return;
    const { how: h, text: tx, strokes: ss, zh: z } = state.current;
    const g = gl.current;
    if (g && !g.flat && inked.current) g.paper.drop(inked.current);
    inked.current = sheetInk(nw, nh, Math.min(2, window.devicePixelRatio || 1), (ctx) => {
      if (h === "draw") drawStrokes(ctx, live.current ? [...ss, live.current] : ss, nw);
      else if (tx.trim()) writeWord(ctx, { x: nw * 0.07, y: nh * 0.14, w: nw * 0.86, h: nh * 0.72 }, { zh: tx.trim(), en: tx.trim() }, z);
    });
    paint();
  }, [paint]);

  // the canvas (its own each time: one can't be used again once let go), and everything's size
  useLayoutEffect(() => {
    const at = hold.current;
    if (!at || !writing) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const pg = plain() ? null : Paper.on(canvas);
    const ctx = pg ? null : canvas.getContext("2d");
    gl.current = pg ? { paper: pg, flat: false } : ctx ? { ctx, flat: true } : null;
    if (pg) pg.onRestore = inkAgain;
    const measure = () => {
      const [w, h] = [at.clientWidth, at.clientHeight];
      const slot = face.current?.getBoundingClientRect();
      const box = at.getBoundingClientRect();
      if (!w || !slot) return;
      size.current = { w, h, nw: slot.width, nh: slot.height, x: slot.left - box.left + slot.width / 2 - w / 2, y: h / 2 - (slot.top - box.top + slot.height / 2) };
      if (pg) pg.resize(w, h);
      else {
        canvas.width = w * Math.min(2, window.devicePixelRatio || 1);
        canvas.height = h * Math.min(2, window.devicePixelRatio || 1);
      }
      inkAgain();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(at);
    if (face.current) ro.observe(face.current);
    let on = true;
    void markerReady().then(() => on && inkAgain());
    return () => {
      on = false;
      ro.disconnect();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      flight.current = null;
      gl.current = null;
      inked.current = null;
      pg?.end();
      canvas.remove();
    };
  }, [writing, inkAgain]);
  useEffect(inkAgain, [how, text, strokes, inkAgain]);

  /* ---- writing on it ---- */
  const pen = useRef<{ id: number; at: number } | null>(null);
  const spot = (e: { clientX: number; clientY: number }): Point => {
    const box = face.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * 1000, ((e.clientY - box.top) / box.width) * 1000];
  };
  const down = (e: React.PointerEvent) => {
    if (how !== "draw" || flying || pen.current || !e.isPrimary) return;
    e.preventDefault();
    pen.current = { id: e.pointerId, at: e.timeStamp };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer the page made up: it goes on without */
    }
    live.current = [spot(e)];
    buzz(BUZZ.notch);
    inkAgain();
  };
  const move = (e: React.PointerEvent) => {
    const s = live.current;
    if (!s || pen.current?.id !== e.pointerId) return;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    let far = 0;
    for (const p of all.length ? all : [e.nativeEvent]) {
      const q = spot(p);
      const step = Math.hypot(q[0] - s[s.length - 1][0], q[1] - s[s.length - 1][1]);
      if (step < 4) continue;
      far += step;
      s.push(q);
    }
    if (!far) return;
    const dt = Math.max(8, e.timeStamp - pen.current.at);
    if (dt > 45) {
      sound.squeak(far / dt);
      pen.current.at = e.timeStamp;
    }
    // only what is new goes on the sheet: the whole of it is written again when the finger lifts
    const c = inked.current?.canvas.getContext("2d");
    if (!c || !inked.current) return;
    c.save();
    drawStrokes(c, [s.slice(-Math.max(4, all.length + 3))], size.current.nw);
    c.restore();
    inked.current.touch();
    paint();
  };
  const up = (e: React.PointerEvent) => {
    if (pen.current?.id !== e.pointerId) return;
    pen.current = null;
    const s = live.current;
    live.current = null;
    if (s) setStrokes((all) => [...all, s]);
  };

  /* ---- up it goes ---- */
  const throwIt = useCallback(
    (then: () => void) => {
      const { x, y, nw } = size.current;
      setFlying(true);
      const land = () => {
        sound.stick();
        buzz(BUZZ.ok);
        play(who.current, [{ transform: "none" }, { transform: "scale(1.04, 0.9) translateY(4%)", offset: 0.3 }, { transform: "scale(0.98, 1.04)", offset: 0.65 }, { transform: "none" }], { duration: 380, easing: "ease-out" });
        then();
      };
      sound.flip();
      if (reduced() || !gl.current) return land();
      flight.current = { since: performance.now(), from: { x, y: y + pull.current.y, w: nw, rz: 0.035 }, then: land };
      const go = () => {
        paint();
        if (flight.current) raf.current = requestAnimationFrame(go);
      };
      raf.current = requestAnimationFrame(go);
    },
    [paint],
  );
  /** where they stand while the sheet is under them: once the note is on, they come forward from there */
  const stood = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const el = who.current;
    if (writing) return void (stood.current = el?.getBoundingClientRect() ?? null);
    const from = stood.current;
    stood.current = null;
    if (!el || !from?.width) return;
    const to = el.getBoundingClientRect();
    play(el, [{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 460, easing: EASE.settle });
  });
  /** the sheet is put away, and the pad is clean for another go */
  const putAway = useCallback(() => {
    setFlying(false);
    setRedo(false);
    setStrokes([]);
    setText("");
    pull.current = { y: 0, v: 0 };
  }, []);
  const again = useRef(0);
  useEffect(() => () => window.clearTimeout(again.current), []);
  const stick = () => {
    if (!ready || flying) return;
    const made: Made = how === "draw" ? { ink: pack(strokes) } : { text: text.trim() };
    field.current?.blur();
    throwIt(() => {
      onMade(made);
      // (written over an earlier one: if it says the same, nothing new will come back to say so)
      if (stuck) again.current = window.setTimeout(putAway, 600);
    });
  };
  const dealing = useRef(false);
  const random = () => {
    if (flying) return;
    tick();
    sound.tear();
    dealing.current = true;
    onMade({ random: true });
  };
  // the server has it. (Only when it says something new: the same note comes back with every note anybody
  // else sticks on, and that must not take the sheet from under somebody writing theirs again)
  const says = note ? `${note.zh}|${note.en}` : "";
  useEffect(() => {
    if (!stuck) return;
    if (dealing.current) {
      dealing.current = false;
      setDealt((n) => n + 1);
      sound.stick();
      buzz(BUZZ.ok);
    }
    window.clearTimeout(again.current);
    putAway();
  }, [stuck, says, ink, putAway]);
  // (it never came back: the line dropped. Let them try again)
  useEffect(() => {
    if (!flying) return;
    const id = window.setTimeout(() => {
      setFlying(false);
      pull.current = { y: 0, v: 0 };
      paint();
    }, 4000);
    return () => window.clearTimeout(id);
  }, [flying, paint]);

  /* the button can be pulled too: the sheet comes with it, and a flick or a long pull lets it go */
  const grip = useRef<{ id: number; y: number; last: number; at: number; v: number; moved: boolean } | null>(null);
  const pulled = useRef(false);
  const settle = () => {
    let v = 0;
    const back = () => {
      v = (v - pull.current.y * 0.09) * 0.74;
      pull.current = { y: pull.current.y + v, v: v / 16 };
      if (Math.abs(pull.current.y) < 0.4 && Math.abs(v) < 0.4) pull.current = { y: 0, v: 0 };
      paint();
      if (pull.current.y || v > 0.4) raf.current = requestAnimationFrame(back);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(back);
  };
  const handle = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!ready || flying || grip.current || !e.isPrimary) return;
      grip.current = { id: e.pointerId, y: e.clientY, last: e.clientY, at: e.timeStamp, v: 0, moved: false };
      pulled.current = false;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* it goes on without */
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const g = grip.current;
      if (!g || g.id !== e.pointerId) return;
      const d = g.y - e.clientY;
      if (!g.moved && Math.abs(d) < 8) return;
      g.moved = true;
      const dt = Math.max(1, e.timeStamp - g.at);
      g.v += ((g.last - e.clientY) / dt - g.v) * Math.min(1, dt / 40);
      g.last = e.clientY;
      g.at = e.timeStamp;
      // downwards it only gives a little
      pull.current = { y: d > 0 ? d : d * 0.2, v: g.v };
      paint();
    },
    onPointerUp: (e: React.PointerEvent) => {
      const g = grip.current;
      if (!g || g.id !== e.pointerId) return;
      grip.current = null;
      if (!g.moved) return;
      pulled.current = true;
      const v = e.timeStamp - g.at > 90 ? 0 : g.v;
      if (pull.current.y > 120 || (v > 0.45 && pull.current.y > 12)) stick();
      else settle();
    },
    onPointerCancel: () => {
      grip.current = null;
      settle();
    },
  };

  if (!writing)
    return (
      <div className="pi-write is-done">
        <div className="pi-write-worn" ref={who}>
          <Who color={color} paper={paper} key={dealt} className={dealt ? "is-dealt" : ""}>
            <NoteSays note={note} ink={ink} zh={zh} both />
          </Who>
        </div>
        <p className="pi-write-says">
          <strong>{zh ? `贴好了，${name} 自己看不到` : `Stuck on. ${name} can't see it`}</strong>
        </p>
        <div className="pi-write-tools">
          <button type="button" className="pi-tool" onClick={() => (tick(), afterTap(() => setRedo(true)))}>
            <PenLine aria-hidden="true" />
            {zh ? "重新写" : "Write another"}
            <Tick />
          </button>
          <button type="button" className="pi-tool" onClick={random}>
            <Dices aria-hidden="true" />
            {zh ? "随机换一个" : "Pick another for me"}
            <Tick />
          </button>
        </div>
      </div>
    );

  return (
    <div className="pi-write" ref={root} style={{ "--paper": `rgb(${paperRgb(paper).map((c) => Math.round(c * 255)).join(" ")})` } as CSSProperties}>
      <div className="pi-write-who" ref={who}>
        <Who color={color} paper={paper} bare />
      </div>
      <div
        className={`pi-write-face ${how === "type" ? "is-typing" : ""}`}
        ref={face}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label={zh ? `${name} 的便利贴` : `${name}'s note`}
      >
        {how === "draw" && !strokes.length && !live.current && !flying && <span className="pi-write-hint">{zh ? "用手指写，画也行" : "Write or draw with your finger"}</span>}
        {how === "type" && !text && <span className="pi-write-hint">{zh ? "比如：孙悟空" : "e.g. Pikachu"}</span>}
      </div>
      <div className="pi-write-sheet" ref={hold} aria-hidden="true" />
      {how === "type" && (
        <input
          ref={field}
          className="pi-write-field"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && stick()}
          maxLength={24}
          enterKeyHint="done"
          autoComplete="off"
          autoFocus
          placeholder={zh ? "人物、动物、东西都行" : "A person, an animal, a thing"}
          aria-label={zh ? "便利贴上写什么" : "What the note says"}
        />
      )}
      <div className="pi-write-tools">
        {how === "draw" ? (
          <button
            type="button"
            className="pi-tool"
            onClick={() => {
              tick();
              // (at once, inside the tap: only then does an iPhone bring the keyboard up)
              setHow("type");
            }}
          >
            <Keyboard aria-hidden="true" />
            {zh ? "打字" : "Type it"}
            <Tick />
          </button>
        ) : (
          <button
            type="button"
            className="pi-tool"
            onClick={() => {
              tick();
              afterTap(() => setHow("draw"));
            }}
          >
            <PenLine aria-hidden="true" />
            {zh ? "手写" : "By hand"}
            <Tick />
          </button>
        )}
        <button type="button" className="pi-tool" onClick={random} title={deck}>
          <Dices aria-hidden="true" />
          {zh ? "随机来一个" : "Pick for me"}
          <Tick />
        </button>
        {how === "draw" && strokes.length > 0 && (
          <button
            type="button"
            className="pi-tool is-wipe"
            aria-label={zh ? "擦掉" : "Wipe it"}
            onClick={() => {
              tick();
              afterTap(() => setStrokes([]));
            }}
          >
            <Eraser aria-hidden="true" />
            <span>{zh ? "擦掉" : "Wipe"}</span>
            <Tick />
          </button>
        )}
      </div>
      <button
        type="button"
        className="btn btn-primary btn-lg btn-block pi-write-go"
        disabled={!ready || flying}
        {...handle}
        onClick={() => {
          if (pulled.current) pulled.current = false;
          else stick();
        }}
      >
        <ArrowUp size={20} strokeWidth={2.8} aria-hidden="true" />
        {zh ? `贴到 ${name} 额头上` : `Stick it on ${name}`}
        <Tick />
      </button>
    </div>
  );
}

/** (for the reveal) what a note says, on a sheet w by h */
export function noteInk(w: number, h: number, note: T | null | undefined, ink: string | undefined, zh: boolean) {
  return sheetInk(w, h, Math.min(2, window.devicePixelRatio || 1), (ctx) => {
    if (ink) drawInk(ctx, ink, w);
    else if (note) writeWord(ctx, { x: w * 0.07, y: h * 0.13, w: w * 0.86, h: h * 0.74 }, note, zh);
  });
}
