import { seatColor } from "../../account/Avatar";
import type { SeatView } from "../../shared/protocol";

/** Everyone's 团子 colour, by its number: the seat's own, which nobody else at the table has (shared/looks.ts). */
export const tableColors = (players: readonly SeatView[]): Record<string, number> => Object.fromEntries(players.map((s) => [s.id, seatColor(s)]));
