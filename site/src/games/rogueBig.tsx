/**
 * The card just drawn, big, in front of the table (Dec 22). It leaves from wherever the finger let go of
 * it, turns over in the air and stops in the middle of the screen; then the actor jumps up out of its
 * window and the words land. It leans with a finger. When it is done it goes back to the table: onto
 * the pile, or down to the hand of whoever keeps it.
 */
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, type Transition } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ruleFor, type Card } from "../data/rogue13";
import { usePenaltyText, useStore } from "../store";
import { RANK_COLOR } from "./rogueArt";
import type { Spot } from "./rogueDeck";
import { CardBack, CardFace, useHouse } from "./rogueCards";
import { stingOf, type Sting } from "./rogueSounds";

/** How long until the card has turned over, and until its words are down (ms): what sound and the next step wait on. */
export const TURN_MS = 430;
export const LANDED_MS = 760;

type Flight = { from: Spot | null; to: Spot | null; mid: { x: number; y: number }; /** how big the screen is drawn (the big screen's stage is scaled to the TV) */ k: number; w: number };

/** From a spot on the page to an offset from the big card's own place. */
const offset = (s: Spot, f: Flight) => ({ x: (s.x - f.mid.x) / f.k, y: (s.y - f.mid.y) / f.k, scale: s.w / f.w });

const FLY: Transition = { type: "spring", stiffness: 190, damping: 21, mass: 0.9 };

export function BigCard({ card, from, to, say, act, below, onTap, max = 380 }: { card: (Card & { key: string }) | null; /** where the finger let go of it */ from: Spot | null; /** where it goes when it leaves */ to: () => Spot | null; say?: ReactNode; /** another scene on it than its rule's own */ act?: string; /** what stands under it (a clock running down) */ below?: ReactNode; onTap?: () => void; /** how wide it may be, in px (the big screen has room for more) */ max?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // as big as there is room for (its own size, not how it is drawn: the page may still be growing into
    // place), with a tenth of its width to spare at the top, where the picture leans out
    const size = () => setWidth(Math.round(Math.max(120, Math.min(el.offsetWidth * 0.78, (el.offsetHeight - 14) / 1.5, max))));
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, [max]);
  const [mid, setMid] = useState({ x: 0, y: 0, k: 1 });
  const calm = useReducedMotion();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setMid({ x: r.left + r.width / 2, y: r.top + r.height / 2, k: r.width / Math.max(1, el.offsetWidth) });
  }, [card?.key, width]);
  const leaving = useRef<Spot | null>(null);
  if (card) leaving.current = null;
  else if (!leaving.current) leaving.current = to();
  const f: Flight = { from, to: leaving.current, mid, k: mid.k, w: width };
  return (
    <div ref={box} className={`rgb ${card ? "is-here" : ""}`} aria-live="polite">
      <AnimatePresence custom={f}>
        {card && (
          <motion.div
            key={card.key}
            className="rgb-fly"
            style={{ width }}
            custom={f}
            initial={calm ? { opacity: 0 } : { ...(from ? offset(from, f) : { x: 0, y: 120, scale: 0.3 }), rotateX: from?.tip ?? 0, rotateZ: from?.turn ?? 0 }}
            animate={calm ? { opacity: 1 } : { x: 0, y: 0, scale: 1, rotateX: 0, rotateZ: 0, transition: { ...FLY, rotateX: { duration: 0.3, ease: "easeOut" }, rotateZ: { duration: 0.4, ease: "easeOut" } } }}
            exit="gone"
            variants={{
              gone: (g: Flight) =>
                calm || !g.to
                  ? { opacity: 0, transition: { duration: 0.15 } }
                  : { ...offset(g.to, g), rotateX: g.to.tip, rotateZ: g.to.turn, opacity: [1, 1, 0], transition: { duration: 0.36, ease: [0.5, 0, 0.6, 1], opacity: { duration: 0.36, times: [0, 0.82, 1] } } },
            }}
          >
            <Turning card={card} say={say} act={act} onTap={onTap} calm={!!calm} />
            {below}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The card itself, both sides: over it goes, once; then it can be leaned with a finger. */
function Turning({ card, say, act, onTap, calm }: { card: Card; say?: ReactNode; act?: string; onTap?: () => void; calm: boolean }) {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const house = useHouse();
  const rule = ruleFor(card.rank, house);
  const sting = stingOf(rule);
  const [landed, setLanded] = useState(calm);
  useEffect(() => {
    const id = window.setTimeout(() => setLanded(true), calm ? 0 : TURN_MS - 70);
    return () => window.clearTimeout(id);
  }, [calm]);
  // it leans toward a finger (or a mouse) on it, and its layers slide over each other
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const sx = useSpring(lx, { stiffness: 170, damping: 16 });
  const sy = useSpring(ly, { stiffness: 170, damping: 16 });
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const put = () => {
      el.current?.style.setProperty("--lx", sx.get().toFixed(3));
      el.current?.style.setProperty("--ly", sy.get().toFixed(3));
    };
    const a = sx.on("change", put);
    const b = sy.on("change", put);
    return () => {
      a();
      b();
    };
  }, [sx, sy]);
  const lean = (e: PointerEvent<HTMLDivElement>) => {
    if (calm) return;
    const r = e.currentTarget.getBoundingClientRect();
    lx.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
    ly.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
  };
  const even = () => {
    lx.set(0);
    ly.set(0);
  };
  return (
    <div ref={el} className={`rgb-card ${landed ? "is-down" : ""} is-${sting ?? "power"}`} style={{ "--rc": RANK_COLOR[card.rank] } as CSSProperties} onPointerDown={lean} onPointerMove={lean} onPointerUp={even} onPointerLeave={even} onPointerCancel={even} onClick={onTap}>
      <i className="rgb-glow" />
      <motion.div className="rgb-over" initial={calm ? false : { rotateY: -180 }} animate={{ rotateY: 0 }} transition={{ duration: TURN_MS / 1000, ease: [0.45, 0.05, 0.35, 1] }}>
        <div className="rgb-side is-back" aria-hidden="true">
          <CardBack />
        </div>
        <div className="rgb-side">
          <CardFace rank={card.rank} suit={card.suit} lang={lang} custom={custom} say={say} act={act} pop />
        </div>
      </motion.div>
      {landed && !calm && <Burst sting={sting} />}
    </div>
  );
}

/** The card lands: sparks in its own colour, gold for the king, a ring for the ace, three for the whole table. */
function Burst({ sting }: { sting: Sting | null }) {
  const n = sting === "king" ? 22 : 14;
  return (
    <span className={`rgb-burst is-${sting ?? "power"}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ "--a": `${(i * 360) / n + (i % 2) * 7}deg`, "--far": 0.82 + ((i * 37) % 10) / 22, "--d": `${(i % 4) * 22}ms`, "--s": 0.7 + ((i * 13) % 7) / 10 } as CSSProperties} />
      ))}
      {(sting === "whip" || sting === "wave" || sting === "king") && Array.from({ length: sting === "wave" ? 3 : 1 }, (_, i) => <b key={i} style={{ "--d": `${i * 150}ms` } as CSSProperties} />)}
    </span>
  );
}
