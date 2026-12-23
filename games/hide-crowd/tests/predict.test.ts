import assert from "node:assert/strict";
import test from "node:test";
import { advanceMatch, createMatch, INPUT_STALE_MS, PLAYER_SPEED, SIMULATION_STEP_MS, type MatchState } from "../src/engine";
import { ahead, AHEAD_MS, carried, coast, COAST_MS, drawn, forgetStick, holdStick, noteSent, type Body } from "../src/client/predict";

const players = [{ id: "one", name: "One" }, { id: "two", name: "Two" }];
/** the network each way, ms (a phone's frame comes this late, its stick reaches the room this late) */
const UP = 60;
const DOWN = 60;
const STILL = { x: 0, y: 0 };

const bodyOf = (match: MatchState): Body => {
  const character = match.characters.find((item) => item.ownerId === "one")!;
  return { x: character.x, y: character.y, vx: character.velocity.x, vy: character.velocity.y };
};

/** The room, ticking, with this phone's stick reaching it UP ms after the thumb moved: its frames by tick. */
function playRoom(stick: (time: number) => { x: number; y: number }, until: number): Map<number, Body> {
  let match = createMatch(players, 0, 18);
  // (a clear floor: nobody to bump into)
  for (const other of match.characters) if (other.ownerId !== "one") other.y = 52;
  const frames = new Map<number, Body>([[0, bodyOf(match)]]);
  for (let now = SIMULATION_STEP_MS; now <= until; now += SIMULATION_STEP_MS) {
    match = advanceMatch(match, now, { one: stick(now - UP) });
    frames.set(now, bodyOf(match));
  }
  return frames;
}

/** Where the room has the body at `time` (between its ticks: on the straight line). */
function roomAt(frames: Map<number, Body>, time: number): Body {
  const before = Math.floor(time / SIMULATION_STEP_MS) * SIMULATION_STEP_MS;
  const a = frames.get(before)!;
  const b = frames.get(before + SIMULATION_STEP_MS) ?? a;
  const k = (time - before) / SIMULATION_STEP_MS;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, vx: b.vx, vy: b.vy };
}

/** The thumb, and the phone sending it as Controls does: at once when it moves, again every 150 ms while held. */
function thumb(moves: Array<[number, { x: number; y: number }]>, until: number) {
  const stick = (time: number) => [...moves].reverse().find(([at]) => time >= at)?.[1] ?? STILL;
  forgetStick();
  let last = STILL;
  let lastAt = -Infinity;
  for (let time = 0; time <= until; time += 10) {
    const v = stick(time);
    const changed = v.x !== last.x || v.y !== last.y;
    if (changed || ((v.x !== 0 || v.y !== 0) && time - lastAt >= 150)) {
      noteSent(v, time);
      last = v;
      lastAt = time;
    }
  }
  return stick;
}

test("a phone draws its own body where the room will have it, a round trip on from the latest frame", () => {
  // the thumb: right at 200 ms, up and right at 700, let go at 1,100 (the phone's clock is the room's here)
  const stick = thumb(
    [
      [200, { x: 1, y: 0 }],
      [700, { x: 0.7, y: -0.7 }],
      [1_100, STILL]
    ],
    2_000
  );
  const frames = playRoom(stick, 2_000);
  let worst = 0;
  let worstFrameOnly = 0;
  for (let now = 250; now <= 1_600; now += 10) {
    // (the stick as the thumb holds it this moment: for the step still under way)
    holdStick(stick(now));
    // the latest frame this phone has: made at a tick, here DOWN ms later (Room.tsx places it there)
    const made = Math.floor((now - DOWN) / SIMULATION_STEP_MS) * SIMULATION_STEP_MS;
    const frame = frames.get(made)!;
    // what the room will show once it has heard the stick as it is now (UP ms on)
    const truth = roomAt(frames, now + UP);
    // drawn: on from the moment up to which the frame had heard the stick (a round trip before it came)
    const on = drawn(frame, true, false, made + DOWN, now, UP + DOWN, PLAYER_SPEED, STILL);
    worst = Math.max(worst, Math.hypot(on.x - truth.x, on.y - truth.y));
    // (as it would be drawn on by the time since the frame came, and no further)
    const frameOnly = ahead(frame, made + DOWN, now, PLAYER_SPEED, STILL);
    worstFrameOnly = Math.max(worstFrameOnly, Math.hypot(frameOnly.x - truth.x, frameOnly.y - truth.y));
  }
  // the room's own steps, replayed in its own beat with what it had been sent: next to nothing off
  assert.ok(worst < 0.1, `drawn ${worst.toFixed(3)} from where the room will have it`);
  assert.ok(worstFrameOnly > 4 * worst, `a round trip behind: ${worstFrameOnly.toFixed(2)} off (ahead: ${worst.toFixed(3)})`);
});

