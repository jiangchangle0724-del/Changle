/**
 * Makes `src/app/earth.ts`, the map under somebody's trips (src/app/map.ts): where there is land, as dots, and where the
 * places of `src/app/towns.ts` are. By hand, when a place is added there:
 *
 *   npm i --prefix <a folder of its own> --ignore-scripts world-atlas topojson-client cities.json
 *   npx tsx scripts/earth/build.ts <that folder>
 *
 * The coasts are Natural Earth's (public domain, through world-atlas), and most of the positions GeoNames' (CC BY 4.0,
 * through cities.json), to a tenth of a degree: web/app/licences/earth.txt says so.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { LAND, TOWNS, type Area } from "../../src/app/towns";

const from = process.argv[2];
if (!from) throw new Error("which folder are world-atlas, topojson-client and cities.json in?");
const need = createRequire(join(resolve(from), "package.json"));
const read = (path: string): any => JSON.parse(readFileSync(need.resolve(path), "utf8"));

// ---- the land, as rows of bits from the north-west corner on
type Ring = [number, number][];
const { feature } = need("topojson-client") as { feature: (world: any, what: any) => any };
function ringsOf(scale: string): Ring[] {
  const world = read(`world-atlas/land-${scale}.json`), { features } = feature(world, world.objects.land);
  return features.flatMap(({ geometry }: any) => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).flat());
}
/** `step`: how many degrees a dot is. It is land where a third of what it stands for is: an island is not lost. */
function dots(scale: string, step: number, west: number, north: number, east: number, south: number): string {
  const rings = ringsOf(scale), across = Math.round((east - west) / step), down = Math.round((north - south) / step), FINE = 4, land = new Uint8Array(across * down);
  for (let row = 0; row < down * FINE; row++) {
    const y = north - (row + 0.5) * step / FINE, crossed: number[] = [];
    for (const ring of rings) for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1]!, [x2, y2] = ring[i]!;
      if ((y1 > y) !== (y2 > y)) crossed.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
    }
    crossed.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossed.length; i += 2) for (let col = Math.max(0, Math.ceil((crossed[i]! - west) / step * FINE - 0.5)); col < across * FINE && west + (col + 0.5) * step / FINE <= crossed[i + 1]!; col++) land[Math.floor(row / FINE) * across + Math.floor(col / FINE)]!++;
  }
  const bytes = new Uint8Array(Math.ceil(land.length / 8));
  land.forEach((n, i) => { if (n >= FINE * FINE / 3) bytes[i >> 3]! |= 128 >> (i & 7); });
  return `  { west: ${west}, north: ${north}, step: ${step}, across: ${across}, down: ${down}, bits: "${Buffer.from(bytes).toString("base64")}" },`;
}

