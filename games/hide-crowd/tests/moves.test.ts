// A phone's own moves, by its own clock (client moves.ts), its stick said on at once when it matters
// (stick.ts), and how it knows and tells of its line to the room (line.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { BLEND_MS, PUNCH_COOLDOWN_MS, PUNCH_OUT_MS, PUNCH_WINDUP_MS, type Pose } from "../src/engine";
import { LineKeeper, SLOW_MS } from "../src/client/line";
import { ownBlend, OwnPunch, readyAgain, type Press } from "../src/client/moves";
import { turned } from "../src/client/stick";

/** Every pose this phone shows of its own body from a press at 0, a picture every 10 ms: `room` says what the frame made at a time shows (this phone's clock). */
function shown(room: (madeAt: number) => Pose, trip: number, until = 900, everyMs = 50): Pose[] {
  const own = new OwnPunch();
  const out: Pose[] = [];
  for (let now = 1_000; now < 1_000 + until; now += 10) {
    const madeAt = Math.floor(now / everyMs) * everyMs;
    out.push(own.pose(room(madeAt - 1_000), 1_000, now, madeAt, trip));
  }
  return out;
}
const runs = (poses: Pose[]) => poses.reduce<[Pose, number][]>((list, pose) => {
  const last = list[list.length - 1];
  if (last?.[0] === pose) last[1] += 10;
  else list.push([pose, 10]);
  return list;
}, []);

test("a punch winds up and flies out by the phone's own clock, whatever the trip, and only once", () => {
  for (const trip of [0, 40, 120, 250]) {
    // (the room takes it a trip later by this clock, and gives the trip back out of the wind-up)
    const lands = trip + PUNCH_WINDUP_MS - Math.min(trip, 120);
    const poses = runs(shown((at) => (at < trip ? "walk" : at < lands ? "windup" : at <= lands + PUNCH_OUT_MS ? "punch" : "walk"), trip));
    assert.deepEqual(poses[0], ["windup", PUNCH_WINDUP_MS], `trip ${trip}: ${JSON.stringify(poses)}`);
    assert.equal(poses[1][0], "punch");
    assert.ok(poses[1][1] >= PUNCH_OUT_MS && poses[1][1] <= PUNCH_OUT_MS + trip + 60, JSON.stringify(poses));
    assert.deepEqual(poses.slice(2).map(([pose]) => pose), ["walk"]);
  }
});

test("a punch the room turned down is let go of as soon as a frame could have shown it", () => {
  const poses = runs(shown(() => "idle", 60));
  assert.equal(poses[0][0], "windup");
  const all = poses.reduce((sum, [pose, ms]) => sum + (pose === "idle" ? 0 : ms), 0);
  assert.ok(all <= 60 + 120 + 60, JSON.stringify(poses));
  assert.equal(poses[poses.length - 1][0], "idle");
});

test("knocked down, or a passer-by hit: the room's word at once, and the punch isn't thrown again after", () => {
  const poses = runs(shown((at) => (at < 40 ? "walk" : at < 100 ? "windup" : at < 400 ? "stunned" : "idle"), 40));
  assert.deepEqual(poses.map(([pose]) => pose), ["windup", "stunned", "idle"]);
});

test("a line that stood still and brings the punch late doesn't throw it twice", () => {
  // (nothing newer than the press comes for 600 ms, then the room's whole punch)
  const own = new OwnPunch();
  const out: Pose[] = [];
  for (let now = 1_000; now < 2_000; now += 10) {
    const madeAt = now < 1_600 ? 990 : now;
    const at = madeAt - 1_600;
    out.push(own.pose(now < 1_600 ? "walk" : at < 100 ? "windup" : at < 320 ? "punch" : "walk", 1_000, now, madeAt, 300));
  }
  assert.deepEqual(runs(out).map(([pose]) => pose), ["windup", "punch", "walk", "idle", "walk"]);
});

test("the button's wait starts at the press, and the room's word close to it changes nothing", () => {
  const press: Press = { at: 1_000, told: 500, readyAt: 1_000 + PUNCH_COOLDOWN_MS };
  assert.equal(readyAgain(null, 700, 1_000, 40), 700);
  assert.equal(readyAgain(press, 500, 1_010, 40), press.readyAt, "no frame could say yet");
  assert.equal(readyAgain(press, press.readyAt - 25, 1_090, 40), press.readyAt, "the ring goes on as it was");
  assert.equal(readyAgain(press, 500, 1_250, 40), 500, "turned down: ready as before");
  assert.equal(readyAgain(press, press.readyAt + 900, 1_250, 40), press.readyAt + 900, "the room knows better");
});

