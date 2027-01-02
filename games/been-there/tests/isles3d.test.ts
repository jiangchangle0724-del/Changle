// The toy islands in the middle of the 3D board (world3d/isles.ts, made by scripts/toys/isles.mjs): their
// file goes with the board, and they show what happens in the game, played through without a screen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Vector3, type Bone, type SkinnedMesh } from "three";
import { BOARD, CITY_AT, CITIES } from "../src/engine";
import { angleOf } from "../src/client/art/RoundBoard";
import { Isles, type IslesIn, type IslesOptions } from "../src/client/world3d/isles";
import type { OwnerIn } from "../src/client/world3d/pins";
import { readMesh, type Head } from "../src/client/world3d/toy";

const file = readFileSync(new URL("../src/client/media/3d/isles.toy", import.meta.url));
const bytes = () => file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
type IslesHead = Head & {
  joints: string[];
  runs: Record<string, [number, number]>;
  chart: number;
  sea: number;
  plates: Record<string, [number, number]>;
  isles: { cities: string[]; at: [number, number] }[];
};
const degOf = ([x, z]: [number, number]) => (Math.atan2(x, -z) * 180) / Math.PI;
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const TEAMS = ["#4a6fa5", "#8a4fc4", "#c4354f", "#1d8a74", "#c4761d", "#3b6fd6"];
const FRAME = 1 / 60;

test("the islands' file: one for each region, each city's plate on its region's, next to its space; small enough for a phone", async () => {
  assert.ok(file.byteLength < 300_000, `${file.byteLength} bytes`);
  const { geo, head, rows } = await readMesh<IslesHead>(bytes());
  assert.ok(geo.index!.count / 3 < 48_000, `${geo.index!.count / 3} triangles`);
  // Every city has its plate, its flag and its landmark; the ring has its four airliners.
  for (const c of CITIES) for (const kind of ["plate", "flag", "mark"]) assert.ok(head.joints.includes(`${kind}-${c.id}`), `${kind} of ${c.id}`);
  assert.equal(head.joints.filter((j) => j.startsWith("park")).length, BOARD.filter((s) => s.k === "route").length);
  // An island is a region: the same cities, in the order the ring passes them.
  assert.equal(head.isles.length, new Set(CITIES.map((c) => c.group)).size);
  for (const isle of head.isles) {
    const groups = new Set(isle.cities.map((id) => CITIES.find((c) => c.id === id)!.group));
    assert.equal(groups.size, 1, isle.cities.join());
    assert.equal(isle.cities.length, CITIES.filter((c) => groups.has(c.group)).length);
  }
  const chart = rows("sea", 4, head.chart ** 2);
  const sea = (x: number, z: number) => {
    const at = (v: number) => Math.min(head.chart - 1, Math.max(0, Math.floor(((v + head.sea) / (2 * head.sea)) * head.chart)));
    const k = (at(z) * head.chart + at(x)) * 4;
    return { off: (chart[k] / 255) * 0.5, isle: Math.round(chart[k + 1] / 28) };
  };
  assert.deepEqual(sea(0, 0), { off: 0, isle: 0 }, "the bank's island in the middle");
  BOARD.forEach((_, at) => {
    const city = CITY_AT[at];
    if (!city) return;
    const p = head.plates[city.id];
    assert.ok(apart(degOf(p), angleOf(at)) < 12, `${city.id}'s plate is ${apart(degOf(p), angleOf(at)).toFixed(0)}° from its space`);
    const isle = head.isles.findIndex((i) => i.cities.includes(city.id));
    assert.deepEqual(sea(...p), { off: 0, isle: isle + 1 }, `${city.id}'s plate is on land, on its own region's island`);
    assert.ok(Math.hypot(...p) + 0.17 < head.sea, `${city.id}'s plate is in the sea`);
    for (const [id, q] of Object.entries(head.plates)) if (id !== city.id) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.264, `${id} and ${city.id} have a plate each`);
  });
  // The triangles of each kind of thing stand together in the file, and what the ring shows of them last.
  const who = geo.getAttribute("skinIndex");
  const [park, marks] = [head.runs.park, head.runs.mark];
  assert.equal(park[0] + park[1], marks[0]);
  assert.equal(marks[0] + marks[1], geo.index!.count);
  for (let i = park[0]; i < geo.index!.count; i += 97) assert.match(head.joints[who.getX(geo.index!.getX(i))], /^(park\d|mark-)/);
});

