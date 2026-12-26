import { useEffect, useRef, useState } from "react";
import { useRoom } from "../../online/RoomContext";
import type { KingView } from "../../shared/protocol";

/**
 * With a big screen at the table, that's where everyone finds out: the phones tell each thing this much after it (ms),
 * and leave the show's sounds to it. A phone sent on to a TV over the air gets there late, by a fifth of a second on a
 * good evening and by a whole one or more with fifteen phones on the same Wi-Fi; told first in fifteen hands, gong and
 * all, the TV was always the last to know (Steve, 2026-12-25).
 */
export const BEHIND = { /** a page of its own on a TV or a computer */ screen: 1000, /** a phone that only watches, sent on to the TV */ mirrored: 1500 } as const;

/** How far this phone holds back (0: no big screen here). */
export function useBehind(): number {
  const { room, me } = useRoom();
  const far = room?.seats.some((s) => s.watch && s.on && s.id !== me) ? BEHIND.mirrored : room?.screens ? BEHIND.screen : 0;
  // (one that blinks off, reloading or looking for its Wi-Fi, is still the one they're all looking at)
  const [kept, setKept] = useState(far);
  useEffect(() => {
    if (far) return setKept(far);
    const id = window.setTimeout(() => setKept(0), 5000);
    return () => window.clearTimeout(id);
  }, [far]);
  return far || kept;
}

/** The game as this phone may tell it: an order just sealed waits till the big screen has read it out (the king wrote it: he isn't kept waiting). */
export function useHeld(v: KingView, me: string, behind: number): KingView {
  const { now } = useRoom();
  const shown = useRef(v);
  const [, wake] = useState(0);
  const was = shown.current;
  const wait = behind && v.phase === "command" && was.phase === "crown" && was.deal === v.deal && v.king !== me ? (v.at ?? 0) + behind - now() : 0;
  if (wait <= 0) shown.current = v;
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => wake((n) => n + 1), wait);
    return () => window.clearTimeout(id);
  }, [wait]);
  return shown.current;
}
