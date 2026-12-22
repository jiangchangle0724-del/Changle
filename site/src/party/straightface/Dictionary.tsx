/**
 * The dictionary: 一本正经 is, word for word, one volume of being serious, so everyone is dealt a volume
 * in their own colour with their face on the cover. Only one of them has the meaning printed in it.
 *
 * `DictBook` is the thing itself: how far it is open (0 shut, 1 open) is a motion value, so a finger, a
 * spring or a show can drive it. `PeekBook` is the one in your hands: press and it opens, slide to open it
 * wider or narrower, let go and it shuts. What is inside is on the page only while it is open.
 */
import { motion, useMotionValue, useMotionValueEvent, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import { cue } from "./sounds";
import { THING } from "./things";
import "./dictionary.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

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
  const [inside, setInside] = useState(() => p.get() > 0.03);
  useMotionValueEvent(p, "change", (v) => setInside(v > 0.03));
  const cover = useTransform(p, [0, 1], [0, -124]);
  // the loose leaves come up after the cover, each a little later than the one before
  const leafA = useTransform(p, [0, 0.16, 1], [0, 0, -112]);
  const leafB = useTransform(p, [0, 0.34, 1], [0, 0, -96]);
  const shade = useTransform(p, [0, 0.55, 1], [0.85, 0.28, 0]);
  const lift = useTransform(p, [0, 0.5, 1], [0, 1, 0.6]);
  const tilt = useTransform(p, [0, 1], [10, 0]);
  const sheen = useTransform(p, [0, 1], ["130%", "-60%"]);
  const y = useTransform(lift, (v) => `${v * -2.2}%`);
  const gone = useTransform(p, [0.62, 0.94], fade ? [1, 0] : [1, 1]);
  return (
    <div className={`dict ${className}`} style={vars({ "--dc": color })}>
      <span className="dict-shadow" aria-hidden="true" />
      <motion.div className="dict-tilt" style={{ rotateX: tilt, y }}>
        <span className="dict-back" aria-hidden="true" />
        <span className="dict-block" aria-hidden="true" />
        <div className="dict-page" style={{ backgroundImage: `url(${THING.page})` }}>
          {inside && children}
          <motion.span className="dict-shade" style={{ opacity: shade }} aria-hidden="true" />
        </div>
        <motion.span className="dict-leaf" style={{ rotateY: leafB, opacity: gone }} aria-hidden="true" />
        <motion.span className="dict-leaf" style={{ rotateY: leafA, opacity: gone }} aria-hidden="true" />
        <motion.div className="dict-cover" style={{ rotateY: cover }}>
          {/* (past upright only the inside shows, so fading that is enough; a fade on the cover itself would flatten it) */}
          <motion.span className="dict-inside" style={{ opacity: gone, rotateY: 180 }} aria-hidden="true" />
          <span className="dict-front" style={{ backgroundImage: `url(${THING.cover})` }} />
          <span className="dict-foil" style={{ backgroundImage: `url(${THING.foil})` }} aria-hidden="true" />
          <motion.span className="dict-sheen" style={{ backgroundPositionX: sheen, maskImage: `url(${THING.foil})`, WebkitMaskImage: `url(${THING.foil})` }} aria-hidden="true" />
          {face && <span className="dict-face">{face}</span>}
          {title && (
            <span className="dict-title">
              <b>{title}</b>
              {sub && <small>{sub}</small>}
            </span>
          )}
        </motion.div>
      </motion.div>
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
const HELD = 0.9;

/**
 * The book in your hands. Press anywhere on it: the cover comes up; slide left and it opens wider, right
 * and it closes to a crack; let go and it falls shut. Space or Enter holds it too. It never opens by a
 * tap that wasn't meant: a touch shorter than `HOLD_MS` only lifts the corner.
 */
export function PeekBook({
  color,
  face,
  title,
  sub,
  label,
  hint,
  onFirst,
  onHeld,
  children,
}: {
  color: string;
  face?: ReactNode;
  title?: ReactNode;
  sub?: ReactNode;
  /** what the button is called for a screen reader */
  label: string;
  /** what to do, under the book until it has been opened once */
  hint?: ReactNode;
  /** opened for the first time */
  onFirst?: () => void;
  /** opened or shut */
  onHeld?: (held: boolean) => void;
  children: ReactNode;
}) {
  const { p, to } = useOpening();
  const [held, setHeld] = useState(false);
  const from = useRef<{ x: number; w: number } | null>(null);
  const seen = useRef(false);
  const heldRef = useRef(false);

  const open = () => {
    if (heldRef.current) return;
    heldRef.current = true;
    setHeld(true);
    to(HELD);
    cue.openBook();
    haptic(8);
    onHeld?.(true);
    if (!seen.current) {
      seen.current = true;
      onFirst?.();
    }
  };
  const shut = () => {
    if (!heldRef.current) return;
    heldRef.current = false;
    from.current = null;
    setHeld(false);
    to(0);
    cue.shutBook();
    haptic(12);
    onHeld?.(false);
  };
  const shutRef = useRef(shut);
  shutRef.current = shut;

  // the page goes away (another app, a call, the screen locking) while a finger is still down: shut it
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
    if (held || seen.current || reduced()) return;
    const id = window.setInterval(() => {
      if (heldRef.current || seen.current) return;
      to(0.1);
      window.setTimeout(() => !heldRef.current && to(0), 320);
    }, 2600);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held]);

  return (
    <div className="peek">
      <button
        type="button"
        className={`peek-hold ${held ? "is-held" : ""}`}
        aria-pressed={held}
        aria-label={label}
        onPointerDown={(e) => {
          if (e.button) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* a pointer the browser no longer knows: the leave below still shuts it */
          }
          from.current = { x: e.clientX, w: e.currentTarget.getBoundingClientRect().width || 280 };
          open();
        }}
        onPointerMove={(e) => {
          const f = from.current;
          if (!f || !heldRef.current) return;
          to(Math.min(1.04, Math.max(0.3, HELD + (f.x - e.clientX) / (f.w * 1.1))));
        }}
        onPointerUp={shut}
        onPointerCancel={shut}
        onLostPointerCapture={shut}
        onKeyDown={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          open();
        }}
        onKeyUp={shut}
        onBlur={shut}
        onContextMenu={(e) => e.preventDefault()}
      >
        <DictBook p={p} color={color} face={face} title={title} sub={sub}>
          {children}
        </DictBook>
      </button>
      {hint && <p className={`peek-hint ${held ? "is-away" : ""}`}>{hint}</p>}
    </div>
  );
}
