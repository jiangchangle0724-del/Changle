/**
 * 打碟 · 跨年 (Dec 21): how long to midnight, the same on the big screen and every phone: counted on the
 * rooms server's clock (RoomContext's `now`), a tick on each whole second near the end. Whose midnight:
 * the table's, as most of its phones have it (`v.first.off`; Dec 22: a TV on old time zone tables had
 * Vancouver's an hour late, one set to Beijing's had it in the morning); before a phone has said, this
 * device's own.
 */
import { useEffect, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { hereOffset } from "../../../lib/here";
import { nyeNow } from "../../../router";
import { midnightNear, type Midnight } from "../../../shared/dj/midnight";

/** (local runs: the page's ?now= moves its clock; nothing on the site) */
export const PREVIEW_MS = nyeNow().getTime() - Date.now();

export type Near = { on: Midnight; /** whole seconds to go; 0 and less: since midnight */ left: number };

/** The midnight near now, or null; `off`: the host has it off; `table`: what the table's clock is ahead of UTC. */
export function useMidnight(off = false, table?: number | null): Near | null {
  const { now } = useRoom();
  const [near, setNear] = useState<Near | null>(null);
  useEffect(() => {
    if (off) {
      setNear(null);
      return;
    }
    let timer = 0;
    const step = () => {
      const t = now() + PREVIEW_MS;
      const r = midnightNear(t, table ?? hereOffset(t));
      const left = r ? Math.ceil(r.left) : 0;
      setNear((was) => (r ? (was && was.on.key === r.on.key && was.left === left ? was : { on: r.on, left }) : null));
      // (the next whole second, and a hair past it; nothing near: a look every half minute)
      timer = window.setTimeout(step, r ? (r.left - Math.floor(r.left)) * 1000 + 12 : 30_000);
    };
    step();
    document.addEventListener("visibilitychange", step);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", step);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, table]);
  return near;
}
