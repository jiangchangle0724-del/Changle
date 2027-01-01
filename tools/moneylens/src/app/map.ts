/**
 * The map under a year's trips (Trips.tsx): dots where there is land, home, and the places that were gone to, each trip
 * with the way it went. It is drawn from what the app carries (earth.ts): no map is asked for anywhere, so nobody learns
 * where somebody has been.
 */
import { DOTS, SPOTS } from "./earth";
import { LAND, type Area } from "./towns";

export type Point = { x: number; y: number };
export type TripsMap = {
  /** Which part of the world it is: another one when that changes. */
  of: string;
  /** The dots of land, each the start of a line that goes nowhere: with round ends, it is a dot. In `SIZES`, the smaller the nearer to the map's edge. */
  dots: string[];
  home?: Point;
  /** In the order they were given: the places of a trip that are known, and the way there from home and between them. */
  trips: { at: (Point & { id: string })[]; way: string }[];
};
type Spot = readonly [lat: number, lon: number];

let known: ReadonlyMap<string, Spot> | undefined;
/** Where a place is. Of a country that is known only by its money, where most of its people are; of a town the app doesn't know, nothing. */
export function spotOf(a: Area): Spot | undefined {
  known ??= new Map(SPOTS.split("|").map((line) => { const [, id = "", lat, lon] = /^(.*) (\S+) (\S+)$/.exec(line)!; return [id, [Number(lat), Number(lon)] as const]; }));
  return known.get(a.id) ?? (a.zh && (LAND.has(a.in) || a.in === "EUR") ? known.get(a.in) : undefined);
}

/** How far it is from one to the other, round the earth, in parts of its size: to say which is further. */
function away([lat1, lon1]: Spot, [lat2, lon2]: Spot): number {
  const rad = Math.PI / 180, a = Math.sin((lat2 - lat1) * rad / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(a));
}
/** Which of these places is the furthest from home (of those the app knows the position of). */
export function furthest(home: Area | undefined, places: readonly Area[]): Area | undefined {
  const from = home && spotOf(home);
  let best: Area | undefined, most = -1;
  for (const place of places) { const at = spotOf(place), far = at ? (from ? away(from, at) : 0) : -1; if (far > most) { most = far; best = place; } }
  return best;
}

/** A trip's places in the order they were gone to. Of two on one day the nearer to home comes first on the way there, and last on the way back. */
export function routeOf(home: Area | undefined, stops: readonly (readonly Area[])[]): Area[] {
  const from = home && spotOf(home), far = (a: Area): number => { const at = spotOf(a); return from && at ? away(from, at) : 0; }, last = stops.length - 1;
  const order = new Map<string, Area>();
  stops.forEach((day, i) => { for (const a of [...day].sort((a, b) => (far(a) - far(b)) * (i === last && last > 0 ? -1 : 1))) if (!order.has(a.id)) order.set(a.id, a); });
  return [...order.values()];
}

/** How far apart the dots are, in pixels, and the rows of them (each row stands between the dots of the one above). */
const GAP = 5.6, ROW = GAP * 0.866;
/** How wide a dot is, so far from the map's edge: the land fades out as a printed picture does. */
export const SIZES = [3.2, 2.6, 1.9, 1.1] as const;
const INSIDE = [40, 25, 12, 0];
/** The least that is shown, in dots of the finest layer that has it all: nearer than that, its coasts would be steps. */
const LEAST = [56, 32, 38];
/** What is left free round the places: of the width, and of the height (more, for the ways that rise above them). */
const ROUND = 1.42, ABOVE = 1.9;

const upright = (lat: number): number => -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI;
const level = (y: number): number => (Math.atan(Math.exp(-y * Math.PI / 180)) - Math.PI / 4) * 360 / Math.PI;

