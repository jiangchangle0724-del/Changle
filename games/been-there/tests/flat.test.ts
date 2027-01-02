// The drawn board's pictures (media/flat, made by scripts/toys/flat.cjs from the 3D board's own toys and
// islands): all of them there, cut to what's in them and put where flat.json says; each city's plate where the
// 3D islands have it; and what flies between two islands keeps clear of the bank's in the middle.
import { DICE } from "../src/room/protocol";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { BAG_KINDS, CITIES } from "../src/engine";
import { CHARACTERS, MOOD_CELL } from "../src/client/art/characters";
import { FIGURE, MAP_R, MARK, PLACES, figure, landmark } from "../src/client/art/flat";
import made from "../src/client/art/flat.json" with { type: "json" };
import { alongRoute, flightPoints } from "../src/client/art/RouteMap";
import { UNIT } from "../src/client/world3d/isles";
import { readMesh, type Head } from "../src/client/world3d/toy";

const DIR = "src/client/media/flat/";
/** A WebP's width and height, from its header (with an alpha channel, or lossy). */
function size(file: string): [number, number] {
  const b = readFileSync(DIR + file);
  if (b.toString("ascii", 12, 16) === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  assert.equal(b.toString("ascii", 12, 16), "VP8 ", file);
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
const boxes = made as unknown as { figures: Record<string, Record<string, number[]>>; marks: Record<string, number[]> };

test("the drawn board has a picture of every toy in each of its moods, of every landmark and of the bank's chest, each as big as its place says; all of it half a megabyte", () => {
  const want = new Set(["isles.webp", "room-tall.webp", "room-wide.webp"]);
  for (const { key } of CHARACTERS)
    for (const mood of Object.keys(MOOD_CELL)) {
      const f = `${key}-${mood}.webp`;
      want.add(f);
      const [x, y, w, h] = boxes.figures[key][mood];
      assert.deepEqual(size(f), [w, h], f);
      // (it stands on (0, 0): its base there, all of it over that, and as tall as a toy is)
      assert.ok(Math.abs(y + h) <= 6, `${f} stands on its base (${y + h})`);
      assert.ok(x < -40 && x + w > 40, `${f} stands over its base`);
      assert.ok(h > 0.6 * FIGURE.h && h < (1 - FIGURE.below / FIGURE.tall) * FIGURE.h + 6, `${f} is ${h} px tall`);
      assert.match(figure(key, mood, 58).href, new RegExp(`/flat/${key}-${mood}\\.webp$`));
    }
  for (const id of [...CITIES.map((c) => c.id), "bank"]) {
    want.add(`${id}.webp`);
    const [x, y, w, h] = boxes.marks[id];
    assert.deepEqual(size(`${id}.webp`), [w, h], id);
    assert.ok(x < 0 && x + w > 0 && y < 0 && y + h >= -3 && y + h <= MARK.below * MARK.cell, `${id} stands on its foot`);
    assert.ok(landmark(id, 119).height > 10, id);
  }
  // (更多规则's two: what the suitcases hold, a case of each team's colour, shut and open, the belt, and the heap at
  // the lounge in three sizes. Fetched as they're first needed.)
  const fortune = [...BAG_KINDS.map((b) => `bag-${b.id}`), ...[..."ABCDEF"].flatMap((x) => [`case-${x}`, `case-${x}-open`]), "belt", "pot-0", "pot-1", "pot-2"].map((f) => `${f}.webp`);
  // (and what a drop rains down: tests/rain.test.ts weighs them)
  const drop = [...[0, 1, 2, 3].flatMap((i) => [`parcel-${i}`, `envelope-${i}`]), "crate-0", "crate-1", "crate-2", "plane-air", "plane-red", "clouds"].map((f) => `${f}.webp`);
  // (and the dice a passport earns, all lying the same way: fetched as the album, or the end of a game, shows them)
  const dice = DICE.map((d) => `dice-${d}.webp`);
  for (const f of dice) assert.deepEqual(size(f), size(dice[0]), f);
  const files = readdirSync(DIR);
  assert.deepEqual(files.sort(), [...want, ...fortune, ...drop, ...dice].sort());
  const kb = (list: Iterable<string>) => [...list].reduce((n, f) => n + statSync(DIR + f).size, 0) / 1024;
  assert.ok(kb(want) < 520, `${kb(want).toFixed(0)} KB`);
  assert.ok(kb(fortune) < 90, `${kb(fortune).toFixed(0)} KB`);
  assert.ok(kb(dice) < 120, `${kb(dice).toFixed(0)} KB`);
  // (a case is the same picture in every colour, so one doesn't jump as it's opened; the heaps grow)
  const [w] = size("case-A.webp");
  for (const x of "ABCDEF") for (const open of ["", "-open"]) assert.ok(Math.abs(size(`case-${x}${open}.webp`)[0] - w) <= 2, x + open);
  const heaps = [0, 1, 2].map((k) => size(`pot-${k}.webp`));
  assert.ok(heaps[0][1] < heaps[1][1] && heaps[1][1] < heaps[2][1]);
});

test("on the drawn board each city's plate is where the 3D islands have it, and a flight from any to any other goes over the sea, round the bank's island", async () => {
  const toy = readFileSync("src/client/media/3d/isles.toy");
  const { head } = await readMesh<Head & { plates: Record<string, [number, number]> }>(toy.buffer.slice(toy.byteOffset, toy.byteOffset + toy.byteLength) as ArrayBuffer);
  for (const { id } of CITIES) for (const k of [0, 1] as const) assert.ok(Math.abs(PLACES[id][k] * MAP_R - head.plates[id][k] * UNIT) < 0.1, `${id}: made again since the islands? (node scripts/toys/flat.cjs)`);
  for (const a of CITIES)
    for (const b of CITIES) {
      if (a.id === b.id) continue;
      const pts = flightPoints(a.id, b.id, MAP_R, 64, true);
      for (const [p, id] of [[0, a.id], [1, b.id]] as const) {
        const [x, y] = alongRoute(pts, p);
        assert.ok(Math.hypot(x - PLACES[id][0] * MAP_R, y - PLACES[id][1] * MAP_R) < 1e-6, `${a.id} to ${b.id}, at ${id}`);
      }
      const out = pts.map(([x, y]) => Math.hypot(x, y));
      assert.ok(Math.max(...out) < 0.6 * MAP_R, `${a.id} to ${b.id} stays over the islands' sea`);
      assert.ok(Math.min(...out) > 0.1 * MAP_R, `${a.id} to ${b.id} passes ${Math.min(...out).toFixed(0)} from the bank's chest`);
    }
});
