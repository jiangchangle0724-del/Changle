import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { DrawingPlateHandle, Wire } from "../components/DrawingPlate";
import type { StrokeOp } from "../shared/protocol";
import { useRoom } from "./RoomContext";

/** drawn points go out to the table in batches this often */
const FLUSH_MS = 45;
/** as many numbers as the table takes at once (engine/room.ts counts points) */
const PIECE = 600;

const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * What the drawer's hand does on the plate, told to the table (你画我猜 online). The plate is the
 * drawing; the table has a copy, and the other phones show that. Two things can set them apart: this
 * phone comes back to a drawing it had begun (a reload), and it takes the table's; or the line was down
 * for a moment and the table missed some of it, and gets the whole drawing again.
 */
export function useDrawWire(plate: RefObject<DrawingPlateHandle | null>, on: boolean): Wire {
  const { strokes, stroke } = useRoom();
  /** the line being drawn, and its points that haven't gone out yet */
  const line = useRef<{ id: string; wait: number[]; timer: number } | null>(null);
  /** an op of this phone's own is going into the store (anything else that changes it came from the table) */
  const mine = useRef(false);
  const missed = useRef(false);

  const wire = useMemo(() => {
    const tell = (op: StrokeOp) => {
      mine.current = true;
      stroke(op);
      mine.current = false;
    };
    const flush = () => {
      const l = line.current;
      if (!l) return;
      window.clearTimeout(l.timer);
      l.timer = 0;
      if (l.wait.length) tell({ o: "p", id: l.id, p: l.wait.splice(0) });
    };
    const w = {
      begin: (ink) => {
        line.current = { id: newId(), wait: [], timer: 0 };
        tell({ o: "b", id: line.current.id, c: ink.c, w: ink.w, p: [ink.p[0], ink.p[1]] });
      },
      more: (p) => {
        const l = line.current;
        if (!l) return;
        l.wait.push(...p);
        if (l.wait.length >= PIECE) flush();
        else if (!l.timer) l.timer = window.setTimeout(flush, FLUSH_MS);
      },
      end: () => {
        flush();
        if (line.current) tell({ o: "e", id: line.current.id });
        line.current = null;
        // (once whatever else this lift does is done: an undo, a true shape)
        if (missed.current) window.setTimeout(w.again, 0);
      },
      back: (n) => {
        for (let i = 0; i < n; i++) tell({ o: "u" });
      },
      wipe: () => tell({ o: "c" }),
      put: (lines) => {
        for (const l of lines) {
          const id = newId();
          tell({ o: "b", id, c: l.c, w: l.w, p: [l.p[0], l.p[1]] });
          for (let i = 2; i < l.p.length; i += PIECE) tell({ o: "p", id, p: l.p.slice(i, i + PIECE) });
          tell({ o: "e", id });
        }
      },
      /** the whole drawing, sent again */
      again: () => {
        if (line.current || !plate.current) return;
        missed.current = false;
        w.wipe();
        w.put(plate.current.ink());
      },
    } satisfies Wire & { again: () => void };
    return w;
  }, [stroke, plate]);

  useEffect(() => {
    if (!on) return;
    missed.current = false;
    const look = () => {
      const p = plate.current;
      if (mine.current || !p) return;
      const has = p.ink();
      const list = strokes.list;
      if (!has.length && !line.current) {
        if (list.length) p.load(list);
        return;
      }
      if (list.length === has.length && list.every((s, i) => s.p.length === has[i].p.length)) return;
      missed.current = true;
      wire.again();
    };
    look();
    return strokes.subscribe(look);
  }, [on, strokes, plate, wire]);

  return wire;
}