/** Is there land at this dot of a layer? */
const bits = new Map<number, Uint8Array>();
function landAt(layer: number, lat: number, lon: number): boolean {
  const { west, north, step, across, down, bits: packed } = DOTS[layer]!;
  let data = bits.get(layer);
  if (!data) bits.set(layer, data = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)));
  const col = Math.floor((((lon - west) % 360) + 360) % 360 / step), row = Math.floor((north - lat) / step);
  if (col < 0 || col >= across || row < 0 || row >= down) return false;
  const i = row * across + col;
  return (data[i >> 3]! & (128 >> (i & 7))) !== 0;
}

/** `home`, and each trip's places in the order they were gone to, on a map so wide and so high: of all of them, or as near as the one in sight (`at`) allows, with what else is there. */
export function mapOf(home: Area | undefined, trips: readonly (readonly Area[])[], width: number, height: number, at?: number): TripsMap | null {
  const from = home && spotOf(home), spots = trips.map((places) => places.flatMap((a) => { const at = spotOf(a); return at ? [{ id: a.id, at }] : []; })), seen = at === undefined ? spots.flat() : spots[at] ?? [];
  const all = [...(from ? [from] : []), ...seen.map((s) => s.at)];
  if (!seen.length) return null;
  // (the shorter way round the world: Japan is to the west of Vancouver)
  const middle = (from ?? all[0]!)[1], round = (lon: number): number => middle + ((lon - middle + 540) % 360) - 180;
  const xs = all.map(([, lon]) => round(lon)), ys = all.map(([lat]) => upright(lat)), mid = (v: readonly number[]): number => (Math.min(...v) + Math.max(...v)) / 2, span = (v: readonly number[]): number => Math.max(...v) - Math.min(...v);
  let layer = 0, wide = 0, x0 = 0, y0 = 0;
  for (; layer < DOTS.length; layer++) {
    const { west, north, step, across, down } = DOTS[layer]!, high = (v: number): number => v * height / width;
    wide = Math.min(360, Math.max(LEAST[layer]! * step, span(xs) * ROUND, span(ys) * ABOVE * width / height));
    x0 = mid(xs) - wide / 2;
    // (a little lower than the middle: the ways rise)
    y0 = mid(ys) - high(wide) * 0.56;
    if (layer === DOTS.length - 1 || (x0 >= west && x0 + wide <= west + across * step && level(y0) <= north && level(y0 + high(wide)) >= north - down * step)) break;
  }
  const scale = width / wide, put = ([lat, lon]: Spot): Point => ({ x: (round(lon) - x0) * scale, y: (upright(lat) - y0) * scale });
  const dots = SIZES.map(() => "");
  for (let row = 0, y = ROW / 2; y < height; y += ROW, row++) for (let x = row % 2 ? GAP : GAP / 2; x < width; x += GAP) {
    if (landAt(layer, level(y0 + y / scale), x0 + x / scale)) dots[INSIDE.findIndex((n) => Math.min(x, y, width - x, height - y) >= n)] += `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
  }
  const start = from && put(from), inside = ({ x, y }: Point): boolean => x > 4 && x < width - 4 && y > 4 && y < height - 4;
  return { of: `${layer} ${x0.toFixed(2)} ${y0.toFixed(2)} ${wide.toFixed(2)}`, dots, ...(start ? { home: start } : {}), trips: spots.map((of, i) => { const spot = of.map(({ id, at }) => ({ id, ...put(at) })); return { at: at === undefined || at === i ? spot : spot.filter(inside), way: wayOf([...(start ? [start] : []), ...spot]) }; }) };
}

/** From each to the next, in a bow that rises, the higher the further it is. */
function wayOf(points: readonly Point[]): string {
  return points.slice(1).map((to, i) => {
    const from = points[i]!, dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy);
    if (long < 4) return "";
    // (square to the way, on the side that is up; one that goes straight up bends to the left)
    const side = dx >= 0 ? 1 : -1, bow = Math.min(64, long * 0.26), cx = (from.x + to.x) / 2 + dy / long * bow * side, cy = (from.y + to.y) / 2 - dx / long * bow * side;
    return `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  }).join("");
}