test("a punch's own frame, between two steps, is followed on by the room's beat, not by one of its own", () => {
  const stick = thumb(
    [
      [200, { x: 1, y: 0 }],
      [640, { x: -0.7, y: -0.7 }],
      [980, STILL]
    ],
    2_000
  );
  // the room with a step of a punch's own every now and then: 13 to 41 ms after one of its beat
  const extra = new Set([313, 441, 672, 727, 819, 988, 1_041, 1_130]);
  let match = createMatch(players, 0, 18);
  for (const other of match.characters) if (other.ownerId !== "one") other.y = 52;
  const steps: { at: number; body: Body }[] = [{ at: 0, body: bodyOf(match) }];
  for (let now = 1; now <= 2_000; now++) {
    if (now % SIMULATION_STEP_MS && !extra.has(now)) continue;
    match = advanceMatch(match, now, { one: stick(now - UP) });
    steps.push({ at: now, body: bodyOf(match) });
  }
  const latest = (time: number) => steps.filter((step) => step.at <= time).at(-1)!;
  let worst = 0;
  let worstOwnBeat = 0;
  for (let now = 380; now <= 1_250; now += 5) {
    holdStick(stick(now));
    const frame = latest(now - DOWN);
    const off = frame.at % SIMULATION_STEP_MS;
    if (!off) continue;
    // (what the room has at its last step before then: the step under way is a guess either way)
    const at = Math.floor((now + UP) / SIMULATION_STEP_MS) * SIMULATION_STEP_MS;
    const truth = latest(at).body;
    const when = at - UP;
    const on = ahead(frame.body, frame.at + DOWN - (UP + DOWN), when, PLAYER_SPEED, STILL, undefined, off);
    const own = ahead(frame.body, frame.at + DOWN - (UP + DOWN), when, PLAYER_SPEED, STILL);
    worst = Math.max(worst, Math.hypot(on.x - truth.x, on.y - truth.y));
    worstOwnBeat = Math.max(worstOwnBeat, Math.hypot(own.x - truth.x, own.y - truth.y));
  }
  assert.ok(worst < 0.16, `${worst.toFixed(3)} off`);
  assert.ok(worstOwnBeat > 2 * worst, `on a beat of its own: ${worstOwnBeat.toFixed(3)} off (on the room's: ${worst.toFixed(3)})`);
});

test("walking through people, a phone's own body leans and stops as the room has it, not on into them", () => {
  const STEP = SIMULATION_STEP_MS;
  let off = 0;
  let blind = 0;
  let count = 0;
  for (let seed = 40; seed < 46; seed++) {
    let match = createMatch(players, 0, seed);
    let stick = STILL;
    for (let now = STEP; now <= 9_000; now += STEP) {
      const body = match.characters.find((item) => item.ownerId === "one")!;
      // the thumb heads for someone close by, someone else every second
      if (now % 1_000 === STEP) {
        const away = (other: { x: number; y: number }) => Math.hypot(other.x - body.x, other.y - body.y);
        const to = match.characters.filter((other) => other !== body && away(other) > 2).sort((a, b) => away(a) - away(b))[1];
        const angle = Math.atan2(to.y - body.y, to.x - body.x);
        stick = { x: Math.cos(angle) * 0.55, y: Math.sin(angle) * 0.55 };
        forgetStick();
      }
      noteSent(stick, now);
      holdStick(stick);
      // three steps on from this frame (a line of 150 ms), against what the room makes of them
      const mine = bodyOf(match);
      const crowd = { bodies: match.characters.map((other) => ({ x: other.x, y: other.y, vx: other.velocity.x, vy: other.velocity.y })), me: match.characters.indexOf(body) };
      let then = match;
      for (let step = 0; step < 3; step++) then = advanceMatch(then, now + step * STEP, { one: stick });
      const truth = bodyOf(then);
      match = advanceMatch(match, now, { one: stick });
      // (once it's under way: what was sent before is forgotten with each new heading)
      if (now % 1_000 < 200) continue;
      const on = ahead(mine, now - STEP, now + 2 * STEP, PLAYER_SPEED, STILL, undefined, 0, crowd);
      const blindly = ahead(mine, now - STEP, now + 2 * STEP, PLAYER_SPEED, STILL);
      off += Math.hypot(on.x - truth.x, on.y - truth.y);
      blind += Math.hypot(blindly.x - truth.x, blindly.y - truth.y);
      count++;
    }
  }
  assert.ok(off / count < 0.07, `${(off / count).toFixed(3)} off on average`);
  assert.ok(blind > 2.5 * off, `blind to them: ${(blind / count).toFixed(3)} off (seeing them: ${(off / count).toFixed(3)})`);
});

