// 送货路线 (T115): the order a day's deliveries are gone to in, worked out from their addresses alone: each one's postal
// code says about where it is (fsa.ts), its city where there's no code. Nothing is asked of a map service, so no address
// leaves the site for it; the merchant puts right by hand what they know better. Pure rules, the same for the page that
// shows it (src/client/ui/Run.tsx) and in the tests.
import { areaAt } from "./fsa";

/** Which side of the water: from one to another is over a bridge or through a tunnel, however near they look. */
type Side = "north" | "main" | "richmond" | "south";
export interface Place {
  lat: number;
  lng: number;
  side: Side;
}

const POSTAL = /\b(V\d[A-Z])[ -]?\d[A-Z]\d\b/i;
/** A code's area by its side: over the Burrard Inlet, on Lulu Island, south of the Fraser; the rest (Vancouver to Mission) is one. */
const NORTH = /^V7[GHJKLMNPRSTVW]|^V8[BE]/;
const RICHMOND = /^V6[VWXY]|^V7[ABCE]/;
const SOUTH = /^V1M|^V2[PRSTYZ]|^V3[AGRSTVWXZ]|^V4[ABCEGKLMNPWXZ]/;
const sideOf = (area: string): Side => (NORTH.test(area) ? "north" : RICHMOND.test(area) ? "richmond" : SOUTH.test(area) ? "south" : "main");

/** The cities, as people write them after a street, in either language: about their middles. One whose name begins another's comes first. */
const CITIES: readonly [RegExp, number, number, Side][] = [
  [/north van(?:couver)?|北[温溫](?:哥[华華])?/, 49.322, -123.075, "north"],
  [/west van(?:couver)?|西[温溫]哥[华華]/, 49.335, -123.165, "north"],
  [/port coquitlam|poco|高[贵貴]林港/, 49.262, -122.775, "main"],
  [/port moody|[满滿]地[宝寶]港?/, 49.284, -122.86, "main"],
  [/new west(?:minster)?|新西敏|二埠/, 49.207, -122.912, "main"],
  [/north delta|北三角洲/, 49.155, -122.91, "south"],
  [/white rock|白石[镇鎮]?/, 49.026, -122.805, "south"],
  [/maple ridge|[枫楓][树樹][岭嶺]/, 49.22, -122.6, "main"],
  [/pitt meadows/, 49.221, -122.69, "main"],
  [/metrotown|[丽麗]晶|[铁鐵]道[镇鎮]/, 49.226, -123.0, "main"],
  [/coquitlam|高[贵貴]林/, 49.275, -122.8, "main"],
  [/burnaby|本[拿那]比/, 49.243, -122.975, "main"],
  [/richmond|列治文/, 49.166, -123.135, "richmond"],
  [/surrey|素里/, 49.145, -122.825, "south"],
  [/langley|[兰蘭]里/, 49.11, -122.64, "south"],
  [/tsawwassen/, 49.02, -123.07, "south"],
  [/ladner/, 49.09, -123.08, "south"],
  [/delta|三角洲/, 49.1, -122.98, "south"],
  [/abbotsford|阿伯茨福德/, 49.05, -122.31, "south"],
  [/chilliwack|奇利瓦克/, 49.17, -121.95, "south"],
  [/squamish|斯[阔闊]米什/, 49.7, -123.156, "north"],
  [/vancouver|[温溫]哥[华華]/, 49.25, -123.11, "main"],
];
const CITY = new RegExp(CITIES.map(([word]) => `(${word.source})`).join("|"), "gi");

/** About where an address is: by its postal code, else by the city it names last ("1234 Burnaby St, Vancouver"); null when it says neither. */
export function placeOf(address: string): Place | null {
  const text = address.normalize("NFKC");
  const area = POSTAL.exec(text)?.[1].toUpperCase();
  const at = area ? areaAt(area) : null;
  if (area && at) return { ...at, side: sideOf(area) };
  const last = [...text.matchAll(CITY)].at(-1);
  if (!last) return null;
  const [, lat, lng, side] = CITIES[last.slice(1).findIndex((word) => word !== undefined)];
  return { lat, lng, side };
}