/** The islands on a board, as main.ts has them; `run`: so many seconds of them. */
async function board(more: Partial<IslesOptions> = {}) {
  let up = 0;
  const isles = new Isles({ url: `data:application/octet-stream;base64,${file.toString("base64")}`, cityAt: (at) => CITY_AT[at]?.id, teams: TEAMS, flyMs: 2600, onUp: () => up++, ...more });
  for (let i = 0; i < 200 && !isles.ready && !isles.failed; i++) await new Promise((r) => setTimeout(r, 10));
  const at = { now: 10_000, owners: [] as OwnerIn[], f: { on: null, flight: null } as IslesIn, yaw: 0, lamp: 0, still: false };
  const run = (secs: number, each?: () => void) => {
    let busy = false;
    for (let t = 0; t < secs - 1e-9; t += FRAME) {
      at.now += FRAME * 1000;
      busy = isles.update(at.f, at.owners, at.now, FRAME, at.yaw, at.lamp, at.still);
      each?.();
    }
    return busy;
  };
  const own = (city: string, team: number | null, down = false) => {
    const space = BOARD.findIndex((_, i) => CITY_AT[i]?.id === city);
    at.owners = at.owners.filter((o) => o.at !== space);
    if (team !== null) at.owners.push({ at: space, x: 0, y: 0, angle: 0, color: TEAMS[team], down });
  };
  type Shown = { near: number; risen: number[]; flights: number; flying: boolean; puffs: number; lid: number; rings: number[]; sets: (string | null)[]; cities: Record<string, { color: string | null; down: boolean; up: number; flag: number; isle: number }> };
  const see = () => isles.debug() as unknown as Shown;
  const joint = (name: string): Bone => {
    const mesh = isles.root.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh;
    return mesh.skeleton.bones[JOINTS.indexOf(name)];
  };
  return { isles, at, run, own, see, joint, ups: () => up };
}
const { head: HEAD } = await readMesh<IslesHead>(bytes());
const JOINTS = HEAD.joints;

test("a city bought: its landmark springs up on its plate, past its height and back, then its flag; what was bought before the board came up is simply there", async () => {
  const b = await board();
  assert.equal(b.ups(), 1);
  b.own("paris", 3);
  b.run(FRAME);
  assert.equal(b.see().cities.paris.up, 1, "there from the first frame");
  assert.deepEqual(b.isles.born, []);
  b.own("rio", 0);
  b.run(FRAME);
  assert.equal(b.see().cities.rio.color, TEAMS[0], "its plate at once");
  // (half a second on, as the phone that bought it has gone over to look)
  assert.deepEqual(b.isles.born, []);
  let most = 0;
  let flagAt = 0;
  let markAt = 0;
  let t = 0;
  assert.ok(
    b.run(2.6, () => {
      t += FRAME;
      const c = b.see().cities.rio;
      most = Math.max(most, c.up);
      if (!markAt && c.up > 0.5) markAt = t;
      if (!flagAt && c.flag > 0.5) flagAt = t;
    }) === false,
    "at rest again",
  );
  assert.ok(most > 1.1 && most < 1.5, `past its height: ${most}`);
  assert.deepEqual(b.isles.born.splice(0), [{ id: "rio", color: TEAMS[0] }], "a little sand and a crown of sparks, once");
  assert.ok(markAt > 0.5 && markAt < 0.85 && flagAt > markAt + 0.15, `the landmark at ${markAt.toFixed(2)} s, the flag at ${flagAt.toFixed(2)} s`);
  assert.equal(b.see().cities.rio.up, 1);
  // Mortgaged, the flag is halfway down; sold to another team, the landmark goes right round; given up, it's gone.
  b.own("rio", 0, true);
  b.run(2);
  assert.ok(Math.abs(b.see().cities.rio.flag - 0.62) < 0.02);
  b.own("rio", 1);
  let turned = 0;
  const from = b.joint("mark-rio").rotation.y;
  b.run(1.4, () => (turned = Math.max(turned, b.joint("mark-rio").rotation.y - from)));
  assert.ok(turned > 5.5, `turned ${turned.toFixed(1)}`);
  b.own("rio", null);
  b.run(1.5);
  assert.equal(b.see().cities.rio.up, 0);
  assert.ok(b.joint("mark-rio").scale.y < 0.01);
});

test("whose turn, whose set: a ring of colour in the water round the island the team on turn walks past, and round one that's all a team's own", async () => {
  const b = await board();
  const isleOf = (city: string) => b.see().cities[city].isle;
  b.at.f = { on: { deg: angleOf(9), kind: 0 }, flight: null };
  b.run(1.5);
  assert.equal(b.see().near, isleOf("rio"));
  assert.ok(b.see().rings[isleOf("rio")] > 0.6);
  // (its walk from Rio to New York passes the islands between)
  const passed = new Set<number>();
  let at = 9;
  b.run(3, () => {
    at = Math.min(19, at + FRAME * 4);
    b.at.f = { on: { deg: angleOf(at), kind: 0 }, flight: null };
    passed.add(b.see().near);
  });
  assert.deepEqual([...passed], [isleOf("rio"), isleOf("dubai"), isleOf("newyork")]);
  b.run(1.5);
  assert.ok(b.see().rings[isleOf("rio")] < 0.02);
  // Two of a region's cities are not a set; all of them are, until one goes to another team.
  b.own("seoul", 1);
  b.run(1.5);
  assert.equal(b.see().sets[isleOf("seoul")], null);
  b.own("hongkong", 1);
  b.run(1.5);
  assert.equal(b.see().sets[isleOf("seoul")], TEAMS[1]);
  assert.ok(b.see().rings[isleOf("seoul")] > 0.7);
  b.own("seoul", 2);
  b.run(2);
  assert.ok(b.see().rings[isleOf("seoul")] < 0.02);
});

