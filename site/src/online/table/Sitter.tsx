import { seatColor } from "../../account/Avatar";
import { art } from "../../lib/art";
import type { SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { useFeel } from "./feel";
import { Guest, type Mood } from "./Guest";
import { Mini } from "./Mini";

/** What it takes to draw someone: their seat at the table, or a signed-in person off it. */
export type Sits = Pick<SeatView, "id" | "uid" | "ac" | "c" | "h" | "fg" | "feel">;

/**
 * Someone at the table, wherever the table's people are drawn: their own 公仔 when that's the face they show
 * (account/toy), else 骰子团子 in their colour.
 */
export function Sitter({ seat, crown, mood = "idle", className, later }: { seat: Sits; crown?: boolean; mood?: Mood; className?: string; later?: boolean }) {
  const c = seatColor(seat);
  const feel = useFeel(seat.feel);
  const guest = <Guest c={c} hat={seat.h} crown={crown} mood={mood} feel={feel} className={className} later={later} />;
  if (!seat.uid || !isSeated(seat.fg)) return guest;
  return <Mini uid={seat.uid} v={seat.fg} mood={mood} feel={feel} own={c} className={className} crown={crown && <img src={art("guest", "hat-crown")} alt="" width={360} height={360} draggable={false} />} instead={guest} />;
}
