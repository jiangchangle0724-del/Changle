/**
 * 流氓十三张's table (Dec 22): a round table with everyone sitting at it, seen from the side of whoever is
 * at the front. On one phone the table turns to the next player as the phone is passed on; online your
 * own seat stays at the front and the light goes round. The turn goes to the right: whoever draws after
 * you is on your right, as they are in the room once the table has counted off (rogueSeats.tsx).
 * Picking someone is touching them, up to RING_MAX of them; with more, they stand in a grid.
 *
 * The table is a picture (scripts/art/rogue_table.py) drawn by an eye EYE rims from its middle and LIFT
 * degrees up. The ring of ranks on it lies flat in CSS, laid back by the rest of the right angle, and
 * the people stand round it as upright pictures, placed with the same arithmetic. While it turns, every
 * place is written straight to the elements: a frame never waits for React.
 */
import { Camera, DoorOpen, Hand, MessageCircle, Wine, type LucideIcon } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RANKS, type Power, type Rank } from "../data/rogue13";
import { haptic } from "../lib/sfx";
import { AV_COLORS } from "../account/Avatar";
import { useStore } from "../store";
import { RANK_COLOR, ROGUE_ART, seatArt, warm, type Mood } from "./rogueArt";
import "../styles/rogue-table.css";

export const POWER_ICON: Record<Power, LucideIcon> = { buddy: Wine, camera: Camera, nose: Hand, wc: DoorOpen, trouble: MessageCircle };

export type TableSeat = {
  id: string;
  name: string;
  /** the colour of their 团子, a place in AV_COLORS */
  color: number;
  /** how many times it has landed on them this deck */
  drinks?: number;
  /** the powers they hold */
  powers?: { power: Power; rank: Rank; used?: boolean }[];
  /** not at the table just now (their phone is asleep) */
  away?: boolean;
  /** this phone's own seat */
  me?: boolean;
  /** last deck's king: the one it landed on most wears the crown for this one */
  crown?: boolean;
};

const EYE = 4.2;
const LIFT = (47 * Math.PI) / 180;
const SIN = Math.sin(LIFT);
const COS = Math.cos(LIFT);
/** the ring the people stand on, in rims, and how far under the table's top their feet are */
const RING = 1.21;
const FEET = 0.3;
/** from a 团子's feet to the top of its head, as a share of its picture */
const HEAD = 0.57;
/** and a crown on top of that */
const CROWN = 0.27;
/** the scene, in rims: how wide it is, how tall, and where in it the table's middle is */
const WIDE = 3.04;
const TALL = 2.86;
const MIDDLE = 1.3;

/** A point round the table (`a`: 0 at the front, a quarter turn to the right), `r` rims out and `z` up: where it is drawn, and how big. */
export function placeOf(a: number, r = RING, z = -FEET) {
  const f = r * Math.cos(a);
  const k = EYE / (EYE - (f * COS + z * SIN));
  return { x: k * r * Math.sin(a), y: k * (f * SIN - z * COS), k };
}

/** How big a 团子's picture is, in rims, with this many round the table. */
const bodyOf = (n: number) => Math.min(0.86, Math.max(0.6, 7.2 / Math.max(1, n)));

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Two drinks in is nothing; by four it shows, and by eight they are seeing stars. */
const moodOf = (s: TableSeat, sober: boolean): Mood => (sober ? "idle" : (s.drinks ?? 0) >= 8 ? "drunk" : (s.drinks ?? 0) >= 4 ? "tipsy" : "idle");

export type TableProps = {
  /** in the order they sit: the next one is on the right */
  seats: TableSeat[];
  /** which of them is at the front (the table turns to bring them round) */
  front: number;
  /** whose turn it is: the light is on them */
  turn?: string | null;
  /** who can be touched right now (null: nobody, they are only people) */
  pick?: string[] | null;
  onPick?: (id: string) => void;
  /** a race: a touch counts the moment the finger lands */
  quick?: boolean;
  /** what a touch does, for a screen reader ("他喝") */
  pickWord?: string;
  /** a face for someone, for as long as it lasts */
  moods?: Record<string, Mood | undefined>;
  /** a mark over someone's head (a number they grabbed, out) */
  marks?: Record<string, ReactNode | undefined>;
  /** how many of each rank are still in the deck, in RANKS order: the lamps on the table */
  stock?: number[];
  /** how many of each rank this deck began with (快局 has two) */
  per?: number;
  /** the rank just turned up: its lamps flare */
  lit?: Rank | null;
  /** the table is for something other than drinks: nobody gets drunk */
  sober?: boolean;
  /** whoever has been picked, while something is asked about them */
  chosen?: string | null;
  /** a card is up in front of the table: the room goes dim */
  dim?: boolean;
  /** the table's radius at most, in px (the big screen has room for more) */
  max?: number;
  /** the middle of the table (the deck and the pile, or a round's clock) */
  children?: ReactNode;
  className?: string;
};

