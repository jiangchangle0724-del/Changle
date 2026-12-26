import { animate, motion, useMotionValue, useSpring, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { memo, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { speedOf, step, type Speed, type Trail } from "../lib/trail";
import "./PromptDecks.css";

/*
 * A card in the hand, for the decks people swipe through: 我从来没有 on one phone (PromptDecks.tsx), and in 谁干的
 * whatever everyone looks through for something they've done (WhoHand.tsx).
 */

/** Where a card is: moved by the finger, a throw or the way home. The card under it watches its `x`. */
export type Place = { x: MotionValue<number>; y: MotionValue<number>; o: MotionValue<number> };
/** How far (px), or how fast (px/s), a card has to go sideways to leave. */
const FAR = 100;
const FAST = 450;
/** What a button throws with, as a thumb would. */
export const FLICK: Speed = { x: 1500, y: -320 };

export const home = (p: Place, v: Speed = { x: 0, y: 0 }) => {
  animate(p.x, 0, { type: "spring", stiffness: 480, damping: 32, velocity: v.x });
  animate(p.y, 0, { type: "spring", stiffness: 480, damping: 32, velocity: v.y });
};

/** How wide the deck is by now: what a throw is measured against. */
export function useWidth(deck: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    const see = new ResizeObserver(() => setWidth(el.offsetWidth || 340));
    see.observe(el);
    return () => see.disconnect();
  }, [deck]);
  return width;
}

/** Off to one side, as fast as it was thrown; `out` when it can't be seen any more. */
export function away(p: Place, dir: number, v: Speed, width: number, still: boolean, out: () => void) {
  if (still) return void animate(p.o, 0, { duration: 0.15 }).then(out);
  const speed = dir * Math.min(4200, Math.max(700, Math.abs(v.x)));
  animate(p.y, p.y.get() + Math.max(-240, Math.min(240, v.y * 0.2)) + 30, { duration: 0.6, ease: [0.2, 0.7, 0.3, 1] });
  animate(p.x, dir * (window.innerWidth / 2 + width * 0.8), { type: "spring", stiffness: 110, damping: 19, velocity: speed, restDelta: 30, restSpeed: 60 }).then(out);
}

/**
 * One card of the stack. The top one follows the finger both ways, tips toward where it's held and
 * catches the light; as it goes, the one under it comes up, its toy popping out last. Nothing here
 * waits for an animation: a card on its way back can be caught, and the next one thrown while the
 * last is still in the air. A face tapped under it doesn't draw it again: only what's on it does
 * (`what`, and `says` for the rest).
 */
