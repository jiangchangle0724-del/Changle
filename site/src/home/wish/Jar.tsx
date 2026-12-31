import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { art } from "../../lib/art";
import { haptic } from "../../lib/homeAudio";
import { reduced } from "../../lib/motion";
import { skin } from "../../lib/skin";
import { afterTap, Tick } from "../../lib/tick";
import { hostHat } from "../../online/table/season";
import { nyeNow } from "../../router";
import { Snowing } from "../../season/Snowing";
import { JarStage, type JarStar } from "./jar/stage";
import { starNote } from "./notes";

/** the table and the glass: on a feast the jar stands on that feast's table, dressed for it (scripts/art/xmas.py, newyear.py) */
const pictures = () => (skin() ? `/art/${skin()}/v1/jar` : "/art/v1/jar");
/** the table's picture has been on this page before: it doesn't come up again each time somebody looks in */
let seen = false;
type Mood = "idle" | "blink" | "left" | "wave" | "cheer" | "dizzy" | "wow" | "point";
const MOODS: Mood[] = ["idle", "blink", "left", "wave", "cheer", "dizzy", "wow", "point"];

export type JarHandle = {
  /** bring out this star, or one that isn't among those `seen` (jar/next.ts); gives which one it is */
  take: (id?: number | null, seen?: readonly number[]) => number | null;
  /** the same for the one somebody came for, once the others have come down */
  arrive: (id: number) => void;
  /** put back what is out */
  home: () => void;
  /** a new star falls in, from this place on the screen */
  drop: (star: JarStar, from?: { x: number; y: number; size: number }) => void;
  /** somebody wants this one */
  cheer: (id: number) => void;
  /** use the phone's own motion: a shake shakes the jar */
  listen: (on: boolean) => void;
  /** where a star flies in, on the screen */
  mouth: () => { x: number; y: number; size: number };
};

/**
 * The jar on its table (jar/stage.ts keeps it alive), 骰子团子 beside it, and the finger: a tap brings a
 * star out, a stroke across the glass stirs them, the one that is out can be carried and thrown back in.
 */
export const Jar = forwardRef<
  JarHandle,
  {
    stars: JarStar[] | null;
    /** what a tap on the jar does, for someone who can't see it */
    label: string;
    /** a star is out (its paper can open) */
    out: number | null;
    backLabel: string;
    /** the glass was tapped, on this star or on none */
    onTap: (id: number | null) => void;
    /** the star that is out was tapped */
    onStar: () => void;
    onOut: (id: number) => void;
    onOff: (id: number) => void;
    onIn: (id: number) => void;
    onShaken: () => void;
    children?: ReactNode;
  }
