import { useRef } from "react";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import type { SeatView } from "../../shared/protocol";
import { SeatFace } from "../People";

/*
 * 真心话大冒险's people online, for the phones (NetTruth.tsx) and the big screen (TvTruth.tsx).
 */

/** Their own photo when they have one; everyone else is a dumpling (undefined: the table draws it). */
export const photoOf = (s: SeatView | undefined, size = 56) => (s?.uid && s.av ? <SeatFace seat={s} size={size} /> : undefined);

/** The color they have all over the table tonight. */
export const hueOf = (s: SeatView | undefined) => AV_COLORS[s ? seatColor(s) : 0];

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
