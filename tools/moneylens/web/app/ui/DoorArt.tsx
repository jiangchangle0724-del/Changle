// What the app comes to, for the screens before there is anything to show (signed out, and an empty vault): half a year
// of flowers that nobody spent, each month rising in its turn as the home's do (Bloom.tsx). A picture only, hidden from
// screen readers. Where the browser cannot draw it, one flat flower.
import { useEffect, useRef, useState } from "preact/hooks";
import { stage, type Plant, type Stage } from "./bloomstage";
import { categoryClass } from "./category";
import { inksOf, PETAL } from "./petals";
import { onStage } from "./stagecraft";

/** Nobody's months: how many petals of each, from the outside in. */
const KINDS = ["housing", "groceries", "dining", "shopping", "transport", "subscriptions", "entertainment", "gifts", "health"] as const;
const MONTHS: readonly (readonly number[])[] = [[20, 11, 7, 5, 4, 3, 2, 0, 2], [20, 10, 13, 12, 5, 3, 5, 2, 0], [20, 12, 6, 3, 6, 3, 1, 0, 3], [20, 13, 9, 8, 4, 3, 4, 3, 1], [20, 11, 8, 4, 5, 3, 3, 0, 2], [20, 12, 11, 9, 5, 4, 4, 6, 1]];
const SEEDS = [26, 12, 34, 20, 30, 24];
/** How long each stands before the next one's turn (ms), and how many turns there are in all. */
const TURN = 3600, TURNS = 11;

export function DoorArt() {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    const ink = inksOf(root.current!), sums = MONTHS.map((m) => m.reduce((a, b) => a + b, 0)), most = Math.max(...sums);
    const plants: Plant[] = MONTHS.map((m, i) => ({ tall: sums[i]! / most, look: { most, seeds: SEEDS[i]!, petals: m.flatMap((n, k) => Array.from({ length: n }, () => ({ ink: ink(KINDS[k]!), group: k }))) } }));
    let at = MONTHS.length - 1, turns = 0, timer: ReturnType<typeof setTimeout> | undefined;
    let it: Stage | null = null;
    const next = (): void => { at = (at + 1) % MONTHS.length; it?.choose(at); };
    const off = onStage(host.current!, (canvas) => {
      it = stage(canvas, { grown: false, bed: { foot: 0, head: 54, reach: 78, top: 0, side: 6 }, tapped: () => { turns = TURNS; next(); }, over: () => {}, failed: () => setFlat(true) });
      if (it) it.plant(plants, at); else setFlat(true);
      return it;
    });
    if (!it) return off;
    const wait = (): void => { timer = setTimeout(() => { if (turns++ >= TURNS || matchMedia("(prefers-reduced-motion: reduce)").matches) return; if (!document.hidden) next(); wait(); }, TURN); };
    wait();
    return () => { clearTimeout(timer); off(); };
  }, []);
  return <div class="door-art" aria-hidden="true" ref={root}>{flat ? <Flat months={MONTHS.at(-1)!} /> : <div class="door-stage" ref={host} />}</div>;
}

/** The same flower, laid flat: each petal further round by nature's own angle, and closer in. */
function Flat({ months }: { months: readonly number[] }) {
  const petals = months.flatMap((n, k) => Array.from({ length: n }, () => KINDS[k]!));
  return <svg class="door-flat" viewBox="-60 -60 120 120" focusable="false">
    {petals.map((kind, i) => {
      const t = i / (petals.length - 1), size = 1.7 - 0.95 * t;
      return <path key={i} class={categoryClass(kind)} d={PETAL} transform={`rotate(${(i * 137.508) % 360}) translate(${-6 * size} ${-54 + 44 * t}) scale(${size})`} />;
    })}
    <circle r={7} />
  </svg>;
}