/** Going over the water costs about this many kilometres of driving round. */
const OVER = 6;
/** The waters between two sides: from the North Shore everything but the city is two away. */
const waters = (a: Side, b: Side): number => (a === b ? 0 : (a === "north" || b === "north") && a !== "main" && b !== "main" ? 2 : 1);
/** About how far apart, in kilometres: as the crow flies here (a degree of longitude is 72.6 km at this latitude), and the water between. */
export const farOf = (a: Place, b: Place): number => Math.hypot((a.lat - b.lat) * 111.2, (a.lng - b.lng) * 72.6) + OVER * waters(a.side, b.side);

/** The places in an order that's short to drive, by their numbers: from `from` where it's known, ending anywhere. */
export function pathOf(places: readonly Place[], from: Place | null): number[] {
  const n = places.length;
  // (each pair's distance once: a car full of stops is tried in thousands of orders)
  const far = places.map((a) => places.map((b) => farOf(a, b)));
  const first = places.map((place) => (from ? farOf(from, place) : 0));
  const cost = (path: readonly number[]): number => {
    let sum = first[path[0]];
    for (let i = 1; i < n; i++) sum += far[path[i - 1]][path[i]];
    return sum;
  };
  /** the nearest next, each time */
  const greedy = (start: number): number[] => {
    const path = [start];
    const left = new Set(places.keys());
    left.delete(start);
    while (left.size) {
      const here = far[path[path.length - 1]];
      let best = -1;
      for (const at of left) if (best < 0 || here[at] < here[best] - 1e-9) best = at;
      left.delete(best);
      path.push(best);
    }
    return path;
  };
  /** …then a stretch turned round, or a place moved, for as long as that makes it shorter */
  const better = (path: number[]): [path: number[], km: number] => {
    let km = cost(path);
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const tries: number[][] = [];
          if (i < j) tries.push([...path.slice(0, i), ...path.slice(i, j + 1).reverse(), ...path.slice(j + 1)]);
          const rest = path.filter((_, at) => at !== i);
          rest.splice(j, 0, path[i]);
          tries.push(rest);
          for (const one of tries) {
            const it = cost(one);
            if (it < km - 1e-6) [path, km, again] = [one, it, true];
          }
        }
    }
    return [path, km];
  };
  if (n < 2) return [...places.keys()];
  let [best, short] = better(greedy(0));
  // (begun from each, or a third of them where there are many: on a phone that's a blink)
  for (let start = 1; start < n; start += n > 12 ? 3 : 1) {
    const [path, km] = better(greedy(start));
    if (km < short - 1e-6) [best, short] = [path, km];
  }
  return best;
}

export interface ToGo {
  address: string;
  /** the time booked for it, or none */
  slotAt: number | null;
}
/**
 * A day's deliveries in the order to go: those with a time booked by their times, near ones together within each; those
 * with none wherever they're least out of the way; and one whose address says nothing of where it is last (`lost`), for the
 * merchant to put in its place. The same addresses always make the same route.
 */
export function routeOf<T extends ToGo>(stops: readonly T[], from: Place | null): { stops: T[]; lost: T[] } {
  // (the same building or block next to each other: their codes say so to the last letter)
  const block = (address: string) => `${/\bV\d[A-Z][ -]?\d[A-Z]\d\b/i.exec(address.normalize("NFKC"))?.[0].toUpperCase().replace(/[ -]/, "") ?? "~"}${address}`;
  const all = [...stops].sort((a, b) => (block(a.address) < block(b.address) ? -1 : 1)).map((stop) => ({ stop, place: placeOf(stop.address) }));
  const known = all.filter((one): one is { stop: T; place: Place } => one.place !== null);
  const lost = all.filter(({ place }) => place === null).map(({ stop }) => stop);
  const times = [...new Set(known.flatMap(({ stop }) => stop.slotAt ?? []))].sort((a, b) => a - b);
  const out: { stop: T; place: Place }[] = [];
  const put = (group: typeof known) => {
    const path = pathOf(group.map(({ place }) => place), out.at(-1)?.place ?? from);
    out.push(...path.map((at) => group[at]));
  };
  for (const time of times) put(known.filter(({ stop }) => stop.slotAt === time));
  const loose = known.filter(({ stop }) => stop.slotAt === null);
  if (!times.length) put(loose);
  else
    for (const one of loose) {
      let [best, extra] = [0, Infinity];
      for (let at = 0; at <= out.length; at++) {
        const [before, after] = [at ? out[at - 1].place : from, out[at]?.place];
        const it = (before ? farOf(before, one.place) : 0) + (after ? farOf(one.place, after) : 0) - (before && after ? farOf(before, after) : 0);
        if (it < extra - 1e-9) [best, extra] = [at, it];
      }
      out.splice(best, 0, one);
    }
  // (a lost one with a time goes by its time; the others last)
  const route = out.map(({ stop }) => stop);
  for (const stop of lost) {
    const before = route.reduce((at, one, n) => (stop.slotAt !== null && one.slotAt !== null && one.slotAt <= stop.slotAt ? n + 1 : at), 0);
    route.splice(stop.slotAt === null ? route.length : before, 0, stop);
  }
  return { stops: route, lost };
}