test("a flight goes from one city's plate to the other's in its time, puffing; one from before the board came up isn't flown", async () => {
  const b = await board();
  b.at.f = { on: null, flight: { from: "cairo", to: "tokyo", key: "old", kind: 2 } };
  b.run(0.5);
  assert.equal(b.see().flights, 0);
  b.at.f = { on: null, flight: { from: "rio", to: "sydney", key: "new", kind: 1, at: b.at.now + 400 } };
  b.run(0.35);
  assert.ok(b.joint("plane").scale.x < 0.01, "not before it takes off");
  let far = 0;
  let puffs = 0;
  let high = 0;
  const near = (city: string) => b.joint("plane").position.distanceTo(new Vector3(HEAD.plates[city][0], b.joint("plane").position.y, HEAD.plates[city][1]));
  b.run(0.12);
  assert.ok(near("rio") < 0.2, `it leaves from Rio (${near("rio").toFixed(2)} off)`);
  b.run(2.4, () => {
    puffs = Math.max(puffs, b.see().puffs);
    high = Math.max(high, b.joint("plane").position.y);
    if (b.joint("plane").scale.x > 0.5) far = near("sydney");
  });
  assert.ok(far < 0.25, `it lands at Sydney (${far.toFixed(2)} off)`);
  assert.ok(high > 0.5 && puffs > 8);
  b.run(2.5);
  assert.deepEqual([b.see().flying, b.see().puffs, b.see().flights], [false, 0, 1]);
  // Between two islands opposite each other it goes round the bank's, on the side it would pass it.
  for (const [from, to] of [["cairo", "vancouver"], ["istanbul", "singapore"]]) {
    b.at.f = { on: null, flight: { from, to, key: from, kind: 1 } };
    let close = 9;
    b.run(2.6, () => {
      const p = b.joint("plane").position;
      if (b.joint("plane").scale.x > 0.5) close = Math.min(close, Math.hypot(p.x, p.z));
    });
    assert.ok(close > 0.3, `${from} to ${to} passes ${close.toFixed(2)} from the middle`);
  }
});

test("the bank: its lid jumps as money comes and goes, and settles; everything with a front turns to the viewer, the short way round", async () => {
  const b = await board();
  b.run(0.5);
  const open = b.joint("lid").rotation.x;
  let least = open;
  b.isles.paid();
  b.run(0.6, () => (least = Math.max(least, b.joint("lid").rotation.x)));
  assert.ok(least > open + 0.3, "it nearly shuts");
  b.run(3);
  assert.ok(Math.abs(b.joint("lid").rotation.x - open) < 0.02);
  assert.ok(b.isles.bank(new Vector3()).y > 15);
  // (3.1 to -3.1 radians is a twelfth of a turn, not most of one)
  b.at.yaw = 3.1;
  b.run(3);
  const before = b.joint("chest").rotation.y;
  b.at.yaw = -3.1;
  let most = 0;
  b.run(2, () => (most = Math.max(most, Math.abs(b.joint("chest").rotation.y - before))));
  assert.ok(most < 0.2, `turned ${most.toFixed(2)}`);
});

test("a new game: the islands come up out of the sea one after another once the board shows; with reduced motion, and on a board come back to, they're there", async () => {
  const b = await board();
  b.at.f = { on: null, flight: null, fresh: true };
  // (loading: nothing yet, however long it takes)
  for (let i = 0; i < 100; i++) b.isles.update(b.at.f, [], (b.at.now += 16), FRAME, 0, 0, false, false);
  assert.deepEqual(new Set(b.see().risen), new Set([0]));
  const at: number[] = [];
  let t = 0;
  b.run(5, () => {
    t += FRAME;
    b.see().risen.forEach((r, i) => {
      if (r > 0.5) at[i] ??= t;
    });
  });
  assert.equal(at.length, 9);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], "in order");
  assert.ok(at[0] > 0.8 && at[8] < 3.2, at.map((x) => x.toFixed(2)).join());
  assert.deepEqual(new Set(b.see().risen), new Set([1]));
  const c = await board();
  c.at.f = { on: null, flight: null, fresh: true };
  c.at.still = true;
  c.run(FRAME);
  assert.deepEqual(new Set(c.see().risen), new Set([1]));
});

test("without its file the page keeps its flat map: nothing shows, nothing breaks", async () => {
  const b = await board({ url: "data:application/octet-stream;base64,AAAA" });
  assert.equal(b.isles.failed, true);
  assert.equal(b.ups(), 0);
  assert.equal(b.run(0.2), false);
  b.isles.hop("rio");
  b.isles.paid();
  assert.equal(b.isles.place("rio", new Vector3()), null);
});
