/**
 * 两清's touch arithmetic (src/split/gesture.ts): how fast a finger was going, which way a drag
 * goes, the rubber band, where a thrown thing rests, the spring home and the glide out.
 * Run with `npx tsx tests/split-gesture.test.ts`.
 */
import { FLICK, REST_MS, SLOP, TRAIL_MS, axis, banded, coast, exit, glide, home, leaves, rest, rubber, spring, trail } from "../src/split/gesture";
import { rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) <= by;

// ---------- 1. how fast a finger was going ----------
{
  const t = trail();
  for (let ms = 0; ms <= 160; ms += 16) t.add(ms, 100, 200 + ms);
  const v = t.speed(160);
  ok(near(v.y, 1, 1e-9) && near(v.x, 0, 1e-9), `a finger going straight down a pixel a millisecond: ${JSON.stringify(v)}`);
}
{
  const t = trail();
  for (let ms = 0; ms <= 160; ms += 16) t.add(ms, 100 - ms * 0.5, 200 + ms * 2);
  const v = t.speed(165);
  ok(near(v.y, 2, 1e-9) && near(v.x, -0.5, 1e-9), "across and down at once: each on its own");
}
{
  const t = trail();
  t.add(0, 0, 0);
  ok(t.speed(1).y === 0 && t.speed(1).x === 0, "seen once: no speed");
  ok(trail().speed(0).y === 0, "never seen: no speed");
}
{
  const t = trail();
  for (let ms = 0; ms <= 160; ms += 16) t.add(ms, 0, ms * 3);
  ok(t.speed(160 + REST_MS).y > 0, "let go just inside the rest time: still a throw");
  ok(t.speed(160 + REST_MS + 1).y === 0, "held still past the rest time, then let go: a put-down, no speed");
}
{
  // down fast for 300 ms, then slowly back up for the last 100: the last stretch is what counts
  const t = trail();
  let y = 0;
  for (let ms = 0; ms <= 300; ms += 10) t.add(ms, 0, (y = ms * 2));
  for (let ms = 310; ms <= 300 + TRAIL_MS + 10; ms += 10) t.add(ms, 0, (y -= 3));
  const v = t.speed(300 + TRAIL_MS + 10).y;
  ok(near(v, -0.3, 1e-9), `it turned back: the speed is that of the way back (${v})`);
}
{
  // a finger that stopped for a while and went on: the stop isn't averaged into the speed
  const t = trail();
  for (let ms = 0; ms <= 100; ms += 10) t.add(ms, 0, ms);
  for (let ms = 400; ms <= 460; ms += 10) t.add(ms, 0, 100 + (ms - 400) * 2);
  ok(near(t.speed(460).y, 2, 1e-9), "stopped, then went on faster: only the going-on counts");
}
{
  // what a phone really reports: uneven times, a pixel of jitter either way
  const next = rng(7);
  let worst = 0;
  for (let round = 0; round < 200; round++) {
    const t = trail();
    const speed = 0.3 + next() * 3;
    let ms = 0;
    for (let i = 0; i < 14; i++) {
      ms += 6 + next() * 12;
      t.add(ms, 0, ms * speed + (next() * 2 - 1));
    }
    worst = Math.max(worst, Math.abs(t.speed(ms).y - speed) / speed);
  }
  ok(worst < 0.15, `200 jittery throws: the speed read is within 15% of the true one (worst ${(worst * 100).toFixed(1)}%)`);
}
{
  // a finger rolling off the glass: its last report jumps back 12 pixels. One bad report in ten doesn't halve the throw
  const t = trail();
  for (let ms = 0; ms <= 90; ms += 10) t.add(ms, 0, ms);
  t.add(100, 0, 88);
  const v = t.speed(100).y;
  ok(Math.abs(v - 1) < 0.08, `the last report jumps as the finger lifts: the speed is still that of the drag (${v.toFixed(3)})`);
}
{
  const t = trail();
  t.add(10, 0, 0);
  t.add(10, 0, 50);
  t.add(26, 0, 66);
  ok(near(t.speed(26).y, 1, 1e-9), "two reports in the same instant: the later one stands, and nothing divides by zero");
  t.clear();
  ok(t.speed(26).y === 0, "cleared: no speed");
}