test("a flick the room never heard of is not replayed: only the step still under way goes by the stick as it is", () => {
  forgetStick();
  holdStick({ x: 1, y: 0 });
  const rest = { x: 50, y: 30, vx: 0, vy: 0 };
  // six whole steps, every one by what had been sent (nothing): the body stays
  assert.deepEqual(ahead(rest, 0, 300, PLAYER_SPEED, STILL), rest);
  // a step under way: that much by the stick held now
  const on = ahead(rest, 0, 320, PLAYER_SPEED, STILL);
  assert.ok(on.x > 50 && on.x < 50 + PLAYER_SPEED * 0.02, `${on.x}`);
});

test("a stick the room stops hearing is let go, as the room lets it go", () => {
  const rest = { x: 30, y: 30, vx: 0, vy: 0 };
  // held and resent every 150 ms
  thumb([[0, { x: 1, y: 0 }]], 600);
  const resent = ahead(rest, 0, AHEAD_MS, PLAYER_SPEED, STILL);
  // sent once (the line dropped after): the room brakes the body INPUT_STALE_MS on
  forgetStick();
  noteSent({ x: 1, y: 0 }, 0);
  holdStick({ x: 1, y: 0 });
  const once = ahead(rest, 0, AHEAD_MS, PLAYER_SPEED, STILL);
  assert.ok(resent.vx > PLAYER_SPEED * 0.9, `held: ${resent.vx}`);
  assert.ok(once.vx < resent.vx - 3, `let go after ${INPUT_STALE_MS} ms: ${once.vx}`);
  // (and a stick sent again later counts from then on)
  noteSent({ x: 1, y: 0 }, 400);
  assert.equal(ahead(rest, 0, AHEAD_MS, PLAYER_SPEED, STILL).vx, once.vx);
});

test("a stick pushed past its rim counts as at the rim, as the room counts it", () => {
  const rest = { x: 30, y: 30, vx: 0, vy: 0 };
  thumb([[0, { x: 1, y: 1 }]], 600);
  holdStick({ x: 1, y: 1 });
  const on = ahead(rest, 0, AHEAD_MS, PLAYER_SPEED, STILL);
  assert.ok(Math.hypot(on.vx, on.vy) <= PLAYER_SPEED + 1e-9, `${Math.hypot(on.vx, on.vy)}`);
});

test("the window is anchored to the frame: no further than AHEAD_MS on from it, however late the next one is", () => {
  const moving = { x: 30, y: 30, vx: PLAYER_SPEED, vy: 0 };
  thumb([[0, { x: 1, y: 0 }]], 2_000);
  holdStick({ x: 1, y: 0 });
  const far = ahead(moving, 0, AHEAD_MS, PLAYER_SPEED, STILL);
  assert.deepEqual(ahead(moving, 0, 2_000, PLAYER_SPEED, STILL), far);
  // (and the body waits there: drawn says it isn't moving any more)
  const waiting = drawn(moving, true, false, 1_000, 2_000, 0, PLAYER_SPEED, STILL);
  assert.equal(waiting.cx, 0);
  const going = drawn(moving, true, false, 1_000, 1_100, 0, PLAYER_SPEED, STILL);
  assert.ok(going.cx > 0);
});

test("frames that stop coming: the body waits where the window ended, however long, whatever the thumb does meanwhile", () => {
  const moving = { x: 30, y: 30, vx: PLAYER_SPEED, vy: 0 };
  forgetStick();
  noteSent({ x: 1, y: 0 }, 0);
  for (let at = 150; at <= 450; at += 150) noteSent({ x: 1, y: 0 }, at);
  holdStick({ x: 1, y: 0 });
  const waiting = ahead(moving, 0, 600, PLAYER_SPEED, STILL);
  // eight seconds of the thumb going every which way, and nothing from the room
  for (let at = 500; at <= 8_500; at += 50) noteSent(at % 200 < 100 ? { x: -1, y: 0 } : { x: 0, y: 1 }, at);
  assert.deepEqual(ahead(moving, 0, 8_500, PLAYER_SPEED, STILL), waiting);
});

