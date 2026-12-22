// 多人实时 (as people see each other in a shared document): someone else's answers have just changed.
// Each time they changed shows a ring for a moment, and the first of each person's carries their
// name. This phone's own row, and one it fills in for someone, show nothing: whoever taps knows.
import { useEffect, useRef, useState } from "preact/hooks";
import { parseSlot, partsOf } from "../../engine";
import type { EventState, Person, SlotKey } from "../../engine";

/** How long a change shows. */
const PING_MS = 2400;
/** One time someone else just changed, while the page shows it. `n` restarts its ring when it changes again. */
export type Ping = { id: string; name: string; tag: boolean; n: number };

/** The times others have just changed. `skip`: the rows this phone fills in itself. */
export function usePings(state: EventState | undefined, skip: readonly (string | null | undefined)[]): ReadonlyMap<SlotKey, Ping> {
  const showing = useRef<ReadonlyMap<SlotKey, Ping>>(new Map());
  const looked = useRef<number | null>(null);
  const people = useRef<readonly Person[] | null>(null);
  const count = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [, setGone] = useState(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  // worked out as the page draws the new state, so it costs no second drawing; only taking the
  // rings away again does
  if (state && looked.current !== state.v) {
    looked.current = state.v;
    const before = people.current;
    people.current = state.people;
    const order = (slot: SlotKey) => {
      const at = parseSlot(slot);
      return at ? state.days.indexOf(at.day) * 8 + partsOf(state.grain).indexOf(at.part) : 0;
    };
    const was = showing.current;
    let next: Map<SlotKey, Ping> | null = null;
    for (const p of before ? state.people : []) {
      if (skip.includes(p.id)) continue;
      const old = before!.find((b) => b.id === p.id)?.answers ?? {};
      const changed = [...new Set([...Object.keys(old), ...Object.keys(p.answers)])].filter((slot) => (old[slot] ?? 0) !== (p.answers[slot] ?? 0)).sort((a, b) => order(a) - order(b));
      if (changed.length === 0) continue;
      // changes coming in one after another add up, and each person's name shows once among them
      next ??= new Map(was);
      const named = [...was.values()].some((x) => x.id === p.id && x.tag);
      changed.forEach((slot, i) => {
        const kept = was.get(slot);
        next!.set(slot, { id: p.id, name: p.name, tag: (kept?.id === p.id && kept.tag) || (!named && i === 0), n: ++count.current });
      });
    }
    if (next) {
      showing.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        showing.current = new Map();
        setGone((n) => n + 1);
      }, PING_MS);
    }
  }
  return showing.current;
}
