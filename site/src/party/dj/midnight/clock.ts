/**
 * 打碟 · 跨年 (Dec 21): how long to midnight, the same on the big screen and every phone: counted on the
 * rooms server's clock (RoomContext's `now`), to this device's own midnight, a tick on each whole
 * second near the end.
 */
import { useEffect, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { nyeNow } from "../../../router";
import { midnightNear, type Midnight } from "../../../shared/dj/midnight";

/** (local runs: the page's ?now= moves its clock; nothing on the site) */
const SHIFT = nyeNow().getTime() - Date.now();

export type Near = { on: Midnight; /** whole seconds to go; 0 and less: since midnight */ left: number };

/** The midnight near now, or null; `off`: the host has it off. */
export function useMidnight(off = false): Near | null {
  const { now } = useRoom();
  const [near, setNear] = useState<Near | null>(null);
  useEffect(() => {
    if (off) {
      setNear(null);
      return;
    }
    let timer = 0;
    const step = () => {
      const r = midnightNear(now() + SHIFT);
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
  }, [off]);
  return near;
}