test("blending in shows at once, until a frame can say", () => {
  assert.equal(ownBlend("walk", 0, 1_000, 990, 40), "walk");
  assert.equal(ownBlend("walk", 1_000, 1_010, 990, 40), "glance");
  assert.equal(ownBlend("dance", 1_000, 1_010, 990, 40), "dance");
  assert.equal(ownBlend("walk", 1_000, 1_300, 1_290, 40), "walk", "turned down");
  assert.equal(ownBlend("walk", 1_000, 1_000 + BLEND_MS, 990, 40), "walk");
});

test("a stick is said on at once as it's pushed, let go of or turned, not as a thumb wanders", () => {
  assert.ok(turned({ x: 0, y: 0 }, { x: 0.3, y: 0 }));
  assert.ok(turned({ x: 0.3, y: 0 }, { x: 0, y: 0 }));
  assert.ok(turned({ x: 0.5, y: 0 }, { x: 0, y: 0.5 }));
  assert.ok(turned({ x: 0.55, y: 0 }, { x: 1, y: 0 }));
  assert.ok(!turned({ x: 0, y: 0 }, { x: 0, y: 0 }));
  assert.ok(!turned({ x: 0.5, y: 0 }, { x: 0.55, y: 0.1 }));
});

test("a phone knows how late it sees the room, tells it at a round's start and when that changes, and says when its line is slow", () => {
  const line = new LineKeeper();
  let now = 0;
  const frames = (count: number, trip: number, late: (index: number) => number) => {
    let stats = line.frame(late(0), trip, (now += 50));
    for (let index = 1; index < count; index++) stats = line.frame(late(index), trip, (now += 50));
    return stats;
  };
  assert.equal(frames(10, 0, () => 5).behind, 0, "practice, or no ping yet");
  assert.equal(line.word(now, 1, 60), null);
  const good = frames(40, 40, (index) => (index % 4) * 10);
  assert.equal(good.behind, 60, "its trip, and how late a frame usually is");
  assert.equal(good.slow, false);
  assert.deepEqual(line.word(now, 1, 60), { behind: 60, trip: 40, late: 20, fps: 60 });
  frames(60, 42, (index) => (index % 4) * 10);
  assert.equal(line.word(now, 1, 58), null, "the same as it was");
  assert.ok(line.word(now, 2, 58), "a new round is told");
  // a line that turns bad says so after two seconds of it, not at the first late frame
  assert.equal(frames(10, 230, () => 20).slow, false);
  const bad = frames(60, 230, () => 20);
  assert.ok(bad.behind > SLOW_MS && bad.slow && !bad.uneven);
  assert.equal(line.word(now, 2, 58)?.behind, 250);
  assert.equal(frames(40, 50, () => 10).slow, true, "not well again at once");
  assert.equal(frames(90, 50, () => 10).slow, false);
  // (a short trip whose every eighth frame is held up a quarter of a second is a bad line too: an unsteady one,
  // since its number would say it's quick. On an iPhone it read "slow · 10 ms", 2026-12-24)
  const shaky = frames(120, 40, (index) => (index % 8 === 7 ? 220 : 10));
  assert.deepEqual([shaky.slow, shaky.uneven, shaky.ms], [true, true, 50]);
  // (but a phone that draws ten pictures a second takes its frames in late by itself: that's no word on its line,
  // though its punches are given the time all the same)
  line.reset();
  let slow = line.frame(150, 40, (now += 50), 10);
  for (let index = 0; index < 100; index++) slow = line.frame(150, 40, (now += 50), 10);
  assert.deepEqual([slow.behind, slow.ms, slow.slow], [190, 40, false]);
  // (nor when its pongs wait as long for their turn: what it can't tell apart, it doesn't say)
  for (let index = 0; index < 100; index++) slow = line.frame(250, 260, (now += 50), 5);
  assert.deepEqual([slow.behind, slow.slow], [510, false]);
  assert.equal(line.frame(250, 260, (now += 5_000), 60).slow, false, "well again: two seconds of it before it's said");
  line.reset();
  assert.equal(line.word(now, 2, 58), null, "a new line: nothing known of it yet");
});