// ---- where the places are
const ADMIN: Record<string, string> = { BC: "02", AB: "01", SK: "11", MB: "03", ON: "08", QC: "10", NB: "04", NS: "07", PE: "09", NL: "05", YT: "12", NT: "13", NU: "14" };
/** Not found by their name, or another town of that name is. */
const OWN: Record<string, readonly [number, number]> = {
  "Manning Park": [49.1, -120.8], "Haida Gwaii": [53.3, -132.1], "Gulf Islands": [48.9, -123.3], Churchill: [58.8, -94.2], Algonquin: [45.6, -78.6], Sudbury: [46.5, -81], Niagara: [43.1, -79.1],
  "Washington, DC": [38.9, -77], "New York": [40.7, -74], Woodbury: [41.3, -74.1], "Mount Rainier": [46.9, -121.8], "Crater Lake": [42.9, -122.1], Yosemite: [37.7, -119.6], Zion: [37.2, -113], Glacier: [48.6, -113.8], "Gros Morne": [49.5, -57.9],
  Nara: [34.7, 135.8], Hualien: [24, 121.6], Suzhou: [31.3, 120.6], Changsha: [28.2, 113], Fuzhou: [26.1, 119.3], Haikou: [20, 110.3], Dali: [25.6, 100.2], Lijiang: [26.9, 100.2], Cusco: [-13.5, -72],
};
/** A country, by its three letters, and Europe: where most of its people are, for a trip that is known only by its money. */
const COUNTRIES = `JPN 35.7 138.5 KOR 36.8 127.8 HKG 22.3 114.2 MAC 22.2 113.5 TWN 24 121 CHN 32 112 SGP 1.3 103.8 THA 14.5 101 VNM 16 108 MYS 3.5 102 IDN -7 110.5 PHL 13.5 121.8 KHM 12 105 IND 22 79 NPL 27.9 84.5 LKA 7.3 80.7 MDV 4.2 73.5 ARE 24.8 54.9 QAT 25.3 51.5 TUR 39.5 32 ISR 31.8 35 JOR 31.5 36
EGY 29 31.2 MAR 32.5 -6.5 KEN -1 37 TZA -5 36 ZAF -30 25 GBR 52.5 -1.5 IRL 53.3 -7.5 FRA 47 2.5 ITA 42.8 12.5 ESP 40 -3.7 PRT 39.7 -8.2 DEU 50.8 10 AUT 47.6 14.3 CHE 46.9 8 NLD 52.2 5.3 BEL 50.7 4.5 LUX 49.7 6.1 DNK 55.8 10.5 SWE 59.5 15.5 NOR 61 9 FIN 61.8 25.5 ISL 64.5 -19 CZE 49.8 15.3 HUN 47.2 19.3
POL 52 19.3 GRC 38.5 23 HRV 44.5 16.3 MLT 35.9 14.4 MEX 21 -100 CUB 22.3 -79.5 DOM 18.8 -70.3 JAM 18.1 -77.3 BHS 24.5 -77.5 PRI 18.2 -66.4 CRI 9.9 -84.1 PAN 8.8 -79.8 GTM 15 -90.5 BLZ 17.2 -88.6 COL 5 -74.5 ECU -1.2 -78.6 PER -11.5 -75.5 BOL -17 -65 CHL -33.5 -70.9 ARG -34.5 -61 BRA -18 -46 URY -33 -56
AUS -33 148 NZL -41 173.5 FJI -17.8 178 GUM 13.4 144.8 ABW 12.5 -70 BRB 13.2 -59.5 BMU 32.3 -64.8 TTO 10.5 -61.3 CYP 35 33.2 ROU 45.5 25 BGR 42.7 25 SVN 46.1 14.8 SVK 48.7 19.5 EST 58.8 25.5 LVA 56.9 24.8 LTU 55.2 24 SAU 24 45 OMN 22.5 57.5 KAZ 48 68 UZB 41 65 MNG 47.5 105 LAO 18.5 103 MMR 20 96 RUS 55.8 38
UKR 49.5 31 PYF -17.6 -149.5 EUR 48.5 9`.trim().split(/\s+/);
const regions = new Map<string, [number, number]>();
for (let i = 0; i < COUNTRIES.length; i += 3) regions.set(COUNTRIES[i]!, [Number(COUNTRIES[i + 1]), Number(COUNTRIES[i + 2])]);

const plain = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const named = new Map<string, any[]>();
for (const city of read("cities.json/cities.json")) { const key = `${city.country}|${plain(city.name)}`; (named.get(key) ?? named.set(key, []).get(key)!).push(city); }
const towns = new Map<Area, string[]>();
for (const by of TOWNS.values()) for (const [town, area] of by) (towns.get(area) ?? towns.set(area, []).get(area)!).push(town);
const spots: string[] = [], missing: string[] = [];
const spot = (id: string, [lat, lon]: readonly [number, number]): void => void spots.push(`${id} ${+lat.toFixed(1)} ${+lon.toFixed(1)}`);
for (const [area, names] of towns) {
  const land = LAND.get(area.in), country = land ? land.two : ADMIN[area.in] ? "CA" : "US", admin = land ? undefined : ADMIN[area.in] ?? area.in, own = OWN[area.id];
  const city = own ? undefined : [plain(area.en), ...names].flatMap((name) => named.get(`${country}|${name}`) ?? []).find((c) => !admin || c.admin1 === admin);
  if (own) spot(area.id, own); else if (city) spot(area.id, [Number(city.lat), Number(city.lng)]); else missing.push(area.id);
}
for (const code of LAND.keys()) if (!regions.has(code)) missing.push(code);
if (missing.length) throw new Error(`no position for ${missing.join(", ")}`);
for (const [id, at] of regions) if (id === "EUR" || LAND.has(id)) spot(id, at);

writeFileSync(new URL("../../src/app/earth.ts", import.meta.url), `/**
 * The land as dots, and where the places of towns.ts are. Made by scripts/earth/build.ts: not changed by hand.
 * Coasts: Natural Earth (public domain). Positions: GeoNames (CC BY 4.0), to a tenth of a degree, a few put right by hand.
 */
/** From the finest to the whole world: rows of bits from the north-west corner on, \`step\` degrees each. */
export const DOTS = [
${[dots("10m", 0.125, -130, 52.5, -113, 44.5), dots("50m", 0.75, -168, 72, -51, 14.25), dots("50m", 2, -180, 84, 180, -56)].join("\n")}
] as const;
/** A place's name in English (or a country's three letters), its latitude and its longitude. */
export const SPOTS = "${spots.join("|")}";
`);
console.log(`${spots.length} places`);
