import assert from "node:assert/strict";
import test from "node:test";
import { advanceMatch, createMatch, PLAYER_SPEED, SIMULATION_STEP_MS, type MatchState } from "../src/engine";
import { ahead, coast, forgetStick, noteStick, type Body } from "../src/client/predict";

const players = [{ id: "one", name: "One" }, { id: "two", name: "Two" }];
/** the network each way, ms (a phone's frame comes this late, its stick reaches the room this late) */
const UP = 60;
const DOWN = 60;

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

test("a phone draws its own body where the room will have it, a round trip on from the latest frame", () => {
  // the thumb: right at 200 ms, up and right at 700, let go at 1,100 (the phone's clock is the room's here)
  const moves: Array<[number, { x: number; y: number }]> = [
    [200, { x: 1, y: 0 }],
    [700, { x: 0.7, y: -0.7 }],
    [1_100, { x: 0, y: 0 }]
  ];
  const stick = (time: number) => [...moves].reverse().find(([at]) => time >= at)?.[1] ?? { x: 0, y: 0 };
  forgetStick();
  for (const [at, v] of moves) noteStick(v, at);
  const frames = playRoom(stick, 2_000);
  let worst = 0;
  let worstFrameOnly = 0;
  for (let now = 250; now <= 1_600; now += 10) {
    // the latest frame this phone has: made at a tick, here DOWN ms later
    const made = Math.floor((now - DOWN) / SIMULATION_STEP_MS) * SIMULATION_STEP_MS;
    const frame = frames.get(made)!;
    // what the room will show once it has heard the stick as it is now (UP ms on)
    const truth = roomAt(frames, now + UP);
    // drawn: on from the frame by the time since it came, and a round trip more (Arena3D's aheadMs)
    const drawn = ahead(frame, now - (made + DOWN) + UP + DOWN, now, PLAYER_SPEED, { x: 0, y: 0 });
    worst = Math.max(worst, Math.hypot(drawn.x - truth.x, drawn.y - truth.y));
    // (as it was drawn before: on by the time since the frame came, and no further)
    const frameOnly = ahead(frame, now - (made + DOWN), now, PLAYER_SPEED, { x: 0, y: 0 });
    worstFrameOnly = Math.max(worstFrameOnly, Math.hypot(frameOnly.x - truth.x, frameOnly.y - truth.y));
  }
  // a tick's worth of the room's steps at most (it takes a stick that moved within a tick as from its start)
  assert.ok(worst < PLAYER_SPEED * SIMULATION_STEP_MS / 1000, `drawn ${worst.toFixed(2)} from where the room will have it`);
  assert.ok(worstFrameOnly > 2 * worst, `a round trip behind: ${worstFrameOnly.toFixed(2)} off (ahead: ${worst.toFixed(2)})`);
});

test("a body ahead of its frame stops at the arena's edge, as the rules stop it", () => {
  forgetStick();
  noteStick({ x: -1, y: 0 }, 0);
  const drawn = ahead({ x: 6, y: 20, vx: -PLAYER_SPEED, vy: 0 }, 300, 300, PLAYER_SPEED, { x: 0, y: 0 });
  assert.equal(drawn.x, 5);
  assert.equal(drawn.vx, 0);
});

test("let go of the stick, the body brakes from that moment, not from the frame's", () => {
  forgetStick();
  noteStick({ x: 1, y: 0 }, 0);
  noteStick({ x: 0, y: 0 }, 150);
  // a frame of the body at full speed, 300 ms old: it ran on for 150 ms, then braked
  const drawn = ahead({ x: 30, y: 20, vx: PLAYER_SPEED, vy: 0 }, 300, 300, PLAYER_SPEED, { x: 0, y: 0 });
  assert.ok(drawn.x > 30 + PLAYER_SPEED * 0.15, "it ran on while the stick was held");
  assert.ok(drawn.vx < PLAYER_SPEED * 0.5, "and was braking after");
});

test("the crowd moves on from a frame at the speed it had", () => {
  const on = coast({ x: 40, y: 20, vx: 7.4, vy: -2 }, 100);
  assert.ok(Math.abs(on.x - 40.74) < 1e-9 && Math.abs(on.y - 19.8) < 1e-9);
  assert.deepEqual(coast({ x: 40, y: 20, vx: 7.4, vy: -2 }, -50), { x: 40, y: 20 });
});
