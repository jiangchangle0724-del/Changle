import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { GameId, GameMeta } from "../../games/registry";
import { Table, type TableHandle } from "../../home/Table";
import { art } from "../../lib/art";
import { play } from "../../lib/motion";
import type { SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { Avatar, seatColor } from "../../account/Avatar";
import { fetchFaces, type Mood } from "./Guest";
import { seating, toward, type Place } from "./layout";
import { Sitter } from "./Sitter";
import "../../home/table.css";
import "./round-table.css";

/** A word over someone's head: a reaction, a hello. `n` counts up, so the same word twice pops twice. */
export type Say = { n: number; text: string; tone: string };
/** What everyone is up to at this moment: a face, a word, how often they've been tapped. */
export type Crowd = { moods: Record<string, Mood>; says: Record<string, Say>; pokes: Record<string, number> };
const NOBODY: Crowd = { moods: {}, says: {}, pokes: {} };

const at = (p: Place, more?: CSSProperties) => ({ ["--x" as string]: p.x.toFixed(1), ["--y" as string]: p.y.toFixed(1), ["--k" as string]: p.k.toFixed(4), ["--w" as string]: p.w.toFixed(1), ...more }) as CSSProperties;

/** Whoever has just left stays a moment longer, to go with a pop instead of vanishing. */
function useLeaving(seats: SeatView[]) {
  const [gone, setGone] = useState<SeatView[]>([]);
  const before = useRef(seats);
  useLayoutEffect(() => {
    const left = before.current.filter((s) => !seats.some((x) => x.id === s.id));
    before.current = seats;
    if (!left.length) return;
    setGone((g) => [...g, ...left]);
    const id = window.setTimeout(() => setGone((g) => g.filter((s) => !left.includes(s))), 380);
    return () => window.clearTimeout(id);
  }, [seats]);
  return gone.filter((g) => !seats.some((s) => s.id === g.id));
}

/**
 * The online table: the home page's lazy Susan with everyone sitting round it, the host in the middle
 * of the far side. The same on every phone and on the TV (Steve 2026-11-19), so "the pink one next to
 * you" is the same person on all of them.
 */
export const RoundTable = forwardRef<
  TableHandle,
  {
    seats: SeatView[];
    host: string;
    me?: string;
    /** what "me" is called on their own name tag */
    you?: string;
    /** who is known to sit where in the room (layout.ts, `seating`), once the table has counted off */
    known?: readonly string[];
    crowd?: Crowd;
    /** the table is turning: everyone's eyes are on it */
    watching?: boolean;
    games: GameMeta[];
    first: number;
    onFront?: (index: number, still: boolean, mine: boolean) => void;
    onOpen?: (game: GameMeta) => void;
    onTurn?: (pos: number, v: number) => void;
    /** what stands on the hub: the table's number, or the big card with the QR code */
    hub: ReactNode;
    /** an empty stool at the end of the row, and what its label says */
    stool?: { label: string; onTap?: () => void };
    /** a place kept for someone who hasn't sat down yet: their 团子 is only half there */
    ghost?: string;
    onBody?: (seat: SeatView) => void;
    onTag?: (seat: SeatView) => void;
    onWant?: (game: GameId) => void;
    wantLabel?: (seat: SeatView) => string;
    labelOf?: (seat: SeatView) => string;
    className?: string;
    children?: ReactNode;
  }
>(function RoundTable({ seats: here, host, me, you, known, crowd = NOBODY, watching, games, first, onFront, onOpen, onTurn, hub, stool, ghost, onBody, onTag, onWant, wantLabel, labelOf, className = "", children }, table) {
  useEffect(fetchFaces, []);
  // (in the order the seats came, whatever order they are in now, so nobody's picture is moved about in the page, which would
  // start its motions over)
  const came = useRef<string[]>([]).current;
  for (const s of here) if (!came.includes(s.id)) came.push(s.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const seats = useMemo(() => [...here].sort((a, b) => came.indexOf(a.id) - came.indexOf(b.id)), [here]);
  const leaving = useLeaving(seats);
  const free = !!stool;
  const Stool = stool?.onTap ? "button" : "span";
  const sits = known?.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { order, at: now, stool: empty } = useMemo(() => seating(seats, host, free, known), [seats, host, free, sits]);
  // (someone leaving goes from where they sat)
  const where = useRef(new Map<string, Place>()).current;
  for (const [id, p] of now) where.set(id, p);
  // everyone who is here when the table is first seen pops up one after another; later, each as they sit down
  const early = useRef(new Map(order.map((s, i) => [s.id, i]))).current;

  const everyone = [...seats, ...leaving];
  return (
    <Table
      ref={table}
      className={`round-table ${className}`}
      games={games}
      first={first}
      intro={false}
      onFront={onFront ?? (() => {})}
      onOpen={onOpen ?? (() => {})}
      onTurn={onTurn}
      hub={hub}
      behind={
        <>
          {stool && empty && (
            <Stool type={stool.onTap ? "button" : undefined} data-tap="" className="rt-seat rt-stool" style={at(empty, { zIndex: empty.z })} onClick={stool.onTap} aria-label={stool.onTap && stool.label}>
              <img src={art("thumb", "join")} alt="" width={288} height={288} draggable={false} />
              <span className="rt-hit" />
            </Stool>
          )}
          {everyone.map((s) => {
            const p = where.get(s.id);
            if (!p) return null;
            return <Person key={s.id} seat={s} place={p} host={s.id === host} mood={!s.on ? "sleep" : (crowd.moods[s.id] ?? (watching ? toward(p.x) : "idle"))} pokes={crowd.pokes[s.id] ?? 0} wait={early.get(s.id) ?? 0} gone={leaving.includes(s)} ghost={s.id === ghost} label={labelOf?.(s)} onTap={onBody} />;
          })}
        </>
      }
    >
      {stool && empty && (
        <span className="rt-tag rt-tag-stool" style={at(empty)} aria-hidden="true">
          {stool.label}
        </span>
      )}
      {seats.map((s) => {
        const p = where.get(s.id);
        if (!p) return null;
        const mine = s.id === me;
        const say = crowd.says[s.id];
        const Tag = onTag ? "button" : "span";
        return (
          <span key={s.id} className="rt-over" style={at(p)}>
            {s.want && !say && <Want game={s.want} onTap={onWant} label={wantLabel?.(s)} />}
            {say && <Word key={say.n} say={say} x={p.x} />}
            {(s.name || mine) && (
            <Tag type={onTag ? "button" : undefined} data-tap="" className={`rt-tag ${mine ? "is-me" : ""} ${s.on ? "" : "is-away"} ${p.back ? "is-back" : ""}`} onClick={onTag ? () => onTag(s) : undefined}>
              {/* (who sits here as their own 公仔 needs no small picture of it) */}
              {!!s.uid && !!s.av && !isSeated(s.fg) && <Avatar uid={s.uid} name={s.name} av={s.av} ac={seatColor(s)} size={18} frame={s.fr} />}
              <b>{mine && you ? you : s.name}</b>
            </Tag>
            )}
          </span>
        );
      })}
      {children}
    </Table>
  );
});

/** What someone says. At the end of the row it slides in, to stay on the screen, and its tip stays over their head. */
function Word({ say, x }: { say: Say; x: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const word = el.current;
    const table = word?.closest(".round-table");
    const seat = table?.querySelector<HTMLElement>(".rt-seat");
    if (!word || !table || !seat) return;
    // (the TV's stage is drawn at 1600 across and scaled to the screen)
    const stage = word.closest<HTMLElement>(".tv-canvas, .watch-canvas");
    const view = stage?.getBoundingClientRect() ?? { left: 0, right: document.documentElement.clientWidth, width: 1 };
    const k = stage ? view.width / stage.offsetWidth : 1;
    const at = table.getBoundingClientRect();
    const middle = (at.left + at.width / 2 - view.left) / k + (x * seat.offsetWidth) / 190;
    const half = word.offsetWidth / 2 + 8;
    const wide = (view.right - view.left) / k;
    const dx = middle < half ? half - middle : middle > wide - half ? wide - half - middle : 0;
    word.style.setProperty("--dx", `${dx.toFixed(1)}px`);
  }, [x]);
  return (
    <span ref={el} className={`rt-say rt-say-${say.tone}`}>
      {say.text}
    </span>
  );
}

function Want({ game, onTap, label }: { game: GameId; onTap?: (game: GameId) => void; label?: string }) {
  const El = onTap ? "button" : "span";
  // (an empty bubble says nothing: it comes up once there is something in it)
  const [here, setHere] = useState(false);
  return (
    <El type={onTap ? "button" : undefined} key={game} data-tap="" data-here={here || undefined} className="rt-want" onClick={onTap ? () => onTap(game) : undefined} aria-label={onTap ? label : undefined}>
      <span>
        <img src={art("thumb", game)} alt="" width={288} height={288} draggable={false} ref={(img) => void (img?.complete && setHere(true))} onLoad={() => setHere(true)} />
      </span>
    </El>
  );
}

const SQUISH: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.24, 0.62)", offset: 0.16, easing: "ease-out" },
  { transform: "translateY(-7%) scale(0.86, 1.17)", offset: 0.42, easing: "ease-in-out" },
  { transform: "scale(1.09, 0.92)", offset: 0.68, easing: "ease-in-out" },
  { transform: "none" },
];

