/*
 * 林波舞: the names over everybody's heads (src/party/limbo/scene3d/tags.ts). Run with `npx tsx tests/limbo-tags.test.ts`
 * Fifteen people under one bar have more name than there is room for in a line: the names stand in rows, and each
 * can be read. (On the big screen before the Christmas party of 2026 thirteen of them lay over one another.)
 * And the group photo before a game (places.ts): with ten people or more there are three rows of them on a phone, and every
 * face is to be seen (the third row stood right behind the second); on a television there is room for two long ones.
 */
import { STEP_DEEP, abreastFor, photo, steps } from "../src/party/limbo/scene3d/places";
import { arrange, type Sign } from "../src/party/limbo/scene3d/tags";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const ROW = 1.04;
/** The names of a party, by how long their signs are (in signs' heights): 老K, Amy, 欧阳娜娜子, Charlotte… */
const LONG = [1.6, 2.1, 3.3, 3.8, 2, 1.7, 3.6, 1.6, 2.4, 3.2, 1.8, 2.2, 2.9, 1.7, 2.6];
/** So many of them side by side, `wide` from the first to the last, a little out of line. */
const people = (n: number, wide: number, tall = 0): Sign[] => Array.from({ length: n }, (_, i) => ({ row: i, x: n > 1 ? (i / (n - 1) - 0.5) * wide : 0, y: 1 + ((i * 7) % 5) * 0.1 - (i % 2) * tall, long: LONG[i], go: 0, down: 0 }));
/** The most one name lies over another, sideways (0: every one can be read). */
function covered(signs: Sign[]) {
  let most = 0;
  for (const a of signs) for (const b of signs) if (a !== b && Math.abs(a.y - a.down * ROW - (b.y - b.down * ROW)) < 0.8) most = Math.max(most, (a.long + b.long) / 2 - Math.abs(b.x + b.go - a.x - a.go));
  return most;
}
const EDGE = 18; // (1280 px wide, a sign 34 tall)

for (const n of [7, 9, 11, 13, 15]) {
  const signs = people(n, 14);
  arrange(signs, EDGE, 0, new Uint8Array(15));
  ok(covered(signs) <= 0.05, `${n} people under the bar: no name over another (${covered(signs).toFixed(2)}), in ${1 + Math.max(...signs.map((s) => s.down))} rows`);
  ok(signs.every((s) => s.y <= 0 && Math.abs(s.x + s.go) + s.long / 2 <= EDGE + 0.05 && Math.abs(s.go) <= 2.6), "  all of them under the big word, on the screen, near their heads");
}

const few = people(4, 9);
arrange(few, EDGE, 0, new Uint8Array(15));
ok(few.every((s) => s.down === 0) && covered(few) <= 0.05, "four people: one line, side by side");
const two = people(2, 1.2, 1.5);
arrange(two, EDGE, 0, new Uint8Array(15));
ok(covered(two) <= 0.6, "two whose heads are above the line stand on it side by side");

// they jog on the spot: the rows stay as they are
const kept = new Uint8Array(15);
let hops = 0;
let before: number[] | null = null;
for (let frame = 0; frame < 600; frame++) {
  const signs = people(13, 14);
  for (const s of signs) s.x += Math.sin(frame / 9 + s.row * 2.1) * 0.2;
  arrange(signs, EDGE, 0, kept);
  const now = signs.map((s) => s.down);
  if (before) hops += now.filter((d, i) => d !== before![i]).length;
  before = now;
  if (covered(signs) > 0.3) ok(false, `frame ${frame}: ${covered(signs).toFixed(2)} covered`);
}
ok(hops <= 6, `ten seconds of jogging: ${hops} names changed their row`);

// ---- the photo
for (let n = 1; n <= 15; n++) {
  const at = photo(n);
  const standing = at.filter((p) => !p.sit);
  const heights = [...new Set(standing.map((p) => p.up ?? 0))].sort((a, b) => a - b);
  // (seen from 9 degrees to the right, where the picture is taken from: whoever is further back is that much more to the right)
  const beside = (p: (typeof at)[0], q: (typeof at)[0]) => Math.abs(p.x - q.x + (q.z - p.z) * Math.tan((9 * Math.PI) / 180));
  let near = Infinity;
  heights.slice(1).forEach((h, i) => {
    for (const p of standing.filter((x) => (x.up ?? 0) === h)) for (const q of standing.filter((x) => (x.up ?? 0) === heights[i])) near = Math.min(near, beside(p, q));
  });
  const under = steps(n);
  const held = standing.every((p) => !p.up || under.some((s) => s.up === p.up && Math.abs(p.x - s.x) < s.wide / 2 && Math.abs(p.z - s.z) < STEP_DEEP / 2 + 0.1));
  ok(at.length === n && (n >= 10 || heights.length <= 1) && near > 0.2 && held && under.length === heights.length - (heights.length ? 1 : 0), `${n}: ${heights.length < 2 ? "one row stands" : `${heights.length} rows stand, each on a step of its own, and nobody nearer than ${near.toFixed(2)} m to being right behind somebody`}`);
}

// (the part of the screen left free for them: a television's, the usual phone's, the smallest one's)
for (let n = 10; n <= 15; n++) {
  const tv = photo(n, abreastFor(n, 1520, 624));
  const phone = abreastFor(n, 390, 400);
  ok(tv.every((p) => !p.up) && tv.filter((p) => p.sit).length < 8 && Math.max(...tv.map((p) => Math.abs(p.x))) < 2, `${n} on a television: ${tv.filter((p) => p.sit).length} sit and ${tv.filter((p) => !p.sit).length} stand behind them, no third row`);
  ok(phone <= 6 && new Set(photo(n, phone).map((p) => p.up ?? 0)).size === 2, `${n} on a phone: three rows, one of them on a step`);
}
ok(abreastFor(9, 1520, 624) === 5 && abreastFor(3, 1520, 624) === 5, "up to nine it's the same photo everywhere");

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
