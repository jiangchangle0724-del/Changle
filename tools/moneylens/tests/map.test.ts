/** The map under somebody's trips (map.ts, earth.ts): every place has its spot, the land is where it is, and the ways go as they were gone. */
import assert from "node:assert/strict";
import test from "node:test";
import { DOTS } from "../src/app/earth";
import { furthest, mapOf, routeOf, SIZES, spotOf } from "../src/app/map";
import { LAND, TOWNS, type Area } from "../src/app/towns";

const AREAS = [...new Map([...TOWNS.values()].flatMap((by) => [...by.values()]).map((a) => [a.id, a])).values()];
const place = (en: string): Area => AREAS.find((a) => a.en === en)!;
const country = (code: string): Area => { const l = LAND.get(code)!; return { id: l.en, in: code, zh: l.zh, en: l.en }; };
/** How many dots of land there are, and whether there is one so near to a point. */
const points = (dots: readonly string[]): [number, number][] => dots.flatMap((d) => [...d.matchAll(/M([\d.]+) ([\d.]+)h0/g)].map((m) => [Number(m[1]), Number(m[2])] as [number, number]));

test("every place the app knows has a spot, and so has every country; a town it does not know has none", () => {
  assert.ok(AREAS.length > 300);
  for (const a of AREAS) { const at = spotOf(a); assert.ok(at && Math.abs(at[0]) < 75 && Math.abs(at[1]) <= 180, a.en); }
  for (const code of LAND.keys()) assert.ok(spotOf(country(code)), code);
  assert.ok(spotOf({ id: "EUR", in: "EUR", zh: "欧洲", en: "Europe" }));
  assert.equal(spotOf({ id: "WELLSPRINGS BC", in: "BC", zh: "", en: "Wellsprings" }), undefined);
  // (Canada's and the States' places are where those are, and a country's towns near it)
  for (const a of AREAS) {
    const [lat, lon] = spotOf(a)!, land = LAND.get(a.in) && spotOf(country(a.in));
    if (land) assert.ok(Math.abs(lat - land[0]) < 32 && Math.abs(lon - land[1]) < 45, `${a.en} is far from ${a.in}`);
    else assert.ok(lat > 18 && lat < 72 && lon < -50 && lon > -180, a.en);
  }
});

test("from Vancouver to the island: near enough to see the strait between them", () => {
  const map = mapOf(place("Metro Vancouver"), [[place("Port Alberni"), place("Tofino")], [place("Whistler")]], 360, 190)!;
  assert.equal(map.dots.length, SIZES.length);
  const land = points(map.dots), { home, trips } = map, tofino = trips[0]!.at[1]!;
  assert.ok(land.length > 900 && land.every(([x, y]) => x >= 0 && x <= 360 && y >= 0 && y <= 190));
  assert.ok(home && tofino.x < trips[0]!.at[0]!.x && trips[0]!.at[0]!.x < home.x && trips[1]!.at[0]!.y < home.y, "Tofino is west of Port Alberni, and Whistler north of Vancouver");
  for (const p of [home, ...trips.flatMap((t) => t.at)]) assert.ok(p.x > 20 && p.x < 340 && p.y > 15 && p.y < 180, "all of them well inside");
  // the sea west of Tofino, and the strait: no land within some pixels; the mainland: land all round
  const dry = (x: number, y: number, r: number): number => land.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
  assert.equal(dry(tofino.x - 45, tofino.y + 25, 14), 0);
  assert.ok(dry(home.x + 50, home.y - 30, 14) > 8);
  // one way from home to the first of them and on to the next
  assert.equal(trips[0]!.way.match(/M/g)!.length, 2);
  assert.ok(trips[0]!.way.startsWith(`M${home.x.toFixed(1)} ${home.y.toFixed(1)}Q`));
});

test("Japan is to the left of Vancouver and Europe to the right, and the whole of each way is on the map", () => {
  const west = mapOf(place("Metro Vancouver"), [[place("Tokyo"), place("Kyoto")]], 360, 190)!, both = mapOf(place("Metro Vancouver"), [[place("Tokyo")], [place("Paris")]], 360, 190)!;
  assert.ok(west.trips[0]!.at[0]!.x < west.home!.x && points(west.dots).length > 300);
  assert.ok(both.trips[0]!.at[0]!.x < both.home!.x && both.trips[1]!.at[0]!.x > both.home!.x);
  for (const m of [west, both]) for (const n of m.trips.flatMap((t) => t.way.match(/[\d.-]+/g)!.map(Number))) assert.ok(n > -1 && n < 361, String(n));
});

test("without a home, or with nothing that has a spot", () => {
  const away = mapOf(undefined, [[place("Tokyo"), place("Osaka")]], 360, 190)!;
  assert.ok(away.home === undefined && away.trips[0]!.way.match(/M/g)!.length === 1);
  assert.equal(mapOf(place("Metro Vancouver"), [[{ id: "WELLSPRINGS BC", in: "BC", zh: "", en: "Wellsprings" }]], 360, 190), null);
  assert.equal(mapOf(place("Metro Vancouver"), [], 360, 190), null);
});

test("the places of a trip, in the order they were gone to: on the way there the nearer first, on the way back last", () => {
  const home = place("Metro Vancouver"), [hope, kelowna, merritt, penticton] = ["Hope", "Kelowna", "Merritt", "Penticton"].map(place) as [Area, Area, Area, Area];
  assert.deepEqual(routeOf(home, [[kelowna, hope], [kelowna], [penticton], [merritt]]).map((a) => a.en), ["Hope", "Kelowna", "Penticton", "Merritt"]);
  assert.deepEqual(routeOf(home, [[kelowna], [], [hope, merritt, kelowna]]).map((a) => a.en), ["Kelowna", "Merritt", "Hope"]);
  assert.deepEqual(routeOf(home, [[place("Tulalip"), place("Seattle")]]).map((a) => a.en), ["Tulalip", "Seattle"]);
  assert.equal(furthest(home, [hope, place("Tokyo"), kelowna])!.en, "Tokyo");
  assert.equal(furthest(home, []), undefined);
});

test("the land is rows of bits that are all there", () => {
  for (const { across, down, bits } of DOTS) assert.equal(Buffer.from(bits, "base64").length, Math.ceil(across * down / 8));
});