// ---------- 2. which way a drag is going ----------
ok(axis(3, 4) === null && axis(-SLOP + 1, 0) === null, "inside the slop: could still be a tap");
ok(axis(5, 5) === null && axis(-7, 7) === null, "a little each way doesn't add up to a drag: one way has to go the distance");
ok(axis(SLOP, 0) === "x" && axis(-20, 5) === "x", "across");
ok(axis(0, SLOP) === "y" && axis(5, -20) === "y", "up or down");
ok(axis(10, 10) === "y" && axis(-10, 10) === "y", "as much down as across: down (scrolling wins a tie)");
ok(axis(3, 0, 2) === "x" && axis(1, 0, 2) === null, "the slop can be set");

// ---------- 3. the rubber band ----------
ok(rubber(0, 300) === 0, "not pulled: not moved");
ok(near((rubber(0.001, 300) - rubber(0, 300)) / 0.001, 0.55, 1e-3), "it starts off at 0.55 of the finger's speed");
{
  let rising = true;
  let inside = true;
  for (let over = 1; over <= 5000; over += 7) {
    if (rubber(over, 300) <= rubber(over - 1, 300)) rising = false;
    if (rubber(over, 300) >= 300 || rubber(over, 300) > over * 0.55) inside = false;
  }
  ok(rising, "pulled further, it always shows a little further");
  ok(inside, "never as far as its room, never faster than it started");
}
ok(near(rubber(-120, 300), -rubber(120, 300), 1e-12), "the same both ways");
ok(rubber(100, 0) === 0 && rubber(100, -5) === 0 && rubber(Number.NaN, 300) === 0, "no room, or no number: no give");
ok(near(rubber(300, 300), 300 * (1 - 1 / 1.55), 1e-9), "pulled a room's length, it shows about a third of it");
ok(banded(40, 0, 100, 300) === 40 && banded(0, 0, 100, 300) === 0 && banded(100, 0, 100, 300) === 100, "between its ends: where the finger has it");
ok(near(banded(-50, 0, 100, 300), rubber(-50, 300), 1e-12) && near(banded(160, 0, 100, 300), 100 + rubber(60, 300), 1e-12), "past either end: rubber from that end");
ok(Math.abs(banded(100.01, 0, 100, 300) - banded(100, 0, 100, 300)) < 0.01, "no jump at the end");

// ---------- 4. where a thrown thing rests ----------
ok(near(coast(1), 499, 1e-9) && near(coast(-0.5), -249.5, 1e-9) && coast(0) === 0, "a throw of a pixel a millisecond coasts 499 pixels; back the same; no throw, no coast");
ok(rest(100, 0, [0, 600]) === 0 && rest(301, 0, [0, 600]) === 600, "put down: the nearer end");
ok(rest(100, 0.5, [0, 600]) === 600 && rest(500, -0.5, [0, 600]) === 0, "thrown: the end it's heading for");
ok(rest(100, 0.3, [0, 200, 600]) === 200, "of three places, the nearest to where it's heading");
ok(leaves(10, FLICK, 600) && leaves(599, FLICK, 600), "thrown toward the far end: it leaves from anywhere");
ok(!leaves(590, -FLICK, 600), "thrown back: it stays, however far it had gone");
ok(!leaves(299, 0, 600) && leaves(301, 0, 600), "put down: past half way leaves, short of it stays");
ok(leaves(200, 0.3, 600) && !leaves(100, 0.3, 600), "carried slowly: where it's heading decides");
ok(!leaves(400, -0.3, 600), "past half way but heading back: it stays");
ok(!leaves(10, 5, 0) && !leaves(10, 5, -1), "nowhere to go: it stays");