export function RoundTable({ seats, front, turn, pick = null, onPick, quick = false, pickWord, moods, marks, stock, per = 4, lit, sober = false, chosen = null, dim = false, max = 250, children, className = "" }: TableProps) {
  const { lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  // (by person, not by place: people swap seats, and online they come and go)
  const bodies = useRef(new Map<string, HTMLDivElement | null>()).current;
  const plates = useRef(new Map<string, HTMLDivElement | null>()).current;
  const n = Math.max(1, seats.length);
  const body = bodyOf(n);
  const [rim, setRim] = useState(0);
  const m = useRef({ pos: front, to: front, v: 0, at: 0, raf: 0, n, rim: 0, body, ids: [] as string[], crowned: new Set<string>(), wide: 0, half: new Map<string, number>() }).current;
  m.n = n;
  m.body = body;
  m.ids = seats.map((s) => s.id);
  m.crowned = new Set(seats.filter((s) => s.crown).map((s) => s.id));

  /** Everyone's place at `pos`, written straight to the elements. */
  const draw = useCallback(() => {
    const R = m.rim;
    if (!R) return;
    if (ring.current) ring.current.style.transform = `rotateX(43deg) rotateZ(${((m.pos * 360) / m.n).toFixed(2)}deg)`;
    const lean = Math.max(-10, Math.min(10, m.v * -2.2));
    for (let i = 0; i < m.ids.length; i++) {
      const a = ((i - m.pos) * 2 * Math.PI) / m.n;
      const { x, y, k } = placeOf(a);
      const c = Math.cos(a);
      /** on the far side the name stands over the head, since the table hides the feet */
      const far = c < -0.12;
      const b = bodies.get(m.ids[i]);
      if (b) {
        b.toggleAttribute("data-over", far);
        b.style.transform = `translate3d(${(x * R).toFixed(1)}px, ${(y * R).toFixed(1)}px, 0) scale(${k.toFixed(4)}) rotate(${lean.toFixed(2)}deg)`;
        // the far side sits behind the table, the near side in front of it
        b.style.zIndex = String(far ? 10 + Math.round((c + 1) * 8) : 40 + Math.round(c * 8));
        b.style.setProperty("--far", (0.5 - c / 2).toFixed(3));
      }
      const p = plates.get(m.ids[i]);
      if (p) {
        // (nor off the side of the screen)
        const room = Math.max(0, m.wide / 2 - (m.half.get(m.ids[i]) ?? 0) - 4);
        // (a crowd on the far side: every other name a line higher, or they would lie over each other)
        const up = far && m.n > 12 && i % 2 ? 17 : 0;
        p.style.transform = `translate3d(${Math.max(-room, Math.min(room, x * R)).toFixed(1)}px, ${((far ? y - (HEAD + (m.crowned.has(m.ids[i]) ? CROWN : 0)) * m.body * k : y + 0.05) * R - up).toFixed(1)}px, 0)`;
        p.toggleAttribute("data-over", far);
        p.style.zIndex = String(60 + Math.round(c * 8));
      }
    }
  }, [m, bodies, plates]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = () => {
      // (its own size, not how it is drawn: the page may still be growing into place)
      m.wide = el.offsetWidth;
      m.rim = Math.max(60, Math.min(el.offsetWidth / WIDE, el.offsetHeight / TALL, max));
      setRim(m.rim);
      draw();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(m.raf);
    };
  }, [draw, m, max]);

  // the front moves on: the table turns there, the short way round, on a spring that can be sent on again at any moment
  useLayoutEffect(() => {
    const now = m.pos;
    let to = front;
    while (to - now > m.n / 2) to -= m.n;
    while (now - to > m.n / 2) to += m.n;
    // (two at the table: always the same way round)
    m.to = to;
    if (Math.abs(to - now) < 0.001 || reduced() || !m.rim) {
      m.pos = to;
      m.v = 0;
      draw();
      return;
    }
    cancelAnimationFrame(m.raf);
    m.at = performance.now();
    const W = 7.4;
    const step = (t: number) => {
      const dt = Math.min(0.034, Math.max(0, (t - m.at) / 1000));
      m.at = t;
      // critically damped
      const acc = W * W * (m.to - m.pos) - 2 * W * m.v;
      m.v += acc * dt;
      m.pos += m.v * dt;
      if (Math.abs(m.to - m.pos) < 0.002 && Math.abs(m.v) < 0.01) {
        m.pos = m.to;
        m.v = 0;
        draw();
        return;
      }
      draw();
      m.raf = requestAnimationFrame(step);
    };
    m.raf = requestAnimationFrame(step);
  }, [front, n, draw, m]);
  // (new people at the table, or a new size: everyone to their place, and how wide each name is now; the same people in another order walk there)
  const sat = useRef("");
  useLayoutEffect(() => {
    m.half.clear();
    plates.forEach((el, id) => el && m.half.set(id, ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2));
    const [was, now] = [sat.current, m.ids.join()];
    sat.current = now;
    const el = box.current;
    if (el && was && was !== now && !reduced() && was.split(",").sort().join() === [...m.ids].sort().join()) {
      el.classList.add("is-walking");
      window.setTimeout(() => el.classList.remove("is-walking"), 750);
    }
    draw();
  }, [draw, m, plates, seats, rim]);

  const px = Math.round(rim);
  return (
    <div ref={box} className={`rgt ${dim ? "is-dim" : ""} ${pick ? "is-picking" : ""} ${n > 9 ? "is-many" : ""} ${className}`} style={{ "--rim": `${px}px`, "--body": body } as CSSProperties}>
      <div className="rgt-hub" style={{ top: `calc(50% + ${((MIDDLE - TALL / 2) * rim).toFixed(1)}px)` }}>
        <i className="rgt-pool" aria-hidden="true" />
        <img className="rgt-top" src={`${ROGUE_ART}/round-table.webp`} alt="" draggable={false} />
        <div className="rgt-eye" aria-hidden="true">
          <div ref={ring} className="rgt-ring">
            {stock && <Lamps stock={stock} per={per} lit={lit ?? null} />}
          </div>
        </div>
        <div className="rgt-middle">{children}</div>
        {seats.map((s) => {
          const can = !!pick && pick.includes(s.id);
          return (
            <Body
              key={s.id}
              refTo={(el) => void (el ? bodies.set(s.id, el) : bodies.delete(s.id))}
              seat={s}
              mood={moods?.[s.id] ?? moodOf(s, sober)}
              mark={marks?.[s.id]}
              turn={turn === s.id}
              can={can}
              chosen={chosen === s.id}
              off={!!pick && !can}
              onPick={can && onPick ? () => onPick(s.id) : undefined}
              quick={quick}
              label={can ? (lang === "zh" ? `${s.name}${pickWord ? `，${pickWord}` : ""}` : `${s.name}${pickWord ? `: ${pickWord}` : ""}`) : undefined}
            />
          );
        })}
        {seats.map((s) => (
          <div key={s.id} ref={(el) => void (el ? plates.set(s.id, el) : plates.delete(s.id))} className={`rgt-plate ${turn === s.id ? "is-turn" : ""} ${pick && !pick.includes(s.id) ? "is-off" : ""}`} style={{ "--tc": AV_COLORS[s.color] } as CSSProperties}>
            <span className="rgt-name">
              {s.powers?.map((p) => {
                const Icon = POWER_ICON[p.power];
                return (
                  <i key={p.power} className={p.used ? "is-used" : ""} style={{ "--rc": RANK_COLOR[p.rank] } as CSSProperties}>
                    <Icon size={11} strokeWidth={2.8} aria-hidden="true" />
                  </i>
                );
              })}
              <b>{s.name}</b>
              {(s.drinks ?? 0) > 0 && (
                <em className="tabular" aria-label={lang === "zh" ? `${s.drinks} 次` : `${s.drinks} times`}>
                  {/* (a table with a penalty of its own has no drinks to count) */}
                  {sober ? "×" : <Mug />}
                  {s.drinks}
                </em>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** How many times it has landed on them: a small full glass, drawn to be read at 12px. */
export const Mug = () => (
  <svg className="rgt-mug" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
    <path d="M10 5.6h1.300a1.700 1.700 0 0 1 1.700 1.700v2a1.700 1.700 0 0 1-1.700 1.700H10" fill="none" stroke="currentColor" strokeWidth="1.500" />
    <path d="M2 4.500h8.200v7.300c0 .8-.6 1.400-1.400 1.400H3.400c-.8 0-1.400-.6-1.400-1.400z" fill="currentColor" />
    <path d="M3.200 5.400a1.900 1.900 0 0 1-.5-3.700A2.300 2.300 0 0 1 6.600 1a1.900 1.900 0 0 1 3 1.200 1.700 1.700 0 0 1-.2 3.200z" fill="#fff" />
  </svg>
);

/** One of the people: their picture, which breathes and blinks, what they hold, and, when they may be picked, the button that is them. */
const Body = memo(
  function Body({ refTo, seat, mood, mark, turn, can, chosen, off, onPick, quick, label }: { refTo: (el: HTMLDivElement | null) => void; seat: TableSeat; mood: Mood; mark?: ReactNode; turn: boolean; can: boolean; chosen: boolean; off: boolean; onPick?: () => void; quick?: boolean; label?: string }) {
    const [shut, setShut] = useState(false);
    // everyone blinks in their own time
    useEffect(() => {
      warm(seatArt(seat.color, "blink"));
      if (mood !== "idle" || reduced()) return;
      let id = 0;
      const next = () => {
        id = window.setTimeout(() => {
          setShut(true);
          id = window.setTimeout(() => {
            setShut(false);
            next();
          }, 130);
        }, 2200 + Math.random() * 5200);
      };
      next();
      return () => window.clearTimeout(id);
    }, [mood, seat.color]);
    const face: Mood = mood === "idle" && (shut || seat.away) ? "blink" : mood;
    const wait = useMemo(() => `${(-Math.random() * 3).toFixed(2)}s`, []);
    const style = { "--tc": AV_COLORS[seat.color], "--wait": wait } as CSSProperties;
    const inner = (
      <>
        <i className="rgt-foot" />
        <img key={mood} className="rgt-pic" src={seatArt(seat.color, face)} alt="" draggable={false} />
        {seat.crown && <img className="rgt-crown" src={`${ROGUE_ART}/crown.webp`} alt="" draggable={false} />}
        {mark !== undefined && <span className="rgt-mark">{mark}</span>}
      </>
    );
    return (
      <div ref={refTo} className={`rgt-body is-${mood} ${turn ? "is-turn" : ""} ${can ? "is-can" : ""} ${chosen ? "is-chosen" : ""} ${off ? "is-off" : ""} ${seat.away ? "is-away" : ""}`} style={style}>
        {onPick ? (
          <button
            type="button"
            className="rgt-touch"
            aria-label={label}
            onPointerDown={quick ? onPick : undefined}
            onClick={(e) => {
              // (a race has already counted the finger; a click with no pointer behind it is a keyboard's)
              if (quick && e.detail !== 0) return;
              if (!quick) haptic(14);
              onPick();
            }}
          >
            {inner}
          </button>
        ) : (
          <div className="rgt-touch">{inner}</div>
        )}
      </div>
    );
  },
  (a, b) =>
    a.seat.id === b.seat.id &&
    a.seat.name === b.seat.name &&
    a.seat.color === b.seat.color &&
    a.seat.away === b.seat.away &&
    a.seat.crown === b.seat.crown &&
    a.mood === b.mood &&
    a.mark === b.mark &&
    a.turn === b.turn &&
    a.can === b.can &&
    a.chosen === b.chosen &&
    a.off === b.off &&
    a.label === b.label &&
    a.quick === b.quick &&
    // (what a touch does closes over the round as it stands, so a new one is a new button)
    a.onPick === b.onPick,
);

const LAMP_R = 0.892;
const RANK_R = 0.755;
const at = (r: number, deg: number) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)] as const;

/**
 * 剩牌, on the table itself: the thirteen ranks round the rim, each with a lamp for every one of its
 * cards (four, or two in a 快局) still in the deck. A card turned up flares its rank and one lamp goes out; the last one
 * of a rank burns on its own, so the table can see the last king coming.
 */
const Lamps = memo(function Lamps({ stock, per, lit }: { stock: number[]; per: number; lit: Rank | null }) {
  return (
    <svg className="rgt-lamps" viewBox="-1 -1 2 2">
      <circle r="0.645" fill="none" stroke="#ffc861" strokeOpacity="0.5" strokeWidth="0.005" />
      <circle r="0.94" fill="none" stroke="#ffc861" strokeOpacity="0.35" strokeWidth="0.004" />
      {RANKS.map((rank, i) => {
        const left = stock[i] ?? 0;
        const deg = (i * 360) / 13 + 180;
        const [x, y] = at(RANK_R, deg);
        const [dx, dy] = at(0.795, deg + 360 / 26);
        return (
          <g key={rank} className={`rgt-rank ${left === 0 ? "is-out" : ""} ${left === 1 ? "is-last" : ""} ${lit === rank ? "is-lit" : ""}`} style={{ "--rc": rank === "K" ? "#ff5a7d" : RANK_COLOR[rank] } as CSSProperties}>
            <path d={`M${dx} ${dy - 0.03}L${dx + 0.018} ${dy}L${dx} ${dy + 0.03}L${dx - 0.018} ${dy}Z`} fill="#ffc861" fillOpacity="0.55" />
            <text x={x} y={y} transform={`rotate(${deg - 180} ${x} ${y})`} textAnchor="middle" dominantBaseline="central" fontSize="0.135">
              {rank}
            </text>
            {Array.from({ length: per }, (_, k) => {
              const [lx, ly] = at(LAMP_R, deg + (k - (per - 1) / 2) * 4.7);
              return <circle key={k} cx={lx} cy={ly} r="0.021" className={k < left ? "is-on" : ""} />;
            })}
          </g>
        );
      })}
    </svg>
  );
});