export const Layer = memo(function Layer({
  role,
  place,
  above,
  width,
  fresh,
  can,
  still,
  onThrow,
  onTouch,
  children,
}: {
  role: "up" | "next" | "gone";
  place: Place;
  /** where the card on top of this one is, or was */
  above: Place;
  width: number;
  /** dealt while the game is on: it comes up from below */
  fresh: boolean;
  can: boolean;
  still: boolean;
  /** these two stay the same all game */
  onThrow: (dir: number, v: Speed) => void;
  /** tapped, not thrown */
  onTouch: () => void;
  /** the card, as long as it's the same one */
  what: object;
  says: string;
  children: (toy: MotionStyle) => ReactNode;
}) {
  // 0 on top, 1 under it, 2 not dealt yet; and what's left of that as the card above is pulled away
  const depth = useMotionValue(role !== "next" ? 0 : fresh && !still ? 2 : 1);
  useEffect(() => {
    if (role === "gone") return;
    const to = role === "next" ? 1 : 0;
    if (still) return depth.set(to);
    const run = animate(depth, to, role === "next" ? { type: "spring", stiffness: 260, damping: 30 } : { type: "spring", stiffness: 380, damping: 21 });
    return () => run.stop();
  }, [role, still, depth]);
  const low = useTransform([depth, above.x], ([d, x]: number[]) => d * (1 - 0.85 * Math.min(1, Math.abs(x) / (width * 0.7))));

  // held by its top half it swings one way, by its bottom half the other, as a real card does
  const grip = useRef(1);
  const rotate = useTransform([place.x, low], ([x, d]: number[]) => (x / width) * 14 * grip.current + Math.min(1, d) * 2.2 - 0.6);
  const y = useTransform([place.y, low], ([v, d]: number[]) => v + d * 10);
  const scale = useTransform(low, (d) => 1 - d * 0.035);
  const opacity = useTransform([place.o, low], ([o, d]: number[]) => o * Math.min(1, Math.max(0, 2 - d)));
  const shade = useTransform(low, (d) => Math.max(0, Math.min(1, d)) * 0.34);
  // the toy: flat in the deck, out as the card comes up, a little behind the card as it moves
  const toy: MotionStyle = {
    x: useTransform(place.x, (x) => x * -0.07),
    rotate: useTransform(place.x, (x) => x * 0.03),
    scale: useTransform(low, (d) => 1 - d * 0.5),
    opacity: useTransform(low, (d) => Math.min(1, Math.max(0, (0.75 - d) / 0.5))),
    transformOrigin: "50% 80%",
  };

  const tipX = useSpring(0, { stiffness: 320, damping: 24 });
  const tipY = useSpring(0, { stiffness: 320, damping: 24 });
  const glare = useSpring(0, { stiffness: 260, damping: 30 });
  const glareX = useMotionValue(0);
  const glareY = useMotionValue(0);
  const dragging = useRef(false);
  const from = useRef(0);
  // where the finger came down and went from there, and where the card was then: for a tap (motion's own
  // would make every card a stop for the Tab key, and calls a drag that ends on the card a tap) and a throw
  const trail = useRef<Trail>([]);
  const start = useRef(0);
  const hold = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - box.left) / box.width - 0.5;
    const py = (e.clientY - box.top) / box.height - 0.5;
    glareX.set(px * box.width);
    glareY.set(py * box.height);
    if (still) return;
    tipX.set(py * -9);
    tipY.set(px * 9);
    glare.set(1);
  };
  const letGo = () => {
    tipX.set(0);
    tipY.set(0);
    glare.set(0);
  };
  /** Let go here, this fast: gone, if that's far or fast enough, or back home. */
  const land = (x: number, v: Speed) => {
    const back = Math.sign(v.x) !== Math.sign(x) && Math.abs(v.x) > 250;
    if (!back && (Math.abs(x) > Math.min(FAR, width * 0.3) || (Math.abs(v.x) > FAST && Math.abs(x) > 10))) onThrow(Math.sign(x), v);
    else home(place, v);
  };

  return (
    <motion.div
      className={`pd-layer is-${role}`}
      aria-hidden={role === "up" ? undefined : true}
      style={{ x: place.x, y, rotate, scale, opacity, rotateX: tipX, rotateY: tipY }}
      drag={can ? "x" : false}
      dragMomentum={false}
      onPointerDown={(e) => {
        trail.current = can ? [step(e)] : [];
        start.current = place.x.get();
        if (!can) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (Math.abs(place.x.get()) < 4) grip.current = e.clientY - box.top > box.height * 0.6 ? -1 : 1;
        hold(e);
      }}
      onPointerMove={(e) => {
        if (!can || !(e.buttons || e.pointerType === "touch")) return;
        hold(e);
        if (trail.current.length) trail.current.push(step(e));
      }}
      onPointerUp={(e) => {
        letGo();
        const [at] = trail.current;
        // (a drag that motion saw ends below)
        if (!can || dragging.current || !at) return;
        trail.current.push(step(e));
        const dx = e.clientX - at.x;
        const dy = e.clientY - at.y;
        const v = speedOf(trail.current);
        trail.current = [];
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          // over before the page drew a single frame of it
          place.x.set(start.current + dx);
          land(start.current + dx, v);
        }
        // caught on its way home and let go again without a drag, or just tapped
        else if (Math.abs(place.x.get()) > 0.5) home(place);
        else if (Math.hypot(dx, dy) < 8) onTouch();
      }}
      onPointerCancel={() => {
        trail.current = [];
        letGo();
      }}
      onPointerLeave={letGo}
      onDragStart={() => {
        dragging.current = true;
        place.y.stop();
        from.current = place.y.get();
      }}
      onDrag={(_, info) => place.y.set(from.current + info.offset.y * 0.55)}
      onDragEnd={(e, { velocity }) => {
        dragging.current = false;
        letGo();
        const [at] = trail.current;
        if (at && e.type === "pointerup") {
          // (where the finger is, not where the last frame drew the card)
          const up = step(e as globalThis.PointerEvent);
          const v = speedOf([...trail.current, up]);
          trail.current = [];
          const x = start.current + up.x - at.x;
          place.x.set(x);
          land(x, v);
        } else land(place.x.get(), velocity);
      }}
    >
      {children(toy)}
      <motion.span className="pd-shade" style={{ opacity: shade }} aria-hidden="true" />
      {role === "up" && (
        <span className="pd-glare" aria-hidden="true">
          <motion.i style={{ x: glareX, y: glareY, opacity: glare }} />
        </span>
      )}
    </motion.div>
  );
}, (was, now) => (Object.keys(now) as (keyof typeof now)[]).every((k) => k === "children" || was[k] === now[k]));
