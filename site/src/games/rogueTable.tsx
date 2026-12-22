/**
 * 流氓十三张's table (Dec 22): a round table with everyone sitting at it, seen from the side of whoever is
 * at the front. On one phone the table turns to the next player as the phone is passed on, so the
 * person on your left is on the left of the screen; online your own seat stays at the front and the
 * light goes round. Picking someone is touching them.
 *
 * The table is a picture (scripts/art/rogue_table.py) drawn by an eye EYE rims from its middle and LIFT
 * degrees up. The ring of ranks on it lies flat in CSS, laid back by the rest of the right angle, and
 * the people stand round it as upright pictures, placed with the same arithmetic. While it turns, every
 * place is written straight to the elements: a frame never waits for React.
 */
import { Beer, Camera, DoorOpen, Hand, MessageCircle, Wine, type LucideIcon } from "lucide-react";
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
};

const EYE = 4.2;
const LIFT = (47 * Math.PI) / 180;
const SIN = Math.sin(LIFT);
const COS = Math.cos(LIFT);
/** the ring the people stand on, in rims, and how far under the table's top their feet are */
const RING = 1.21;
const FEET = 0.3;
/** the scene, in rims: how wide it is, how tall, and where in it the table's middle is */
const WIDE = 3.04;
const TALL = 2.92;
const MIDDLE = 1.47;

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
  /** the rank just turned up: its lamps flare */
  lit?: Rank | null;
  /** the table is for something other than drinks: nobody gets drunk */
  sober?: boolean;
  /** a card is up in front of the table: the room goes dim */
  dim?: boolean;
  /** the middle of the table (the deck and the pile, or a round's clock) */
  children?: ReactNode;
  className?: string;
};

