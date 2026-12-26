import { useRef } from "react";
import { namesNext } from "../../data/wheelNight";
import { hitNow, type Hit } from "../../games/wheel/Crew";
import type { SeatView, WheelView } from "../../shared/protocol";
import type { useNetWheel } from "../useNetWheel";

/**
 * 命运转盘 at an online table: whom the wheel has just come down on, from the moment it stands still under this
 * screen's flapper until its turn is over. The table counts it a second later (it lets everybody look first).
 */
export function useHit(v: WheelView, w: Pick<ReturnType<typeof useNetWheel>, "moving" | "landed" | "names" | "close">, players: readonly SeatView[]): Hit | null {
  const before = useRef(v.had ?? {});
  if (v.phase === "spin") before.current = v.had ?? {};
  const slice = v.result !== null ? v.slices[v.result] : null;
  if (w.moving || w.landed === null || !w.close || !slice) return null;
  const chosen = w.names?.list[w.landed];
  if (w.names && !chosen) return null;
  return hitNow({
    had: v.had ?? {},
    before: before.current,
    // (a second spin that picked who drinks: them, whatever the slice says of the others)
    slice: w.names?.why === "pick" ? { ...slice, id: "sip" } : slice,
    doer: chosen ?? v.turn,
    asks: !w.names && v.who === "fate" && namesNext(slice, players.length),
    ids: players.map((p) => p.id),
  });
}
