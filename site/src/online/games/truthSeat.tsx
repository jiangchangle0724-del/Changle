import { animate, useMotionValue } from "motion/react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import type { Wear } from "../../games/TruthDumpling";
import { WALK } from "../../games/TruthTable";
import { reduced } from "../../lib/motion";
import type { Turntable } from "../../lib/useTurntable";
import type { SeatView } from "../../shared/protocol";
import { SeatFace } from "../People";
import { usePlayers } from "../players";
import { useRoom } from "../RoomContext";

/*
 * 真心话大冒险's people online, for the phones (NetTruth.tsx) and the big screen (TvTruth.tsx).
 */

/** Their own photo when they have one; everyone else is a dumpling (undefined: the table draws it). */
export const photoOf = (s: SeatView | undefined, size = 56) => (s?.uid && s.av ? <SeatFace seat={s} size={size} /> : undefined);

/** The color they have all over the table tonight. */
export const hueOf = (s: SeatView | undefined) => AV_COLORS[s ? seatColor(s) : 0];
/** What they have on: the hat they put on in the lobby, and the host's crown. */
export const wearOf = (s: SeatView | undefined, host: string | undefined): Wear | undefined => s && { hat: s.h, crown: s.id === host };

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