export function RoundTable({ seats, front, turn, pick = null, onPick, quick = false, pickWord, moods, marks, stock, lit, sober = false, dim = false, children, className = "" }: TableProps) {
  const { lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const bodies = useRef<(HTMLDivElement | null)[]>([]);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  const n = Math.max(1, seats.length);
  const body = bodyOf(n);
  const [rim, setRim] = useState(0);
  const m = useRef({ pos: front, to: front, v: 0, at: 0, raf: 0, n, rim: 0, body }).current;
  m.n = n;
  m.body = body;

  /** Everyone's place at `pos`, written straight to the elements. */
  const draw = useCallback(() => {
    const R = m.rim;
    if (!R) return;
    if (ring.current) ring.current.style.transform = `rotateX(43deg) rotateZ(${((m.pos * 360) / m.n).toFixed(2)}deg)`;
    const lean = Math.max(-10, Math.min(10, m.v * -2.2));
    for (let i = 0; i < m.n; i++) {
      const a = ((i - m.pos) * 2 * Math.PI) / m.n;
      const { x, y, k } = placeOf(a);
      const c = Math.cos(a);
      const b = bodies.current[i];
      if (b) {
        b.style.transform = `translate3d(${(x * R).toFixed(1)}px, ${(y * R).toFixed(1)}px, 0) scale(${k.toFixed(4)}) rotate(${lean.toFixed(2)}deg)`;
        // the far side sits behind the table, the near side in front of it
        b.style.zIndex = String(c < -0.12 ? 10 + Math.round((c + 1) * 8) : 40 + Math.round(c * 8));
        b.style.setProperty("--far", (0.5 - c / 2).toFixed(3));
      }
      const p = plates.current[i];
      if (p) {
        // a name lies on the table's edge in front of the far side, and under the feet of the near side
        const q = c < -0.12 ? placeOf(a, 0.985, 0.0) : { x, y: y + 0.03, k };
        p.style.transform = `translate3d(${(q.x * R).toFixed(1)}px, ${(q.y * R).toFixed(1)}px, 0)`;
        p.style.zIndex = String(60 + Math.round(c * 8));
      }
    }
  }, [m]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = () => {
      const r = el.getBoundingClientRect();
      m.rim = Math.max(60, Math.min(r.width / WIDE, r.height / TALL, 250));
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
  }, [draw, m]);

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
  // (new people at the table, or a new size: everyone to their place)
  useLayoutEffect(draw, [draw, seats, rim]);

  const px = Math.round(rim);
  return (
    <div ref={box} className={`rgt ${dim ? "is-dim" : ""} ${pick ? "is-picking" : ""} ${className}`} style={{ "--rim": `${px}px`, "--body": body } as CSSProperties}>
      <div className="rgt-hub" style={{ top: `calc(50% + ${((MIDDLE - TALL / 2) * rim).toFixed(1)}px)` }}>
        <i className="rgt-pool" aria-hidden="true" />
        <img className="rgt-top" src={`${ROGUE_ART}/table.webp`} alt="" draggable={false} />
        <div className="rgt-eye" aria-hidden="true">
          <div ref={ring} className="rgt-ring">
            {stock && <Lamps stock={stock} lit={lit ?? null} />}
          </div>
        </div>
        <div className="rgt-middle">{children}</div>
        {seats.map((s, i) => {
          const can = !!pick && pick.includes(s.id);
          return (
            <Body
              key={s.id}
              refTo={(el) => (bodies.current[i] = el)}
              seat={s}
              mood={moods?.[s.id] ?? moodOf(s, sober)}
              mark={marks?.[s.id]}
              turn={turn === s.id}
              can={can}
              off={!!pick && !can}
              onPick={can && onPick ? () => onPick(s.id) : undefined}
              quick={quick}
              label={can ? (lang === "zh" ? `${s.name}${pickWord ? `，${pickWord}` : ""}` : `${s.name}${pickWord ? `: ${pickWord}` : ""}`) : undefined}
            />
          );
        })}
        {seats.map((s, i) => (
          <div key={s.id} ref={(el) => void (plates.current[i] = el)} className={`rgt-plate ${turn === s.id ? "is-turn" : ""} ${pick && !pick.includes(s.id) ? "is-off" : ""}`} style={{ "--tc": AV_COLORS[s.color] } as CSSProperties}>
            <span className="rgt-name">
              <b>{s.name}</b>
              {(s.drinks ?? 0) > 0 && (
                <em className="tabular" aria-label={lang === "zh" ? `${s.drinks} 次` : `${s.drinks} times`}>
                  <Beer size={11} strokeWidth={2.6} aria-hidden="true" />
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

/** One of the people: their picture, which breathes and blinks, what they hold, and, when they may be picked, the button that is them. */
const Body = memo(
  function Body({ refTo, seat, mood, mark, turn, can, off, onPick, quick, label }: { refTo: (el: HTMLDivElement | null) => void; seat: TableSeat; mood: Mood; mark?: ReactNode; turn: boolean; can: boolean; off: boolean; onPick?: () => void; quick?: boolean; label?: string }) {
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
        {!!seat.powers?.length && (
          <span className="rgt-held">
            {seat.powers.map((p) => {
              const Icon = POWER_ICON[p.power];
              return (
                <i key={p.power} className={p.used ? "is-used" : ""} style={{ "--rc": RANK_COLOR[p.rank] } as CSSProperties}>
                  <Icon size={12} strokeWidth={2.6} aria-hidden="true" />
                </i>
              );
            })}
          </span>
        )}
        {mark !== undefined && <span className="rgt-mark">{mark}</span>}
      </>
    );
    return (
      <div ref={refTo} className={`rgt-body is-${mood} ${turn ? "is-turn" : ""} ${can ? "is-can" : ""} ${off ? "is-off" : ""} ${seat.away ? "is-away" : ""}`} style={style}>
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
    a.seat.powers === b.seat.powers &&
    a.mood === b.mood &&
    a.mark === b.mark &&
    a.turn === b.turn &&
    a.can === b.can &&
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
 * four cards still in the deck. A card turned up flares its rank and one lamp goes out; the last one
 * of a rank burns on its own, so the table can see the last king coming.
 */
const Lamps = memo(function Lamps({ stock, lit }: { stock: number[]; lit: Rank | null }) {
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
            {[0, 1, 2, 3].map((k) => {
              const [lx, ly] = at(LAMP_R, deg + (k - 1.5) * 4.7);
              return <circle key={k} cx={lx} cy={ly} r="0.021" className={k < left ? "is-on" : ""} />;
            })}
          </g>
        );
      })}
    </svg>
  );
});
