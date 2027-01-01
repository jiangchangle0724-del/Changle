// The map over a year's trips (Trips.tsx): the land as dots, home, every place gone to, and the way to those of the trip
// in sight, which draws itself. For the eye: the trips have their names under their flowers; a tap on the map chooses the
// one nearest to it. The geometry is src/app/map.ts; every colour comes from the tokens.
import { useMemo, useRef } from "preact/hooks";
import { mapOf, SIZES } from "../../../src/app/map";
import type { Area } from "../../../src/app/towns";
import { useSize } from "./line";

/** A tap further than this from any place (in pixels) means none of them. */
const REACH = 44;

export function TripMap({ home, trips, at, label, choose }: { home: Area | undefined; trips: readonly { id: string; places: readonly Area[] }[]; at: string; label: string; choose: (id: string) => void }) {
  const plot = useRef<SVGSVGElement>(null), [width, height] = useSize(plot, [358, 190]);
  const map = useMemo(() => mapOf(home, trips.map((x) => x.places), width, height), [home?.id, trips, width, height]), shown = trips.findIndex((x) => x.id === at);
  if (!map) return null;
  const tap = (event: MouseEvent): void => {
    const box = plot.current!.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    const near = map.trips.flatMap(({ at }, i) => at.map((p) => ({ i, away: Math.hypot(p.x - x, p.y - y) }))).sort((a, b) => a.away - b.away)[0];
    if (near && near.away < REACH) choose(trips[near.i]!.id);
  };
  return <svg class="trip-map" ref={plot} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} onClick={tap}>
    {map.dots.map((d, i) => <path class="trip-land" key={i} d={d} stroke-width={SIZES[i]} />)}
    {map.trips.map(({ at: spots }, i) => i !== shown && spots.map((p, k) => <circle class="trip-spot" key={`${trips[i]!.id}-${k}`} cx={p.x} cy={p.y} r={3.5} />))}
    {/* (made again with each trip chosen, so that its way is seen to be gone) */}
    <g key={at}>
      <path class="trip-way" d={map.trips[shown]?.way} pathLength={1} />
      {map.trips[shown]?.at.map((p, k) => <circle class="trip-spot is-at" key={k} cx={p.x} cy={p.y} r={k ? 4 : 5.5} />)}
    </g>
    {map.home && <g class="trip-home" transform={`translate(${map.home.x.toFixed(1)} ${map.home.y.toFixed(1)})`}><circle r={8} /><path d="M-4 .4 0-3.2 4 .4M-2.8-.4V3.4H2.8V-.4" /></g>}
  </svg>;
}
