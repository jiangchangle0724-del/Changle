// The map over a year's trips (Trips.tsx): the land as dots, home, every place gone to, and the way to those of the trip
// in sight, which draws itself; where that one was longest, a flower of what it took opens. For the eye: the trips have
// their names under their flowers; a tap on the map chooses the one nearest to it. In a year's story (Year.tsx) every
// trip is gone again, one after the other. The geometry is src/app/map.ts; every colour comes from the tokens.
import { useMemo, useRef } from "preact/hooks";
import { bloomOf } from "../../../src/app/bloom";
import { mapOf, routeOf, SIZES } from "../../../src/app/map";
import type { Trip } from "../../../src/app/trips";
import { categoryClass } from "./category";
import { useSize } from "./line";

/** A tap further than this from any place (in pixels) means none of them. */
const REACH = 44;
/** One of the five petals of the flower that stands on the map, from its heart up (poster.ts has the same one). */
const PETAL = "M0-1.4C-3.9-3.9-4.3-8.6 0-10.8 4.3-8.6 3.9-3.9 0-1.4Z";

/** What a trip took, as five petals. (Never five yellow ones: those are for a funeral.) */
export function petalsOf({ sums }: Trip): (string | null)[] {
  const { spent, shares } = sums[0]!, whole = shares.reduce((n, s) => n + Math.max(0, s.amount), 0);
  const petals = bloomOf({ month: "", spending: spent, income: 0, net: 0, lines: 1, shares }, whole / 5).parts.flatMap((p) => Array<string | null>(p.petals).fill(p.category)).slice(0, 5);
  return petals.every((category) => category === "groceries") ? petals.map((category, k) => (k % 2 ? "dining" : category)) : petals;
}

/** `at`: the trip in sight; without one, all of them, from the first on. */
export function TripMap({ trips, at, label, choose, class: name = "trip-map" }: { trips: readonly Trip[]; at?: string; label: string; choose?: (id: string) => void; class?: string }) {
  const plot = useRef<SVGSVGElement>(null), [width, height] = useSize(plot, [358, 190]), home = trips[0]?.home;
  const shown = trips.findIndex((x) => x.id === at), map = useMemo(() => mapOf(home, trips.map((x) => routeOf(x.home, x.stops)), width, height, at === undefined ? undefined : shown), [home?.id, trips, width, height, shown]);
  if (!map) return null;
  const tap = (event: MouseEvent): void => {
    const box = plot.current!.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    const near = map.trips.flatMap(({ at }, i) => at.map((p) => ({ i, away: Math.hypot(p.x - x, p.y - y) }))).sort((a, b) => a.away - b.away)[0];
    if (near && near.away < REACH) choose?.(trips[near.i]!.id);
  };
  const gone = (i: number): preact.ComponentChildren => {
    const trip = trips[i]!, main = map.trips[i]!.at.find((p) => p.id === trip.places[0]!.id);
    // (made again with each trip chosen, so that its way is seen to be gone)
    return <g class="trip-gone" key={trip.id}>
      <path class="trip-way" d={map.trips[i]!.way} pathLength={1} />
      {map.trips[i]!.at.map((p) => p !== main && <circle class="trip-spot is-at" key={p.id} cx={p.x} cy={p.y} r={4} />)}
      {main && <g transform={`translate(${main.x.toFixed(1)} ${main.y.toFixed(1)})`}><g class="trip-bloom">
        {petalsOf(trip).map((category, k) => <path key={k} class={categoryClass(category)} d={PETAL} transform={`rotate(${k * 72})`} />)}
        <circle r={2.4} />
      </g></g>}
    </g>;
  };
  return <svg class={name} ref={plot} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} onClick={choose && tap}>
    <g class="trip-ground" key={map.of}>{map.dots.map((d, i) => <path class="trip-land" key={i} d={d} stroke-width={SIZES[i]} />)}</g>
    {at !== undefined && map.trips.map(({ at: spots }, i) => i !== shown && spots.map((p) => <circle class="trip-spot" key={`${trips[i]!.id}-${p.id}`} cx={p.x} cy={p.y} r={3.5} />))}
    {shown >= 0 && gone(shown)}
    {map.home && <g class="trip-home" transform={`translate(${map.home.x.toFixed(1)} ${map.home.y.toFixed(1)})`}><circle r={8} /><path d="M-4 .4 0-3.2 4 .4M-2.8-.4V3.4H2.8V-.4" /></g>}
    {/* (all of them: on a map of the world the nearer ones stand round home, over it) */}
    {at === undefined && trips.map((_, i) => gone(i))}
  </svg>;
}