// ---------- 5. the spring home ----------
{
  const s = spring(300, 0.8, 300);
  ok(near(s(0).at, 300) && near(s(0).speed, 0.8), "it starts where the finger left it, at the finger's speed");
  let peak = 0;
  let below = false;
  let settled = -1;
  for (let ms = 0; ms <= 1500; ms++) {
    const now = s(ms);
    peak = Math.max(peak, now.at);
    if (now.at < 0) below = true;
    if (settled < 0 && home(now)) settled = ms;
  }
  ok(peak > 300 && peak < 340, `thrown away from home, it carries on a little first (to ${peak.toFixed(1)})`);
  ok(!below, "and comes home without passing it");
  ok(settled > 0 && settled < 600, `home in ${settled} ms`);
}
{
  const s = spring(300, 0, 300);
  let last = 300;
  let falling = true;
  for (let ms = 1; ms <= 1000; ms++) {
    const now = s(ms).at;
    if (now > last) falling = false;
    last = now;
  }
  ok(falling && home(s(1000)), "put down: straight home, slowing all the way");
  ok(s(240).at < 300 * 0.05, "nine tenths of the way and more in 0.8 of its pace");
}
{
  // thrown hard at home: past it once, by a little, and back
  const s = spring(100, -3, 300);
  let crossings = 0;
  let lowest = 0;
  let was = 100;
  for (let ms = 1; ms <= 1500; ms++) {
    const now = s(ms).at;
    if (Math.sign(now) !== Math.sign(was) && now !== 0) crossings++;
    lowest = Math.min(lowest, now);
    was = now;
  }
  ok(crossings === 1 && lowest > -40, `thrown hard at home: past it once, by ${(-lowest).toFixed(1)} pixels`);
}
{
  // its speed is the slope of its place, all the way along
  const s = spring(-180, 1.2, 280);
  let worst = 0;
  for (let ms = 0; ms < 800; ms += 13) worst = Math.max(worst, Math.abs((s(ms + 0.001).at - s(ms).at) / 0.001 - s(ms).speed));
  ok(worst < 1e-4, "the speed it says is the speed it goes");
}
ok(home({ at: 0.4, speed: 0.01 }) && !home({ at: 0.6, speed: 0 }) && !home({ at: 0, speed: 0.03 }), "home: within half a pixel and all but stopped");
ok(Number.isFinite(spring(10, 0, 0)(5).at), "a pace of nothing doesn't divide by zero");

// ---------- 6. the glide out ----------
for (const start of [0, 0.5, 1, 2, 3]) {
  let rising = true;
  for (let i = 1; i <= 100; i++) if (glide(i / 100, start) < glide((i - 1) / 100, start) - 1e-12) rising = false;
  ok(glide(0, start) === 0 && near(glide(1, start), 1) && rising, `setting off at ${start} times an even pace: from 0 to 1 and never back`);
  ok(near((glide(1e-6, start) - glide(0, start)) / 1e-6, start, 1e-4), `...at that pace exactly`);
  ok(Math.abs(glide(1, start) - glide(1 - 1e-6, start)) / 1e-6 < 1e-4, "...and at rest when it arrives");
}
ok(glide(-1, 1) === 0 && glide(2, 1) === 1, "before the start it's at the start; after the end, at the end");
ok(glide(0.5, 9) === glide(0.5, 3) && glide(0.5, -4) === glide(0.5, 0), "a start it can't carry is held to one it can");
{
  const slow = exit(400, 0.5, 150);
  ok(slow.time === 150 && near(slow.start, 0.1875), "let go slowly: the full time, setting off at the finger's speed");
  const fast = exit(400, 12, 150);
  ok(near(fast.time, 100) && fast.start === 3, "thrown faster than the curve carries: less time, never slower than the throw");
  ok(near((fast.start * 400) / fast.time, 12), "...still leaving at the finger's speed");
  ok(exit(400, 0, 150).start === 0 && exit(400, -2, 150).start === 0, "put down, or going the other way: from a standstill");
  ok(exit(0, 2, 150).time === 0 && exit(400, 2, 0).time === 0, "nowhere to go, or no time: at once");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
