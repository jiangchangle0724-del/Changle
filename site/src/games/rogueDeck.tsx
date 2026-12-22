/**
 * The middle of 流氓十三张's table (Dec 22): the deck lying on the velvet and the cards played beside it,
 * face up. The top card is taken with a finger: it comes up off the table and turns to face you as it is
 * pulled, exactly as far as the finger has gone; let go past the mark and it is drawn (Steve, 11-21:
 * 「往下滑抽牌松手后才能看到牌」), let go early and it springs back. While a finger is on it the page stays
 * put. A tap lifts it a little to show the way. Enter or space draws for a keyboard, and the screen's
 * own 抽牌 button calls `take`.
 */
import { animate as run, useMotionValue, useReducedMotion, useTransform, motion, type AnimationPlaybackControls } from "motion/react";
import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Card } from "../data/rogue13";
import { haptic, sfx } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { CardBack, CardFace } from "./rogueCards";

/** Where a card is on the page: its middle, how wide, how far laid back, and turned. The big card starts and ends at one of these. */
export type Spot = { x: number; y: number; w: number; tip: number; turn: number };

/** How far a card lying on the table is laid back, in degrees (the table's own, rogueTable.tsx). */
export const FLAT = 43;
/** How far the top card is pulled before it is drawn (px), and the flick (px/ms) that counts as the same. */
const PULL = 70;
const FLICK = 0.55;
/** how much bigger a card is once it has come all the way up to the finger */
const GROW = 0.75;

const jitter = (n: number) => ({ r: ((n * 47) % 31) - 15, x: ((n * 29) % 11) - 5, y: ((n * 17) % 7) - 3 });

export type DeckHandle = {
  /** draw without a finger: the top card comes up by itself and is let go */
  take: () => void;
  /** where a card played now will lie on the pile */
  pileSpot: () => Spot | null;
  /** where the top card lies: somebody else has drawn it (online) */
  deckSpot: () => Spot | null;
};

export const Deck = forwardRef<
  DeckHandle,
  {
    remaining: number;
    /** the cards played this deck, oldest first (only the last few are seen) */
    played: Card[];
    canDraw: boolean;
    onDraw: (from: Spot) => void;
    /** a tap on the pile: the deck's log */
    onPile?: () => void;
    /** the pile has come back and the deck is being shuffled */
    shuffling?: boolean;
    /** first time: a hand shows how it is done */
    coach?: boolean;
  }
