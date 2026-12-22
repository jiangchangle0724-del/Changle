/**
 * 打碟 · 全场沸腾 on a screen (Dec 21): the meter everyone's throws fill, worked out here from the
 * throws as they're heard (shared/dj/boil.ts: the same sum the rooms server does), so it moves with
 * every one and costs no message; the room says when it's full.
 */
import { useMemo, useRef } from "react";
import { useRoom, useRoomEvent } from "../../online/RoomContext";
import { BOIL, fillOf, meterAdd, meterAt, resting, TOSS, type Meter } from "../../shared/dj/boil";
import type { DjView } from "../../shared/protocol";

export function useMeter(v: DjView, onThrow?: (e: { pid: string; k: number; n: number; px: number; v: number }) => void, onBoil?: () => void) {
  const { now, room } = useRoom();
  const m = useRef<Meter>({ m: 0, at: 0 });
  const boiled = useRef(0);
  const fill = useRef(1);
  fill.current = fillOf((room?.seats ?? []).filter((s) => s.on && !s.watch).length);
  const last = useRef(0);
  last.current = Math.max(boiled.current, v.boil?.at ?? 0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || !e.pid) return;
    if (e.fx === "toss" && e.data) {
      const [k, n, px, power] = e.data;
      if (k !== TOSS.cold && !resting(last.current, now())) m.current = meterAdd(m.current, n, now());
      onThrow?.({ pid: e.pid, k, n, px: px / 100, v: power / 100 });
    } else if (e.fx === "boil") {
      m.current = { m: 0, at: now() };
      boiled.current = last.current = now();
      onBoil?.();
    }
  });
  return useMemo(
    () => ({
      /** how full it is, 0 to 1 */
      level: () => (resting(last.current, now()) ? 0 : Math.min(1, meterAt(m.current, now()) / fill.current)),
      /** how much of the rest after the last one is left, 0 to 1 */
      rest: () => (resting(last.current, now()) ? 1 - (now() - last.current) / BOIL.restMs : 0),
      /** whether the stage is going off now */
      boiling: () => last.current > 0 && now() - last.current < BOIL.showMs,
    }),
    [now],
  );
}
export type MeterNow = ReturnType<typeof useMeter>;
