import { useEffect, useRef, type PointerEvent as RPointer } from "react";
import { haptic } from "../../lib/sfx";
import type { Feel } from "../../lib/feel";
import type { ECard, ESuit } from "../../shared/protocol";
import { cardName } from "./Cards";
import type { Engine, Pose } from "./engine";
import { handX, stepOf } from "./scene";
import { eu } from "./sounds";
import { LIE, type Layout } from "./space";
import { HandFeel } from "./Tick";

/** A card let go over the table: how fast the finger was going (pixels a second), and how hard that is, 0 to 1. */
export type Thrown = { v: { x: number; y: number }; hit: number };

type Grab = {
  id: number;
  card: ECard;
  /** pressed; sliding along the hand; carrying the card */
  mode: "press" | "browse" | "drag";
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** where on the card the finger is */
  dx: number;
  dy: number;
  t: number;
  vx: number;
  vy: number;
  free: boolean;
  /** out over the table: let go here, it is played */
  out: boolean;
};

const clamp = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(hi, x));

/**
 * The hand under the thumb. The cards themselves are drawn by the table; this is a row of real buttons
 * over them, which never move, so a finger, a keyboard and a screen reader all find them where they
 * were. Tap a card to play it; slide along to look at each; carry one up and let go, or flick it, and
 * the harder the flick the harder it lands.
 */