>(function Deck({ remaining, played, canDraw, onDraw, onPile, shuffling = false, coach = false }, handle) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const calm = useReducedMotion();
  const top = useRef<HTMLDivElement>(null);
  const pile = useRef<HTMLButtonElement | HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  /** how far it has come up off the table: 0 lying down, 1 facing you */
  const up = useMotionValue(0);
  const tip = useTransform(up, (u) => FLAT * (1 - u));
  const scale = useTransform(up, (u) => 1 + GROW * u);
  const turn = useTransform(x, (v) => Math.max(-9, Math.min(9, v * 0.07)));
  const shade = useTransform(up, (u) => 0.35 + 0.35 * u);
  const [armed, setArmed] = useState(false);
  const [held, setHeld] = useState(false);
  const drag = useRef<{ id: number; x0: number; y0: number; x: number; y: number; t: number; vy: number; moved: boolean } | null>(null);
  const runs = useRef<AnimationPlaybackControls[]>([]);
  const waiting = useRef(0);
  const n = remaining;
  const empty = n === 0 && !shuffling;

  const stop = () => {
    runs.current.forEach((r) => r.stop());
    runs.current = [];
  };
  const rest = (soft = false) => {
    stop();
    const spring = soft ? { type: "spring" as const, stiffness: 260, damping: 26 } : { type: "spring" as const, stiffness: 420, damping: 30 };
    runs.current = [run(x, 0, spring), run(y, 0, spring), run(up, 0, spring)];
  };
  /** Back on the deck at once: the card just drawn has left from here, and this is the next one. */
  const reset = () => {
    stop();
    x.jump(0);
    y.jump(0);
    up.jump(0);
  };
  useEffect(() => () => window.clearTimeout(waiting.current), []);
  // a card went: whatever the finger had pulled is that card now
  useEffect(() => {
    window.clearTimeout(waiting.current);
    reset();
    setArmed(false);
    setHeld(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);
  useEffect(() => {
    if (!canDraw) {
      drag.current = null;
      setHeld(false);
      setArmed(false);
    }
  }, [canDraw]);

  const spot = (): Spot => {
    const b = top.current!.getBoundingClientRect();
    // (its box is what is drawn, laid back and all: the middle is true, the width is its own)
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: top.current!.offsetWidth * scale.get(), tip: tip.get(), turn: turn.get() };
  };
  const let_ = () => {
    onDraw(spot());
    // nothing came of it (not this phone's turn after all, or no answer): it goes back
    window.clearTimeout(waiting.current);
    waiting.current = window.setTimeout(() => {
      setHeld(false);
      rest(true);
    }, 900);
  };
  const take = () => {
    if (!canDraw || drag.current) return;
    if (empty || calm) return let_();
    stop();
    sfx.cardSlide();
    haptic(10);
    setHeld(true);
    runs.current = [run(y, 46, { duration: 0.2, ease: [0.3, 0, 0.3, 1] }), run(up, 0.8, { duration: 0.2, ease: [0.3, 0, 0.3, 1], onComplete: let_ })];
  };
  useImperativeHandle(handle, () => ({
    take,
    pileSpot: () => {
      const el = pile.current;
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: el.offsetWidth, tip: FLAT, turn: jitter(played.length).r };
    },
    deckSpot: () => (top.current ? spot() : null),
  }));

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!canDraw || drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stop();
    drag.current = { id: e.pointerId, x0: e.clientX - x.get(), y0: e.clientY - y.get(), x: e.clientX, y: e.clientY, t: e.timeStamp, vy: 0, moved: false };
    setHeld(true);
    haptic(6);
    if (!empty) runs.current = [run(up, Math.max(up.get(), 0.12), { duration: 0.12 })];
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || empty) return;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vy = d.vy * 0.4 + ((e.clientY - d.y) / dt) * 0.6;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = e.timeStamp;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      stop();
      sfx.cardSlide();
    }
    if (!d.moved) return;
    // it follows the finger down exactly, and only gives a little the other way
    const fy = dy >= 0 ? dy : dy * 0.18;
    y.set(fy);
    x.set(dx * 0.85);
    const u = Math.max(0.12, Math.min(1, fy / 118));
    up.set(u);
    const now = fy > PULL;
    if (now !== armed) {
      setArmed(now);
      haptic(now ? 14 : 5);
    }
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setHeld(false);
    setArmed(false);
    if (empty) {
      if (e.type === "pointerup") let_();
      return;
    }
    const fy = y.get();
    const far = e.type === "pointerup" && (fy > PULL || (fy > 22 && d.vy > FLICK));
    if (far) return let_();
    if (!d.moved && e.type === "pointerup") {
      // a tap: it peeks up and lies down again
      haptic(8);
      if (calm) return rest();
      stop();
      const nudge = { duration: 0.52, times: [0, 0.35, 1], ease: ["easeOut", "easeInOut"] as ("easeOut" | "easeInOut")[] };
      runs.current = [run(y, [0, 26, 0], nudge), run(up, [0.12, 0.34, 0], nudge)];
      return;
    }
    rest();
  };

  // the deck's edge, seen from the front: a sheet of paper for every few cards
  const thick = Math.min(10, Math.ceil(n / 5));
  const edge = useMemo(() => Array.from({ length: thick }, (_, i) => `0 ${i + 1}px 0 ${i % 2 ? "#ffffff" : "#e6b9b4"}`).join(", "), [thick]);
  const last = played.slice(-4);
  const Pile = onPile ? "button" : "div";
  return (
    <div className={`rgd ${shuffling ? "is-shuffling" : ""} ${held ? "is-held" : ""}`}>
      {n > 0 && !shuffling && <div className="rgd-card rgd-stack" style={{ boxShadow: `${edge}, 0 ${thick + 10}px 16px 2px rgba(0,0,0,.45)` }} aria-hidden="true" />}
      {n > 1 && !shuffling && (
        <div className="rgd-card rgd-next" aria-hidden="true">
          <CardBack />
        </div>
      )}
      {empty && canDraw && <div className="rgd-card rgd-empty" aria-hidden="true" />}
      {shuffling && <Riffle />}

      {/* what has been played, face up */}
      {(played.length > 0 || shuffling) && (
        <Pile
          ref={pile as never}
          {...(onPile ? { type: "button" as const, onClick: onPile, "aria-label": zh ? `牌谱，翻过 ${played.length} 张` : `Card log, ${played.length} played` } : { "aria-hidden": true })}
          className="rgd-pile"
        >
          {!shuffling &&
            last.map((c, i) => {
              const k = played.length - last.length + i;
              const j = jitter(k);
              return (
                <span key={`${k}-${c.rank}${c.suit}`} aria-hidden="true" className="rgd-card rgd-played" style={{ "--jr": `${j.r}deg`, "--jx": `${j.x}%`, "--jy": `${j.y}%` } as CSSProperties}>
                  <CardFace rank={c.rank} suit={c.suit} lang={lang} custom={custom} small />
                </span>
              );
            })}
        </Pile>
      )}

      {(n > 0 || empty) && !shuffling && (
        <div
          className={`rgd-grab ${canDraw ? "is-on" : ""}`}
          role={canDraw ? "button" : undefined}
          tabIndex={canDraw ? 0 : undefined}
          aria-label={canDraw ? (empty ? (zh ? "洗牌" : "Shuffle") : zh ? "抽一张牌：往下拉，松手翻开" : "Draw a card: pull it down and let go") : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onKeyDown={(e) => {
            if (!canDraw || (e.key !== "Enter" && e.key !== " ")) return;
            e.preventDefault();
            take();
          }}
        >
          {n > 0 && (
            <motion.div ref={top} aria-hidden="true" className={`rgd-card rgd-top ${canDraw && !held ? "is-ready" : ""}`} style={{ x, y, scale, rotateX: tip, rotateZ: turn, transformPerspective: 760, "--lift": shade } as never}>
              <CardBack />
            </motion.div>
          )}
          {!n && <div ref={top} className="rgd-card rgd-ghost" />}
        </div>
      )}
      {canDraw && !shuffling && (
        <span className={`rgd-say ${armed ? "is-armed" : ""} ${held && !armed ? "is-hushed" : ""}`} aria-hidden="true">
          {armed ? (zh ? "松手翻开" : "Let go") : empty ? (zh ? "洗牌" : "Shuffle") : zh ? "往下拉" : "Pull down"}
        </span>
      )}
      {coach && canDraw && !held && !empty && <CoachHand />}
    </div>
  );
});

