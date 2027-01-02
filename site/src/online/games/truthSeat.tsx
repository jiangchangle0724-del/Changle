import { animate, useMotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import { Dumpling, toyRise, type Face, type Wear } from "../../games/TruthDumpling";
import { WALK, type TableSeat } from "../../games/TruthTable";
import { reduced } from "../../lib/motion";
import type { Turntable } from "../../lib/useTurntable";
import type { SeatView, TruthView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { SeatFace } from "../People";
import { usePlayers } from "../players";
import { useReached, useRoom } from "../RoomContext";
import { moodsOf } from "../table/moods";
import { TruthToy } from "./TruthToy";

/*
 * 真心话大冒险's people online, for the phones (NetTruth.tsx) and the big screen (TvTruth.tsx).
 */

/** Their own photo, when that's the face they show. */
export const photoOf = (s: SeatView | undefined, size = 56) => (s?.uid && s.av ? <SeatFace seat={s} size={size} /> : undefined);
/** They show their own 公仔 (dressed on 「我的」), and it can sit at a table (shared/seat.ts). */
type Toyed = SeatView & { uid: string; fg: number };
const hasToy = (s: SeatView | undefined): s is Toyed => !!s?.uid && isSeated(s.fg);

/** The color they have all over the table tonight. */
export const hueOf = (s: SeatView | undefined) => AV_COLORS[s ? seatColor(s) : 0];
/** What they have on: the hat they put on in the lobby, and the host's crown. */
export const wearOf = (s: SeatView | undefined, host: string | undefined): Wear | undefined => s && { hat: s.h, crown: s.id === host, feel: s.feel, quiet: s.quiet };

/** Somebody at this table, wherever it draws them: their own 公仔 or photo, else a dumpling in what they have on. */
export function Sits({ seat, host, face, size }: { seat: SeatView | undefined; host: string | undefined; face?: Face; size?: number }) {
  const doll = <Dumpling color={hueOf(seat)} wear={wearOf(seat, host)} face={face} />;
  if (hasToy(seat)) return <TruthToy uid={seat.uid} v={seat.fg} color={hueOf(seat)} crown={seat.id === host} feel={seat.feel} quiet={seat.quiet} face={face} instead={doll} />;
  return photoOf(seat, size) ?? doll;
}
/** ...and round the bottle (the table draws the dumplings itself). `size`: a photo's, in pixels */
export function sitting(s: SeatView, host: string | undefined, size?: number): Pick<TableSeat, "avatar" | "wear"> {
  const own = hasToy(s) ? <Sits seat={s} host={host} /> : photoOf(s, size);
  return own ? { avatar: own } : { wear: wearOf(s, host) };
}
/** The 公仔 of whoever shows one, as a picture draws it (truthPicture.ts), once it is here. */
export const toyOf = (s: SeatView | undefined) => (hasToy(s) ? (moodsOf(s.uid, s.fg).moods ?? undefined) : undefined);
/** How far over its seat each 公仔 reaches, in the order of `seats`, once it is here (undefined: whoever isn't one). */
export function useRises(seats: readonly SeatView[], host: string | undefined) {
  const [, again] = useState(0);
  const toys = seats.filter(hasToy);
  const which = toys.map((s) => `${s.uid}.${s.fg}`).join();
  useEffect(() => {
    let on = true;
    for (const s of toys) {
      const k = moodsOf(s.uid, s.fg);
      if (k.moods === undefined) void k.coming.then(() => on && again((n) => n + 1));
    }
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [which]);
  return seats.map((s) => {
    const top = toyOf(s)?.top;
    return top === undefined ? undefined : toyRise(top, s.id === host);
  });
}

/** How often the bottle has picked them, for their seat: the server counts it as it is thrown, and the seat only once the cork has landed (`up`). */
export const timesOf = (v: Pick<TruthView, "picked" | "phase" | "chosen">, id: string, up: boolean) => (v.picked?.[id] ?? 0) - (v.phase === "choose" && v.chosen === id && !up ? 1 : 0);

/** The longest turn the table takes (shared/engine/games/truth.ts), and a moment. */
const TURNS_MS = 7000;
/**
 * The bottle has come to rest for the whole table: `at`, by the table's clock. A phone whose own clock was put right
 * meanwhile could go on waiting for that; there, it has once the longest turn there is has gone by.
 */
export function useRested(at: number) {
  const reached = useReached(at);
  const [waited, setWaited] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(at), TURNS_MS);
    return () => window.clearTimeout(id);
  }, [at]);
  return reached || waited === at;
}

/** The table has a moment to say the new order back; after that this phone shows what the table has. */
const SAID_MS = 2500;
/**
 * The players round the table, as they really sit once the host has put them there (RoomView.placed). A
 * change the host makes shows on their own phone at once, before the table has said it back.
 */
export function useRing() {
  const { room, act } = useRoom();
  const seats = usePlayers();
  const [mine, setMine] = useState<{ order: string[]; at: number } | null>(null);
  const ring = useMemo(() => {
    const said = mine && mine.order.length === seats.length && mine.order.map((id) => seats.find((s) => s.id === id));
    return said && said.every((s) => s !== undefined) ? said : seats;
  }, [seats, mine]);
  useLayoutEffect(() => {
    if (!mine) return;
    if (seats.map((s) => s.id).join() === mine.order.join()) return setMine(null);
    const id = window.setTimeout(() => setMine(null), Math.max(0, mine.at + SAID_MS - Date.now()));
    return () => window.clearTimeout(id);
  }, [mine, seats]);
  const sit = (order: string[]) => {
    setMine({ order, at: Date.now() });
    act({ a: "sit", order });
  };
  return { seats: ring, placed: !!room?.placed, sit };
}

/**
 * Somebody has changed seats: the bottle goes on pointing at whoever it last picked, wherever that is now
 * (`sits`, the order they sit in; `turn`, where the first of them is). It is there at once as the table
 * counts, and what it still has to go on this screen is the `sway` it is drawn with.
 */
export function useSway(table: Turntable, sits: string, turn: number, rest: number) {
  const sway = useMotionValue(0);
  const was = useRef({ sits, turn });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { sits, turn };
    if (before.sits === sits || table.spinning) return;
    const from = before.turn - table.rotation.get() + sway.get();
    table.jump(rest);
    if (reduced()) return sway.set(0);
    const to = turn - table.rotation.get();
    sway.set(((((from - to + 180) % 360) + 360) % 360) - 180);
    const go = animate(sway, 0, { duration: WALK.ms / 1000, ease: [...WALK.ease] });
    return () => go.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sits, turn]);
  return sway;
}

/**
 * Where the bottle rests: at the one it last pointed at (`id`; null keeps it where it is), wherever they
 * sit now that people have come and gone. Before it has pointed at anyone here, at `first`.
 */
export function useBottleAt(seats: readonly SeatView[], id: string | null, first: string): number {
  const at = (who: string | null | undefined) => seats.findIndex((s) => s.id === who);
  const last = useRef<{ id: string; at: number } | null>(null);
  const now = [id, last.current?.id, last.current ? null : first].find((who) => at(who) >= 0);
  if (now) last.current = { id: now, at: at(now) };
  // (they've left: it stays as near as it can)
  return Math.max(0, Math.min(last.current?.at ?? 0, seats.length - 1));
}