export function Hand({
  L,
  cards,
  keyOf,
  engine,
  rest,
  legal,
  act,
  trump,
  zh,
  onPlay,
  onNo,
  onCarry,
}: {
  L: Layout;
  cards: ECard[];
  keyOf: (c: ECard) => string;
  engine: Engine;
  /** where a card stands when nobody touches it */
  rest: (c: ECard) => Pose;
  legal: ECard[];
  /** what a tap does now */
  act: "play" | "discard" | null;
  trump: ESuit | null;
  zh: boolean;
  onPlay: (c: ECard, t: Thrown | null) => void;
  onNo: (c: ECard) => void;
  /** a card is being carried about (or has just been let go) */
  onCarry: (on: boolean) => void;
}) {
  const grab = useRef<Grab | null>(null);
  const done = useRef(0);
  /** what an iPhone feels (null: it isn't one) */
  const feel = useRef<Feel | null>(null);
  const click = (ms = 4) => {
    haptic(ms);
    feel.current?.tick();
  };
  const n = cards.length;
  const step = stepOf(L, n);
  const now = useRef({ L, cards, rest, legal, act });
  now.current = { L, cards, rest, legal, act };

  const settle = (c: ECard) => {
    const i = now.current.cards.indexOf(c);
    // (gone from the hand: it is on its way to the table)
    if (i >= 0) engine.aim(keyOf(c), now.current.rest(c), { by: "spring", k: 420, c: 34 }, 400 + i);
  };
  const lift = (c: ECard) => {
    const r = now.current.rest(c);
    engine.aim(keyOf(c), { ...r, y: r.y - L.ch * (L.wide ? 0.3 : 0.14), spin: r.spin * 0.35, s: 1.07 }, { by: "spring", k: 760, c: 46 }, 480);
    eu.brush();
  };

  // the hand changed under the finger (the card went, the screen turned): let go of what isn't there
  useEffect(() => {
    const g = grab.current;
    if (g && !cards.includes(g.card)) grab.current = null;
  }, [cards]);

  const play = (c: ECard, t: Thrown | null) => {
    const s = now.current;
    if (!s.act) {
      settle(c);
      return;
    }
    if (s.act === "play" && !s.legal.includes(c)) {
      settle(c);
      onNo(c);
      return;
    }
    onPlay(c, t);
  };

  /**
   * On an iPhone a tap becomes a click only once the finger is up, and only if what it touched is still
   * where it was: so the card goes after the click (that is what the switch ticks at), in `ms`.
   */
  const tap = useRef<{ card: ECard; id: number } | null>(null);
  const tapped = (card: ECard, ms: number) => {
    window.clearTimeout(tap.current?.id);
    const id = window.setTimeout(() => {
      tap.current = null;
      play(card, null);
    }, ms);
    tap.current = { card, id };
  };
  useEffect(() => () => window.clearTimeout(tap.current?.id), []);

  const cardAt = (x: number): ECard | undefined => {
    const s = now.current;
    const at = x - s.L.cx + s.L.cw / 2;
    let best = 0;
    for (let i = 0; i < s.cards.length; i++) if (at >= handX(s.L, i, s.cards.length)) best = i;
    return s.cards[best];
  };

  const down = (e: RPointer<HTMLDivElement>) => {
    if (grab.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const card = (e.target as Element).closest<HTMLElement>("[data-card]")?.dataset.card ?? cardAt(e.clientX);
    if (!card || !cards.includes(card)) return;
    try {
      // (on an iPhone the switch under the finger keeps it by itself, and the tap has to be the switch's)
      if (!feel.current) e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the finger is already up */
    }
    const r = rest(card);
    grab.current = {
      id: e.pointerId, card, mode: "press", x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      dx: e.clientX - (L.cx + r.x), dy: e.clientY - (L.cy + r.y), t: e.timeStamp, vx: 0, vy: 0,
      free: act === "discard" || (act === "play" && legal.includes(card)),
      out: false,
    };
    lift(card);
  };

  const carry = (g: Grab) => {
    onCarry(true);
    // a card that may not be played only gives a little, like something on elastic
    const give = g.free ? 1 : 0.24;
    const r = rest(g.card);
    const x = r.x + (g.x - L.cx - g.dx - r.x) * give;
    const y = r.y + (g.y - L.cy - g.dy - r.y) * give - L.ch * 0.12;
    // it lies down toward the cloth as it comes out over the table
    const over = clamp(0, (L.line - g.y) / L.R, 1);
    engine.hold(keyOf(g.card), { x, y, z: 0, tilt: LIE * 0.7 * over, spin: clamp(-22, g.vx * 0.012, 22), flip: clamp(-24, g.vx * 0.014, 24), s: 1.1 - over * (1.1 - Math.max(0.8, L.lie * 1.15)), o: 1 });
  };

  const isOut = (g: Grab) => g.y - g.dy < L.line + L.ch * 0.36;

  const move = (e: RPointer<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    const dt = Math.max(1, e.timeStamp - g.t) / 1000;
    const k = Math.min(1, dt / 0.035);
    g.vx += ((e.clientX - g.x) / dt - g.vx) * k;
    g.vy += ((e.clientY - g.y) / dt - g.vy) * k;
    g.x = e.clientX;
    g.y = e.clientY;
    g.t = e.timeStamp;
    const mx = g.x - g.x0;
    const my = g.y - g.y0;
    if (g.mode === "press" && Math.hypot(mx, my) > 7) g.mode = my < -5 && -my > Math.abs(mx) * 0.7 ? "drag" : "browse";
    if (g.mode === "browse") {
      if (my < -L.ch * 0.2 && act) {
        // pulled up out of the hand: this is the one
        const r = rest(g.card);
        g.dx = clamp(-L.cw / 2, g.x - (L.cx + r.x), L.cw / 2);
        g.dy = clamp(-L.ch / 2, g.y0 - (L.cy + r.y), L.ch / 2);
        g.mode = "drag";
      } else {
        const c = cardAt(g.x);
        if (c && c !== g.card) {
          settle(g.card);
          g.card = c;
          g.free = act === "discard" || (act === "play" && legal.includes(c));
          lift(c);
          click();
        }
      }
    }
    if (g.mode !== "drag") return;
    carry(g);
    const out = !!act && g.free && isOut(g);
    if (out !== g.out) click(6);
    g.out = out;
  };

  const up = (e: RPointer<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null;
    done.current = performance.now();
    onCarry(false);
    // (no click within a tenth of a second or so: then without it)
    if (g.mode === "press") return feel.current ? tapped(g.card, 120) : play(g.card, null);
    if (g.mode === "browse") return settle(g.card);
    // (a finger that stopped before letting go isn't throwing)
    const still = e.timeStamp - g.t > 90;
    const v = still ? { x: 0, y: 0 } : { x: clamp(-3200, g.vx, 3200), y: clamp(-4200, g.vy, 4200) };
    if (act && (isOut(g) || v.y < -520)) {
      const speed = Math.hypot(v.x, v.y);
      return play(g.card, { v, hit: clamp(0, (speed - 700) / 2300, 1) });
    }
    settle(g.card);
  };

  const cancel = (e: RPointer<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null;
    onCarry(false);
    settle(g.card);
    // (a phone that takes the finger away for its own switch: better a hand without ticks than one that lets go)
    if (g.mode !== "press") feel.current?.mode(null);
  };

  const top = L.cy + L.hand.y - L.ch / 2 - 16;
  const left = L.cx + handX(L, 0, n) - L.cw / 2;
  return (
    <div className="eu-keys" role="group" aria-label={zh ? "你的牌" : "Your cards"} style={{ left, top, width: step * (n - 1) + L.cw, height: L.h - top }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClickCapture={() => tap.current && tapped(tap.current.card, 0)}>
      {cards.map((c, i) => {
        const ok = act === "discard" || (act === "play" && legal.includes(c));
        return (
          <button
            key={c}
            type="button"
            className="eu-key"
            data-card={c}
            data-ok={ok || undefined}
            aria-disabled={!ok}
            aria-label={`${cardName(c, trump, zh)}${ok ? (act === "discard" ? (zh ? "，可以扔" : ", throw away") : zh ? "，可以出" : ", playable") : ""}`}
            style={{ width: i < n - 1 ? step : L.cw }}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && lift(c)}
            onBlur={() => !grab.current && settle(c)}
            onClick={() => {
              // (a finger or a mouse has already played it as it let go)
              if (performance.now() - done.current > 600) play(c, null);
            }}
          />
        );
      })}
      <HandFeel feel={feel} />
    </div>
  );
}