>(function Jar({ stars, label, out, backLabel, onTap, onStar, onOut, onOff, onIn, onShaken, children }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<JarStage | null>(null);
  const [plain, setPlain] = useState(false);
  /** The table's picture is there. The stars wait for it, though not for long: on a slow line they fall into the jar that is out of focus still. */
  const [laid, setLaid] = useState(() => seen || !!document.querySelector("#shell .jar[data-laid]"));
  const [late, setLate] = useState(false);
  const scene = useRef<HTMLImageElement>(null);
  /** the star somebody came for, asked for before the others were there */
  const awaited = useRef<number | null>(null);
  /** the star is in the hand: its button stays, though its paper has folded away */
  const [held, setHeld] = useState(false);
  const [mood, setMood] = useState<Mood>("idle");
  /** what he wears in the middle of the front page's table, he wears here */
  const [hat] = useState(() => (skin() === "xmas" ? "santa" : hostHat(nyeNow())));
  const moodEnds = useRef(0);
  const says = useRef({ onOut, onOff, onIn, onShaken });
  says.current = { onOut, onOff, onIn, onShaken };

  const over = useRef(0);
  const feel = (m: Mood, ms: number) => {
    setMood(m);
    moodEnds.current = performance.now() + ms;
    // (when nothing moves by itself, his own clock, below, doesn't run either)
    window.clearTimeout(over.current);
    if (reduced() && m !== "wow") over.current = window.setTimeout(() => setMood("idle"), ms);
  };

  useLayoutEffect(() => {
    if (!canvas.current || !box.current) return;
    let taps = 0;
    const s = new JarStage(canvas.current, {
      out: (id) => {
        feel("wow", 1500);
        says.current.onOut(id);
      },
      off: (id) => {
        if (reduced()) setMood("idle");
        says.current.onOff(id);
      },
      in: (id) => says.current.onIn(id),
      touch: (paper, hard) => {
        starNote(paper, hard);
        const now = performance.now();
        if (hard > 0.3 && now - taps > 80) {
          taps = now;
          haptic(3);
        }
      },
      shaken: () => {
        feel("dizzy", 1600);
        says.current.onShaken();
      },
      dark: () => setPlain(true),
    });
    stage.current = s;
    setPlain(!s.alive);
    const el = box.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      // the sky over the jar reaches the top of the page: the stars fall in from there
      const over = Math.max(0, Math.min(320, r.top + window.scrollY));
      el.style.setProperty("--over", `${Math.round(over)}px`);
      s.measure(r.height / 414, r.width, Math.round(over));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => s.glass(img);
    // (after the table: clear glass on a table still out of focus looks wrong, and a slow line is the table's first)
    const front = () => (img.src = `${pictures()}/front.webp`);
    scene.current?.decode().then(front, front);
    if (!reduced()) s.listen(typeof DeviceMotionEvent !== "undefined" && !("requestPermission" in DeviceMotionEvent));
    return () => {
      watch.disconnect();
      s.free();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    let live = true;
    scene.current?.decode().then(
      () => {
        seen = true;
        if (live) setLaid(true);
      },
      () => live && setLate(true),
    );
    const id = window.setTimeout(() => setLate(true), 1500);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, []);
  const filled = useRef(false);
  const fill = () => {
    if (!stars || !stage.current) return;
    stage.current.fill(stars);
    filled.current = true;
    if (awaited.current !== null) stage.current.arrive(awaited.current);
    awaited.current = null;
  };
  useEffect(() => {
    if (laid || late) fill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stars, laid, late]);

  const now = useRef(fill);
  now.current = fill;
  useImperativeHandle(
    ref,
    () => ({
      take: (id, seen) => {
        // (whoever can't wait for the table gets a star all the same)
        if (!filled.current) now.current();
        return stage.current?.take(id, seen) ?? null;
      },
      arrive: (id) => {
        if (filled.current) stage.current?.arrive(id);
        else awaited.current = id;
      },
      home: () => stage.current?.home(),
      drop: (star, from) => {
        stage.current?.drop(star, from);
        feel("cheer", 2400);
      },
      cheer: (id) => {
        stage.current?.cheer(id);
        feel("cheer", 1500);
      },
      listen: (on) => stage.current?.listen(on),
      mouth: () => {
        const r = box.current!.getBoundingClientRect();
        const u = r.height / 414;
        return { x: r.left + r.width / 2, y: r.top - 20 * u, size: 34 * u };
      },
    }),
    [],
  );

  // he blinks, looks at the jar now and then, and waves at someone who only watches
  useEffect(() => {
    if (reduced()) return;
    let n = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden" || performance.now() < moodEnds.current) return;
      n++;
      setMood((m) => {
        if (m !== "idle") return "idle";
        if (n % 11 === 0) return "wave";
        return n % 5 === 0 ? "left" : n % 3 === 0 ? "blink" : "idle";
      });
      if (n % 3 === 0 && n % 5 && n % 11) window.setTimeout(() => setMood((m) => (m === "blink" ? "idle" : m)), 160);
    }, 1100);
    // (his other faces, once the page has settled)
    const later = window.setTimeout(() => MOODS.forEach((m) => (new Image().src = art("mascot", m))), 1800);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(later);
    };
  }, []);

  // ---- a finger on the glass ----
  const press = useRef<{ x: number; y: number; moved: boolean; star: number | null } | null>(null);
  const tapped = useRef<number | null | undefined>(undefined);
  const glass = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button) return;
      // (a finger holds on to what it came down on by itself, and its tap has to reach the tick in there)
      if (e.pointerType !== "touch") e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { x: e.clientX, y: e.clientY, moved: false, star: stage.current?.star(e.clientX, e.clientY) ?? null };
      stage.current?.press(e.clientX, e.clientY, e.timeStamp);
      haptic(4);
      if (performance.now() > moodEnds.current) feel("left", 900);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (!p) return e.pointerType === "mouse" ? stage.current?.brush(e.clientX, e.clientY) : undefined;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) p.moved = true;
      if (p.moved) stage.current?.draw(e.clientX, e.clientY, e.timeStamp);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      stage.current?.lift(p.moved, e.timeStamp);
      // (a stroke isn't a tap: the click that follows it is let go)
      tapped.current = p.moved ? undefined : p.star;
      if (p.moved) window.setTimeout(() => (tapped.current = undefined), 60);
      skip.current = p.moved;
    },
    onPointerCancel: () => {
      press.current = null;
      stage.current?.lift(false);
    },
    onPointerLeave: () => stage.current?.leave(),
    onClick: () => {
      if (skip.current) {
        skip.current = false;
        return;
      }
      const star = tapped.current ?? null;
      tapped.current = undefined;
      onTap(star);
    },
  };
  const skip = useRef(false);

  // ---- the star that is out, in the hand ----
  const hold = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const star = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button) return;
      if (e.pointerType !== "touch") e.currentTarget.setPointerCapture(e.pointerId);
      hold.current = { x: e.clientX, y: e.clientY, moved: false };
      haptic(5);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current;
      if (!h) return;
      if (!h.moved && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 7) {
        h.moved = true;
        if (stage.current?.grab(e.clientX, e.clientY, e.timeStamp)) setHeld(true);
      }
      if (h.moved) stage.current?.carry(e.clientX, e.clientY, e.timeStamp);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const h = hold.current;
      hold.current = null;
      setHeld(false);
      if (h?.moved) {
        stage.current?.letGo(e.timeStamp);
        skip.current = true;
        window.setTimeout(() => (skip.current = false), 60);
      }
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (hold.current?.moved) stage.current?.letGo(e.timeStamp);
      hold.current = null;
      setHeld(false);
    },
    onClick: () => {
      if (skip.current) return;
      afterTap(onStar);
    },
  };

  return (
    <div className={plain ? "jar is-plain" : "jar"} data-laid={laid || undefined} ref={box}>
      <div className="jar-glow" aria-hidden="true" />
      <img className="jar-scene" ref={scene} src={`${pictures()}/${plain && stars?.length ? "pile" : "scene"}.webp`} alt="" width={1296} height={956} decoding="sync" draggable={false} />
      {plain && !stars?.length && <img className="jar-scene" src={`${pictures()}/front.webp`} alt="" width={1296} height={956} draggable={false} />}
      <span className="jar-shade" aria-hidden="true" />
      <canvas className="jar-stars" ref={canvas} aria-hidden="true" />
      {plain && out !== null && <span className="star-pic jar-star-pic" style={{ ["--n" as string]: stars?.find((s) => s.id === out)?.paper ?? 0 } as CSSProperties} aria-hidden="true" />}
      <span className="jar-motes" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <Snowing />
      <span className="jar-mascot" data-mood={mood}>
        <img src={art("mascot", mood)} alt="" width={300} height={300} decoding="sync" draggable={false} />
        {hat && <img className="jar-hat" src={art("guest", `hat-${hat}`)} alt="" draggable={false} />}
      </span>
      <button type="button" className="jar-glass" data-copy-off aria-label={label} {...glass}>
        <Tick />
      </button>
      {(out !== null || held) && (
        <button type="button" className="jar-star" data-copy-off aria-label={backLabel} {...star}>
          <Tick />
        </button>
      )}
      {children}
    </div>
  );
});