function Person({ seat, place, host, mood, pokes, wait, gone, ghost, label, onTap }: { seat: SeatView; place: Place; host: boolean; mood: Mood; pokes: number; wait: number; gone: boolean; ghost: boolean; label?: string; onTap?: (s: SeatView) => void }) {
  const body = useRef<HTMLSpanElement>(null);
  const seen = useRef(pokes);
  useEffect(() => {
    if (pokes === seen.current) return;
    seen.current = pokes;
    play(body.current, SQUISH, { duration: 520 });
  }, [pokes]);
  const El = onTap ? "button" : "span";
  return (
    <El type={onTap ? "button" : undefined} data-tap="" data-seat={seat.id} className={`rt-seat ${gone ? "is-gone" : ""} ${ghost ? "is-ghost" : ""} ${place.x > 150 ? "is-end" : ""}`} style={at(place, { zIndex: place.z })} onClick={onTap && !gone ? () => onTap(seat) : undefined} aria-label={onTap ? label : undefined} disabled={onTap ? gone : undefined}>
      <span className="rt-drop" style={{ ["--wait" as string]: wait }}>
        <span className="rt-body" ref={body}>
          <Sitter seat={seat} crown={host} mood={mood} />
          {pokes > 0 && (
            <svg key={pokes} className="rt-pow" viewBox="-50 -50 100 100" aria-hidden="true">
              {[-72, -46, -20, 0, 20, 46, 72].map((a, i) => (
                <line key={a} x1="0" y1={i % 2 ? -30 : -34} x2="0" y2={i % 2 ? -41 : -47} transform={`rotate(${a})`} />
              ))}
            </svg>
          )}
        </span>
      </span>
      <span className="rt-hit" />
    </El>
  );
}