test("a drawn body is carried at its place's speed up to the place, never past it", () => {
  // steady: carried exactly onto where it's drawn now
  assert.equal(carried(10, 10.2, 13, 0.2 / 13), 10.2);
  // the place stopped (a wall, a correction): no further than it
  assert.equal(carried(10, 10.05, 13, 0.016), 10.05);
  // already past it (the next frame put the body back): not carried on
  assert.equal(carried(10.3, 10.1, 13, 0.016), 10.3);
  assert.equal(carried(-4, -3.9, -6.7, 0.016), -4);
  // just come, already there: stays
  assert.equal(carried(50, 50, 13, 0.016), 50);
  assert.ok(Math.abs(carried(20, 19, -13, 0.016) - (20 - 13 * 0.016)) < 1e-12);
  assert.equal(carried(20, 21, 0, 0.016), 20);
});

test("a body ahead of its frame stops at the arena's edge, as the rules stop it", () => {
  thumb([[0, { x: -1, y: 0 }]], 600);
  holdStick({ x: -1, y: 0 });
  const on = ahead({ x: 6, y: 20, vx: -PLAYER_SPEED, vy: 0 }, 0, 300, PLAYER_SPEED, STILL);
  assert.equal(on.x, 5);
  assert.equal(on.vx, 0);
});

test("let go of the stick, the body brakes from that moment, not from the frame's", () => {
  thumb(
    [
      [0, { x: 1, y: 0 }],
      [150, STILL]
    ],
    600
  );
  holdStick(STILL);
  // a frame of the body at full speed, from before: it ran on while the stick was held, then braked
  const on = ahead({ x: 30, y: 20, vx: PLAYER_SPEED, vy: 0 }, 0, 300, PLAYER_SPEED, STILL);
  assert.ok(on.x > 30 + PLAYER_SPEED * 0.1, "it ran on while the stick was held");
  assert.ok(on.vx < PLAYER_SPEED * 0.5, "and was braking after");
});

test("the controls come up with the stick let go", () => {
  thumb([[0, { x: 1, y: 0 }]], 600);
  holdStick({ x: 1, y: 0 });
  forgetStick();
  const rest = { x: 30, y: 30, vx: 0, vy: 0 };
  assert.deepEqual(ahead(rest, 0, 320, PLAYER_SPEED, STILL), rest);
});

test("the crowd moves on from a frame at the speed it had", () => {
  const on = coast({ x: 40, y: 20, vx: 7.4, vy: -2 }, 100);
  assert.ok(Math.abs(on.x - 40.74) < 1e-9 && Math.abs(on.y - 19.8) < 1e-9);
  assert.deepEqual(coast({ x: 40, y: 20, vx: 7.4, vy: -2 }, -50), { x: 40, y: 20 });
  // (and carries on at it while the guess lasts, then waits for the next frame)
  assert.equal(drawn({ x: 40, y: 20, vx: 7.4, vy: -2 }, false, false, 1_000, 1_100, 0, 0, STILL).cx, 7.4);
  assert.equal(drawn({ x: 40, y: 20, vx: 7.4, vy: -2 }, false, false, 1_000, 1_000 + COAST_MS, 0, 0, STILL).cx, 0);
});

test("a passer-by on the floor is kept on it; one walking off past the sides goes on out of the picture", () => {
  // on the floor, heading out: the guess stops at the edge, and so does the carrying on
  const edge = drawn({ x: 5.2, y: 20, vx: -7.4, vy: 0 }, false, false, 1_000, 1_100, 0, 0, STILL);
  assert.equal(edge.x, 5);
  assert.equal(edge.cx, 0);
  // already past the side (walking off at the round's end): never put back on the floor
  const leaving = drawn({ x: -10, y: 20, vx: -6.7, vy: 0 }, false, false, 1_000, 1_100, 0, 0, STILL);
  assert.ok(Math.abs(leaving.x - -10.67) < 1e-9, `${leaving.x}`);
  assert.equal(leaving.cx, -6.7);
  // still (knocked down, the round over, a replay): just where the frame has it
  const still = drawn({ x: -10, y: 20, vx: -6.7, vy: 0 }, false, true, 1_000, 1_100, 0, 0, STILL);
  assert.deepEqual([still.x, still.y, still.cx, still.cy], [-10, 20, 0, 0]);
});
