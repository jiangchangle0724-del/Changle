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