export interface Spot {
  x: number;
  y: number;
}
/** A sketch's dots stand at least this far apart. */
const APART = 25;
/**
 * About where the doors are, to draw: each place's spot in a picture `wide` by `high`, `edge` from its sides, stretched a
 * little where they lie in a line; those in one neighbourhood side by side. Where the round starts from pulls the picture
 * only so far: from further off, it's at the picture's edge.
 */
export function sketchOf(places: readonly Place[], from: Place | null, wide: number, high: number, edge: number): { spots: Spot[]; from: Spot | null } {
  if (!places.length) return { spots: [], from: null };
  const [xs, ys] = [places.map((one) => one.lng * 72.6), places.map((one) => -one.lat * 111.2)];
  /** from the least to the most of them, in kilometres, and a little towards the start */
  const reach = (all: readonly number[], start: number | null): [number, number] => {
    const [least, most] = [Math.min(...all), Math.max(...all)];
    const more = Math.max(most - least, 3) * 0.4;
    return start === null ? [least, most] : [Math.min(least, Math.max(start, least - more)), Math.max(most, Math.min(start, most + more))];
  };
  const [west, east] = reach(xs, from && from.lng * 72.6);
  const [north, south] = reach(ys, from && -from.lat * 111.2);
  const most = [(wide - 2 * edge) / Math.max(east - west, 0.5), (high - 2 * edge) / Math.max(south - north, 0.5)];
  const [kx, ky] = [Math.min(most[0], most[1] * 1.7), Math.min(most[1], most[0] * 1.7)];
  const inside = ({ x, y }: Spot): Spot => ({ x: Math.min(wide - edge, Math.max(edge, x)), y: Math.min(high - edge, Math.max(edge, y)) });
  const at = (x: number, y: number): Spot => inside({ x: wide / 2 + (x - (west + east) / 2) * kx, y: high / 2 + (y - (north + south) / 2) * ky });
  const spots = places.map((_, n) => at(xs[n], ys[n]));
  // (pushed apart a little at a time, and back in where that took them out)
  for (let turn = 0; turn < 80; turn++) {
    let still = true;
    for (let a = 0; a < spots.length; a++)
      for (let b = a + 1; b < spots.length; b++) {
        const [dx, dy] = [spots[b].x - spots[a].x, spots[b].y - spots[a].y];
        const far = Math.hypot(dx, dy);
        if (far >= APART) continue;
        still = false;
        // (one on the other: each pair its own way)
        const [ux, uy] = far > 0.01 ? [dx / far, dy / far] : [Math.cos(b * 2.4), Math.sin(b * 2.4)];
        const push = (APART - far) / 2 + 0.2;
        spots[a] = inside({ x: spots[a].x - ux * push, y: spots[a].y - uy * push });
        spots[b] = inside({ x: spots[b].x + ux * push, y: spots[b].y + uy * push });
      }
    if (still) break;
  }
  if (!from) return { spots, from: null };
  let start = at(from.lng * 72.6, -from.lat * 111.2);
  for (const spot of spots) {
    const far = Math.hypot(start.x - spot.x, start.y - spot.y);
    if (far < APART) start = inside({ x: spot.x + (far > 0.01 ? (start.x - spot.x) / far : 0) * APART, y: spot.y + (far > 0.01 ? (start.y - spot.y) / far : 1) * APART });
  }
  return { spots, from: start };
}
