/** The seats of an online table as the stage's people (who.tsx): apart, so a game on one phone doesn't load the tables' code. */
import { useMemo } from "react";
import { seatColor } from "../../account/Avatar";
import { Figure } from "../../components/Figure";
import { personColor } from "../../lib/people";
import { SeatFace } from "../../online/People";
import type { SeatView } from "../../shared/protocol";
import { nobody, type Who } from "./who";

/** `you`: what this phone calls its own seat ("你"), if it should. */
export function useSeatPeople(seats: SeatView[] | undefined, me?: string, you?: string): (id: string | null | undefined) => Who {
  return useMemo(() => {
    const as = (s: SeatView, bare?: boolean) => (bare ? { ...s, h: undefined } : s);
    const all = new Map<string, Who>(
      (seats ?? []).map((s) => [
        s.id,
        {
          id: s.id,
          name: you && s.id === me ? you : s.name,
          color: personColor(seatColor(s)),
          face: (size, bare) => <SeatFace seat={as(s, bare)} size={size} />,
          stand: (mood, bare) => <Figure seat={as(s, bare)} mood={mood} />,
          drawn: !!s.uid && !!s.fg,
        },
      ]),
    );
    return (id) => all.get(id ?? "") ?? nobody(id ?? "");
  }, [seats, me, you]);
}
