import { useEffect, useRef } from "react";
import type { Turntable } from "../lib/useTurntable";

/**
 * Where a bottle or a wheel sits when nothing is moving: on the server's slot (`rest`), on arrival and a
 * moment after the slot has changed without a spin seen here. When the table changes size every slot has
 * moved, so it goes there at once, or as the spin that is on comes to its end.
 */
export function useRest(table: Turntable, count: number, rest: number) {
  const now = useRef({ spinning: table.spinning, front: table.frontIndex, rest });
  now.current = { spinning: table.spinning, front: table.frontIndex, rest };
  const size = useRef<number | null>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (size.current !== count) {
      size.current = count;
      if (!now.current.spinning) table.jump(rest);
      else moved.current = true;
      return;
    }
    const id = window.setTimeout(() => {
      if (!now.current.spinning && now.current.front !== rest) table.jump(rest);
    }, 1200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, rest]);
  useEffect(() => {
    if (table.spinning || !moved.current) return;
    moved.current = false;
    table.jump(now.current.rest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table.spinning]);
}
