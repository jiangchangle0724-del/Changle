import { useMemo, useRef } from "react";
import { useRoom } from "../../../online/RoomContext";
import type { DrawView, KingView, TuneView } from "../../../shared/protocol";

export type On = NonNullable<KingView["play"]>;

/** The last this screen saw of the other game: it's still up while the curtain shuts on it. */
export function useLast(p: On | null | undefined) {
  const last = useRef<{ p: On; v: DrawView | TuneView } | null>(null);
  if (p?.v) last.current = { p, v: p.v };
  return last.current;
}

/** The other game's room: only the ones in it play, the king runs it, and what they do goes into the king's game. */
export function useLent(last: { p: On; v: DrawView | TuneView } | null, runs: boolean) {
  const { room, g } = useRoom();
  const p = last?.p;
  const v = last?.v;
  // (each turn is a lap of its own to 你画我猜, which keeps a lap's drawings)
  const view = useMemo(() => (v?.id === "draw" ? { ...v, lap: p!.at } : v), [v, p]);
  const as = useMemo(
    () => ({
      room: room && view ? { ...room, game: view, playing: view.id, seats: room.seats.map((s) => (s.watch || p!.who.includes(s.id) ? s : { ...s, watch: true })) } : room,
      isHost: runs,
      g: (x: string, rest: Record<string, unknown> = {}) => g("in", { g: { x, ...rest } }),
    }),
    [room, view, p, runs, g],
  );
  return { view, as };
}
