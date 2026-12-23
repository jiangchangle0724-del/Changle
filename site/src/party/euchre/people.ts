import { useRef, useState } from "react";
import { seatColor } from "../../account/Avatar";
import { useReactionLabel } from "../../online/reactions";
import { useRoom, useRoomEvent } from "../../online/RoomContext";
import { FEELS } from "../../online/table/useCrowd";
import type { EuchreView, SeatView } from "../../shared/protocol";
import type { Shout } from "./Board";
import type { Look } from "./Seat";

/** Someone at the online table: their 公仔, or a 团子 in their own colour and hat, the host with the crown. */
export const lookOf = (s: SeatView, host: string | undefined): Look => ({ c: seatColor(s), hat: s.h, crown: s.id === host, own: s });

/**
 * What someone sitting at the table has just called out: here it is said from their own chair (for
 * everyone else it pops up at the edge of the screen: online/table/Shouts.tsx).
 */
export function useShout(v: EuchreView): Shout | null {
  const { me } = useRoom();
  const label = useReactionLabel();
  const [shout, setShout] = useState<Shout | null>(null);
  const n = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "react") return;
    const seat = v.seats.findIndex((s) => s.pid === e.pid);
    // (one's own is said by the button it came from)
    if (seat >= 0 && e.pid !== me) setShout({ id: ++n.current, seat, text: label(e.r), feel: FEELS[e.r] });
  });
  return shout;
}
