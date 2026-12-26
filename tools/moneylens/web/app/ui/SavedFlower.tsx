// What was just saved, as the flower it makes (Import.tsx): a petal is so much spent, in its category's colour, as on
// the home. For the eye only: the list under it says the same. Where it cannot be drawn there is only what is said.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { bloomOf, worthOf } from "../../../src/app/bloom";
import type { Share } from "../../../src/app/overview";
import { stage } from "./bloomstage";
import { inksOf } from "./petals";
import { onStage } from "./stagecraft";

export function SavedFlower({ spent }: { spent: Share[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  useLayoutEffect(() => {
    const all = { month: "", spending: 0, income: 0, net: 0, lines: 0, shares: spent }, ink = inksOf(host.current!);
    const petals = bloomOf(all, worthOf([all])).parts.flatMap((p) => Array.from({ length: p.petals }, () => ({ ink: ink(p.category), group: 0 })));
    return onStage(host.current!, (canvas) => {
      const it = stage(canvas, { grown: false, bed: null, tapped: () => {}, over: () => {}, failed: () => setFlat(true) });
      if (it) it.plant([{ tall: 1, look: { petals, seeds: 0 } }], 0); else setFlat(true);
      return it;
    });
  }, []);
  return flat ? null : <div class="saved-flower" ref={host} aria-hidden="true" />;
}
