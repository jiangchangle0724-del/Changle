import { memo } from "react";
import { seatColor } from "../../account/Avatar";
import { art } from "../../lib/art";
import type { SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { useFeel } from "./feel";
import { Guest, type Mood } from "./Guest";
import { Mini } from "./Mini";

/** What it takes to draw someone: their seat at the table, or a signed-in person off it. */
export type Sits = Pick<SeatView, "id" | "uid" | "ac" | "c" | "h" | "fg" | "feel" | "quiet">;

/**
 * Someone at the table, wherever the table's people are drawn: their own 公仔 when that's the face they show
 * (account/toy), else 骰子团子 in their colour.
 */
export const Sitter = memo(function Sitter({ seat, crown, mood = "idle", className, later, on, face }: { seat: Sits; crown?: boolean; mood?: Mood; className?: string; later?: boolean; /** something a game put on their head in place of the hat, and a face only that game has: pictures drawn in a guest's place (docs/ART.md, stand) */ on?: string; face?: string }) {
  const c = seatColor(seat);
  // (a game that says what face they have means it: 憋住别笑)
  const feel = useFeel(face ? undefined : seat.feel);
  const guest = <Guest c={c} hat={seat.h} crown={crown} mood={mood} feel={feel} hush={seat.quiet} className={className} later={later} on={on} face={face} />;
  if (!seat.uid || !isSeated(seat.fg)) return guest;
  return <Mini uid={seat.uid} v={seat.fg} mood={mood} feel={feel} hush={seat.quiet} own={c} className={className} crown={(on || crown) && <img src={on ?? art("guest", "hat-crown")} alt="" width={360} height={360} draggable={false} />} instead={guest} />;
});