/** The deck shuffled: the cards fly out to both sides and drop back in, bottom first. */
const Riffle = memo(function Riffle() {
  const cards = useMemo(() => Array.from({ length: 12 }, (_, k) => ({ x: (k % 2 ? 1 : -1) * (52 + Math.random() * 34), y: Math.random() * 26 - 18, r: (k % 2 ? 1 : -1) * (10 + Math.random() * 16) })), []);
  return (
    <>
      {cards.map((c, k) => (
        <div key={k} className="rgd-card rgd-fly" style={{ "--fx": `${c.x}%`, "--fy": `${c.y}%`, "--fr": `${c.r}deg`, "--fd": `${k * 34}ms`, "--fk": `${-k * 0.8}px` } as CSSProperties} aria-hidden="true">
          <CardBack />
        </div>
      ))}
    </>
  );
});

/** A white glove that shows the pull, until someone has done it once. */
function CoachHand() {
  return (
    <svg className="rgd-hand" viewBox="0 0 48 60" aria-hidden="true">
      <path
        d="M17 6c0-3 2-5 4.500-5S26 3 26 6v17l10 2.500c4.500 1.200 7.500 4.500 7 9.500l-1.200 10C41 52 36 58 28 58h-3c-5 0-9-2-12-6L4.500 40c-1.500-2.400-1-5 1-6.500s5-1 6.700 1l4.800 5z"
        fill="#fff"
        stroke="#17142e"
        strokeWidth="2.600"
        strokeLinejoin="round"
      />
    </svg>
  );
}
