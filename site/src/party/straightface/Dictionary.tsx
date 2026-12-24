/**
 * The dictionary: 一本正经 is, word for word, one volume of being serious, so everyone is dealt a volume
 * in their own colour with their face on the cover. Only one of them has the meaning printed in it.
 *
 * `DictBook` is the thing itself: how far it is open (0 shut, 1 open) is a motion value, so a finger, a
 * spring or a show can drive it. `usePeek` and `PeekBook` are the one in your hands: press and it opens,
 * slide to open it wider or narrower, let go and it shuts. What is inside is on the page only while it is open.
 */
import { motion, useMotionValue, useMotionValueEvent, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import { displayEms } from "./fit";
import { cue } from "./sounds";
import { THING } from "./things";
import "./dictionary.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** From here on the book lies flat. */
const FLAT = 0.8;
/** Turned this many degrees the cover stands edge-on to the eye (at --dw * 3.4 away, over the page): past it, its back is what you see. */
const EDGE_ON = 80;

export function DictBook({
  p,
  color,
  face,
  title,
  sub,
  children,
  className = "",
  fade = false,
}: {
  /** how far open: 0 to 1 (a little past 1 is fine) */
  p: MotionValue<number>;
  /** whose it is */
  color: string;
  face?: ReactNode;
  title?: ReactNode;
  sub?: ReactNode;
  /** the page; mounted only while the book is open */
  children?: ReactNode;
  className?: string;
  /** standing in a row: the cover is gone once it is open, so it doesn't lie over its neighbour */
  fade?: boolean;
}) {
  // what is printed is on the page only while it can be seen: from a crack on, and gone the moment the falling cover is over it
  const [inside, setInside] = useState(() => p.get() > 0.03);
  useMotionValueEvent(p, "change", (v) => setInside(v > (v < (p.getPrevious() ?? v) ? 0.13 : 0.03)));
  // (in a row it stops upright and fades; in a hand it lies right over, its page a sliver at the left)
  const over = fade ? [-124, -112, -96] : [-168, -162, -154];
  const cover = useTransform(p, [0, 1], [0, over[0]]);
  // the loose leaves come up after the cover, each a little later than the one before
  const leafA = useTransform(p, [0, 0.16, 1], [0, 0, over[1]]);
  const leafB = useTransform(p, [0, 0.34, 1], [0, 0, over[2]]);
  const shade = useTransform(p, [0, 0.55, 0.9], [0.85, 0.28, 0]);
  const tilt = useTransform(p, [0, FLAT], [10, 0]);
  const y = useTransform(p, [0, 0.4, FLAT], ["0%", "-2.2%", "0%"]);
  const sheen = useTransform(p, [0, 1], ["130%", "-60%"]);
  const gone = useTransform(p, [0.62, 0.94], fade ? [1, 0] : [1, 1]);
  // (a browser is meant to leave the back of it out by itself, and not every Safari does: it would show the front in mirror writing)
  const front = useTransform(p, (v) => (v * -over[0] > EDGE_ON ? "hidden" : "visible"));
  // open, the page is no longer in the 3D box: a browser draws words in one at half their size
  const depth = useTransform(p, (v) => (v >= FLAT ? "none" : "calc(var(--dw) * 3.4)"));
  return (
    <div className={`dict ${className}`} style={vars({ "--dc": color })}>
      <span className="dict-shadow" aria-hidden="true" />
      <motion.div className="dict-space" style={{ perspective: depth }}>
        <motion.div className="dict-tilt" style={{ rotateX: tilt, y }}>
          <span className="dict-back" aria-hidden="true" />
          <span className="dict-block" aria-hidden="true" />
          <div className="dict-page" style={{ backgroundImage: `url(${THING.page})` }}>
            {inside && children}
            <motion.span className="dict-shade" style={{ opacity: shade }} aria-hidden="true" />
          </div>
        </motion.div>
      </motion.div>
      <div className="dict-space is-over">
        <motion.div className="dict-tilt" style={{ rotateX: tilt, y }}>
          <motion.span className="dict-leaf" style={{ rotateY: leafB, opacity: gone }} aria-hidden="true" />
          <motion.span className="dict-leaf" style={{ rotateY: leafA, opacity: gone }} aria-hidden="true" />
          <motion.div className="dict-cover" style={{ rotateY: cover }}>
            {/* (past upright only the inside shows, so fading that is enough; a fade on the cover itself would flatten it) */}
            <motion.span className="dict-inside" style={{ opacity: gone, rotateY: 180 }} aria-hidden="true" />
            <motion.span className="dict-outside" style={{ visibility: front }}>
              <span className="dict-front" style={{ backgroundImage: `url(${THING.cover})` }} />
              <span className="dict-foil" style={{ backgroundImage: `url(${THING.foil})` }} aria-hidden="true" />
              <motion.span className="dict-sheen" style={{ backgroundPositionX: sheen, maskImage: `url(${THING.foil})`, WebkitMaskImage: `url(${THING.foil})` }} aria-hidden="true" />
              {face && <span className="dict-face">{face}</span>}
              {title && (
                <span className="dict-title">
                  <b style={typeof title === "string" ? vars({ "--ems": displayEms(title) }) : undefined}>{title}</b>
                  {sub && <small>{sub}</small>}
                </span>
              )}
            </motion.span>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

/** A book's opening, as a spring that follows whatever is asked of it (at once with reduced motion). */
export function useOpening(start = 0, spring = { stiffness: 190, damping: 25, mass: 0.9 }) {
  const want = useMotionValue(start);
  const soft = useSpring(want, spring);
  const still = reduced();
  return { p: still ? want : soft, to: (v: number) => want.set(v) };
}

/** Held like this, a book is open; a slide of the finger opens it to 1, or down to a crack. */
const HELD = 0.92;
/** A touch this soon after the book came is the end of the one before (the button that dealt it sits in the same place). */
const SETTLE_MS = 520;

type Bind = Pick<HTMLAttributes<HTMLElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture" | "onKeyDown" | "onKeyUp" | "onBlur" | "onContextMenu">;
export type Peek = { p: MotionValue<number>; held: boolean; bind: Bind };

/**
 * Holding a dictionary open. `bind` goes on whatever is held: the cover, and the button under the thumb,
 * which keeps the hand off the words. Press and it opens; slide left and it opens wider, right and it
 * closes to a crack; let go and it falls shut. Space or Enter holds it too. `id`: whose book it is.
 */
export function usePeek(id: string, onFirst?: () => void): Peek {
  const { p, to } = useOpening();
  const [held, setHeld] = useState(false);
  const heldRef = useRef(false);
  const from = useRef<number | null>(null);
  const seen = useRef<string | null>(null);
  const came = useRef(0);
  const late = useRef(0);
  const first = useRef(onFirst);
  first.current = onFirst;

  const shut = () => {
    window.clearTimeout(late.current);
    from.current = null;
    if (!heldRef.current) return;
    heldRef.current = false;
    setHeld(false);
    to(0);
    cue.shutBook();
    haptic(12);
  };
  const open = () => {
    window.clearTimeout(late.current);
    if (heldRef.current) return;
    const wait = came.current + SETTLE_MS - performance.now();
    if (wait > 0) {
      late.current = window.setTimeout(open, wait);
      return;
    }
    heldRef.current = true;
    setHeld(true);
    to(HELD);
    cue.openBook();
    haptic(8);
    if (seen.current !== id) {
      seen.current = id;
      first.current?.();
    }
  };

  // another one's book: shut, and not to be opened by the tap that passed it on
  useEffect(() => {
    came.current = performance.now();
    return shut;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // the page goes away (another app, a call, the screen locking) while a finger is still down: shut it
  const shutRef = useRef(shut);
  shutRef.current = shut;
  useEffect(() => {
    const away = () => shutRef.current();
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
    };
  }, []);

  // nobody has touched it for a while: the corner of the cover lifts and falls, once in a few seconds
  useEffect(() => {
    if (!id || reduced()) return;
    const tick = window.setInterval(() => {
      if (heldRef.current || seen.current === id) return;
      to(0.1);
      window.setTimeout(() => !heldRef.current && to(0), 320);
    }, 2600);
    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return {
    p,
    held,
    bind: {
      onPointerDown: (e) => {
        if (e.button) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* a pointer the browser no longer knows: the leave below still shuts it */
        }
        from.current = e.clientX;
        open();
      },
      onPointerMove: (e) => {
        if (from.current === null || !heldRef.current) return;
        to(Math.min(1.04, Math.max(0.3, HELD + (from.current - e.clientX) / 300)));
      },
      onPointerUp: shut,
      onPointerCancel: shut,
      onLostPointerCapture: shut,
      onKeyDown: (e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) open();
      },
      onKeyUp: shut,
      onBlur: shut,
      onContextMenu: (e) => e.preventDefault(),
    },
  };
}

/** Where something lies on the page, whatever is moving it there. */
function topOf(el: HTMLElement): number {
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y;
}

/**
 * How near the eyes a book can come: as wide as there is room for between the bar at the top and the button
 * that holds it open. `w`: its width there; `k`: how much smaller it lies on the table; `y`: how far up or
 * down it has to come. (Sideways the button is beside it, and it is as large as it gets already.)
 */
function useNear() {
  const ref = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState({ w: 0, k: 1, y: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w0 = el.offsetWidth;
      const mid = topOf(el) + el.offsetHeight / 2;
      const grip = document.querySelector<HTMLElement>(".btn.peek-grip");
      const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 56) + window.scrollY + 8;
      const end = grip ? topOf(grip) - 14 : 0;
      const w = Math.min(window.innerWidth * 0.8, 360, (end - top) * 0.75);
      if (!w0 || end < mid || w < w0 * 1.04) return setNear({ w: w0, k: 1, y: 0 });
      const h = (w * 2) / 3;
      setNear({ w, k: w0 / w, y: Math.max(top + h, Math.min(end - h, mid)) - mid });
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    eye.observe(document.documentElement);
    return () => eye.disconnect();
  }, []);
  return { ref, ...near };
}

/** The book in your hands: its cover can be held, like the button that says so. Open, it comes up to your eyes. */
export function PeekBook({ peek, color, face, title, sub, label, children }: { peek: Peek; color: string; face?: ReactNode; title?: ReactNode; sub?: ReactNode; /** for a screen reader */ label: string; children: ReactNode }) {
  // it moves over a little as it opens, so there is an open cover to see at the left
  const x = useTransform(peek.p, [0, FLAT], [0, 16]);
  // (laid out at the size it is read at, and small while it lies there: drawn the other way round, the words would be soft)
  const near = useNear();
  const scale = useTransform(peek.p, [0, FLAT], [near.k, 1]);
  const y = useTransform(peek.p, [0, FLAT], [0, near.y]);
  return (
    <button ref={near.ref} type="button" className={`peek-hold ${peek.held ? "is-held" : ""}`} aria-pressed={peek.held} aria-label={label} {...peek.bind}>
      <motion.span className="peek-move" style={{ x, y, scale, ...(near.w ? vars({ "--near": `${near.w}px` }) : {}) }}>
        <DictBook p={peek.p} color={color} face={face} title={title} sub={sub}>
          {children}
        </DictBook>
      </motion.span>
    </button>
  );
}
